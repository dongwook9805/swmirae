'use strict';
const base = 'https://swmirae-studio.donguk9805.workers.dev/api/';
const $ = (id) => document.getElementById(id);
const teacher = location.hash.startsWith('#teacher=');
const view = new URLSearchParams(location.search).get('view');
let lesson = '',
  session = null,
  currentCode = '',
  currentEnds = 0;
const time = (ends) =>
  new Date(ends).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' });
function lock() {
  key = lesson = '';
  window.onbeforeunload = null;
  $('editor').hidden = true;
  location.replace('./?closed');
}
let key = teacher ? location.hash.slice(9) : '',
  saved = '',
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
          signal: path === 'status' ? AbortSignal.timeout(7000) : undefined,
          headers: { Authorization: 'Bearer ' + credential, 'Content-Type': 'application/json' },
          body: JSON.stringify(lesson ? { ...data, lesson } : data),
        }
      : {},
  );
  const out = await r.json();
  if (!r.ok) {
    if (r.status === 401 && lesson) lock();
    throw Error(out.error);
  }
  return out;
}
function on(b, fn) {
  b.onclick = async () => {
    b.disabled = true;
    try {
      await fn();
    } catch (e) {
      if (b.id === 'join') {
        $('loginError').textContent = e.message;
        $('loginError').hidden = false;
      } else notice(e.message);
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
    title = $('title');
  let frame = $('editor').querySelector('iframe');
  title.value = '우주 퀴즈 카드';
  code.value = `<style>
body{color:white;background:radial-gradient(ellipse at 85% 15%,#514998 0,transparent 50%),linear-gradient(150deg,#141a48,#21275e 70%,#373676);min-height:100vh;display:grid;align-items:center;font-family:system-ui,sans-serif}
main{width:min(80%,630px);margin:35px auto;position:relative}
header{position:relative;padding:32px 0}
small{color:#ffe489;font-weight:bold;letter-spacing:3px;font-size:13px}
h1{font-size:clamp(30px,6vw,54px);margin:10px 0 0;letter-spacing:-.06em}
p{color:#d6defe;font-size:16px;margin:5px 0}
.planet{position:absolute;right:6%;top:17%;width:22%;aspect-ratio:1;border-radius:50%;background:linear-gradient(#ffed98,#ffab6e 42%,#ff8069 43% 56%,#ffae77 57% 65%,#f47370 66%);transform:rotate(-22deg);box-shadow:inset -9px -12px 0 #862b6938,0 0 60px #ff92714a}
.planet:before{content:"";position:absolute;inset:34% -32%;border:7px solid #ffe9a7;border-top-color:transparent;border-radius:50%}
.planet:after{content:"✦";color:#ffe69a;position:absolute;left:-30%;top:-17%;font-size:24px;text-shadow:170px 36px white,-16px 130px #ffecad,115px 190px #bcc9ff}
details{background:#ffffff12;border:1px solid #ffffff38;border-radius:18px;margin:13px 0;padding:20px 24px}
summary{cursor:pointer;display:flex;align-items:center;gap:16px;font-weight:bold}
summary:after{content:"+";margin-left:auto;font-size:22px}
details[open] summary:after{content:"−"}
b{color:#ffdf8a;font:700 16px monospace}
details p{margin:16px 0 0 37px;color:#ffedba}
@media(max-width:520px){main{width:90%;margin:14px auto}header{padding:12px 0}details{padding:13px;font-size:15px}p{font-size:14px}.planet:after{display:none}}
</style>
<main>
<header>
<div class="planet"></div>
<small>✦ SPACE QUIZ</small>
<h1>우주 탐험대</h1>
<p>질문을 눌러 정답을 확인해 봐!</p>
</header>
<details><summary><b>01</b>태양에 가장 가까운 행성은?</summary><p>수성이야. 태양 주위를 88일 만에 한 바퀴 돌아.</p></details>
<details><summary><b>02</b>붉은 행성의 이름은?</summary><p>화성이야. 표면에 붉은 산화 철이 많아.</p></details>
<details><summary><b>03</b>태양계에서 가장 큰 행성은?</summary><p>목성이야. 줄무늬가 보이는 거대한 행성이지.</p></details>
</main>`;
  const project = () => ({ title: title.value, code: code.value });
  let rendered = '';
  const run = () => {
    rendered = code.value;
    // A frame restored from a hidden tab can retain a non-rendering document in Chrome.
    const next = document.createElement('iframe');
    next.title = frame.title;
    next.setAttribute('sandbox', '');
    preview(next, rendered);
    frame.replaceWith(next);
    frame = next;
  };
  const workspace = $('editor').querySelector('.workspace'),
    stage = frame.parentElement,
    source = code.parentElement;
  function showCode(editing) {
    $('showPreview').setAttribute('aria-pressed', !editing);
    $('showCode').setAttribute('aria-pressed', editing);
    stage.hidden = editing;
    source.hidden = !editing;
    if (!editing && rendered !== code.value) run();
    $('phone').disabled = editing;
  }
  const historyBack = [],
    historyForward = [];
  let editStart = null,
    editTimer,
    liveTimer;
  function buttons() {
    $('undo').disabled = !historyBack.length;
    $('redo').disabled = !historyForward.length;
  }
  function refresh() {
    buttons();
    if (!stage.hidden) run();
    $('state').textContent = dirty() ? '저장 전' : '';
  }
  function remember(value) {
    if (historyBack.at(-1) !== value) historyBack.push(value);
    if (historyBack.length > 40) historyBack.shift();
    historyForward.length = 0;
  }
  function finishEdit() {
    clearTimeout(editTimer);
    if (editStart !== null && editStart !== code.value) remember(editStart);
    editStart = null;
    buttons();
  }
  function update(value) {
    finishEdit();
    if (value !== code.value) remember(code.value);
    code.value = value;
    refresh();
  }
  code.addEventListener('beforeinput', () => {
    if (editStart === null) editStart = code.value;
  });
  code.oninput = () => {
    clearTimeout(editTimer);
    editTimer = setTimeout(finishEdit, 600);
    $('state').textContent = dirty() ? '저장 전' : '';
  };
  title.oninput = () => {
    $('state').textContent = dirty() ? '저장 전' : '';
  };
  code.onblur = finishEdit;
  $('showCode').onclick = () => showCode(true);
  $('showPreview').onclick = () => showCode(false);
  $('run').onclick = () => {
    if (stage.hidden) showCode(false);
    else run();
  };
  $('phone').onclick = () => $('phone').setAttribute('aria-pressed', stage.classList.toggle('narrow'));
  $('expand').onclick = () => {
    const large = workspace.classList.toggle('large');
    $('expand').setAttribute('aria-pressed', large);
    $('expand').title = large ? '원래 크기로' : '크게 보기';
    $('expand').setAttribute('aria-label', $('expand').title);
    $('ai').inert = large;
    if (workspace.classList.contains('manualMode')) source.inert = large;
    $('editor').querySelector('.projectbar').inert = large;
  };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && workspace.classList.contains('large')) $('expand').click();
  });
  function move(from, to) {
    finishEdit();
    if (!from.length) return;
    to.push(code.value);
    code.value = from.pop();
    refresh();
  }
  $('undo').onclick = () => move(historyBack, historyForward);
  $('redo').onclick = () => move(historyForward, historyBack);
  function dirty() {
    return saved !== JSON.stringify(project());
  }
  saved = JSON.stringify(project());
  window.onbeforeunload = (e) => {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  $('color').onclick = () =>
    update(
      code.value + '\n<style>body{background:hsl(' + Math.floor(Math.random() * 360) + ' 58% 24%)}</style>',
    );
  $('add').onclick = () => {
    const extra = '\n<details><summary>새 질문</summary>정답을 적어 보세요.</details>';
    update(
      code.value.includes('</main>')
        ? code.value.replace('</main>', extra + '\n</main>')
        : code.value + extra,
    );
    code.scrollTop = code.scrollHeight;
  };
  $('download').onclick = () => {
    const a = el('a', '');
    a.href = URL.createObjectURL(new Blob([code.value], { type: 'text/plain' }));
    a.download = 'my-project.html.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('login').hidden = false;
  if (new URLSearchParams(location.search).has('closed')) {
    notice('수업이 종료됐어요. 다음 수업에서 다시 만나요!');
    history.replaceState(null, '', location.pathname);
  }
  for (const id of ['lesson', 'key']) {
    $(id).onkeydown = (e) => {
      if (e.key === 'Enter') $('join').click();
    };
    $(id).oninput = () => {
      $('loginError').hidden = true;
    };
  }
  on($('join'), async () => {
    const entry = $('lesson').value.trim().toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(entry)) throw Error('오늘의 수업 코드 8자리를 확인하세요.');
    const token = $('key').value.trim();
    if (!/^[a-f0-9]{32}$/.test(token)) throw Error('개인 입장 코드를 확인하세요.');
    const s = await api('load', { lesson: entry }, token);

    key = token;
    lesson = entry;
    $('lesson').value = '';
    $('editor').hidden = false;
    $('until').textContent = time(s.ends) + ' 수업 종료';
    const left = s.ends - Date.now();
    if (left > 300000) setTimeout(() => notice('수업이 5분 후에 끝나요. 지금 저장하세요.'), left - 300000);
    if (left > 0) setTimeout(lock, left);
    let checking = false;
    function pause() {
      $('editor').hidden = true;
      $('reconnect').hidden = false;
    }
    async function verify() {
      if (checking || !lesson) return;
      checking = true;
      try {
        const current = await api('status');
        if (!lesson || current.ends !== s.ends) return lock();
        $('editor').hidden = false;
        $('reconnect').hidden = true;
      } catch {
        if (lesson) pause();
      } finally {
        checking = false;
      }
    }
    setInterval(verify, 15000);
    window.addEventListener('offline', pause);
    window.addEventListener('online', verify);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        pause();
        verify();
      }
    });
    $('retry').onclick = verify;
    $('key').value = '';
    $('login').hidden = true;
    $('exit').hidden = false;
    if (s.draft) {
      title.value = s.draft.title;
      code.value = s.draft.code;
      saved = JSON.stringify(project());
    }
    run();
    $('undo').disabled = true;
    $('save').disabled = $('submit').disabled = false;
    $('ai').hidden = !s.ai;
    if (!s.ai) {
      $('canvas').before(source);
      source.hidden = false;
      workspace.classList.add('manualMode');
      $('editor').querySelector('.switcher').hidden = true;
      code.addEventListener('input', () => {
        clearTimeout(liveTimer);
        liveTimer = setTimeout(run, 250);
      });
    }
    if (s.draft) {
      $('hello').textContent = '저장한 작품을 불러왔어. 오늘은 어떤 부분을 바꿔 볼까?';
      for (const [i, text] of [
        '작품의 색을 바꿔 줘',
        '글자를 더 읽기 쉽게 해 줘',
        '지금 코드를 설명해 줘',
      ].entries()) {
        $('suggestions').children[i].querySelector('span').textContent = text;
      }
    }
    $('state').textContent = s.pending ? '검토 대기' : s.visible ? '전시 중' : s.draft ? '저장됨' : '';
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
      const status = cmd === 'save' ? '개인 저장 완료' : '제출 완료 · 검토 대기';
      $('state').textContent = dirty() ? '저장 전' : status;
      notice(dirty() ? status + ' · 방금 바꾼 부분은 다시 저장해 주세요.' : status);
    });
  const prompt = $('prompt'),
    feed = $('feed'),
    messages = $('messages');
  function bottom() {
    feed.scrollTop = feed.scrollHeight;
  }
  function say(text, kind = '') {
    const turn = el('div', '');
    turn.className = 'turn ' + kind;
    if (kind !== 'mine') {
      const name = el('div', 'AI 도우미');
      name.className = 'speaker';
      name.prepend($('ai').querySelector('.intro .buddy').cloneNode(true));
      turn.append(name);
    }
    const body = el('p', text);
    body.className = 'bubble';
    turn.append(body);
    messages.append(turn);
    bottom();
    return turn;
  }
  $('clearChat').onclick = () => {
    if (messages.childElementCount && confirm('현재 화면의 대화만 지울까요? 작품은 그대로 남아요.'))
      messages.replaceChildren();
  };
  for (const b of $('suggestions').children)
    b.onclick = () => {
      prompt.value = b.querySelector('span').textContent;
      prompt.focus();
    };
  prompt.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      if (!$('ask').disabled) $('ask').click();
    }
  };
  on($('ask'), async () => {
    const original = code.value,
      request = prompt.value.trim();
    if (!request) {
      prompt.focus();
      return;
    }

    if (new TextEncoder().encode(original).length > 10000)
      throw Error('작품이 길어요. 코드를 줄인 뒤 다시 요청해 주세요.');
    prompt.value = '';
    $('clearChat').disabled = true;
    const sent = say(request, 'mine');
    const pending = say('작품을 살펴보고 있어요', 'waiting');
    try {
      const result = await api('ai', {
        chat: true,
        prompt: request,
        code: original.trim() ? original : '<main></main>',
      });
      pending.remove();
      if (!lesson) return;
      if (result.code === null) {
        say(result.reply);
        return;
      }
      if (original !== code.value && !confirm('직접 편집한 코드를 AI 수정안으로 바꿀까요?')) {
        say('지금 편집 중인 작품을 그대로 두었어요.');
        return;
      }
      update(result.code);
      showCode(false);
      const turn = say(result.reply || '수정한 작품을 미리보기에서 확인해 봐.');
      action(turn, '수정 전으로 되돌리기', () => {
        if (code.value !== result.code && !confirm('이 요청 직전 모습으로 돌아갈까요?')) return;
        update(original);
        showCode(false);
      });
      bottom();
    } catch (e) {
      pending.remove();
      if (!lesson) return;
      sent.remove();
      say(e instanceof TypeError ? '연결이 끊겼어요. 인터넷 연결을 확인해 주세요.' : e.message, 'failed');
      bottom();
    } finally {
      $('clearChat').disabled = false;
    }
  });
}
async function desk(before) {
  const { rows, next, session: active, ready } = await api('desk', { before });
  session = active;
  if (active?.ends !== currentEnds) currentCode = '';
  $('current').hidden = !currentCode;
  $('classCode').textContent = currentCode;
  $('controlsAI').hidden = !ready;
  $('aiUnavailable').hidden = ready;
  $('liveState').textContent = active
    ? (active.ai ? 'AI 수업' : '직접 코딩') + ' · ' + time(active.ends) + ' 종료'
    : '입장 닫힘';
  $('stop').hidden = !active;
  $('start').textContent = active ? '새 수업 코드 발급' : '수업 코드 발급';
  $('start').disabled = false;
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
    $('useAI').onchange = () => {
      $('requirements').hidden = !$('useAI').checked;
      $('verified').checked = false;
    };
    $('conceal').onclick = () => {
      $('classCode').hidden = !$('classCode').hidden;
      $('conceal').textContent = $('classCode').hidden ? '다시 보기' : '가리기';
    };
    on($('start'), async () => {
      const ai = !$('controlsAI').hidden && $('useAI').checked;
      if (ai && !$('verified').checked) throw Error('학생 보호 조건을 먼저 확인해 주세요.');
      if (
        !confirm(
          (session ? '이전 수업이 종료되고 미저장 내용은 사라져요. ' : '') +
            (ai ? '사용량에 따라 비용이 발생하는 AI 수업' : '직접 코딩 수업') +
            '을 120분간 열까요?',
        )
      )
        return;
      if (
        $('codes').childElementCount &&
        !confirm('개인 코드를 모두 전달했나요? 발급 목록이 가려지고 다시 볼 수 없어요.')
      )
        return;
      $('codes').replaceChildren();
      const result = await api('start', { ai, verified: $('verified').checked });
      currentCode = result.lesson;
      currentEnds = result.ends;
      session = result;
      $('current').hidden = $('classCode').hidden = $('stop').hidden = false;
      $('classCode').textContent = currentCode;
      $('conceal').textContent = '가리기';
      $('useAI').checked = false;
      $('useAI').onchange();
      setTimeout(
        () => {
          if (currentEnds === result.ends) desk().catch((e) => notice(e.message));
        },
        Math.max(0, result.ends - Date.now() + 500),
      );
      await desk();
    });
    on($('stop'), async () => {
      if (!session || !confirm('학생들이 모두 저장했나요? 종료하면 입장이 닫히고 미저장 내용이 사라져요.'))
        return;
      await api('stop', { ends: session.ends });
      await desk();
    });
    $('logout').onclick = () => location.replace('./');
    on($('refresh'), desk);
    on($('open'), async () => {
      if (!confirm('새 학생용 개인 코드 6개를 만들까요? 기존 학생은 지난번 개인 코드를 쓰세요.')) return;
      const { seats } = await api('open');
      $('codes').replaceChildren();
      for (const s of seats) {
        const row = el('p', s.id.slice(0, 6) + ' · ' + s.code + ' ');
        action(row, '복사', async () => {
          await navigator.clipboard.writeText(s.code);
          notice('개인 코드 하나를 복사했어요.');
        });
        $('codes').append(row);
      }
      action($('codes'), '코드 가리기', () => $('codes').replaceChildren());
      await desk();
    });
    await desk();
    $('teacher').hidden = false;
  } else {
    $('viewer').hidden = false;
    if (!/^[a-f0-9]{32}$/.test(view)) throw Error('잘못된 주소예요.');
    const p = await api('view/' + view);
    $('viewer').querySelector('h1').textContent = p.title;
    preview($('viewer').querySelector('iframe'), p.code);
  }
}
init().catch((e) => notice(e.message));

window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
