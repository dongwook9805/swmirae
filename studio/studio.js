'use strict';
const base = 'https://swmirae-studio.donguk9805.workers.dev/api/';
const $ = (id) => document.getElementById(id);
const teacher = location.hash.startsWith('#teacher=');
const view = new URLSearchParams(location.search).get('view');
let key = teacher ? location.hash.slice(9) : '',
  saved = '',
  previous = null,
  timer;
if (teacher) history.replaceState(null, '', location.pathname);
function notice(s) {
  clearTimeout(timer);
  $('notice').hidden = false;
  $('notice').textContent = s;
  timer = setTimeout(() => ($('notice').hidden = true), 5400);
}
async function api(path, data = {}, credential = key) {
  const r = await fetch(
    base + path,
    credential
      ? {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + credential, 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {},
  );
  const out = await r.json();
  if (!r.ok) throw Error(out.error);
  return out;
}
function on(b, fn) {
  b.onclick = async () => {
    b.disabled = true;
    try {
      await fn();
    } catch (e) {
      notice(e.message);
    } finally {
      b.disabled = false;
    }
  };
}
function el(tag, text) {
  const n = document.createElement(tag);
  n.textContent = text;
  return n;
}
function action(parent, label, fn) {
  const b = el('button', label);
  on(b, fn);
  parent.append(b);
}
// Rebuild only inert HTML from template nodes. The opaque iframe has no script or network permissions.
function preview(frame, code) {
  const t = document.createElement('template');
  t.innerHTML = code;
  const allowed =
    'div span p h1 h2 h3 h4 b i br strong em small mark ul ol li header footer section article main details summary style hr button table tr td th tbody thead label input pre code'.split(
      ' ',
    );
  let count = 0;
  function copy(src, dst, depth) {
    for (const node of src.childNodes) {
      if (++count > 600 || depth > 25) break;
      if (node.nodeType === 3) {
        dst.append(document.createTextNode(node.data));
        continue;
      }
      if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !allowed.includes(node.localName)) continue;
      const a = document.createElement(node.localName);
      if (a.localName === 'style' && /<|@import|url\s*\(/i.test(node.textContent)) continue;
      if (a.localName === 'input') a.type = 'checkbox';
      for (const name of ['id', 'class', 'style', 'open', 'checked', 'for'])
        if (node.hasAttribute(name)) a.setAttribute(name, node.getAttribute(name));
      copy(node, a, depth + 1);
      dst.append(a);
    }
  }
  const out = document.createElement('div');
  copy(t.content, out, 0);
  frame.srcdoc =
    '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; base-uri &apos;none&apos;; form-action &apos;none&apos;"><style>body{margin:0;font:18px/1.5 system-ui;overflow-wrap:anywhere}summary{cursor:pointer}</style>' +
    out.innerHTML;
}
function start() {
  const code = $('code'),
    title = $('title'),
    frame = $('editor').querySelector('iframe');
  title.value = '우주 퀴즈 카드';
  code.value = `<style>
body {background:#172655; color:white; padding:28px}
h1 {color:#ffdb78}
details {background:#fff2; padding:16px; border-radius:16px; margin:12px 0}
</style>
<h1>✦ 우주 탐험대</h1>
<p>질문을 눌러 정답을 발견해 봐!</p>
<details>
  <summary>태양에 가장 가까운 행성은?</summary>
  수성이야!
</details>
<details>
  <summary>붉은 행성의 이름은?</summary>
  화성이야!
</details>`;
  const project = () => ({ title: title.value, code: code.value });
  const run = () => preview(frame, code.value);
  function update(value) {
    previous = code.value;
    code.value = value;
    $('undo').disabled = false;
    run();
  }
  function dirty() {
    return saved !== JSON.stringify(project());
  }
  saved = JSON.stringify(project());
  run();
  window.onbeforeunload = (e) => {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  $('undo').onclick = () => update(previous);
  $('run').onclick = run;
  $('color').onclick = () =>
    update(
      code.value + '\n<style>body{background:hsl(' + Math.floor(Math.random() * 360) + ' 58% 24%)}</style>',
    );
  $('add').onclick = () => {
    update(code.value + '\n<details><summary>새 질문</summary>정답을 적어 보세요.</details>');
    code.scrollTop = code.scrollHeight;
  };
  $('download').onclick = () => {
    const a = el('a', '');
    a.href = URL.createObjectURL(new Blob([code.value], { type: 'text/plain' }));
    a.download = 'my-project.html.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  on($('join'), async () => {
    const token = $('key').value.trim();
    if (!/^[a-f0-9]{32}$/.test(token)) throw Error('개인 입장 코드를 확인하세요.');
    const s = await api('load', {}, token);
    if (s.draft && dirty() && !confirm('저장된 작품으로 연습 내용을 바꿀까요?')) return;
    key = token;
    $('key').value = '';
    $('login').hidden = true;
    $('exit').hidden = false;
    if (s.draft) {
      title.value = s.draft.title;
      code.value = s.draft.code;
      saved = JSON.stringify(project());
      run();
    }
    previous = null;
    $('undo').disabled = true;
    $('save').disabled = $('submit').disabled = false;
    $('ai').hidden = !s.ai;
    $('manual').hidden = s.ai;
    $('state').textContent =
      '입장 완료' + (s.pending ? ' · 검토 대기' : '') + (s.visible ? ' · 전시 중' : '');
  });
  $('exit').onclick = () => {
    if (!dirty() || confirm('저장하지 않은 변경 사항을 버릴까요?')) {
      window.onbeforeunload = null;
      location.reload();
    }
  };
  for (const cmd of ['save', 'submit'])
    on($(cmd), async () => {
      const data = project();
      if (cmd === 'submit' && !confirm('작품에 개인정보가 없나요? 지금 버전을 선생님께 제출할까요?')) return;
      await api(cmd, data);
      saved = JSON.stringify(data);
      $('state').textContent = cmd === 'save' ? '개인 저장 완료' : '제출 완료 · 검토 대기';
      notice($('state').textContent);
    });
  on($('ask'), async () => {
    const original = code.value;
    notice('수정안을 만드는 동안 테스트할 내용을 생각해 보세요.');
    const result = await api('ai', { prompt: $('prompt').value, code: original });
    if (original !== code.value && !confirm('편집 중인 코드를 AI 수정안으로 바꿀까요?')) return;
    update(result.code);
    notice('실행 결과를 확인하세요. 이전 코드로 되돌릴 수 있어요.');
  });
}
async function desk(before) {
  const { rows, next } = await api('desk', { before });
  const list = $('list');
  list.replaceChildren();
  if (!rows.length) list.append(el('p', '아직 발급한 자리가 없어요.'));
  for (const row of rows) {
    const item = el('article', ''),
      id = row.id;
    item.append(
      el(
        'strong',
        '자리 ' +
          id.slice(0, 6) +
          ' · ' +
          (row.pending ? '제출됨' : '대기') +
          (row.liveTitle ? ' · 전시 중' : ''),
      ),
    );
    const pending = JSON.parse(row.pending),
      live = row.liveTitle;
    if (live) {
      item.append(el('p', '공개본 · ' + live));
      action(item, '전시 내리기', async () => {
        await api('hide', { id });
        await desk();
      });
    }
    if (pending) {
      item.append(el('h2', pending.title), el('pre', pending.code));
      const frame = el('iframe', '');
      frame.setAttribute('sandbox', '');
      frame.title = '제출본';
      item.append(frame);
      preview(frame, pending.code);
      const agree = el('label', '작품과 개인정보를 검토했고 학생·보호자에게 공개 동의를 받았습니다. ');
      const check = el('input', '');
      check.type = 'checkbox';
      agree.prepend(check);
      item.append(agree, el('br', ''));
      action(item, '이 제출본 공개', async () => {
        if (!check.checked) throw Error('공개 동의를 확인하세요.');
        await api('publish', { id, version: row.version, consent: true });
        await desk();
      });
    }
    action(item, '자리 삭제', async () => {
      if (confirm('이 자리의 초안과 공개본을 모두 삭제할까요? 되돌릴 수 없어요.')) {
        await api('remove', { id });
        await desk();
      }
    });
    list.append(item);
  }
  if (next) action(list, '이전 자리 보기', () => desk(next));
  if (before) action(list, '처음으로', () => desk());
}
async function init() {
  if (!teacher && !view) return start();
  $('editor').hidden = true;
  if (teacher) {
    $('teacher').hidden = false;
    $('logout').onclick = () => location.replace('./');
    on($('refresh'), desk);
    on($('open'), async () => {
      if (!confirm('새 자리 6개를 만들까요? 이전 입장 코드는 다시 표시할 수 없어요.')) return;
      const { seats } = await api('open');
      $('codes').replaceChildren();
      for (const s of seats) $('codes').append(el('p', s.id.slice(0, 6) + ' · ' + s.code));
      action($('codes'), '코드 가리기', () => $('codes').replaceChildren());
      await desk();
    });
    await desk();
  } else {
    $('viewer').hidden = false;
    if (!/^[a-f0-9]{32}$/.test(view)) throw Error('잘못된 주소예요.');
    const p = await api('view/' + view);
    $('viewer').querySelector('h1').textContent = p.title;
    preview($('viewer').querySelector('iframe'), p.code);
  }
}
init().catch((e) => notice(e.message));
