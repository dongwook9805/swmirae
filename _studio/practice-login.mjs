// ID and password for a teacher's own studio seat. Only the instructor's office sets them, after the
// administrator has signed in there. There is no public sign-up, reset or list of IDs.
import { enc, check, digest, token, validId } from './common.mjs';
import { countAttempt, hexSign, verifier } from './admin-auth.mjs';

// The administrator's password and rate limits use other labels, so neither proof works for the other.
const label = 'swmirae-practice/v1/';
// A teacher can always sign in again, so a short session would only interrupt the work.
export const teacherHours = 12;
const denied = '아이디나 비밀번호를 확인해 주세요.';
const idRule = '아이디는 영어, 숫자, 한글로 2~20자예요. 점(.), 밑줄(_), 붙임표(-)도 쓸 수 있어요.';
const changed = '계정이 바뀌었어요. 로그인 설정을 다시 열어 주세요.';

function loginId(value) {
  const id = typeof value === 'string' ? value.normalize('NFC').trim().toLowerCase() : '';
  return /^[a-z0-9가-힣._-]{2,20}$/.test(id) ? id : null;
}

export async function practiceEntry(env, db, path, body, source) {
  check(body && typeof body === 'object' && !Array.isArray(body));
  const id = loginId(body.id);
  if (path === 'practice-salt') {
    // An unknown ID gets a lasting salt of its own, so the answer does not tell which IDs exist.
    const unknown = (await hexSign(env, 'swmirae-practice/unknown/v1/' + id)).slice(0, 32);
    const row = await db('SELECT salt FROM practice_accounts WHERE login=?', id).first();
    return { salt: row?.salt ?? unknown };
  }
  const bucket = await countAttempt(env, db, 'swmirae-practice/rate/v1/', source);
  const now = Date.now();
  const row = await db(
    `SELECT a.seat,a.salt,a.verifier,a.version FROM practice_accounts a JOIN seats s ON s.id=a.seat
     WHERE a.login=? AND s.expires>?`,
    id,
    now,
  ).first();
  check(row && row.salt === body.salt && (await verifier(env, body, row.verifier, label)), denied, 401);
  const key = token();
  const hash = await digest(key);
  // A password changed since the check above must not let this attempt in.
  const [created] = await env.DB.batch([
    db(
      `INSERT INTO practice_account_sessions(hash,seat,version,expires)
       SELECT ?,a.seat,a.version,MIN(s.expires,?) FROM practice_accounts a JOIN seats s ON s.id=a.seat
       WHERE a.seat=? AND a.version=?`,
      hash,
      now + teacherHours * 3600000,
      row.seat,
      row.version,
    ),
    db(
      'DELETE FROM admin_login_limits WHERE bucket=? AND EXISTS(SELECT 1 FROM practice_account_sessions WHERE hash=?)',
      bucket,
      hash,
    ),
  ]);
  check(created.meta.changes === 1, denied, 401);
  return { token: key };
}

export async function listAccounts(db) {
  const { results } = await db(
    `SELECT p.seat,n.name,a.login,a.changed_at AS changedAt FROM practice p JOIN seats s ON s.id=p.seat
     LEFT JOIN practice_names n ON n.seat=p.seat LEFT JOIN practice_accounts a ON a.seat=p.seat
     WHERE s.expires>? ORDER BY n.name IS NULL,n.name,p.seat`,
    Date.now(),
  ).all();
  return { accounts: results };
}

export async function saveAccount(env, db, body) {
  check(validId(body.seat));
  check(body.changedAt === null || (Number.isSafeInteger(body.changedAt) && body.changedAt > 0));
  const id = loginId(body.id);
  check(id, idRule);
  const value = await verifier(env, body, undefined, label);
  const version = token();
  const now = Date.now();
  const write =
    body.changedAt === null
      ? db(
          `INSERT INTO practice_accounts(seat,login,salt,verifier,version,changed_at)
           SELECT p.seat,?,?,?,?,? FROM practice p JOIN seats s ON s.id=p.seat WHERE p.seat=? AND s.expires>?
           ON CONFLICT(seat) DO NOTHING`,
          id,
          body.salt,
          value,
          version,
          now,
          body.seat,
          now,
        )
      : db(
          `UPDATE practice_accounts SET login=?,salt=?,verifier=?,version=?,changed_at=?
           WHERE seat=? AND changed_at=? AND salt<>?`,
          id,
          body.salt,
          value,
          version,
          Math.max(now, body.changedAt + 1),
          body.seat,
          body.changedAt,
          body.salt,
        );
  let result;
  try {
    // The view already ignores sessions of an earlier password. This only clears them away.
    [result] = await env.DB.batch([
      write,
      db(
        `DELETE FROM practice_account_sessions WHERE seat=?
         AND EXISTS(SELECT 1 FROM practice_accounts WHERE version=?)`,
        body.seat,
        version,
      ),
    ]);
  } catch (error) {
    if (/UNIQUE constraint failed: practice_accounts\.login/i.test(String(error)))
      check(false, '다른 선생님이 쓰는 아이디예요. 다른 아이디를 정해 주세요.', 422);
    throw error;
  }
  check(result.meta.changes === 1, changed, 409);
  return { ok: true, id };
}
