// node --test _studio/personal-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from './worker.mjs';

const token = () => randomBytes(16).toString('hex');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const draft = (title) => ({ title, code: '<h1>' + title + '</h1>' });
const now = Date.now;
async function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const env = {
    STUDENT_AI: 'enabled',
    OPENAI_API_KEY: 'mock',
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql);
        function bind(...args) {
          return {
            bind,
            first: () => stmt.get(...args) ?? null,
            run: () => (/^SELECT/.test(sql) ? { results: stmt.all(...args) } : { meta: stmt.run(...args) }),
            all: () => ({ results: stmt.all(...args) }),
          };
        }
        return bind();
      },
      batch(stmts) {
        db.exec('BEGIN');
        try {
          const result = stmts.map((stmt) => stmt.run());
          db.exec('COMMIT');
          return result;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      },
    },
  };
  const admin = token();
  db.prepare('INSERT INTO teachers VALUES(?,?)').run(digest(admin), now() + 60000);
  let lesson;
  async function call(path, key, data = {}, status = 200) {
    const body = JSON.stringify({ lesson, ...data });
    const response = await worker.fetch(
      new Request(
        'https://test/api/' + path,
        key
          ? {
              method: 'POST',
              body,
              headers: {
                'Content-Type': 'application/json',
                'Content-Length': String(Buffer.byteLength(body)),
                Authorization: 'Bearer ' + key,
              },
            }
          : {},
      ),
      env,
    );
    assert.equal(response.status, status, path.startsWith('view/') ? 'view' : path);
    return response.json();
  }
  const start = async (week) => {
    const info = await call('start', admin, { week, ai: true, verified: true });
    lesson = info.lesson;
    return info;
  };
  const { seats } = await call('open', admin);
  const inputs = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    if (url.endsWith('moderations'))
      return Response.json({ results: [{ flagged: body.input.includes('blocked-output') }] });
    const input = JSON.parse(body.input);
    inputs.push(input);
    const reply = input.prompt === 'filter' ? 'blocked-output' : 'reply ' + input.prompt;
    const code = input.prompt === 'edit' ? '<p>edited</p>' : null;
    const suggestion = {};
    if (body.text?.format?.name === 'studio_coach') {
      assert.deepEqual(body.text.format.schema.required, ['reply', 'code', 'question', 'ideas']);
      assert.equal(body.text.format.strict, true);
      suggestion.question = '다 끝내면 어떤 표시가 나오면 좋을까?';
      suggestion.ideas = ['완료하면 축하 문구를 보여 줘', '모두 끝내면 별을 보여 줘'];
      if (input.prompt === 'unsafe-choice') suggestion.ideas[1] = 'blocked-output';
      if (input.prompt === 'private-choice') suggestion.ideas[0] = '가상초등학교';
      if (input.prompt === 'blocked-question') suggestion.question = 'blocked-output';
      if (input.prompt === 'one-choice') suggestion.ideas.pop();
      if (input.prompt === 'finish') Object.assign(suggestion, { question: '', ideas: ['', ''] });
    }
    return Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: JSON.stringify({ reply, code, ...suggestion }) }] }],
    });
  });
  const ask = (key, prompt, data = {}, status = 200) =>
    call('ai', key, { chat: true, memory: true, prompt, code: '<main></main>', ...data }, status);
  return { admin, db, seats, inputs, start, call, ask, env };
}

test('six seats retain only their own latest save per week across eight classes', async (t) => {
  const { admin, seats, start, call, ask } = await fixture(t);
  assert.equal(seats.length, 6);
  for (let week = 1; week <= 8; week++) {
    await start(week);
    await Promise.all(
      seats.map(async ({ code }, i) => {
        const entry = await call('load', code);
        assert.equal(entry.week, week);
        assert.equal(entry.history.length, week - 1);
        if (week === 1) {
          assert.equal(entry.draft, null);
          await ask(code, 'record-' + i);
        } else {
          assert.deepEqual(entry.draft, draft('task-' + i + '-' + (week - 1)));
        }
        await call('save', code, draft('first'));
        const saved = await call('save', code, {
          ...draft('task-' + i + '-' + week),
          week: week === 1 ? 8 : 1,
        });
        assert.equal(saved.week, week);
        assert(Number.isSafeInteger(saved.updated));
      }),
    );
  }
  for (const [i, { code }] of seats.entries()) {
    const entry = await call('load', code);
    assert.deepEqual(
      entry.turns.map((x) => x.prompt),
      ['record-' + i],
    );
    assert.deepEqual(
      entry.history.map(({ week, title, code }) => ({ week, title, code })),
      Array.from({ length: 8 }, (_, n) => ({ week: n + 1, ...draft('task-' + i + '-' + (n + 1)) })),
    );
  }
  const { code, id } = seats[0];
  const project = draft('published');
  await call('submit', code, project);
  const own = await call('load', code);
  assert.equal(own.history.length, 8);
  assert.equal(own.history.at(-1).title, project.title);
  const desk = await call('desk', admin);
  assert(!JSON.stringify(desk).includes('record-'));
  assert(!JSON.stringify(desk).includes('task-'));
  const row = desk.rows.find((r) => r.id === id);
  await call('publish', admin, { id, version: row.version, consent: true });
  assert.deepEqual(await call('view/' + id), project);
  const items = (await call('gallery')).items;
  assert.equal(items.length, 1);
  assert.deepEqual(Object.keys(items[0]).sort(), ['id', 'title']);
});

