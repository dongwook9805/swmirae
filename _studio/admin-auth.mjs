// One administrator. Only a short-lived session provisioned on the Mac via
// teacher.mjs can set/reset a password. No signup or default credential.
import { enc, check, validId, digest, token } from './common.mjs';

const sessionLifetime = 4 * 60 * 60000;
const attemptWindow = 5 * 60000;
const maxAttempts = 8;
const denied = '비밀번호를 확인해 주세요.';
const retry = '비밀번호가 바뀌었어요. 로그인 설정을 다시 열어 주세요.';
const required = '강사 인증이 필요해요.';

export async function teacherGrant(db, hash) {
  const now = Date.now();
  const grant = await db(
    `SELECT 'launcher' AS source,expires FROM teachers WHERE hash=? AND expires>?
     UNION ALL SELECT 'password' AS source,s.expires FROM admin_sessions s
     JOIN admin_password p ON p.version=s.version
     WHERE s.hash=? AND s.expires>? LIMIT 1`,
    hash,
    now,
    hash,
    now,
  ).first();
  check(grant, required, 401);
  return grant;
}

async function secretKey(env) {
  check(
    typeof env.ADMIN_PEPPER === 'string' && env.ADMIN_PEPPER.length >= 32,
    '비밀번호 로그인을 준비 중이에요.',
    503,
  );
  return crypto.subtle.importKey(
    'raw',
    enc.encode(env.ADMIN_PEPPER),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

// The browser does the expensive PBKDF2 step using a fresh per-password salt.
// A separate server-only key makes the D1 verifier unusable as a login proof.
async function verifier(env, body, expected) {
  check(
    validId(body.salt) && typeof body.proof === 'string' && /^[a-f0-9]{64}$/.test(body.proof),
    denied,
    400,
  );
  const secret = await secretKey(env);
  const message = enc.encode('swmirae-admin/v1/' + body.salt + '/' + body.proof);
  if (expected !== undefined) {
    check(typeof expected === 'string' && /^[a-f0-9]{64}$/.test(expected), denied, 401);
    const bytes = Uint8Array.from(expected.match(/../g), (pair) => parseInt(pair, 16));
    return crypto.subtle.verify('HMAC', secret, bytes, message);
  }
  const signed = await crypto.subtle.sign('HMAC', secret, message);
  return Array.from(new Uint8Array(signed), (x) => x.toString(16).padStart(2, '0')).join('');
}

async function changePassword(env, db, body, hash) {
  check(body.changedAt === null || (Number.isSafeInteger(body.changedAt) && body.changedAt > 0));
  const value = await verifier(env, body);
  const now = Date.now();
  const version = token();
  const changedAt = Math.max(now, (body.changedAt ?? 0) + 1);
  // Check the launcher again at write time. No stale tab can overwrite a
  // newer password or silently replace one during first-time setup.
  const write =
    body.changedAt === null
      ? db(
          `INSERT INTO admin_password(singleton,salt,verifier,version,changed_at)
       SELECT 1,?,?,?,? FROM teachers WHERE hash=? AND expires>?
       ON CONFLICT(singleton) DO NOTHING`,
          body.salt,
          value,
          version,
          changedAt,
          hash,
          now,
        )
      : db(
          `UPDATE admin_password SET salt=?,verifier=?,version=?,changed_at=?
       WHERE singleton=1 AND changed_at=? AND salt<>?
       AND EXISTS(SELECT 1 FROM teachers WHERE hash=? AND expires>?)`,
          body.salt,
          value,
          version,
          changedAt,
          body.changedAt,
          body.salt,
          hash,
          now,
        );
  const [result] = await env.DB.batch([
    write,
    db(
      'DELETE FROM teachers WHERE hash<>? AND EXISTS(SELECT 1 FROM admin_password WHERE version=?)',
      hash,
      version,
    ),
    db('DELETE FROM admin_sessions WHERE EXISTS(SELECT 1 FROM admin_password WHERE version=?)', version),
    db('DELETE FROM admin_login_limits WHERE EXISTS(SELECT 1 FROM admin_password WHERE version=?)', version),
  ]);
  check(result.meta.changes === 1, retry, 409);
  return { ok: true };
}

async function login(env, db, body, source) {
  const now = Date.now();
  // A failure at one network must not lock the only teacher out everywhere.
  // Use only Cloudflare's ingress address, never an address from the body.
  // The short-lived tag rotates with the window. No raw address is retained.
  const window = Math.floor(now / attemptWindow);
  const tag = await crypto.subtle.sign(
    'HMAC',
    await secretKey(env),
    enc.encode('swmirae-admin/rate/v1/' + window + '/' + (source || 'local')),
  );
  const bucket = Array.from(new Uint8Array(tag), (x) => x.toString(16).padStart(2, '0')).join('');
  const attempt = await db(
    `INSERT INTO admin_login_limits(bucket,attempts,ends) VALUES(?,1,?)
       ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<?`,
    bucket,
    (window + 1) * attemptWindow,
    maxAttempts,
  ).run();
  check(attempt.meta.changes === 1, '시도가 많아요. 5분 후 다시 로그인해 주세요.', 429);
  const row = await db('SELECT salt,verifier,version FROM admin_password WHERE singleton=1').first();
  check(row && row.salt === body.salt && (await verifier(env, body, row.verifier)), denied, 401);
  const key = token();
  const hash = await digest(key);
  const expires = Date.now() + sessionLifetime;
  // Password rotation between validation and login must invalidate this attempt.
  const [created] = await env.DB.batch([
    db(
      `INSERT INTO admin_sessions(hash,version,expires)
      SELECT ?,version,? FROM admin_password WHERE singleton=1 AND version=?`,
      hash,
      expires,
      row.version,
    ),
    db(
      'DELETE FROM admin_login_limits WHERE bucket=? AND EXISTS(SELECT 1 FROM admin_sessions WHERE hash=?)',
      bucket,
      hash,
    ),
  ]);
  check(created.meta.changes === 1, denied, 401);
  return { token: key, expires };
}

export async function adminAction(env, db, path, body, key, source) {
  check(body && typeof body === 'object' && !Array.isArray(body));
  if (path === 'admin-salt') {
    const row = await db('SELECT salt FROM admin_password WHERE singleton=1').first();
    return { salt: row?.salt ?? token() };
  }
  if (path === 'admin-login') return login(env, db, body, source);
  check(validId(key), required, 401);
  const hash = await digest(key);
  const grant = await teacherGrant(db, hash);
  if (path === 'admin-logout') {
    if (grant.source === 'launcher') await db('DELETE FROM teachers WHERE hash=?', hash).run();
    else await db('DELETE FROM admin_sessions WHERE hash=?', hash).run();
    return { ok: true };
  }
  if (path === 'admin-session') {
    const row = await db('SELECT changed_at AS changedAt FROM admin_password WHERE singleton=1').first();
    return { ...grant, passwordSet: !!row, changedAt: row?.changedAt ?? null };
  }
  if (path === 'admin-password') {
    check(grant.source === 'launcher', '비밀번호 설정은 강사 Mac 실행기에서만 할 수 있어요.', 403);
    return changePassword(env, db, body, hash);
  }
  check(false, '요청을 확인하세요.', 404);
}
