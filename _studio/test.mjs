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
  async function call(path, key, data = {}, status = 200) {
    const body = JSON.stringify(data);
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
  await Promise.all(seats.map((s, i) => call('save', s.code, { ...d, title: 'test' + i })));
  for (const [i, s] of seats.entries()) assert.equal((await call('load', s.code)).draft.title, 'test' + i);
  await call('desk', code, {}, 401);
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
    Object.assign(env, { STUDENT_AI: 'enabled', MINOR_SAFEGUARDS: 'verified', OPENAI_API_KEY: 'mock' });
    for (let i = 0; i < 10; i++)
      assert.equal((await call('ai', seats[1].code, { ...d, prompt: 'test' })).code, d.code);
    await call('ai', seats[1].code, { ...d, prompt: 'test' }, 429);
    assert.equal(calls, 30);
  } finally {
    globalThis.fetch = original;
  }
});