test('private chat restores 40 approved pairs, replays only last three and forgets just one seat', async (t) => {
  const { seats, start, inputs, call, ask } = await fixture(t);
  const [a, b] = seats.map((s) => s.code);
  const first = await start(1);
  const pairs = [];
  for (let i = 0; i < 42; i++) {
    const prompt = i === 0 ? 'edit' : 'turn-' + i;
    await ask(a, prompt, { recent: ['untrusted'], history: ['untrusted'] });
    const input = inputs.at(-1);
    assert.deepEqual(input.recent ?? [], pairs.slice(-3));
    assert(!JSON.stringify(input).includes('untrusted'));
    pairs.push({ week: 1, prompt, reply: 'reply ' + prompt });
  }
  await start(2);
  const restored = await call('load', a);
  assert.deepEqual(restored.turns, pairs.slice(-40));
  await ask(b, 'separate');
  assert.deepEqual(inputs.at(-1).recent ?? [], []);
  await ask(a, 'return');
  assert.deepEqual(inputs.at(-1).recent, pairs.slice(-3));
  await call('forget', a, { lesson: first.lesson }, 401);
  await call('forget', a, { lesson: undefined }, 401);
  const previous = await call('load', a);
  assert.equal(previous.turns.at(-1).week, 2);
  await ask(a, 'legacy', { memory: undefined });
  assert.deepEqual(inputs.at(-1).recent ?? [], []);
  const before = inputs.length;
  await ask(a, '가상초등학교', {}, 400);
  assert.equal(inputs.length, before);
  await ask(a, 'filter', {}, 400);
  assert.deepEqual((await call('load', a)).turns, previous.turns);
  await call('save', a, draft('saved'));
  await call('forget', a);
  const clean = await call('load', a);
  assert.deepEqual(clean.turns, []);
  assert.deepEqual(clean.draft, draft('saved'));
  assert.equal(clean.history.length, 1);
  assert.equal((await call('load', b)).turns[0].prompt, 'separate');
  await ask(a, 'after');
  assert.deepEqual(inputs.at(-1).recent ?? [], []);
});

