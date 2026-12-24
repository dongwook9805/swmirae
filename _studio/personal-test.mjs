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
  // D1 reports every changed row, including the ones a trigger or a cascade removed.
  const total = db.prepare('SELECT total_changes() AS n');
  const write = (stmt, args) => {
    const before = total.get().n;
    stmt.run(...args);
    return { meta: { changes: total.get().n - before } };
  };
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
            run: () => (/^SELECT/.test(sql) ? { results: stmt.all(...args) } : write(stmt, args)),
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
  const inputs = [],
    engines = [],
    guided = [],
    instructions = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    if (url.endsWith('moderations'))
      return Response.json({ results: [{ flagged: body.input.includes('blocked-output') }] });
    const input = JSON.parse(body.input);
    inputs.push(input);
    engines.push([body.model, body.reasoning.effort, body.max_output_tokens]);
    const reply = input.prompt === 'filter' ? 'blocked-output' : 'reply ' + input.prompt.slice(0, 99);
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
    if (body.text?.format?.name === 'studio_guide') {
      instructions.push(body.instructions);
      const answer = {
        ...{
          reply,
          code: null,
          edits: [],
          question: '다음엔 뭘 할까?',
          ideas: ['하나 해 볼래', '둘 해 볼래'],
        },
        ...{ done: [], memo: '', cards: [], topic: '', features: [], tasks: [] },
        ...guided.shift(),
      };
      return Response.json({
        status: 'completed',
        output: [{ content: [{ type: 'output_text', text: JSON.stringify(answer) }] }],
      });
    }
    return Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: JSON.stringify({ reply, code, ...suggestion }) }] }],
    });
  });
  const ask = (key, prompt, data = {}, status = 200) =>
    call('ai', key, { chat: true, memory: true, prompt, code: '<main></main>', ...data }, status);
  // Each queued object is what the AI answers to the next guided request.
  const talk = (key, answer = {}, data = {}, status = 200) => {
    guided.push(...[answer].flat());
    return ask(key, '학생의 말', { guide: true, coach: true, ...data }, status);
  };
  return { admin, db, seats, inputs, engines, instructions, guided, start, call, ask, talk, env };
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
test('automatic weeks move one stage per class day in Korea and expired history gets purged', async (t) => {
  const { admin, db, seats, start, call, ask, talk } = await fixture(t);
  const [a, b] = seats;
  await start(0);
  await call('save', a.code, draft('test'));
  await call('save', b.code, draft('keep'));
  await ask(a.code, 'test');
  await ask(b.code, 'keep');
  for (const { code } of [a, b]) await talk(code, topic);
  db.prepare('UPDATE projects SET first_saved=first_saved-? WHERE seat=?').run(86400000, a.id);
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
  for (const table of ['projects', 'turns', 'work_plan']) {
    assert.deepEqual(
      db
        .prepare('SELECT DISTINCT seat FROM ' + table)
        .all()
        .map((x) => x.seat),
      [b.id],
    );
  }
  await call('remove', admin, { id: b.id });
  for (const table of ['projects', 'turns', 'work_plan'])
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

test('every class and the private test seat use one fixed model with room and time for a whole game', async (t) => {
  const { use, browser, engines, call, admin, start, seats, ask, db } = await deviceFixture(t);
  const fixed = ['gpt-6.2-sol', 'medium', 32000];
  const expensive = { model: 'astra', effort: 'xhigh' };
  // Screens cached from before still send a choice. It is ignored rather than refused.
  const info = await call('start', admin, { ai: true, verified: true, ...expensive });
  assert.deepEqual(Object.keys(info).sort(), ['ai', 'ends', 'lesson', 'week']);
  assert.deepEqual(Object.keys((await call('desk', admin)).session).sort(), ['ai', 'ends', 'week']);
  await start(1);
  await ask(seats[0].code, 'student', expensive);
  assert.deepEqual(engines.at(-1), fixed);
  const key = await (await browser()).login();
  await use('load', key);
  const timeout = t.mock.method(AbortSignal, 'timeout');
  await use('ai', key, { prompt: 'try', code: '<main></main>', ...expensive });
  assert.deepEqual(engines.at(-1), fixed);
  // Input check, generation, output check.
  const limits = timeout.mock.calls.map((c) => c.arguments[0]);
  assert.deepEqual([limits.length, limits[0], limits[2]], [3, 45000, 45000]);
  // The generation limit is what remains of one shared deadline, so allow the moment already spent.
  assert(limits[1] <= 240000 && limits[1] > 235000);
  assert.equal(db.prepare('SELECT count(*) AS n FROM generations').get().n, 0);
});

test('a new lesson clears locks left by students, never the one held by the private test seat', async (t) => {
  const { db, seats, start, ask } = await fixture(t);
  const key = seats[0].code;
  await start(2);
  const practice = token();
  db.prepare('INSERT INTO seats(id,hash,expires,updated) VALUES(?,?,?,0)').run(
    practice,
    practice,
    now() + 1e6,
  );
  db.prepare('INSERT INTO practice(seat,week) VALUES(?,1)').run(practice);
  for (const seat of [seats[0].id, practice])
    db.prepare('INSERT INTO generations VALUES(?,?,?)').run(seat, 'left', now() + 300000);
  await ask(key, 'locked', {}, 409);
  await start(3);
  await ask(key, 'new lesson');
  assert.deepEqual(
    db
      .prepare('SELECT seat FROM generations')
      .all()
      .map((r) => r.seat),
    [practice],
  );
});

test('works may use scripts and grow to a whole game, within the size the database and AI accept', async (t) => {
  const { call, start, seats, ask, inputs } = await fixture(t);
  const { code: key } = seats[0];
  await start(1);
  const game =
    '<canvas id="c"></canvas><button onclick="go()">시작</button><svg xmlns="http://www.w3.org/2000/svg"></svg><script>const hero = { 이름: \'토끼\' }; // 왼쪽으로 10칸\nconst step = 0.0166666667; function go() {}</script>';
  const padded = (size) => game + '<!--' + 'x'.repeat(size - Buffer.byteLength(game) - 7) + '-->';
  const work = await call('load', key);
  const saved = await call('save', key, { ...manualSave(work, 'game'), code: padded(60000) });
  assert(saved.published);
  assert.equal((await call('view/' + work.workId)).code, padded(60000));
  await call('save', key, { title: 'big', code: padded(60001) }, 400);
  await ask(key, 'play', { code: padded(40000) });
  assert.equal(inputs.at(-1).code, padded(40000));
  await ask(key, 'play', { code: padded(40001) }, 400);
  await ask(key, '가'.repeat(1000));
  await ask(key, '가'.repeat(1001), {}, 400);
});

test('privacy checks stay fast on the longest work, whatever it is made of', async (t) => {
  const { call, start, seats } = await fixture(t);
  await start(1);
  const work = await call('load', seats[0].code);
  let revision = null;
  for (const [i, unit] of [
    'x',
    '가',
    '0',
    '\n',
    ' ',
    '@',
    '<',
    'a.',
    '전 ',
    '구 ',
    '이름',
    '"@a.',
  ].entries()) {
    const code = '<p>' + unit.repeat(Math.floor(59900 / Buffer.byteLength(unit))) + '</p>';
    const began = performance.now();
    const status = unit === '"@a.' ? undefined : 200;
    const saved = await call(
      'save',
      seats[0].code,
      { workId: work.workId, revision, title: 't' + i, code },
      status,
    );
    revision = saved.revision ?? revision;
    assert(performance.now() - began < 400, 'slow on ' + JSON.stringify(unit));
  }
});

test('everyday answers are not mistaken for personal information, and personal information still is', async (t) => {
  const { start, seats, ask, inputs } = await fixture(t);
  const { code: key } = seats[0];
  await start(1);
  for (const prompt of [
    '고양이예요',
    '나는 공룡이야',
    '장난감이에요',
    '우리 집 강아지',
    '나는 초등학교 5학년이야',
    '주인공 이름: 토끼',
    '왼쪽으로 10칸 움직여 줘',
    '점수는 10 100 1000 이렇게 올라가',
  ])
    await ask(key, prompt);
  const sent = inputs.length;
  for (const prompt of [
    '저는 김가상입니다',
    '나는 박가상이야',
    '가상초등학교 다녀',
    '우리 집 주소는',
    '가상구 예시로 123',
    '0 1 0 1 2 3 4 5 6 7 8',
    '5학년 3반',
  ])
    await ask(key, prompt, {}, 400);
  for (const code of ['<p>010-1234-5678</p>', '<p>me@example.com</p>', '<p>이름: 김가상</p>'])
    await ask(key, 'look', { code }, 400);
  assert.equal(inputs.length, sent);
});

test('a playful fight is allowed while every other moderation category stops the request', async (t) => {
  const { start, seats, ask, inputs } = await fixture(t);
  const { code: key } = seats[0];
  await start(1);
  const reply = globalThis.fetch;
  let categories;
  t.mock.method(globalThis, 'fetch', async (url, options) =>
    url.endsWith('moderations')
      ? Response.json({ results: [{ flagged: true, categories }] })
      : reply(url, options),
  );
  categories = { violence: true, 'violence/graphic': false, sexual: false };
  await ask(key, 'space battle');
  assert.equal(inputs.length, 1);
  for (categories of [
    { violence: true, 'violence/graphic': true },
    { violence: false, sexual: true },
    { violence: false },
    undefined,
  ])
    await ask(key, 'space battle', {}, 400);
  assert.equal(inputs.length, 1);
});

test('a slow answer is reported as such, and the seat stays reserved for as long as it may take', async (t) => {
  const { use, browser, db } = await deviceFixture(t);
  const key = await (await browser()).login();
  await use('load', key);
  let reserved;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('moderations')) return Response.json({ results: [{ flagged: false }] });
    reserved = db.prepare('SELECT until_ms FROM generations').get().until_ms - now();
    throw new DOMException('timed out', 'TimeoutError');
  });
  const request = { prompt: 'try', code: '<main></main>' };
  assert.match((await use('ai', key, request, 504)).error, /늦어져서/);
  // Input check, generation and output check can each use their full time.
  assert(reserved > 45000 + 240000 + 45000);
  assert.equal(db.prepare('SELECT count(*) AS n FROM generations').get().n, 0);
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

test('browser sessions cannot manage classes or access or publish student works, and revoke per browser', async (t) => {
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

test('a library keeps legacy work, public URL and history and reopens the selected work', async (t) => {
  const { db, seats, call, start } = await fixture(t);
  const { id, code } = seats[0];
  const legacy = draft('legacy'),
    shown = draft('exhibited'),
    stamp = now() - 86400000;
  // Simulate a seat that existed before library support, without any new metadata.
  db.prepare('UPDATE seats SET draft=?,published=?,published_at=?,updated=? WHERE id=?').run(
    JSON.stringify(legacy),
    JSON.stringify(shown),
    stamp,
    stamp,
    id,
  );
  db.prepare('INSERT INTO projects(seat,week,data,first_saved,updated) VALUES(?,1,?,?,?)').run(
    id,
    JSON.stringify(legacy),
    stamp,
    stamp,
  );
  db.prepare('INSERT INTO turns(seat,week,prompt,reply) VALUES(?,1,?,?)').run(id, 'before', 'reply');
  await start(2);
  const first = await call('load', code, { library: true });
  assert.equal(first.workId, id);
  assert.deepEqual(first.draft, legacy);
  assert.equal(first.works.length, 1);
  assert.equal(first.works[0].visible, true);
  assert.equal(first.works[0].hasDraft, true);
  assert.equal(first.works[0].title, legacy.title);
  const create = { requestId: token(), title: '책장' };
  const second = await call('new-work', code, create);
  assert.match(second.workId, /^[a-f0-9]{32}$/);
  assert.notEqual(second.workId, id);
  assert.notEqual(second.workId, create.requestId);
  assert.equal(second.title, create.title);
  assert.equal(second.draft, null);
  assert.equal(second.revision, null);
  assert.equal(second.completed, false);
  assert.equal(second.visible, false);
  assert.equal(second.pending, false);
  assert.deepEqual(second.history, []);
  assert.deepEqual(second.turns, []);
  assert.deepEqual(
    second.works.map((w) => w.id),
    [second.workId, id],
  );
  assert.equal(second.works[0].hasDraft, false);
  await call('save', code, { workId: second.workId, ...draft('edited') });
  const retry = await call('new-work', code, create);
  assert.equal(retry.workId, second.workId);
  assert.deepEqual(retry.draft, draft('edited'));
  assert.equal(retry.works.length, 2);
  await start(3);
  const latest = await call('load', code, { library: true });
  assert.equal(latest.workId, second.workId);
  assert.deepEqual(latest.draft, retry.draft);
  assert.equal(latest.week, 3);
  const oldTab = await call('load', code);
  assert.deepEqual(oldTab.draft, legacy);
  assert.deepEqual(oldTab.history, first.history);
  assert.equal(oldTab.turns[0].prompt, 'before');
  const oldEdit = await call('save', code, { ...draft('old-tab'), revision: first.revision });
  const resumed = await call('load', code, { workId: id });
  assert.equal(resumed.revision, oldEdit.revision);
  assert.deepEqual(
    resumed.history.map((x) => x.week),
    [1, 3],
  );
  assert.deepEqual((await call('load', code, { library: true })).draft, draft('old-tab'));
  assert.deepEqual((await call('load', code, { workId: second.workId })).draft, retry.draft);
  assert.equal((await call('load', code, { library: true })).workId, second.workId);
  assert.deepEqual(await call('view/' + id), shown);
});

test('title-only edits do not create weekly versions or replace a draft saved by another tab', async (t) => {
  const { seats, call, start } = await fixture(t);
  const { id, code } = seats[0];
  await start(1);
  const blank = await call('new-work', code, { requestId: token() });
  assert.equal(blank.title, '새 작품');
  for (const workId of [id, blank.workId]) {
    const rename = {
      workId,
      title: '제목만 저장',
      code: '',
      previousTitle: '새 작품',
      emptyTitle: true,
      revision: null,
      expectedWeek: 1,
    };
    await call('save', code, { ...rename, title: '가상초등학교' }, 400);
    const saved = await call('save', code, rename);
    assert(saved.ok && saved.emptyTitle && Number.isSafeInteger(saved.updated));
    assert.equal(saved.title, rename.title);
    assert.equal(saved.revision, null);
    assert.equal(saved.week, 1);
    await call('save', code, { ...rename, title: '다른 탭' }, 409);
    const reloaded = await call('load', code, { workId });
    assert.equal(reloaded.title, rename.title);
    assert.equal(reloaded.draft, null);
    assert.equal(reloaded.revision, null);
    assert.deepEqual(reloaded.history, []);
    const card = reloaded.works.find((work) => work.id === workId);
    assert.equal(card.title, rename.title);
    assert.equal(card.updated, saved.updated);
    assert.equal(card.hasDraft, false);
    for (const op of ['save', 'submit']) {
      await call(
        op,
        code,
        { workId, ...draft('stale'), revision: null, previousTitle: rename.previousTitle },
        409,
      );
    }
    assert.equal((await call('load', code, { workId })).draft, null);
    await call('complete-work', code, { workId, completed: true }, 400);
    await call('save', code, { workId, ...draft('made'), revision: null });
    await call('save', code, { ...rename, previousTitle: rename.title, title: '새 작품' }, 409);
    assert.deepEqual((await call('load', code, { workId })).draft, draft('made'));
  }
});

test('weekly versions, completion and optimistic saves are scoped to one work', async (t) => {
  const { seats, call, start } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const { workId } = await call('new-work', code, { requestId: token() });
  const original = await call('save', code, { workId: id, ...draft('same') });
  const save = { workId, ...draft('same'), revision: null, expectedWeek: 1 };
  const saved = await call('save', code, save);
  assert.notEqual(saved.revision, original.revision);
  assert.equal((await call('save', code, save)).revision, saved.revision);
  await call('save', code, { workId, ...draft('wrong work'), revision: original.revision }, 409);
  const marked = await call('complete-work', code, { workId, completed: true });
  assert.equal(marked.works.find((w) => w.id === workId).completed, true);
  assert.equal(marked.works.find((w) => w.id === id).completed, false);
  assert.equal((await call('load', code, { workId })).completed, true);
  await call('complete-work', code, { workId, completed: false });
  await start(2);
  assert.equal((await call('load', code, { workId })).completed, false);
  const next = { workId, ...draft('next'), revision: saved.revision };
  await call('save', code, { ...next, expectedWeek: 1 }, 409);
  await call('save', code, { ...next, expectedWeek: 2 });
  for (const op of ['save', 'submit'])
    await call(op, code, { ...next, ...draft('stale'), expectedWeek: 2 }, 409);
  const current = await call('load', code, { workId });
  assert.equal(current.pending, false);
  assert.deepEqual(
    current.history.map((v) => [v.week, v.title]),
    [
      [1, 'same'],
      [2, 'next'],
    ],
  );
  const other = await call('load', code, { workId: id });
  assert.deepEqual(other.draft, draft('same'));
  assert.equal(other.history.length, 1);
  const { works } = await call('list-works', code);
  assert.equal(works.length, 2);
  assert(!JSON.stringify(works).includes('<h1>'));
  for (const work of works) {
    assert(work.hasDraft && Number.isSafeInteger(work.updated));
    assert.equal(work.visible, false);
    assert.equal(work.pending, false);
  }
});

test('a student needs a valid lesson, their seat and their own work for each library action', async (t) => {
  const { seats, call, start, ask, admin } = await fixture(t);
  const [a, b] = seats;
  const { ends } = await start(1);
  const requestId = token();
  const create = { requestId, title: '비공개 노트' };
  await call('new-work', a.code, {}, 400);
  await call('new-work', a.code, { requestId: 'bad' }, 400);
  await call('new-work', a.code, { requestId, title: '가상초등학교' }, 400);
  const work = await call('new-work', a.code, create);
  const copy = await call('new-work', b.code, { requestId });
  assert.notEqual(work.workId, copy.workId);
  assert(!JSON.stringify(copy).includes(create.title));
  await call('save', a.code, { workId: work.workId, ...draft('hidden') });
  await call('complete-work', a.code, { workId: work.workId, completed: 'false' }, 400);
  for (const workId of [work.workId, a.id]) {
    for (const op of ['load', 'save', 'submit', 'forget', 'complete-work'])
      await call(op, b.code, { workId, ...draft('cross-seat'), completed: true }, 404);
    await ask(b.code, 'wrong', { workId }, 404);
  }
  assert.equal(globalThis.fetch.mock.callCount(), 0);
  const own = await call('load', a.code, { workId: work.workId });
  assert.deepEqual(own.draft, draft('hidden'));
  assert.equal(own.completed, false);
  assert.equal(own.pending, false);
  assert.equal((await call('load', b.code, { library: true })).workId, copy.workId);
  await call('stop', admin, { ends });
  for (const op of ['list-works', 'new-work', 'complete-work', 'load'])
    await call(op, a.code, { workId: work.workId, requestId: token(), completed: true }, 401);
  await start(2);
  assert.equal((await call('list-works', a.code)).works.length, 2);
  assert.equal((await call('load', a.code, { workId: work.workId })).completed, false);
});

test('each work remembers at most 40 pairs, shares the seat opt-out and forgets only its own chat', async (t) => {
  const { seats, call, start, ask, inputs } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const a = { workId: id };
  const b = { workId: (await call('new-work', code, { requestId: token() })).workId };
  const c = { workId: (await call('new-work', code, { requestId: token() })).workId };
  await ask(code, 'old-project', a);
  const prompts = [];
  for (let i = 0; i < 42; i++) {
    if (i === 41) await ask(code, 'another', c);
    await ask(code, 'item-' + i, b);
    assert.deepEqual(
      inputs.at(-1).recent.map((r) => r.prompt),
      prompts.slice(-3),
    );
    prompts.push('item-' + i);
  }
  const chat = async (work) => (await call('load', code, work)).turns.map((r) => r.prompt);
  assert.deepEqual(await chat(b), prompts.slice(-40));
  assert.deepEqual(await chat(a), ['old-project']);
  assert.deepEqual(await chat(c), ['another']);
  await call('preference', code, { ...a, enabled: false });
  assert.equal((await call('load', code, b)).memory, false);
  await ask(code, 'private', b);
  assert.equal(inputs.at(-1).recent, undefined);
  assert.deepEqual(await chat(b), prompts.slice(-40));
  await call('preference', code, { ...b, enabled: true });
  await call('forget', code, b);
  assert.deepEqual(await chat(b), []);
  await ask(code, 'again', b);
  assert.deepEqual(inputs.at(-1).recent, []);
  assert.deepEqual(await chat(a), ['old-project']);
  assert.deepEqual(await chat(c), ['another']);
  await call('forget', code, {}, 409);
  assert.deepEqual(await chat(a), ['old-project']);
  await call('forget', code, a);
  assert.deepEqual(await chat(a), []);
  assert.deepEqual(await chat(b), ['again']);
});

test('one AI request per seat even when another work opens before the reply', async (t) => {
  const { seats, call, start, ask } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const { workId } = await call('new-work', code, { requestId: token() });
  const respond = globalThis.fetch;
  const began = Promise.withResolvers();
  const finish = Promise.withResolvers();
  let first = true;
  globalThis.fetch = async (...args) => {
    if (first) {
      first = false;
      began.resolve();
      await finish.promise;
    }
    return respond(...args);
  };
  try {
    const pending = ask(code, 'first', { workId });
    await Promise.race([pending, began.promise]);
    await call('load', code, { workId: id });
    await ask(code, 'parallel', { workId: id }, 409);
    await call('forget', code, { workId: id });
    finish.resolve();
    await pending;
    assert.deepEqual((await call('load', code, { workId: id })).turns, []);
    assert.equal((await call('load', code, { workId })).turns[0].prompt, 'first');
  } finally {
    finish.resolve();
    globalThis.fetch = respond;
  }
});

test('teacher review, visibility and public links are independent, then removed together with the seat', async (t) => {
  const { admin, seats, call, start, ask } = await fixture(t);
  const { id, code } = seats[0];
  await start(1);
  const { workId } = await call('new-work', code, { requestId: token() });
  const desk = async () => (await call('desk', admin)).rows.find((row) => row.id === id);
  await call('submit', code, { workId: id, ...draft('original') });
  await call('save', code, { workId, ...draft('private-draft') });
  await ask(code, 'private-prompt', { workId });
  assert.deepEqual((await desk()).extra, []);
  await call('submit', code, { workId, ...draft('first-copy') });
  const first = (await desk()).extra[0];
  assert.equal(first.id, workId);
  const approved = { id, workId, consent: true };
  await call('publish', admin, { id, workId, version: first.version }, 400);
  await call('submit', code, { workId, ...draft('submitted') });
  await call('publish', admin, { ...approved, version: first.version }, 409);
  await call('save', code, { workId, ...draft('private-update') });
  const row = await desk();
  assert(!JSON.stringify(row).includes('private-'));
  assert.equal(row.extra.length, 1);
  assert.deepEqual(JSON.parse(row.pending), draft('original'));
  assert.deepEqual(JSON.parse(row.extra[0].pending), draft('submitted'));
  assert.equal(row.extra[0].liveTitle, null);
  const version = row.extra[0].version;
  await call('publish', admin, { ...approved, id: seats[1].id, version }, 404);
  await call('publish', admin, { ...approved, version: row.version }, 409);
  await call('publish', code, { ...approved, version }, 401);
  await call('view/' + workId, null, {}, 404);
  await call('publish', admin, { ...approved, version });
  await call('hide', admin, { id: seats[1].id, workId }, 404);
  await call('remove', admin, { id, workId }, 400);
  assert.equal((await desk()).extra[0].liveTitle, 'submitted');
  await call('publish', admin, { ...approved, workId: id, version: row.version });
  assert.deepEqual(await call('view/' + workId), draft('submitted'));
  assert.deepEqual(await call('view/' + id), draft('original'));
  const { items } = await call('gallery');
  assert.deepEqual(items.map((x) => x.id).sort(), [id, workId].sort());
  assert.deepEqual(Object.keys(items.find((item) => item.id === workId)).sort(), ['id', 'title']);
  const library = await call('list-works', code);
  assert(library.works.every((work) => work.visible && !work.pending));
  await call('hide', admin, { id, workId });
  await call('view/' + workId, null, {}, 404);
  assert.deepEqual(await call('view/' + id), draft('original'));
  assert.deepEqual((await desk()).extra, []);
  await call('submit', code, { workId, ...draft('second-copy') });
  await call('publish', admin, { ...approved, version: (await desk()).extra[0].version });
  await call('hide', admin, { id });
  assert.deepEqual(await call('view/' + workId), draft('second-copy'));
  await call('remove', admin, { id });
  await call('view/' + workId, null, {}, 404);
  await call('list-works', code, {}, 401);
  assert.deepEqual((await call('gallery')).items, []);
  assert.equal((await call('list-works', seats[1].code)).works.length, 1);
});

test('registered practice browsers share a private library without access to student projects', async (t) => {
  const { browser, use, practice, seats, admin, call, start } = await deviceFixture(t);
  const student = seats[0].code;
  const active = await start(4);
  const other = await call('new-work', student, { requestId: token() });
  const key = await (await browser()).login();
  const original = await use('load', key, { library: true });
  const work = await use('new-work', key, { requestId: token() });
  const { workId } = work;
  assert(work.practice && work.ends === original.ends);
  const data = { workId, ...draft('private-practice') };
  await use('save', key, data);
  await use('complete-work', key, { workId, completed: true });
  const reopened = await call('load', practice, { lesson: 'TESTDESK', library: true });
  assert.deepEqual(reopened.draft, draft('private-practice'));
  assert.equal(reopened.completed, true);
  assert.equal((await use('list-works', key)).works.length, 2);
  await use('submit', key, data, 'denied');
  await call('submit', practice, { ...data, lesson: 'TESTDESK' }, 403);
  await use('load', key, { workId: other.workId }, 404);
  await call('load', student, { workId }, 404);
  await use('new-work', key, { requestId: token(), lesson: active.lesson }, 'denied');
  assert(!JSON.stringify(await call('desk', admin)).includes('private-practice'));
  assert.deepEqual((await call('gallery')).items, []);
  await use('device-unlink', key);
  for (const path of ['list-works', 'new-work', 'complete-work'])
    await use(path, key, { workId, requestId: token(), completed: false }, 401);
  assert.equal((await call('desk', admin)).session.ends, active.ends);
});

test('expiring a seat clears extra history, retaining the public work until the teacher removes that seat', async (t) => {
  const { db, env, call, start, seats, admin, ask } = await fixture(t);
  await start(1);
  const [a, b] = seats;
  const projects = [];
  for (const { code } of [a, b]) {
    const { workId } = await call('new-work', code, { requestId: token() });
    projects.push(workId);
    await call('submit', code, { workId, ...draft('shared') });
    await ask(code, 'private', { workId });
  }
  const row = (await call('desk', admin)).rows.find((r) => r.id === a.id);
  await call('publish', admin, {
    id: a.id,
    workId: projects[0],
    consent: true,
    version: row.extra[0].version,
  });
  db.prepare('UPDATE seats SET expires=0 WHERE id=?').run(a.id);
  await worker.scheduled({}, env);
  await call('list-works', a.code, {}, 401);
  assert.deepEqual(await call('view/' + projects[0]), draft('shared'));
  for (const table of ['extra_turns', 'extra_weeks']) {
    const rows = db.prepare('SELECT work FROM ' + table).all();
    assert.deepEqual(
      rows.map((r) => r.work),
      [projects[1]],
    );
  }
  for (const { id } of [a, b]) await call('remove', admin, { id });
  for (const table of ['extra_turns', 'extra_weeks', 'extra_works', 'work_state'])
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n, 0);
  await call('view/' + projects[0], null, {}, 404);
});

test('teacher pages by seat, distinguishes matching titles, and hides only the requested version', async (t) => {
  const { admin, seats, start, call } = await fixture(t);
  await start(1);
  const { code, id } = seats[0];
  const created = [];
  for (let i = 0; i < 11; i++) {
    const { workId } = await call('new-work', code, { requestId: token() });
    created.push(workId);
    await call('submit', code, { workId, title: '같은 제목', code: '<p>' + i + '</p>' });
  }
  await call('submit', seats[1].code, draft('other'));
  const desk = await call('desk', admin);
  assert.equal(desk.rows.find((r) => r.id === seats[1].id).pending, JSON.stringify(draft('other')));
  const row = desk.rows.find((r) => r.id === id);
  assert.equal(row.extraPending, 11);
  assert.equal(row.extra.length, 2);
  const first = await call('desk', admin, { reviewSeat: id, reviewBefore: row.extraNext });
  assert.equal(first.rows.length, 1);
  assert.equal(first.rows[0].extra.length, 6);
  const last = (await call('desk', admin, { reviewSeat: id, reviewBefore: first.rows[0].extraNext })).rows[0];
  assert.equal(last.extraNext, null);
  assert.deepEqual(
    [...row.extra, ...first.rows[0].extra, ...last.extra].map((w) => w.id),
    created.reverse(),
  );
  for (const { id: workId, version } of row.extra)
    await call('publish', admin, { id, workId, version, consent: true });
  await call('hide', admin, { id, workId: created[0] });
  const page = (await call('desk', admin, { reviewSeat: id })).rows[0];
  assert.equal(page.extraVisible, 1);
  assert.equal(page.extraPending, 9);
  assert.equal((await call('view/' + created[1])).code, '<p>9</p>');
  await call('view/' + created[0], null, {}, 404);
  await call('desk', code, { reviewSeat: id }, 401);
});

function manualSave({ workId, revision, shareVersion }, title) {
  return { workId, revision, shareVersion, publish: true, ...draft(title) };
}

test('manual save publishes only the selected snapshot and updates one stable URL per work', async (t) => {
  const { call, start, seats, ask, admin } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  await call('save', code, draft('legacy-private'));
  await ask(code, 'personal-chat');
  const first = await call('load', code, { library: true });
  const extra = await call('new-work', code, { requestId: token() });
  assert.deepEqual(await call('gallery'), { items: [], instructors: [] });
  for (const work of [first, extra]) {
    const { workId } = work;
    assert.equal(work.shareVersion, '0');
    assert.equal(work.blocked, false);
    assert.equal(work.visible, false);
    const publicSave = manualSave(work, 'initial');
    const shared = await call('save', code, publicSave);
    assert(shared.published && typeof shared.shareVersion === 'string');
    const page = 'view/' + workId;
    assert.deepEqual(await call(page), draft('initial'));
    const loaded = await call('load', code, { workId });
    assert.equal(loaded.shareVersion, shared.shareVersion);
    assert(loaded.visible && !loaded.blocked && !loaded.pending);
    assert.deepEqual(loaded.draft, draft('initial'));
    const copy = await call('save', code, manualSave(loaded, 'initial'));
    assert.equal(copy.shareVersion, shared.shareVersion);
    const updated = await call('save', code, manualSave(loaded, 'revised'));
    assert.equal(updated.shareVersion, shared.shareVersion);
    assert.deepEqual(await call(page), draft('revised'));
    await call('save', code, manualSave(loaded, 'stale-draft'), 409);
    await call('save', code, { workId, revision: updated.revision, ...draft('private-update') });
    assert.deepEqual(await call(page), draft('revised'));
    const owner = await call('load', code, { workId });
    assert.deepEqual(owner.draft, draft('private-update'));
    assert.equal(owner.history[0].title, 'private-update');
    const { works } = await call('list-works', code);
    const card = works.find((row) => row.id === workId);
    assert(card.visible && !card.blocked && !card.pending);
    assert.equal(card.shareVersion, shared.shareVersion);
  }
  await call('save', code, draft('old-client'));
  assert.deepEqual(await call('view/' + id), draft('revised'));
  const { items, instructors } = await call('gallery');
  assert.deepEqual(instructors, []);
  assert.deepEqual(items.map((row) => row.id).sort(), [id, extra.workId].sort());
  for (const row of items) assert.deepEqual(row, { id: row.id, title: 'revised' });
  const desk = JSON.stringify(await call('desk', admin));
  assert(!desk.includes('private-update') && !desk.includes('personal-chat') && !desk.includes('old-client'));
});

test('direct publication needs explicit current credentials and stops when class closes', async (t) => {
  const { call, start, seats, admin } = await fixture(t);
  const [a, b] = seats;
  const { ends } = await start(1);
  const work = await call('new-work', a.code, { requestId: token() });
  const { workId } = work;
  const save = manualSave(work, 'owner');
  for (const field of ['workId', 'revision', 'shareVersion'])
    await call('save', a.code, { ...save, [field]: undefined }, 400);
  await call('save', a.code, { ...save, shareVersion: 0 }, 400);
  await call('save', b.code, save, 404);
  await call('save', a.code, { ...save, lesson: undefined }, 401);
  await call('view/' + workId, null, {}, 404);
  assert.equal((await call('load', a.code, { workId })).draft, null);
  await call('save', a.code, {
    workId,
    code: '',
    emptyTitle: true,
    revision: null,
    title: 'note',
    previousTitle: work.title,
  });
  assert.deepEqual((await call('gallery')).items, []);
  const shared = await call('save', a.code, save);
  const withdraw = { workId, shareVersion: shared.shareVersion };
  await call('withdraw', a.code, { workId }, 400);
  await call('withdraw', b.code, withdraw, 404);
  await call('stop', admin, { ends });
  await call('withdraw', a.code, withdraw, 401);
  await call('save', a.code, manualSave({ workId, ...shared }, 'too late'), 401);
  assert.deepEqual(await call('view/' + workId), draft('owner'));
  await start(2);
  const reopened = await call('load', a.code, { workId });
  assert.equal(reopened.shareVersion, shared.shareVersion);
  assert.deepEqual(reopened.draft, draft('owner'));
});

test('withdrawal invalidates older tabs, allows republishing and never restores a stale pending copy', async (t) => {
  const { call, start, seats, admin } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const extra = await call('new-work', code, { requestId: token() });
  for (const workId of [id, extra.workId]) {
    const load = () => call('load', code, { workId });
    await call('submit', code, { workId, ...draft('pending') });
    const row = (await call('desk', admin)).rows.find((r) => r.id === id);
    const { version } = workId === id ? row : row.extra.find((w) => w.id === workId);
    const submitted = await load();
    assert(submitted.pending);
    const live = await call('save', code, manualSave(submitted, 'current'));
    assert.equal((await load()).pending, false);
    await call('publish', admin, { id, workId, version, consent: true }, 409);
    const before = { workId, shareVersion: live.shareVersion };
    const removed = await call('withdraw', code, before);
    assert(removed.ok);
    const card = removed.works.find((w) => w.id === workId);
    assert(!card.visible && !card.pending && !card.blocked);
    assert.notEqual(card.shareVersion, before.shareVersion);
    const hidden = await load();
    assert.deepEqual(hidden.draft, draft('current'));
    assert.equal(hidden.shareVersion, card.shareVersion);
    assert.equal(hidden.blocked, false);
    await call('save', code, manualSave({ workId, ...live }, 'late'), 412);
    await call('view/' + workId, null, {}, 404);
    await call('save', code, manualSave(hidden, 'restored'));
    await call('withdraw', code, before, 412);
    assert.deepEqual(await call('view/' + workId), draft('restored'));
  }
  assert.equal((await call('gallery')).items.length, 2);
});

test('a teacher takedown blocks manual publication until a reviewed version is approved', async (t) => {
  const { call, start, seats, admin } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const extra = await call('new-work', code, { requestId: token() });
  for (const workId of [id, extra.workId]) {
    const load = () => call('load', code, { workId });
    await call('save', code, manualSave(await load(), 'before'));
    const shown = await load();
    await call('hide', admin, { id, workId });
    const blocked = await load();
    assert(blocked.blocked && !blocked.visible);
    assert.notEqual(blocked.shareVersion, shown.shareVersion);
    assert.equal(blocked.works.find((work) => work.id === workId).blocked, true);
    await call('save', code, manualSave(shown, 'late'), 412);
    await call('save', code, manualSave(blocked, 'blocked'), 412);
    await call('view/' + workId, null, {}, 404);
    await call('save', code, { workId, ...draft('private') });
    assert.equal((await load()).blocked, true);
    await call('submit', code, { workId, ...draft('approved') });
    const submitted = await load();
    assert(submitted.blocked && submitted.pending);
    const row = (await call('desk', admin)).rows.find((r) => r.id === id);
    const { version } = workId === id ? row : row.extra.find((w) => w.id === workId);
    await call('publish', admin, { id, workId, version, consent: true });
    const approved = await load();
    assert(approved.visible && !approved.blocked && !approved.pending);
    assert.notEqual(approved.shareVersion, submitted.shareVersion);
    await call('save', code, manualSave(submitted, 'stale'), 412);
    assert.deepEqual(await call('view/' + workId), draft('approved'));
    await call('save', code, manualSave(approved, 'edited'));
    assert.deepEqual(await call('view/' + workId), draft('edited'));
  }
});

test('manual publication rejects risky content and personal information for students and practice accounts', async (t) => {
  const { call, start, seats, practice } = await deviceFixture(t);
  await start(1);
  for (const [key, options] of [
    [seats[0].code, {}],
    [practice, { lesson: 'TESTDESK' }],
  ]) {
    const current = await call('load', key, options);
    const visible = await call('save', key, { ...options, ...manualSave(current, 'safe') });
    const submit = { ...options, ...manualSave({ ...current, ...visible }, 'new') };
    for (const invalid of [
      { title: '가상초등학교' },
      { code: '<p>우리 집 주소</p>' },
      { code: '<a href="https://example.invalid/">링크</a>' },
      { code: '<script src="//cdn.example.invalid/a.js"></script>' },
      { code: '<img src="data:image/png;base64,AAAA">' },
      { code: '<p>가상</p><b>초등</b><b>학교</b>' },
      { code: '<style>body { background: url(https://example.invalid/image) }</style>' },
    ])
      await call('save', key, { ...submit, ...invalid }, 400);
    const restored = await call('load', key, options);
    assert.deepEqual(restored.draft, draft('safe'));
    assert.equal(restored.revision, visible.revision);
    const page = await call('view/' + current.workId);
    assert.deepEqual(page, current.practice ? { ...draft('safe'), instructor: true } : draft('safe'));
  }
  assert.equal(globalThis.fetch.mock.callCount(), 0);
});

test('practice and registered browsers maintain an instructor gallery separate from student work', async (t) => {
  const { browser, use, call, practice, seats, admin, start } = await deviceFixture(t);
  const { code } = seats[0];
  await start(2);
  const practiceRoom = { lesson: 'TESTDESK' };
  const student = await call('load', code);
  const teacher = await call('load', practice, practiceRoom);
  await call('save', code, { ...manualSave(student, 'student'), instructor: true });
  await call('save', practice, { ...practiceRoom, ...manualSave(teacher, 'instructor') });
  const device = await (await browser()).login();
  const linked = await use('load', device, { workId: teacher.workId });
  assert(linked.practice && linked.visible);
  const extra = await use('new-work', device, { requestId: token() });
  const saved = await use('save', device, manualSave(extra, 'second'));
  assert(saved.published);
  await use('save', device, manualSave(linked, 'lesson'));
  await use('save', device, manualSave(student, 'wrong'), 404);
  await call('save', code, manualSave(extra, 'wrong'), 404);
  const { items, instructors } = await call('gallery');
  assert.deepEqual(items, [{ id: student.workId, title: 'student' }]);
  assert.deepEqual(instructors.map((w) => w.id).sort(), [teacher.workId, extra.workId].sort());
  for (const { workId } of [teacher, extra]) {
    const title = workId === teacher.workId ? 'lesson' : 'second';
    assert.deepEqual(
      instructors.find((w) => w.id === workId),
      { id: workId, title },
    );
    assert.deepEqual(await call('view/' + workId), { ...draft(title), instructor: true });
  }
  assert.deepEqual(await call('view/' + student.workId), draft('student'));
  assert(!(await call('desk', admin)).rows.some((row) => row.id === teacher.workId));
  await use('withdraw', device, { workId: extra.workId, shareVersion: saved.shareVersion });
  await call('view/' + extra.workId, null, {}, 404);
  await use('device-unlink', device);
  await use('save', device, manualSave(extra, 'revoked'), 401);
  assert.deepEqual((await call('gallery')).instructors, [{ id: teacher.workId, title: 'lesson' }]);
});

test('each teacher has a private library and is credited by name when one is set', async (t) => {
  const { db, use, call, id, browser } = await deviceFixture(t);
  const other = token();
  db.prepare('INSERT INTO seats(id,hash,expires,updated) VALUES(?,?,?,?)').run(
    other,
    digest(token()),
    now() + 86400000,
    now(),
  );
  db.prepare('INSERT INTO practice(seat,week,ends) VALUES(?,1,0)').run(other);
  db.prepare('INSERT INTO practice_names VALUES(?,?)').run(other, '원장 선생님');
  const mine = await (await browser()).login();
  const linked = await browser(false);
  db.prepare('INSERT INTO practice_devices(public_key,seat) VALUES(?,?)').run(linked.publicKey, other);
  const theirs = await linked.login();
  const [a, b] = [await use('load', mine), await use('load', theirs)];
  assert.deepEqual([a.workId, a.author, b.workId, b.author], [id, undefined, other, '원장 선생님']);
  await use('load', theirs, { workId: id }, 404);
  await use('save', mine, { ...draft('wrong'), workId: other }, 404);
  await use('save', mine, manualSave(a, 'one'));
  await use('save', theirs, manualSave(b, 'two'));
  const { instructors, items } = await call('gallery');
  assert.deepEqual(items, []);
  assert.deepEqual(
    instructors.sort((x, y) => x.title.localeCompare(y.title)),
    [
      { id, title: 'one' },
      { id: other, title: 'two', author: '원장 선생님' },
    ],
  );
  assert.deepEqual(await call('view/' + id), { ...draft('one'), instructor: true });
  assert.deepEqual(await call('view/' + other), {
    ...draft('two'),
    instructor: true,
    author: '원장 선생님',
  });
  db.prepare('DELETE FROM seats WHERE id=?').run(other);
  assert.equal(db.prepare('SELECT count(*) AS n FROM practice_names').get().n, 0);
  await use('load', theirs, {}, 401);
  assert.equal((await use('load', mine)).workId, id);
});
test('a registered browser stays open for a working day, a personal code for two hours', async (t) => {
  const { browser, use, call, practice, db, id } = await deviceFixture(t);
  const hours = (ends) => Math.round((ends - now()) / 3600000);
  assert.equal(hours((await use('load', await (await browser()).login())).ends), 12);
  db.prepare('UPDATE practice SET ends=0').run();
  assert.equal(hours((await call('load', practice, { lesson: 'TESTDESK' })).ends), 2);
  // The account itself still ends when the teacher decided it does.
  db.prepare('UPDATE practice SET ends=0').run();
  db.prepare('UPDATE seats SET expires=? WHERE id=?').run(now() + 3 * 3600000, id);
  assert.equal(hours((await use('load', await (await browser()).login())).ends), 3);
});
async function accountFixture(t) {
  const fixture = await deviceFixture(t);
  const { db, env, id, admin } = fixture;
  env.ADMIN_PEPPER = 'test-pepper-'.repeat(4);
  const other = token();
  db.prepare('INSERT INTO seats(id,hash,expires,updated) VALUES(?,?,?,?)').run(
    other,
    digest(token()),
    now() + 30 * 86400000,
    now(),
  );
  db.prepare('INSERT INTO practice(seat,week,ends) VALUES(?,1,0)').run(other);
  db.prepare('INSERT INTO practice_names VALUES(?,?)').run(other, '원장 선생님');
  async function post(path, data, { key, status = 200, ip = '203.0.113.5', origin } = {}) {
    const body = JSON.stringify(data);
    const response = await worker.fetch(
      new Request('https://test/api/' + path, {
        method: 'POST',
        body,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(Buffer.byteLength(body)),
          'CF-Connecting-IP': ip,
          Origin: origin ?? 'https://www.swmirae.ai.kr',
          ...(key ? { Authorization: key } : {}),
        },
      }),
      env,
    );
    assert.equal(response.status, status, path);
    return response.json();
  }
  // The browser derives the proof from the password and the salt. Any stable function will do here.
  const proof = (password, salt) => digest(password + salt);
  const accounts = async () => (await post('accounts', {}, { key: 'Bearer ' + admin })).accounts;
  async function setAccount(seat, login, password, status = 200) {
    const salt = token();
    const { changedAt } = (await accounts()).find((account) => account.seat === seat);
    const data = { seat, id: login, changedAt, salt, proof: proof(password, salt) };
    return post('save-account', data, { key: 'Bearer ' + admin, status });
  }
  async function signIn(login, password, options = {}) {
    const { salt } = await post('practice-salt', { id: login });
    return (await post('practice-login', { id: login, salt, proof: proof(password, salt) }, options)).token;
  }
  return { ...fixture, mine: id, other, post, proof, accounts, setAccount, signIn };
}

test('a teacher signs in with an ID and password to their own studio and nothing else', async (t) => {
  const { db, use, post, setAccount, signIn, accounts, mine, other, call, admin, seats } =
    await accountFixture(t);
  assert.deepEqual(
    (await accounts()).map(({ seat, name, login }) => [seat, name, login]),
    [
      [other, '원장 선생님', null],
      [mine, null, null],
    ],
  );
  assert.deepEqual(await setAccount(other, ' Director ', 'long enough'), { ok: true, id: 'director' });
  const key = await signIn('DIRECTOR ', 'long enough');
  const opened = await use('load', key);
  assert.deepEqual(
    [opened.workId, opened.author, opened.practice, opened.ai],
    [other, '원장 선생님', true, true],
  );
  assert.equal(Math.round((opened.ends - now()) / 3600000), 12);
  await use('save', key, manualSave(opened, 'hers'));
  assert.equal((await call('gallery')).instructors[0].author, '원장 선생님');
  await use('test-week', key, { week: 3 });
  assert.equal((await use('load', key)).week, 3);
  // Not a way into another teacher's library, a class, a student's work or the instructor's office.
  await use('load', key, { workId: mine }, 404);
  for (const path of ['desk', 'accounts', 'save-account', 'open', 'dashboard', 'device-unlink'])
    await use(path, key, {}, 'denied');
  await post('accounts', {}, { key: 'Bearer ' + key, status: 401 });
  await post('admin-session', {}, { key: 'Bearer ' + key, status: 401 });
  await post('accounts', {}, { key: 'Bearer ' + seats[0].code, status: 401 });
  await post('load', { lesson: 'TESTDESK' }, { key: 'Bearer ' + key, status: 401 });
  // Only hashes of the session are kept, and the server never stores what the browser sends.
  const stored = JSON.stringify([
    db.prepare('SELECT * FROM practice_accounts').all(),
    db.prepare('SELECT * FROM practice_account_sessions').all(),
  ]);
  const { salt } = await post('practice-salt', { id: 'director' });
  for (const secret of [key, digest('long enough' + salt)]) assert(!stored.includes(secret));
});

test('a wrong password, an unknown ID and too many tries are all refused the same way', async (t) => {
  const { db, post, proof, setAccount, signIn, other } = await accountFixture(t);
  await setAccount(other, '원장님', 'long enough');
  const wrong = { status: 401 };
  await signIn('원장님', 'not this one', wrong);
  await signIn('nobody', 'long enough', wrong);
  await signIn('', 'long enough', wrong);
  const salts = [];
  for (const id of ['nobody', 'nobody', 'someone', '원장님'])
    salts.push((await post('practice-salt', { id })).salt);
  assert.equal(salts[0], salts[1]);
  assert.equal(new Set(salts).size, 3);
  for (const salt of salts) assert.match(salt, /^[a-f0-9]{32}$/);
  // A salt of the caller's own choosing is not accepted, even with a matching proof.
  const salt = token();
  await post('practice-login', { id: '원장님', salt, proof: proof('long enough', salt) }, wrong);
  await post('practice-salt', { id: '원장님' }, { origin: 'https://example.com', status: 403 });
  for (let i = 0; i < 4; i++) await signIn('원장님', 'guess ' + i, wrong);
  await signIn('원장님', 'long enough', { status: 429 });
  // Another network still gets in. One IPv6 network counts as one, however many addresses it uses.
  await signIn('원장님', 'long enough', { ip: '198.51.100.7' });
  for (let i = 0; i < 8; i++)
    await signIn('원장님', 'guess', { ip: '2001:db8:1:2:' + (i ? i + '::' + i : ':9'), status: 401 });
  await signIn('원장님', 'long enough', { ip: '2001:db8:1:2:abcd:1:2:3', status: 429 });
  await signIn('원장님', 'long enough', { ip: '2001:db8:1:3::1' });
  assert.equal(db.prepare('SELECT count(*) AS n FROM practice_account_sessions').get().n, 2);
});

test('a new password or signing out ends the session, and two teachers cannot share an ID', async (t) => {
  const { db, use, post, setAccount, signIn, accounts, mine, other, browser, env, admin } =
    await accountFixture(t);
  await setAccount(other, 'director', 'first password');
  await setAccount(mine, 'director', 'another one', 422);
  for (const bad of ['a', 'has space', 'x'.repeat(21), '<b>', ''])
    await setAccount(mine, bad, 'another one', 400);
  await setAccount(mine, 'teacher', 'another one');
  const [first, second] = [
    await signIn('director', 'first password'),
    await signIn('director', 'first password'),
  ];
  const teacher = await signIn('teacher', 'another one');
  const linked = await (await browser()).login();
  for (const key of [first, second, teacher, linked]) await use('load', key);
  await use('practice-logout', first);
  await use('load', first, {}, 401);
  await use('load', second);
  const before = (await accounts()).find((account) => account.seat === other);
  await setAccount(other, 'director2', 'second password');
  await use('load', second, {}, 401);
  await use('save', second, draft('late'), 401);
  await signIn('director', 'first password', { status: 401 });
  await signIn('director2', 'first password', { status: 401 });
  await use('load', await signIn('director2', 'second password'));
  // A form left open from before the change cannot overwrite it.
  const salt = token();
  await post(
    'save-account',
    { seat: other, id: 'stale', changedAt: before.changedAt, salt, proof: digest('x' + salt) },
    { key: 'Bearer ' + admin, status: 409 },
  );
  // The other teacher's sign-in and registered browser are untouched.
  for (const key of [teacher, linked]) await use('load', key);
  db.prepare('UPDATE practice_account_sessions SET expires=0').run();
  await use('load', teacher, {}, 401);
  await worker.scheduled({}, env);
  assert.equal(db.prepare('SELECT count(*) AS n FROM practice_account_sessions').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM practice_accounts').get().n, 2);
  db.prepare('UPDATE seats SET expires=1 WHERE id=?').run(other);
  await signIn('director2', 'second password', { status: 401 });
  await worker.scheduled({}, env);
  assert.deepEqual(
    db
      .prepare('SELECT login FROM practice_accounts')
      .all()
      .map((row) => row.login),
    ['teacher'],
  );
});

test('a teacher takedown between reading a work and writing it wins over direct publication', async (t) => {
  const { call, start, seats, admin, env } = await fixture(t);
  const { code, id } = seats[0];
  await start(1);
  const work = await call('new-work', code, { requestId: token() });
  const { workId } = work;
  await call('save', code, manualSave(work, 'current'));
  const before = await call('load', code, { workId });
  const batch = env.DB.batch;
  env.DB.batch = async (statements) => {
    env.DB.batch = batch;
    await call('hide', admin, { id, workId });
    return batch(statements);
  };
  await call('save', code, manualSave(before, 'late'), 412);
  const after = await call('load', code, { workId });
  assert(after.blocked && !after.visible);
  assert.deepEqual(after.draft, before.draft);
  assert.deepEqual(after.history, before.history);
  await call('view/' + workId, null, {}, 404);
});

test('teacher work stays public between sessions but an expired instructor account leaves no public links', async (t) => {
  const { db, call, practice, id } = await deviceFixture(t);
  const room = { lesson: 'TESTDESK' };
  const first = await call('load', practice, room);
  const extra = await call('new-work', practice, { ...room, requestId: token() });
  for (const work of [first, extra]) {
    await call('save', practice, { ...room, ...manualSave(work, 'teacher') });
  }
  db.prepare('UPDATE practice SET ends=0 WHERE seat=?').run(id);
  assert.equal((await call('gallery')).instructors.length, 2);
  assert.equal((await call('view/' + extra.workId)).title, 'teacher');
  db.prepare('UPDATE seats SET expires=0 WHERE id=?').run(id);
  assert.deepEqual((await call('gallery')).instructors, []);
  for (const work of [first, extra]) await call('view/' + work.workId, null, {}, 404);
});

const winter = { cohort: '2027 겨울특강', room: 'A' };

test('registration assigns private room numbers and only a teacher can manage profiles', async (t) => {
  const { call, admin, seats, start, db } = await fixture(t);
  const opened = await call('open', admin, { ...winter, nicknames: ['코코', '루미'] });
  const [one, two] = opened.seats;
  assert.equal(opened.seats.length, 2);
  assert.equal(one.profile.number, 1);
  assert.equal(two.profile.number, 2);
  assert.notEqual(one.profile.creatorId, one.id);
  assert.notEqual(one.profile.creatorId, one.code);
  assert.notEqual(one.profile.creatorId, two.profile.creatorId);
  const { creatorId, cohort, nickname } = one.profile;
  assert.match(creatorId, /^[0-9a-f]{32}$/);
  const card = { creatorId, cohort, nickname };
  const other = (await call('open', admin, { ...winter, room: 'B', nicknames: ['별빛'] })).seats[0];
  assert.equal(other.profile.number, 1);
  const roster = await call('desk', admin, winter);
  assert.deepEqual(roster.classes, [
    { ...winter, count: 2 },
    { ...winter, room: 'B', count: 1 },
  ]);
  assert.equal(roster.rows.length, 2);
  const mine = roster.rows.find((r) => r.id === one.id);
  assert.deepEqual(mine.profile, one.profile);
  assert.equal(mine.workCount, 0);
  assert(!JSON.stringify(roster).includes(one.code));
  assert.equal((await call('desk', admin, { unassigned: true })).rows.length, 6);
  await start(1);
  for (const op of ['load', 'list-works', 'new-work']) {
    const result = await call(op, one.code, { requestId: token() });
    assert.deepEqual(result.profile, card);
  }
  assert.equal((await call('load', seats[0].code)).profile, null);
  await call('desk', one.code, {}, 401);
  const move = { ...winter, id: one.id, version: one.profile.version, room: 'B', nickname: '모카' };
  await call('profile', one.code, move, 401);
  await call('profile', other.code, move, 401);
  await call('profile', admin, { ...move, id: token() }, 404);
  await call('profile', admin, { ...move, version: null }, 409);
  const moved = (await call('profile', admin, move)).profile;
  assert.equal(moved.creatorId, creatorId);
  assert.equal(moved.room, 'B');
  assert.equal(moved.number, 2);
  assert.notEqual(moved.version, move.version);
  await call('profile', admin, move, 409);
  const renamed = await call('profile', admin, { ...move, version: moved.version, nickname: '햇살' });
  assert.equal(renamed.profile.number, 2);
  assert.equal(renamed.profile.creatorId, creatorId);
  assert.equal((await call('list-works', one.code)).profile.nickname, '햇살');
  assert.deepEqual(await call('gallery'), { items: [], instructors: [] });
  await call('creator/' + creatorId, null, {}, 404);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM student_profiles').get().n, 3);
});

test('duplicate or unsafe public labels cannot leave partially registered seats', async (t) => {
  const { admin, call, db } = await fixture(t);
  const register = (nicknames, status, fields = {}) =>
    call('open', admin, { ...winter, nicknames, ...fields }, status);
  await register(['Coco'], 200);
  const seats = () => db.prepare('SELECT count(*) AS n FROM seats').get().n;
  const count = seats();
  for (const names of [
    [],
    ['a'],
    ['유리', '유리'],
    ['코코', '코코 '],
    ['A1', 'a1'],
    Array(7).fill('파도'),
    ['별/빛'],
    ['<x>'],
    ['별빛초등학교'],
    ['123456'],
    ['빛12345'],
    [null],
  ]) {
    await register(names, 400);
  }
  await register(['모카', 'COCO'], 409, { room: 'B' });
  await register(['모카'], 400, { room: '학교' });
  await register(['모카'], 400, { cohort: '겨울<a>' });
  await call('open', admin, { cohort: winter.cohort }, 400);
  assert.equal(seats(), count);
  const transferred = (await register(['COCO'], 200, { cohort: '2027 여름특강' })).seats[0];
  await call(
    'profile',
    admin,
    { ...winter, nickname: 'Coco', version: transferred.profile.version, id: transferred.id },
    409,
  );
  assert.equal(
    (await call('desk', admin, { reviewSeat: transferred.id })).rows[0].profile.cohort,
    '2027 여름특강',
  );
});

test('only public works enter an assigned portfolio, including legacy URLs and private edits', async (t) => {
  const { admin, seats, start, call, ask, db } = await fixture(t);
  const { id, code } = seats[0];
  await start(1);
  const first = await call('load', code, { library: true });
  await call('save', code, manualSave(first, 'intro'));
  await ask(code, 'draft conversation');
  const second = await call('new-work', code, { requestId: token() });
  await call('save', code, manualSave(second, 'map'));
  await call('save', code, { workId: second.workId, ...draft('next revision') });
  const third = await call('new-work', code, { requestId: token() });
  await call('save', code, { workId: third.workId, ...draft('private draft') });
  assert.equal((await call('gallery')).creators, undefined);
  const { profile } = await call('profile', admin, { id, ...winter, nickname: '고래', version: null });
  const { creatorId, nickname, cohort } = profile;
  const address = 'creator/' + creatorId;
  const expected = { creatorId, nickname, cohort };
  assert.deepEqual(await call('view/' + id), { ...draft('intro'), profile: expected });
  assert.deepEqual(await call('view/' + second.workId), { ...draft('map'), profile: expected });
  const gallery = await call('gallery');
  assert.equal(gallery.creators.length, 1);
  assert.equal(gallery.items.length, 2);
  assert.deepEqual(gallery.creators[0], { ...expected, works: gallery.items });
  const portfolio = await call(address);
  assert.deepEqual(portfolio, gallery.creators[0]);
  assert.deepEqual(portfolio.works.map((w) => w.title).sort(), ['intro', 'map']);
  assert.equal((await call('desk', admin, winter)).rows[0].workCount, 3);
  await call('creator/' + id, null, {}, 404);
  await call('creator/' + token(), null, {}, 404);
  const next = await call('profile', admin, {
    id,
    cohort: '다음 기수',
    room: 'C',
    nickname: '별고래',
    version: profile.version,
  });
  assert.equal(next.profile.creatorId, creatorId);
  assert.equal((await call(address)).nickname, '별고래');
  assert.equal((await call('view/' + id)).profile.cohort, '다음 기수');
  await call('hide', admin, { id, workId: second.workId });
  assert.deepEqual((await call(address)).works, [{ id, title: 'intro' }]);
  await call('withdraw', code, { workId: id, shareVersion: first.shareVersion });
  assert.deepEqual(await call('gallery'), { items: [], instructors: [] });
  await call(address, null, {}, 404);
  assert.equal((await call('load', code, { workId: id })).turns[0].prompt, 'draft conversation');
  const reloaded = await call('load', code, { workId: id });
  await call('save', code, manualSave(reloaded, 'back'));
  assert.deepEqual((await call(address)).works, [{ id, title: 'back' }]);
  db.prepare('UPDATE seats SET expires=0 WHERE id=?').run(id);
  assert.equal((await call(address)).works.length, 1);
  await call('remove', admin, { id });
  await call(address, null, {}, 404);
  assert.equal(db.prepare('SELECT count(*) AS n FROM student_profiles').get().n, 0);
});
test('instructors cannot be listed as students or use practice access to assign aliases', async (t) => {
  const { admin, call, id, practice, seats, browser, use } = await deviceFixture(t);
  const info = { id, ...winter, nickname: '구름', version: null };
  await call('profile', admin, info, 404);
  await call('profile', practice, { ...info, id: seats[0].id }, 401);
  const device = await (await browser()).login();
  await use('profile', device, { ...info, id: seats[0].id }, 401);
  const owner = await use('load', device);
  assert.equal(owner.profile, null);
  await use('save', device, manualSave(owner, 'teacher'));
  assert.deepEqual(await call('gallery'), { items: [], instructors: [{ id, title: 'teacher' }] });
});

const topic = {
  topic: '고양이 상자 대작전',
  features: ['고양이 움직이기', '상자에 넣어 점수 얻기', '점점 빨라지기'],
  tasks: [2, 3, 4, 5, 6].map((week) => [1, 2, 3].map((n) => `${week}주차 고양이 일 ${n} 하기`)),
};
const threeCards = ['고양이 상자 대작전', '고양이 퀴즈 왕', '내 고양이 돌보미'].map((title) => ({
  title,
  why: '네가 고양이를 좋아한다고 해서 ' + title,
}));
const longCode =
  '<h1>고양이</h1>\n' + Array.from({ length: 300 }, (_, i) => `<p id="p${i}">줄 ${i}</p>`).join('\n');

test('a first lesson turns answers into topics, then into a first screen with three features and weekly tasks', async (t) => {
  const { admin, start, call, talk, seats, inputs, instructions, db } = await fixture(t);
  await start(1);
  const [a, b] = seats.map((s) => s.code);
  const fresh = (await call('load', a)).plan;
  assert.deepEqual([fresh.topic, fresh.started, fresh.done, fresh.stages.length], ['', false, 0, 8]);
  assert(fresh.stages.every((stage) => stage.name && stage.goal && stage.tasks.length === 3));
  const first = await talk(a, { memo: '고양이를 좋아함', topic: '', done: ['1-3', '2-1'] });
  assert.deepEqual([first.plan.started, first.plan.done, first.plan.cards], [true, 0, []]);
  assert(!JSON.stringify(first).includes('고양이를 좋아함'));
  assert.match(instructions[0], /요즘 제일 재미있는 게 뭐야/);
  assert.match(instructions[0], /1번 답했어/);
  const cards = await talk(a, { cards: threeCards, memo: '고양이, 그림' });
  assert.equal(inputs.at(-1).guide.memo, '고양이를 좋아함');
  assert.doesNotMatch(instructions[1], /이미 물었고/);
  assert.deepEqual(cards.plan.cards, threeCards);
  assert.equal(cards.plan.done, 1);
  // A reload in the middle of the conversation keeps the cards, but never shows the note itself.
  const resumed = await call('load', a);
  assert.deepEqual(resumed.plan.cards, threeCards);
  assert(!JSON.stringify(resumed.plan).includes('고양이, 그림'));
  const picked = await talk(a, { ...topic, code: '<h1>고양이 상자 대작전</h1>' });
  assert.equal(inputs.at(-1).guide.cards.length, 3);
  assert.deepEqual(
    [picked.plan.topic, picked.plan.features, picked.plan.cards],
    [topic.topic, topic.features, []],
  );
  // Choosing a topic is not yet agreeing to its three features.
  assert.equal(picked.plan.done, 0b11);
  assert.equal((await talk(a, { done: ['1-3'] }, { code: '<h1>고양이</h1>' })).plan.done, 0b111);
  Object.assign(picked.plan, { done: 0b111, turn: 4 });
  assert.deepEqual(
    picked.plan.stages.map((stage) => stage.tasks),
    fresh.stages.map((stage, i) => topic.tasks[i - 1] ?? stage.tasks),
  );
  assert.deepEqual((await call('load', a)).plan, picked.plan);
  assert.equal((await call('load', b)).plan.topic, '');
  await start(2);
  await talk(a, { done: ['2-1', '3-1', '9-9', 'x'] }, { code: '<h1>고양이</h1>' });
  const { guide } = inputs.at(-1);
  assert.deepEqual([guide.week, guide.stage, guide.topic], [2, '첫 버전', topic.topic]);
  assert.deepEqual(guide.features, topic.features);
  assert.equal(guide.memo, '고양이, 그림');
  assert.equal(guide.tasks[0].task, topic.tasks[0][0]);
  assert.equal(guide.earlier, undefined);
  assert.equal((await call('load', a)).plan.done, 0b1111);
  await start(3);
  await talk(a, { done: ['2-2'] }, { code: '<h1>고양이</h1>' });
  assert.deepEqual(
    inputs.at(-1).guide.earlier.map((task) => task.id),
    ['2-2', '2-3'],
  );
  assert.equal((await call('load', a)).plan.done, 0b11111);
  await call('remove', admin, { id: seats[0].id });
  assert.equal(db.prepare('SELECT count(*) AS n FROM work_plan').get().n, 0);
});
test('changing one feature keeps progress, a new topic starts over, and half an answer changes nothing', async (t) => {
  const { start, talk, seats } = await fixture(t);
  await start(3);
  const key = seats[0].code,
    data = { code: '<h1>고양이</h1>' };
  await talk(key, topic);
  await talk(key, { done: ['1-3', '2-1', '3-1'] }, data);
  const half = await talk(key, { topic: '다른 제목', features: ['하나만'] }, data);
  assert.equal(half.plan.topic, topic.topic);
  // The same features with new wording must not quietly rewrite the task list.
  const renamed = await talk(key, { ...topic, topic: '고양이 대작전', tasks: [] }, data);
  assert.equal(renamed.plan.topic, '고양이 대작전');
  assert.deepEqual(renamed.plan.stages[1].tasks, topic.tasks[0]);
  const swapped = await talk(key, { ...topic, features: [...topic.features.slice(0, 2), '비 내리기'] }, data);
  assert.equal(swapped.plan.features[2], '비 내리기');
  assert.equal(swapped.plan.done, renamed.plan.done);
  const other = await talk(
    key,
    { topic: '공룡 도감', features: ['공룡 고르기', '공룡 비교하기', '공룡 찾기'], tasks: [['하나']] },
    data,
  );
  // The new three features still need the student's agreement.
  assert.equal(other.plan.done, 0b11);
  assert.equal(other.plan.stages[1].tasks[0], '첫 번째 기능 작동시키기');
});
test('replacing a feature reopens only the tasks that built it', async (t) => {
  const { nextPlan, readPlan } = await import('./guide.mjs');
  const all = (1 << 24) - 1;
  const plan = readPlan({ plan: JSON.stringify(topic), done: all });
  const left = (change) => {
    const { done, keep } = nextPlan(
      plan,
      { ...topic, ...change },
      { week: 8, remember: true, hasCode: true },
    );
    return [1, 2, 3, 4, 5, 6, 7, 8].flatMap((w) =>
      [1, 2, 3]
        .filter((n) => !(((all & keep) | done) & (1 << ((w - 1) * 3 + n - 1))))
        .map((n) => w + '-' + n),
    );
  };
  const [one, two, three] = topic.features;
  assert.deepEqual(left({}), []);
  assert.deepEqual(left({ features: [two, one, three] }), []);
  assert.deepEqual(left({ features: ['강아지 움직이기', two, three] }), ['2-1', '2-2', '2-3']);
  assert.deepEqual(left({ features: [one, '비 내리기', three] }), ['3-1']);
  assert.deepEqual(left({ features: [one, two, '비 내리기'] }), ['3-2']);
  // One feature in common does not make a different game the same work.
  assert.equal(left({ topic: '공룡 도감', features: ['공룡 고르기', '공룡 찾기', three] }).length, 22);
  assert.equal(left({ features: ['공룡 고르기', '공룡 비교하기', '공룡 찾기'] }).length, 22);
});
test('taking back an answer takes back its topic and checks, but only for the latest answer', async (t) => {
  const { start, call, talk, seats, db } = await fixture(t);
  await start(3);
  const [key, other] = seats.map((s) => s.code),
    data = { code: '<h1>고양이</h1>' };
  const { workId } = await call('load', key);
  const undo = async (turn, undone = true) => {
    const answer = await call('undo-plan', key, { workId, turn });
    assert.equal(answer.undone, undone);
    return answer.plan;
  };
  const tick = (week, task, done) => call('check-task', key, { workId, week, task, done });
  // Refusing the first screen brings the recommended topics back.
  const cards = (await talk(key, { cards: threeCards, memo: '고양이를 좋아함' })).plan;
  const picked = (await talk(key, { ...topic, ...data })).plan;
  await call('undo-plan', other, { workId, turn: picked.turn }, 404);
  const back = await undo(picked.turn);
  assert.deepEqual([back.topic, back.features, back.cards, back.done], ['', [], threeCards, cards.done]);
  assert.deepEqual(back.stages, cards.stages);
  assert.equal(JSON.parse(db.prepare('SELECT plan FROM work_plan').get().plan).memo, '고양이를 좋아함');
  await talk(key, { ...topic, ...data });
  // A new topic clears later checks. Taking it back restores them, without losing one made meanwhile.
  const old = (await talk(key, { done: ['1-3', '2-1', '2-2'] }, data)).plan;
  assert.equal(old.done, 0b11111);
  const next = (await talk(key, { ...topic, topic: '공룡 도감', features: ['가', '나', '다'] }, data)).plan;
  assert.deepEqual([next.topic, next.done], ['공룡 도감', 0b11]);
  assert.equal((await undo(old.turn, false)).topic, '공룡 도감');
  await tick(3, 3, true);
  const restored = await undo(next.turn);
  assert.deepEqual(
    [restored.topic, restored.features, restored.stages, restored.done],
    [old.topic, old.features, old.stages, 0b100011111],
  );
  assert.deepEqual(await undo(next.turn, false), restored);
  assert.deepEqual((await call('load', key)).plan, restored);
  // An ordinary answer only gives back the checks it made itself.
  const more = (await talk(key, { done: ['2-2', '2-3'] }, data)).plan;
  assert.equal(more.done, 0b100111111);
  assert.equal((await undo(more.turn)).done, 0b100011111);
  // Nothing from the cleared chat can come back.
  const last = (await talk(key, {}, data)).plan;
  await call('forget', key);
  assert.deepEqual((await undo(last.turn, false)).cards, []);
  assert(!db.prepare('SELECT plan FROM work_plan').get().plan.includes('before'));
});
test('unfinished features come before decorating, testing or presenting, and are all sent', async (t) => {
  const { start, talk, seats, inputs, instructions } = await fixture(t);
  await start(5);
  const [a, b, c] = seats.map((s) => s.code),
    data = { code: '<h1>고양이</h1>' };
  await talk(a, { ...topic, ...data });
  await talk(a, {}, data);
  assert.match(instructions.at(-1), /아직 만들지 않은 기능\(2-1, 3-1, 3-2\)/);
  assert.equal(inputs.at(-1).guide.earlier.length, 10);
  const all = ['2-1', '2-2', '2-3', '3-1', '3-2', '3-3', '4-1', '4-2', '4-3'];
  assert.equal((await talk(a, { done: all }, data)).plan.done, 0b111111111011);
  await talk(a, {}, data);
  assert.doesNotMatch(instructions.at(-1), /아직 만들지 않은 기능/);
  // A work from before the eight stages keeps what already runs.
  const old = await talk(b, { ...topic, done: all }, data);
  assert.equal(old.plan.done, 0b111111111111);
  // A topic without a first screen yet asks for one, however late it is.
  await talk(c, topic);
  await talk(c, {});
  assert.match(instructions.at(-1), /지금 작품이 비어 있어/);
});
test('students can check tasks up to this week, and the AI and a finished work keep those checks', async (t) => {
  const { start, call, talk, seats } = await fixture(t);
  await start(2);
  const [key, other] = seats.map((s) => s.code);
  const { workId } = await call('load', key);
  const tick = (week, task, done, status) => call('check-task', key, { workId, week, task, done }, status);
  assert.equal((await tick(2, 1, true)).done, 0b1000);
  assert.equal((await tick(1, 3, true)).done, 0b1100);
  assert.equal((await tick(2, 1, false)).done, 0b100);
  for (const [week, task, done] of [
    [3, 1, true],
    [0, 1, true],
    [2, 4, true],
    [2, 1.5, true],
    [2, 1, 'yes'],
  ])
    await tick(week, task, done, 400);
  await call('check-task', key, { week: 1, task: 1, done: true }, 400);
  await call('check-task', other, { workId, week: 1, task: 1, done: true }, 404);
  const { plan } = await talk(key, { ...topic, done: ['2-2'] }, { code: '<h1>고양이</h1>' });
  assert.equal(plan.done, 0b10111);
  await call('save', key, { ...draft('완성'), workId });
  const last = 1 << 23;
  await call('complete-work', key, { workId, completed: true });
  assert.equal((await call('load', key)).plan.done, 0b10111 | last);
  await call('complete-work', key, { workId, completed: false });
  assert.equal((await call('load', key)).plan.done, 0b10111);
});
test('clearing the chat removes what the student said, and without memory it is never stored or sent', async (t) => {
  const { start, call, talk, seats, inputs, instructions, db } = await fixture(t);
  await start(1);
  const [a, b, c] = seats.map((s) => s.code);
  const stored = (id) => db.prepare('SELECT plan FROM work_plan WHERE seat=?').get(id).plan;
  await talk(a, { cards: threeCards, memo: '고양이를 좋아함' });
  await call('forget', a);
  assert(!stored(seats[0].id).includes('좋아'));
  const cleared = (await call('load', a)).plan;
  assert.deepEqual([cleared.started, cleared.cards], [false, []]);
  await talk(a, {});
  assert.equal(inputs.at(-1).guide.memo, undefined);
  assert.match(instructions.at(-1), /이미 물었고/);
  await call('preference', b, { enabled: false });
  const shown = await talk(b, { cards: threeCards, memo: '고양이를 좋아함' });
  assert.deepEqual(shown.plan.cards, threeCards);
  assert(!stored(seats[1].id).includes('좋아'));
  await talk(b, topic);
  const titles = threeCards.map(({ title }) => ({ title, why: '' }));
  assert.deepEqual(inputs.at(-1).guide.cards, titles);
  assert.equal(inputs.at(-1).guide.memo, undefined);
  assert.equal(inputs.at(-1).recent, undefined);
  // Switching memory off keeps an earlier note for later, but sends it nowhere, not even to be checked.
  await talk(a, { cards: threeCards, memo: '고양이를 좋아함' });
  await call('preference', a, { enabled: false });
  const before = globalThis.fetch.mock.calls.length;
  await talk(a, {});
  assert(globalThis.fetch.mock.calls.slice(before).every((c) => !/고양이를 좋아/.test(c.arguments[1].body)));
  assert.equal(JSON.parse(stored(seats[0].id)).memo, '고양이를 좋아함');
  await call('preference', a, { enabled: true });
  await talk(a, {});
  assert.equal(inputs.at(-1).guide.memo, '고양이를 좋아함');
  // A topic is part of the work and outlives the chat.
  await call('forget', b);
  assert.equal((await call('load', b)).plan.topic, topic.topic);
  // A note that looks personal is dropped without wasting the paid answer. Anything shown is refused.
  await talk(c, { memo: '제 이름은 가상초등학교 학생' });
  assert.equal(JSON.parse(stored(seats[2].id)).memo, '');
  await talk(c, { cards: [{ title: '가상초등학교 게임', why: '이유' }, ...threeCards.slice(1)] }, {}, 400);
  await talk(c, { ...topic, topic: 'blocked-output' }, {}, 400);
  assert.equal((await call('load', c)).plan.topic, '');
});
test('a long work is edited in place, and asked for in full only when a passage does not match', async (t) => {
  const { start, call, talk, seats, inputs, instructions } = await fixture(t);
  await start(4);
  const key = seats[0].code,
    data = { code: longCode };
  const edits = [
    { find: '<p id="p299">줄 299</p>', replace: '<p>끝 $& $1</p>' },
    { find: '<h1>고양이</h1>', replace: '<h1>강아지</h1>' },
  ];
  const edited = await talk(key, { ...topic, edits }, data);
  assert.equal(
    edited.code,
    longCode.replace('<h1>고양이</h1>', '<h1>강아지</h1>').replace(edits[0].find, () => edits[0].replace),
  );
  assert.equal(inputs.length, 1);
  assert.match(instructions[0], /edits에 넣어/);
  assert.equal(edited.plan.done, 0b111);
  for (const bad of [
    [{ find: '없는 줄', replace: '' }],
    [{ find: '<p id=', replace: '' }],
    [{ find: '', replace: 'x' }],
    [
      { find: '<h1>고양이</h1>', replace: '' },
      { find: '고양이', replace: '' },
    ],
  ]) {
    const before = inputs.length;
    const { code } = await talk(key, [{ edits: bad }, { code: '<h1>전체</h1>' }], data);
    assert.equal(code, '<h1>전체</h1>');
    assert.equal(inputs.length, before + 2);
    assert.match(instructions.at(-1), /edits는 늘 비워/);
  }
  // A second answer with wrong passages must not be stored as if the work had changed.
  const saved = (await call('load', key)).turns.length;
  const wrong = { edits: [{ find: '없는 줄', replace: '' }], done: ['4-1'] };
  await talk(key, [wrong, wrong], data, 502);
  const kept = await call('load', key);
  assert.equal(kept.turns.length, saved);
  assert.equal(kept.plan.done & (1 << 9), 0);
  // Passages are welcome for a short work too, even though it was asked for in full.
  const short = await talk(key, { edits: [edits[1]] }, { code: '<h1>고양이</h1>' });
  assert.equal(short.code, '<h1>강아지</h1>');
  const talkOnly = await talk(key, {}, data);
  assert.equal(talkOnly.code, null);
  await talk(key, {}, { code: '<h1>짧은 작품</h1>' });
  assert.match(instructions.at(-1), /edits는 늘 비워/);
  assert.equal((await call('load', key)).turns.length, 8);
});
test('a card title next to a number is not taken for a street address in the next request', async (t) => {
  const { start, ask, talk, seats } = await fixture(t);
  await start(1);
  const key = seats[0].code;
  const titles = ['동물친구 우주로', '달나라 가는 길', '비밀 놀이동산'];
  await talk(key, { cards: titles.map((title) => ({ title, why: '네가 우주를 좋아한다고 해서' })) });
  await talk(key, {});
  await ask(key, '설명해 줘');
});
test('editors from before the eight stages keep their own answers and are never sent a plan by the AI', async (t) => {
  const { start, call, ask, talk, seats, inputs } = await fixture(t);
  await start(1);
  const key = seats[0].code;
  await talk(key, { memo: '고양이를 좋아함' });
  assert.deepEqual(Object.keys(await ask(key, '설명해 줘', { coach: true })).sort(), [
    'code',
    'ideas',
    'question',
    'reply',
  ]);
  assert.equal(inputs.at(-1).guide, undefined);
  assert.deepEqual(Object.keys(await ask(key, '설명해 줘')).sort(), ['code', 'reply']);
  const { memory } = await call('load', key);
  assert.equal(memory, true);
});
test('a conversation past forty turns keeps working while the oldest turns make room', async (t) => {
  const { start, call, ask, talk, seats } = await fixture(t);
  await start(1);
  const key = seats[0].code;
  const { workId } = await call('new-work', key, { requestId: token() });
  for (let i = 0; i < 42; i++) {
    await ask(key, 'turn ' + i);
    await talk(key, {}, { workId });
  }
  assert.equal((await call('load', key, { workId })).turns.length, 40);
  const { turns } = await call('load', key);
  assert.deepEqual([turns.length, turns[0].prompt], [40, 'turn 2']);
});
test('eight class days finish eight stages, whatever the weekday, and a class without a save does not count', async (t) => {
  const { start, call, seats, db } = await fixture(t);
  const [a, b] = seats;
  const day = 86400000;
  const nextClass = async (table, days) => {
    db.prepare(`UPDATE ${table} SET first_saved=first_saved-?`).run(days * day);
    await start(0);
  };
  await start(0);
  assert.equal((await call('load', a.code)).week, 1);
  await nextClass('projects', 3);
  assert.equal((await call('load', a.code)).week, 1);
  const seen = [];
  for (const gap of [2, 5, 1, 3, 4, 2, 5, 2, 7]) {
    const { week } = await call('load', a.code);
    const saved = await call('save', a.code, { ...draft('stage ' + week), expectedWeek: week });
    assert.equal(saved.week, week);
    assert.equal((await call('load', a.code)).week, week);
    seen.push(week);
    await nextClass('projects', gap);
  }
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8, 8]);
  // A teacher can still jump to a week, and the next class goes on from there.
  await start(5);
  await call('save', b.code, draft('jump'));
  await nextClass('projects', 2);
  assert.equal((await call('load', b.code)).week, 6);
});
test('the screen shows the same stage names as the server', async () => {
  const { stages } = await import('./guide.mjs');
  const source = readFileSync(new URL('../studio/studio.js', import.meta.url), 'utf8');
  const [, names] = /const stageNames = \[([^\]]+)\]/.exec(source);
  assert.deepEqual(
    names.match(/'[^']+'/g).map((v) => v.slice(1, -1)),
    stages.map((stage) => stage.name),
  );
});

