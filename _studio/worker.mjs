const site = 'https://www.swmirae.ai.kr';
const enc = new TextEncoder();
const digest = async (s) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');
const token = () => crypto.randomUUID().replaceAll('-', '');
function check(ok, error = '요청을 확인하세요.', status = 400) {
  if (!ok) throw new Response(error, { status });
}
function content(s, max) {
  check(
    typeof s === 'string' && s.trim() && enc.encode(s).length <= max,
    '글이 비어 있거나 길이 제한을 초과했어요.',
  );
  check(
    !/(?:01[016789][ .-]?\d{3,4}[ .-]?\d{4}|[\w.+-]+@[\w.-]+\.\w+|\d{6}-[1-4]\d{6})/.test(s),
    '연락처나 개인정보를 빼 주세요.',
  );
  return s.trim();
}
function project(body) {
  return JSON.stringify({ title: content(body.title, 100), code: content(body.code, 20000) });
}
async function generate(env, seat, body, db) {
  check(
    env.OPENAI_API_KEY && env.STUDENT_AI === 'enabled' && env.MINOR_SAFEGUARDS === 'verified',
    '현재 AI 요청은 닫혀 있어요.',
    403,
  );
  const prompt = content(body.prompt, 900),
    code = content(body.code, 10000);
  const reserved = await db(
    'UPDATE seats SET calls=calls+1 WHERE id=? AND calls<10 AND expires>?',
    seat.id,
    Date.now(),
  ).run();
  check(reserved.meta.changes === 1, '수업 요청 한도에 도달했어요.', 429);
  const post = async (path, payload) => {
    const r = await fetch('https://api.openai.com/v1/' + path, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45000),
    });
    check(r.ok, 'AI 연결에 실패했어요. 선생님에게 알려 주세요.', 502);
    return r.json();
  };
  const moderate = async (input) => {
    const m = await post('moderations', { model: 'omni-moderation-latest', input });
    check(m.results?.[0]?.flagged === false, '수업에 적합한 내용인지 선생님과 확인하세요.');
  };
  await moderate(prompt + '\n' + code);
  const r = await post('responses', {
    model: 'gpt-6.2-sol',
    store: false,
    max_output_tokens: 2200,
    reasoning: { effort: 'low' },
    instructions:
      '초중학생 웹 코딩 수업. 요청에 맞춰 기존 코드를 수정해 HTML 조각과 style만 반환. 마크다운, 스크립트, 외부 링크·리소스, 양식, 개인정보 금지. 버튼 상호작용은 details/summary 또는 :checked 사용. 안전한 한국어 콘텐츠만.',
    input: JSON.stringify({ prompt, code }),
  });
  check(r.status === 'completed', '결과가 너무 길어요. 요청을 줄여 주세요.');
  const output = content(
    r.output
      .flatMap((x) => x.content || [])
      .filter((x) => x.type === 'output_text')
      .map((x) => x.text)
      .join(''),
    20000,
  );
  await moderate(output);
  return { code: output };
}
async function handle(req, env, path) {
  const db = (s, ...args) => env.DB.prepare(s).bind(...args);
  if (req.method === 'GET') {
    if (path === 'gallery') {
      const { results } = await env.DB.prepare(
        "SELECT id,json_extract(published,'$.title') AS title FROM seats WHERE published IS NOT NULL ORDER BY published_at DESC LIMIT 100",
      ).all();
      return { items: results };
    }
    check(/^view\/[a-f0-9]{32}$/.test(path), '작품을 찾을 수 없어요.', 404);
    const row = await db('SELECT published FROM seats WHERE id=?', path.slice(5)).first();
    check(row?.published, '비공개 작품이에요.', 404);
    return JSON.parse(row.published);
  }
  check(req.method === 'POST' && req.headers.get('Content-Type') === 'application/json');
  check(Number(req.headers.get('content-length') || 99999) <= 50000);
  const key = req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{32})$/)?.[1];
  check(key, '개인 입장 코드를 확인하세요.', 401);
  const hash = await digest(key),
    now = Date.now();
  const body = await req.json();
  if (['desk', 'open', 'publish', 'hide', 'remove'].includes(path)) {
    check(
      await db('SELECT 1 FROM teachers WHERE hash=? AND expires>?', hash, now).first(),
      '강사 인증이 필요해요.',
      401,
    );
    if (path === 'desk') {
      const before = body.before ?? Number.MAX_SAFE_INTEGER;
      check(Number.isSafeInteger(before));
      const { results } = await db(
        "SELECT rowid AS cursor,id,expires,updated,pending,version,json_extract(published, '$.title') AS liveTitle FROM seats WHERE rowid < ? ORDER BY rowid DESC LIMIT 25",
        before,
      ).all();
      return { rows: results.slice(0, 24), next: results.length > 24 ? results[23].cursor : null };
    }
    if (path === 'open') {
      const codes = Array.from({ length: 6 }, token);
      const rows = await Promise.all(
        codes.map(async (code) => {
          const id = token();
          return {
            id,
            code,
            stmt: db(
              'INSERT INTO seats(id,hash,expires,updated) VALUES(?,?,?,?)',
              id,
              await digest(code),
              now + 70 * 86400000,
              now,
            ),
          };
        }),
      );
      await env.DB.batch(rows.map((r) => r.stmt));
      return { seats: rows.map(({ id, code }) => ({ id, code })) };
    }
    check(/^[0-9a-f]{32}$/.test(body.id));
    if (path === 'publish') {
      check(body.consent === true && typeof body.version === 'string', '동의와 검토가 필요해요.');
      const r = await db(
        'UPDATE seats SET published_at=?,published=pending,pending=NULL,version=NULL,updated=? WHERE id=? AND version=? AND pending IS NOT NULL',
        now,
        now,
        body.id,
        body.version,
      ).run();
      check(r.meta.changes === 1, '제출본이 바뀌었어요. 다시 확인하세요.', 409);
    } else if (path === 'hide')
      await db('UPDATE seats SET published=NULL,published_at=NULL WHERE id=?', body.id).run();
    else await db('DELETE FROM seats WHERE id=?', body.id).run();
    return { ok: true };
  }
  const seat = await db(
    'SELECT id,draft,version,published IS NOT NULL AS visible FROM seats WHERE hash=? AND expires>?',
    hash,
    now,
  ).first();
  check(seat, '입장 코드가 만료됐거나 올바르지 않아요.', 401);
  if (path === 'load')
    return {
      draft: JSON.parse(seat.draft),
      pending: !!seat.version,
      visible: !!seat.visible,
      ai: !!env.OPENAI_API_KEY && env.STUDENT_AI === 'enabled' && env.MINOR_SAFEGUARDS === 'verified',
    };
  if (path === 'ai') return generate(env, seat, body, db);
  check(['submit', 'save'].includes(path));
  const data = project(body);
  const write =
    path === 'submit'
      ? db(
          'UPDATE seats SET draft=?,pending=?,version=?,updated=? WHERE id=? AND expires>?',
          data,
          data,
          token(),
          now,
          seat.id,
          now,
        )
      : db('UPDATE seats SET draft=?,updated=? WHERE id=? AND expires>?', data, now, seat.id, now);
  check((await write.run()).meta.changes === 1, '자리가 만료되었어요. 코드를 내려받으세요.', 409);
  return { ok: true };
}
export default {
  async fetch(req, env) {
    const headers = {
      'Access-Control-Allow-Origin': site,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
    try {
      const path = new URL(req.url).pathname.slice(5);
      check(new URL(req.url).pathname.startsWith('/api/'));
      return Response.json(await handle(req, env, path), { headers });
    } catch (e) {
      return Response.json(
        { error: e instanceof Response ? await e.text() : '일시적인 오류입니다. 다시 시도하세요.' },
        { headers, status: e instanceof Response ? e.status : 500 },
      );
    }
  },
};