test('practice credential, timer and week are independent of the current student class', async (t) => {
  const { admin, seats, db, start, call, ask } = await fixture(t);
  const student = seats[0].code;
  const practice = token(),
    id = token(),
    own = { lesson: 'TESTDESK' };
  db.prepare('INSERT INTO seats(id,hash,expires,updated) VALUES(?,?,?,?)').run(
    id,
    digest(practice),
    now() + 86400000,
    now(),
  );
  db.prepare('INSERT INTO practice(seat,week,ends) VALUES(?,1,0)').run(id);
  await call('load', student, own, 401);
  await call('load', token(), own, 401);
  const entry = await call('load', practice, own);
  assert.equal(entry.practice, true);
  assert.equal(entry.week, 1);
  assert(entry.ends > now());
  await call('save', practice, { ...own, ...draft('private') });
  await ask(practice, 'demo', own);
  const active = await start(3);
  await call('load', practice, {}, 401);
  await call('test-week', student, { week: 7 }, 403);
  await call('test-week', practice, { ...own, week: 7 });
  await call('submit', practice, { ...own, ...draft('private') }, 403);
  await call('forget', student, own, 401);
  const normal = await call('load', student);
  assert.equal(normal.week, 3);
  assert.equal(normal.draft, null);
  assert.deepEqual(normal.turns, []);
  await call('stop', admin, { ends: active.ends });
  const activePractice = await call('load', practice, own);
  assert.equal(activePractice.week, 7);
  assert.equal(activePractice.draft.title, 'private');
  assert.equal(activePractice.turns.length, 1);
  db.prepare('UPDATE practice SET ends=0 WHERE seat=?').run(id);
  await call('save', practice, { ...own, ...draft('expired') }, 401);
  const resumed = await call('load', practice, own);
  assert(resumed.ends > now());
  assert.equal(resumed.draft.title, 'private');
});
test('automatic weeks use first saved date in Korea and expired history gets purged', async (t) => {
  const { admin, db, seats, start, call, ask } = await fixture(t);
  const [a, b] = seats;
  await start(0);
  await call('save', a.code, draft('test'));
  await call('save', b.code, draft('keep'));
  await ask(a.code, 'test');
  await ask(b.code, 'keep');
  db.prepare('UPDATE projects SET first_saved=first_saved-? WHERE seat=?').run(86400000 * 7, a.id);
  assert.equal((await call('load', a.code)).week, 2);
  assert.equal((await call('load', b.code)).week, 1);
  db.prepare('UPDATE seats SET expires=0 WHERE id=?').run(a.id);
  await worker.scheduled(
    {},
    {
      DB: {
        prepare(sql) {
          return { bind: (n) => () => db.prepare(sql).run(n) };
        },
        batch: (stmts) => stmts.map((q) => q()),
      },
    },
  );
  for (const table of ['projects', 'turns']) {
    assert.deepEqual(
      db
        .prepare('SELECT seat FROM ' + table)
        .all()
        .map((x) => x.seat),
      [b.id],
    );
  }
  await call('remove', admin, { id: b.id });
  for (const table of ['projects', 'turns'])
    assert.equal(db.prepare('SELECT count(*) AS n FROM ' + table).get().n, 0);
});
test('memory preference follows the individual seat on re-entry', async (t) => {
  const { seats, call, start, ask, inputs } = await fixture(t);
  const [a, b] = seats.map((s) => s.code);
  await start(1);
  await ask(a, 'first');
  await call('preference', a, { enabled: false });
  await start(2);
  assert.equal((await call('load', a)).memory, false);
  assert.equal((await call('load', b)).memory, true);
  await ask(a, 'second');
  assert.equal(inputs.at(-1).recent, undefined);
  assert.equal((await call('load', a)).turns.length, 1);
  await call('preference', a, { enabled: true });
  await ask(a, 'third');
  assert.equal(inputs.at(-1).recent[0].prompt, 'first');
  assert.equal((await call('load', a)).turns.length, 2);
});

test('reject a phone number in a prompt or project before any AI request', async (t) => {
  const { seats, start, ask, call } = await fixture(t);
  await start(1);
  const key = seats[0].code;
  const international = '+82 (0)10-' + '0'.repeat(4) + '-' + '0'.repeat(4);
  await ask(key, international, {}, 400);
  await ask(key, 'edit', { code: '<main>' + international.replace('(0)', '') + '</main>' }, 400);
  await call('save', key, draft(international), 400);
  assert.equal(globalThis.fetch.mock.callCount(), 0);
  assert.deepEqual((await call('load', key)).turns, []);
});

test('closing a lesson immediately before the transaction must not signal deletion or opt-out', async (t) => {
  const { db, seats, start, ask, call, env } = await fixture(t);
  const key = seats[0].code;
  await start(1);
  await ask(key, 'keep');
  const batch = env.DB.batch;
  for (const path of ['forget', 'preference']) {
    env.DB.batch = (stmts) => {
      db.exec('DELETE FROM lesson');
      return batch(stmts);
    };
    await call(path, key, { enabled: false }, 401);
    env.DB.batch = batch;
    await start(2);
    const restored = await call('load', key);
    assert.equal(restored.memory, true);
    assert.equal(restored.turns.length, 1);
  }
  await call('forget', key);
  await call('forget', key);
  assert.deepEqual((await call('load', key)).turns, []);
});

test('autosave guards against stale tabs, preserves a submission and tolerates a lost reply', async (t) => {
  const { admin, seats, start, call } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const first = await call('load', code);
  assert.equal(first.revision, null);
  const v1 = await call('save', code, { ...draft('first'), revision: null, expectedWeek: 1 });
  assert.equal(typeof v1.revision, 'string');
  assert.equal((await call('load', code)).revision, v1.revision);
  const retried = await call('save', code, { ...draft('first'), revision: null, expectedWeek: 1 });
  assert.equal(retried.revision, v1.revision);
  const submitted = await call('submit', code, {
    ...draft('review'),
    revision: v1.revision,
    expectedWeek: 1,
  });
  const last = await call('save', code, { ...draft('later'), revision: submitted.revision, expectedWeek: 1 });
  for (const op of ['save', 'submit']) {
    await call(op, code, { ...draft('old-tab'), revision: v1.revision }, 409);
    await call(op, code, { ...draft('wrong-week'), revision: last.revision, expectedWeek: 2 }, 409);
  }
  await call('save', code, { ...draft(''), revision: last.revision }, 400);
  const restored = await call('load', code);
  assert.deepEqual(restored.draft, draft('later'));
  assert.equal(restored.history[0].title, 'later');
  assert.equal(restored.revision, last.revision);
  const row = (await call('desk', admin)).rows.find((r) => r.id === id);
  assert.deepEqual(JSON.parse(row.pending), draft('review'));
  assert.equal(row.liveTitle, null);
});

