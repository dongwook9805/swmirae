// One administrator. Creating a password requires an out-of-band invitation
// or launcher grant. Only the launcher can recover a forgotten password.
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

export async function hexSign(env, message) {
  const signed = await crypto.subtle.sign('HMAC', await secretKey(env), enc.encode(message));
  return Array.from(new Uint8Array(signed), (x) => x.toString(16).padStart(2, '0')).join('');
}

// The browser does the expensive PBKDF2 step using a fresh per-password salt.
// A separate server-only key makes the D1 verifier unusable as a login proof.
export async function verifier(env, body, expected, label = 'swmirae-admin/v1/') {
  check(
    validId(body.salt) && typeof body.proof === 'string' && /^[a-f0-9]{64}$/.test(body.proof),
    denied,
    400,
  );
  const message = label + body.salt + '/' + body.proof;
  if (expected !== undefined) {
    check(typeof expected === 'string' && /^[a-f0-9]{64}$/.test(expected), denied, 401);
    const bytes = Uint8Array.from(expected.match(/../g), (pair) => parseInt(pair, 16));
    return crypto.subtle.verify('HMAC', await secretKey(env), bytes, enc.encode(message));
  }
  return hexSign(env, message);
}

const invitation = `SELECT a.nonce FROM admin_setup a
  JOIN practice_devices d ON d.public_key=a.public_key JOIN seats s ON s.id=d.seat
  WHERE a.public_key=? AND a.expires>? AND s.expires>?
  AND NOT EXISTS(SELECT 1 FROM admin_password)`;
const setupExpired = '첫 설정 권한이 만료됐거나 이미 비밀번호를 설정했어요. 강사실을 다시 열어 주세요.';

async function firstPassword(env, db, path, body) {
  const { publicKey, signature, salt, proof } = body;
  check(typeof publicKey === 'string' && /^04[a-f0-9]{128}$/.test(publicKey));
  const now = Date.now();
  const allowed = await db(invitation, publicKey, now, now).first();
  if (path === 'admin-setup') return { nonce: allowed?.nonce ?? null };
  check(allowed && validId(allowed.nonce), setupExpired, 409);
  check(typeof signature === 'string' && /^[a-f0-9]{128}$/.test(signature));
  const value = await verifier(env, body);
  const bytes = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));
  const device = await crypto.subtle.importKey(
    'raw',
    bytes(publicKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
  check(
    await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      device,
      bytes(signature),
      enc.encode('swmirae-admin/first/v1:' + allowed.nonce + ':' + salt + ':' + proof),
    ),
    setupExpired,
    403,
  );
  // Bind the write to the exact invitation that was signed. Neither a
  // practice session nor a signature for a different password can be used.
  const version = token();
  const at = Date.now();
  const write = db(
    `INSERT INTO admin_password(singleton,salt,verifier,version,changed_at)
     SELECT 1,?,?,?,? WHERE EXISTS(${invitation} AND a.nonce=?)
     ON CONFLICT(singleton) DO NOTHING`,
    salt,
    value,
    version,
    at,
    publicKey,
    at,
    at,
    allowed.nonce,
  );
  return savePassword(env, db, write, version, '');
}

async function changePassword(env, db, body, hash, grant, source) {
  check(body.changedAt === null || (Number.isSafeInteger(body.changedAt) && body.changedAt > 0));
  const launcher = grant.source === 'launcher';
  let current;
  if (!launcher) {
    check(body.changedAt !== null && body.current && typeof body.current === 'object', required, 403);
    current = (await authenticate(env, db, body.current, source, 403)).row;
  }
  const value = await verifier(env, body);
  const now = Date.now();
  const version = token();
  const changedAt = Math.max(now, (body.changedAt ?? 0) + 1);
  // Check the session and password version again at write time.
  const authorized = launcher
    ? 'SELECT 1 FROM teachers WHERE hash=? AND expires>?'
    : 'SELECT 1 FROM admin_sessions WHERE hash=? AND expires>? AND version=? AND version=admin_password.version';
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
       AND EXISTS(${authorized})`,
          body.salt,
          value,
          version,
          changedAt,
          body.changedAt,
          body.salt,
          hash,
          now,
          ...(launcher ? [] : [current.version]),
        );
  return savePassword(env, db, write, version, launcher ? hash : '');
}

async function savePassword(env, db, write, version, keepLauncher) {
  const [result] = await env.DB.batch([
    write,
    db('DELETE FROM admin_setup WHERE EXISTS(SELECT 1 FROM admin_password WHERE version=?)', version),
    db(
      'DELETE FROM teachers WHERE hash<>? AND EXISTS(SELECT 1 FROM admin_password WHERE version=?)',
      keepLauncher,
      version,
    ),
    db('DELETE FROM admin_sessions WHERE EXISTS(SELECT 1 FROM admin_password WHERE version=?)', version),
    db('DELETE FROM admin_login_limits WHERE EXISTS(SELECT 1 FROM admin_password WHERE version=?)', version),
  ]);
  check(result.meta.changes === 1, retry, 409);
  return { ok: true };
}

// One home or phone line owns a whole IPv6 /64, so count it as one network, like one IPv4 address.
function network(address) {
  if (!address?.includes(':')) return address || 'local';
  const [head, tail] = address.split('::').map((part) => part.split(':').filter(Boolean));
  const groups = tail
    ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail]
    : head;
  return groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(':');
}

export async function countAttempt(env, db, label, source) {
  // A failure at one network must not lock the only teacher out everywhere.
  // Use only Cloudflare's ingress address, never an address from the body.
  // The short-lived tag rotates with the window. No raw address is retained.
  const window = Math.floor(Date.now() / attemptWindow);
  const bucket = await hexSign(env, label + window + '/' + network(source));
  const attempt = await db(
    `INSERT INTO admin_login_limits(bucket,attempts,ends) VALUES(?,1,?)
       ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<?`,
    bucket,
    (window + 1) * attemptWindow,
    maxAttempts,
  ).run();
  check(attempt.meta.changes === 1, '시도가 많아요. 5분 후 다시 로그인해 주세요.', 429);
  return bucket;
}

async function authenticate(env, db, body, source, status = 401) {
  const bucket = await countAttempt(env, db, 'swmirae-admin/rate/v1/', source);
  const row = await db('SELECT salt,verifier,version FROM admin_password WHERE singleton=1').first();
  check(row && row.salt === body.salt && (await verifier(env, body, row.verifier)), denied, status);
  return { row, bucket };
}

async function login(env, db, body, source) {
  const { row, bucket } = await authenticate(env, db, body, source);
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
  if (path === 'admin-setup' || path === 'admin-first-password') return firstPassword(env, db, path, body);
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
    return changePassword(env, db, body, hash, grant, source);
  }
  check(false, '요청을 확인하세요.', 404);
}