test('a busy AI service is asked again only a few times, and only when it answers at once', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const { start, call, ask, talk, seats } = await fixture(t);
  await start(1);
  const key = seats[0].code,
    answer = globalThis.fetch;
  const soon = { 'retry-after-ms': '1' };
  for (const [path, refusals, headers, count, status] of [
    ['responses', [503], soon, 2, 200],
    ['responses', [429], soon, 2, 200],
    ['responses', [500, 500], soon, 2, 502],
    ['responses', [400], soon, 1, 502],
    ['responses', [429], { 'retry-after': '60' }, 1, 502],
    ['responses', [429], { ...soon, 'x-should-retry': 'false' }, 1, 502],
    // The check before and after an answer shares one small limit, so it waits a little longer.
    ['moderations', [429, 429, 429], soon, 5, 200],
    ['moderations', [429, 429, 429, 429], soon, 4, 502],
  ]) {
    const left = [...refusals],
      sent = [];
    globalThis.fetch = (url, options) => {
      sent.push(url.split('/').at(-1));
      return url.endsWith(path) && left.length
        ? new Response('{}', { status: left.shift(), headers })
        : answer(url, options);
    };
    if (status === 200) await talk(key, {});
    else await ask(key, '학생의 말', { guide: true, coach: true }, status);
    assert.equal(sent.filter((v) => v === path).length, count);
  }
  globalThis.fetch = answer;
  assert.equal((await call('load', key)).turns.length, 3);
  // The live log names the failure and nothing about the student.
  assert.deepEqual(
    logged.mock.calls.map((c) => c.arguments.slice(0, 3).join(' ')),
    ['responses 500', 'responses 400', 'responses 429', 'responses 429', 'moderations 429'].map(
      (v) => 'openai ' + v,
    ),
  );
});
test('the content check reads every word a person could see, without the layout around it', async (t) => {
  const { wording } = await import('./wording.mjs');
  const seen = (code) => wording(code).join('\n');
  for (const [code, word] of [
    ['<h1>나쁜말</h1>', '나쁜말'],
    ['<button title="badword">ok</button>', 'badword'],
    ['<input placeholder="badword">', 'badword'],
    ['<img alt=badword>', 'badword'],
    ['<p>badword', 'badword'],
    ["<script>say('badword')</script>", 'badword'],
    ['<script>say(`one\nbadword`)</script>', 'badword'],
    ['<script>const 나쁜말 = 1</script>', '나쁜말'],
    ['<script>// badword</script>', 'badword'],
    ['<script>/* a\n badword */</script>', 'badword'],
    ["<script>say('it\\'s badword')</script>", 'badword'],
    ['<style>p::after{content:"badword"}</style>', 'badword'],
    ['<style>p::after{content:"\\62 adword"}</style>', '62 adword'],
    ["<script>say('\\u0062adword')</script>", 'u0062adword'],
    ['<script>say("badword")', 'badword'],
    ['<!-- badword -->', 'badword'],
    ['<svg><text x="1" y="2">badword</text></svg>', 'badword'],
    ['<button onclick="say(\'badword\')">ok</button>', 'badword'],
  ])
    assert(seen(code).includes(word), code);
  assert.equal(
    seen(
      '<div class="card" style="color:red"><svg><path d="M1 2 3 4"/></svg></div><style>p{color:red}</style><script>let score=0;score+=1</script>',
    ),
    '',
  );
  for (const text of ["'", '`', '<script>', '<style ', '/*', '<!--', ' class="'])
    for (const code of [
      text.repeat(40000 / text.length),
      '<script>' + text.repeat(39900 / text.length) + '</script>',
    ]) {
      const began = performance.now();
      wording(code);
      assert(performance.now() - began < 1000, text);
    }
  // One request never checks the same line twice, and still checks what the AI added.
  const { start, talk, seats } = await fixture(t);
  await start(2);
  const old = '<h1>고양이 상자</h1>\n<style>h1{color:red}</style>';
  await talk(seats[0].code, { code: old + '\n<p>새로운 줄</p>' }, { code: old });
  const [before, after] = globalThis.fetch.mock.calls
    .filter((c) => c.arguments[0].endsWith('moderations'))
    .map((c) => JSON.parse(c.arguments[1].body).input);
  assert.match(before, /고양이 상자/);
  assert.doesNotMatch(before, /color/);
  assert.doesNotMatch(after, /고양이 상자/);
  assert.match(after, /새로운 줄/);
  await talk(seats[0].code, { code: old + '<p>blocked-output</p>' }, { code: old }, 400);
  await talk(seats[0].code, {}, { code: old + '<p>blocked-output</p>' }, 400);
});