test('a concurrent write after the revision check cannot overwrite the winning draft or weekly version', async (t) => {
  const { db, env, seats, start, call } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const a = await call('save', code, { ...draft('a'), revision: null });
  const batch = env.DB.batch;
  env.DB.batch = (stmts) => {
    const winning = JSON.stringify(draft('b'));
    db.prepare('UPDATE seats SET draft=? WHERE id=?').run(winning, id);
    db.prepare('UPDATE projects SET data=? WHERE seat=? AND week=1').run(winning, id);
    return batch(stmts);
  };
  await call('save', code, { ...draft('late'), revision: a.revision }, 409);
  const b = await call('load', code);
  assert.equal(b.draft.title, 'b');
  assert.equal(b.history[0].title, 'b');
});

test('coach generates one question with two actionable choices in the same call and remembers short answers privately', async (t) => {
  const { start, call, ask, seats, inputs } = await fixture(t);
  const [a, b] = seats.map((s) => s.code);
  await start(1);
  const coach = { coach: true };
  const guided = await ask(a, 'brainstorm', coach);
  assert.equal(guided.code, null);
  assert(guided.question.endsWith('?'));
  assert.equal(guided.ideas.length, 2);
  assert.equal(inputs.length, 1);
  assert.equal(globalThis.fetch.mock.callCount(), 3);
  const again = await call('load', a);
  assert.equal(again.draft, null);
  assert.equal(again.turns.length, 1);
  assert(again.turns[0].reply.includes('② ' + guided.ideas[1]));
  assert.equal((await call('load', b)).turns.length, 0);
  const edit = await ask(a, 'edit', coach);
  assert.equal(edit.code, '<p>edited</p>');
  assert.deepEqual(inputs.at(-1).recent, again.turns);
  assert.equal(inputs.length, 2);
  await call('preference', a, { enabled: false });
  await ask(a, 'anonymous', coach);
  assert.equal(inputs.at(-1).recent, undefined);
  assert.equal((await call('load', a)).turns.length, 2);
  await call('forget', a);
  assert.deepEqual((await call('load', a)).turns, []);
});
test('coach uses the same safety checks for follow-ups and supports ending a conversation', async (t) => {
  const { start, call, ask, seats } = await fixture(t);
  await start(1);
  const key = seats[0].code;
  const coach = { coach: true };
  for (const example of ['unsafe-choice', 'blocked-question', 'private-choice'])
    await ask(key, example, coach, 400);
  await ask(key, 'one-choice', coach, 502);
  assert.deepEqual((await call('load', key)).turns, []);
  assert.deepEqual(await ask(key, 'finish', coach), { reply: 'reply finish', code: null });
  assert.equal((await call('load', key)).turns[0].reply, 'reply finish');
});

async function deviceFixture(t) {
  const data = await fixture(t);
  const { env, db } = data;
  const id = token(),
    practice = token();
  db.prepare('INSERT INTO seats(id,hash,expires,updated) VALUES(?,?,?,?)').run(
    id,
    digest(practice),
    now() + 86400000,
    now(),
  );
  db.prepare('INSERT INTO practice(seat,week,ends) VALUES(?,1,0)').run(id);
  async function post(path, data, credential, status = 200) {
    const body = JSON.stringify(data);
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': String(Buffer.byteLength(body)),
      Origin: 'https://www.swmirae.ai.kr',
    };
    if (credential) headers.Authorization = 'Device ' + credential;
    const r = await worker.fetch(
      new Request('https://test/api/' + path, { method: 'POST', headers, body }),
      env,
    );
    if (status === 'denied') assert(r.status >= 400 && r.status < 500, path);
    else assert.equal(r.status, status, path);
    return r.json();
  }
  const use = (path, key, fields = {}, status) => post(path, { lesson: 'TESTDESK', ...fields }, key, status);
  async function browser(register = true) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
      'sign',
      'verify',
    ]);
    const publicKey = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('hex');
    if (register) db.prepare('INSERT INTO practice_devices(public_key,seat) VALUES(?,?)').run(publicKey, id);
    const challenge = (status) => post('device-challenge', { publicKey }, null, status);
    const sign = async (nonce) =>
      Buffer.from(
        await crypto.subtle.sign(
          { name: 'ECDSA', hash: 'SHA-256' },
          pair.privateKey,
          Buffer.from('swmirae-studio/practice/v1:' + nonce),
        ),
      ).toString('hex');
    const redeem = (nonce, signature, status) =>
      post('device-login', { publicKey, nonce, signature }, null, status);
    const login = async () => {
      const { nonce } = await challenge();
      const session = await redeem(nonce, await sign(nonce));
      assert(/^[0-9a-f]{32}$/.test(session.token) && session.token !== practice);
      return session.token;
    };
    return { publicKey, challenge, sign, redeem, login };
  }
  return { ...data, id, practice, browser, use };
}

