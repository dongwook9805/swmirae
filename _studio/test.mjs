// node --test _studio/test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import worker from './worker.mjs';
test('6 seats, draft isolation, review snapshots, cost gates and removal', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const env = {
    DB: {
      prepare(sql) {
        function query(...args) {
          const s = db.prepare(sql);
          return {
            bind: query,
            run: () => ({ meta: s.run(...args) }),
            first: () => s.get(...args),
            all: () => ({ results: s.all(...args) }),
          };
        }
        return query();
      },
      batch: (rows) => rows.map((r) => r.run()),
    },
  };
  const admin = randomBytes(16).toString('hex');
  db.prepare('INSERT INTO teachers VALUES(?,?)').run(
    createHash('sha256').update(admin).digest('hex'),
    Date.now() + 60000,
  );
  let lesson;
  async function call(path, key, data = {}, status = 200) {
    const body = JSON.stringify({ lesson, ...data });
    const res = await worker.fetch(
      new Request(
        'https://test/api/' + path,
        key
          ? {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Content-Length': String(Buffer.byteLength(body)),
                Authorization: 'Bearer ' + key,
              },
              body,
            }
          : {},
      ),
      env,
    );
    const result = await res.json();
    assert.equal(res.status, status, path);
    return result;
  }
  const { seats } = await call('open', admin);
  assert.equal(seats.length, 6);
  const { code, id } = seats[0],
    d = { title: 'v1', code: '<b>test</b>' };
  await call('load', code, {}, 401);
  await call('start', code, {}, 401);
  await call('start', admin, { ai: true, verified: true }, 403);
  const first = await call('start', admin);
  lesson = first.lesson;
  assert.match(lesson, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(first.ai, false);
  assert((await call('status', code)).ends === first.ends);
  assert.equal((await call('desk', admin)).session.lesson, undefined);
  for (const path of ['load', 'save', 'submit', 'ai', 'status']) {
    await call(path, code, { ...d, lesson: undefined }, 401);
    await call(path, code, { ...d, lesson: 'ZZZZZZZ' + (lesson.endsWith('A') ? 'B' : 'A') }, 401);
  }
  await Promise.all(seats.map((s, i) => call('save', s.code, { ...d, title: 'test' + i })));
  for (const [i, s] of seats.entries()) assert.equal((await call('load', s.code)).draft.title, 'test' + i);
  await call('desk', code, {}, 401);
  await call('stop', code, { ends: first.ends }, 401);
  await call('stop', admin, { ends: first.ends });
  await call('load', code, {}, 401);
  const second = await call('start', admin);
  assert.notEqual(second.lesson, lesson);
  await call('save', code, d, 401);
  lesson = second.lesson;
  assert.equal((await call('load', code)).draft.title, 'test0');
  lesson = (await call('start', admin)).lesson;
  await call('status', code, { lesson: second.lesson }, 401);
  await call('ai', code, d, 403);
  await call('submit', code, d);
  const snapshot = async () => (await call('desk', admin)).rows.find((s) => s.id === id).version;
  const version = await snapshot();
  assert.equal((await call('gallery')).items.length, 0);
  await call('publish', admin, { id, version }, 400);
  await call('submit', code, d);
  await call('publish', admin, { id, version, consent: true }, 409);
  await call('save', code, { ...d, title: 'v2' });
  await call('publish', admin, { id, version: await snapshot(), consent: true });
  assert.equal((await call('view/' + id)).title, 'v1');
  await call('hide', admin, { id });
  await call('view/' + id, null, {}, 404);
  await call('remove', admin, { id });
  await call('load', code, {}, 401);
  for (let i = 0; i < 4; i++) await call('open', admin);
  const firstPage = await call('desk', admin);
  assert.equal(firstPage.rows.length, 24);
  assert((await call('desk', admin, { before: firstPage.next })).rows.some((s) => s.id === seats[1].id));
  const original = globalThis.fetch;
  try {
    let calls = 0;
    globalThis.fetch = async (url) => {
      calls++;
      return Response.json(
        url.endsWith('moderations')
          ? { results: [{ flagged: false }] }
          : { status: 'completed', output: [{ content: [{ type: 'output_text', text: d.code }] }] },
      );
    };
    Object.assign(env, { STUDENT_AI: 'enabled', OPENAI_API_KEY: 'mock' });
    await call('ai', seats[1].code, { ...d, prompt: 'test' }, 403);
    await call('start', admin, { ai: true }, 403);
    lesson = (await call('start', admin, { ai: true, verified: true })).lesson;
    assert.equal((await call('load', seats[1].code)).ai, true);
    for (const prompt of [
      '내 이름은 예시야',
      '가상초등학교',
      '우리 집 주소',
      '가상구 예시로 123',
      '가상중학교',
    ]) {
      await call('ai', seats[1].code, { ...d, prompt }, 400);
      await call('ai', seats[1].code, { prompt: '꾸며 줘', code: '<p>' + prompt + '</p>' }, 400);
    }
    assert.equal(calls, 0);
    for (let i = 0; i < 15; i++)
      assert.equal((await call('ai', seats[1].code, { ...d, prompt: 'test' })).code, d.code);
    // One check and one answer each. An answer that repeats the checked work is not checked again.
    assert.equal(calls, 30);
    const request = { ...d, prompt: 'test' };
    const generate = globalThis.fetch;
    const chat = { ...request, chat: true, history: 'not sent' };
    const answer = { reply: '태그로 글자를 굵게 만들 수 있어요.', code: null };
    const edited = { reply: '제목을 추가했어요.', code: '<h1>우주</h1>' };
    const moderation = [];
    let output = JSON.stringify(answer),
      rejectOutput = false;
    globalThis.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      if (url.endsWith('moderations')) {
        moderation.push(body.input);
        return Response.json({ results: [{ flagged: rejectOutput && body.input.includes(edited.reply) }] });
      }
      assert.equal(body.text.format.type, 'json_schema');
      assert.equal(body.text.format.strict, true);
      assert.deepEqual(body.text.format.schema.properties.code.type, ['string', 'null']);
      assert.equal(body.store, false);
      assert.equal(body.max_output_tokens, 32000);
      assert.equal(body.model, 'gpt-6.2-sol');
      assert.deepEqual(body.reasoning, { effort: 'medium' });
      assert.deepEqual(JSON.parse(body.input), { prompt: request.prompt, code: d.code });
      return Response.json({
        status: 'completed',
        output: [{ content: [{ type: 'output_text', text: output }] }],
      });
    };
    assert.deepEqual(await call('ai', seats[1].code, chat), answer);
    assert.equal(moderation.at(-1), answer.reply);
    output = JSON.stringify(edited);
    assert.deepEqual(await call('ai', seats[1].code, chat), edited);
    assert.equal(moderation.at(-1), edited.reply + '\n우주');
    rejectOutput = true;
    await call('ai', seats[1].code, chat, 400);
    for (output of ['bad json', JSON.stringify({ reply: 'hi' }), JSON.stringify({ ...edited, code: 42 })])
      await call('ai', seats[1].code, chat, 502);
    for (output of [
      JSON.stringify({ ...edited, reply: '  ' }),
      JSON.stringify({ ...edited, code: 'x'.repeat(40001) }),
    ])
      await call('ai', seats[1].code, chat, 400);
    assert.equal(db.prepare('SELECT count(*) AS n FROM generations').get().n, 0);
    let unblock, entered;
    const begun = new Promise((resolve) => {
      entered = resolve;
    });
    globalThis.fetch = async (url) => {
      entered();
      await new Promise((resolve) => {
        unblock = resolve;
      });
      return generate(url);
    };
    const inflight = call('ai', seats[1].code, request, 401);
    await begun;
    await call('ai', seats[1].code, request, 409);
    await call('stop', admin, { ends: (await call('desk', admin)).session.ends });
    unblock();
    await inflight;
    assert.equal(calls, 31);
    assert.equal(db.prepare('SELECT count(*) AS n FROM generations').get().n, 0);
    lesson = (await call('start', admin, { ai: true, verified: true })).lesson;
    db.exec('UPDATE lesson SET ends=0');
    await call('ai', seats[1].code, request, 401);
    assert.equal((await call('desk', admin)).session, null);
  } finally {
    globalThis.fetch = original;
  }
});