test('practice browser must sign a fresh one-use challenge for its own registered key', async (t) => {
  const { browser, db, use } = await deviceFixture(t);
  const a = await browser(),
    other = await browser(false);
  await other.challenge(401);
  const wrong = await a.challenge();
  await a.redeem(wrong.nonce, await other.sign(wrong.nonce), 401);
  const expired = await a.challenge();
  db.prepare('UPDATE practice_sessions SET expires=0 WHERE nonce=?').run(expired.nonce);
  await a.redeem(expired.nonce, await a.sign(expired.nonce), 401);
  const { nonce } = await a.challenge();
  const signature = await a.sign(nonce);
  const active = await a.redeem(nonce, signature);
  await a.redeem(nonce, signature, 401);
  const row = db.prepare('SELECT hash,expires FROM practice_sessions WHERE nonce=?').get(nonce);
  assert(row.hash && row.hash !== active.token && row.expires > now());
  assert((await use('load', active.token)).practice);
  db.prepare('UPDATE practice_sessions SET expires=0 WHERE nonce=?').run(nonce);
  await use('load', active.token, {}, 401);
  await use('ai', active.token, { prompt: 'expired', code: '<main></main>' }, 401);
  assert.equal(globalThis.fetch.mock.callCount(), 0);
});

test('browser sessions never grant class management, student access or publication, and revoke per browser', async (t) => {
  const { browser, use, call, db, seats, admin, start, practice, inputs, id } = await deviceFixture(t);
  const lesson = await start(4);
  const a = await browser(),
    b = await browser();
  const first = await a.login();
  const own = await use('load', first);
  assert(own.practice && own.ai);
  await use('save', first, draft('mine'));
  const second = await a.login(),
    independent = await b.login();
  assert.deepEqual((await use('load', second)).draft, draft('mine'));
  await use('load', first, { lesson: lesson.lesson }, 'denied');
  await use('desk', first, {}, 'denied');
  await use('stop', first, { ends: lesson.ends }, 'denied');
  await use('submit', first, draft('private'), 'denied');
  await call('load', first, { lesson: 'TESTDESK' }, 401);
  await use('load', practice, {}, 'denied');
  await use('load', seats[0].code, {}, 'denied');
  assert.equal(globalThis.fetch.mock.callCount(), 0);
  const request = { chat: true, memory: true, prompt: 'test', code: '<main></main>' };
  await use('ai', first, request);
  assert.equal(inputs.length, 1);
  await use('device-unlink', second);
  await a.challenge(401);
  for (const key of [first, second]) {
    await use('load', key, {}, 401);
    await use('ai', key, request, 401);
    await use('save', key, draft('late'), 401);
  }
  assert.equal(inputs.length, 1);
  assert.deepEqual((await use('load', independent)).draft, draft('mine'));
  assert.deepEqual((await call('load', practice, { lesson: 'TESTDESK' })).draft, draft('mine'));
  const student = await call('load', seats[0].code);
  assert.equal(student.week, 4);
  assert.equal(student.draft, null);
  assert.deepEqual(student.turns, []);
  assert.equal((await call('desk', admin)).session.ends, lesson.ends);
  db.prepare('UPDATE seats SET expires=0 WHERE id=?').run(id);
  await use('load', independent, {}, 401);
  await use('ai', independent, request, 401);
  assert.equal(inputs.length, 1);
});

test('a browser session cannot extend the current practice window', async (t) => {
  const { browser, db, id, use } = await deviceFixture(t);
  const limit = Date.now() + 300000;
  db.prepare('UPDATE practice SET ends=? WHERE seat=?').run(limit, id);
  const client = await browser();
  const credential = await client.login();
  const row = db.prepare('SELECT expires FROM practice_sessions WHERE hash=?').get(digest(credential));
  assert.equal(row.expires, limit);
  assert.equal((await use('load', credential)).ends, limit);
});
