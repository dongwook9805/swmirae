'use strict';
const base = 'https://swmirae-studio.donguk9805.workers.dev/api/';
const $ = (id) => document.getElementById(id);
const teacher = location.hash.startsWith('#teacher=');
const view = new URLSearchParams(location.search).get('view');
let galleryChannel;
try {
  galleryChannel = new BroadcastChannel('swmirae-gallery');
} catch {
  // On browsers without this channel, focus and periodic checks still work.
}
function galleryChanged() {
  galleryChannel?.postMessage('changed');
}
let lesson = '',
  session = null,
  currentCode = '',
  currentEnds = 0;
const time = (ends) =>
  new Date(ends).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' });
function lock() {
  key = lesson = '';
  window.onbeforeunload = null;
  $('libraryDialog').close();
  $('editor').hidden = true;
  location.replace($('practiceBadge').hidden ? './?closed' : './?practice=1&closed');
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
    credential || path === 'device-challenge' || path === 'device-login'
      ? {
          method: 'POST',
          keepalive: path === 'save',
          signal:
            path === 'status'
              ? AbortSignal.timeout(7000)
              : path === 'save' ||
                  path === 'submit' ||
                  path === 'withdraw' ||
                  path === 'test-week' ||
                  path === 'load' ||
                  path === 'list-works' ||
                  path === 'new-work' ||
                  path === 'complete-work' ||
                  path.startsWith('device-')
                ? AbortSignal.timeout(12000)
                : undefined,
          headers: {
            ...(credential
              ? { Authorization: credential.startsWith('Device ') ? credential : 'Bearer ' + credential }
              : {}),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(lesson ? { ...data, lesson } : data),
        }
      : { cache: 'no-store', signal: AbortSignal.timeout(12000) },
  );
  const out = await r.json();
  if (!r.ok) {
    if (r.status === 401 && lesson) lock();
    throw Object.assign(Error(out.error), { status: r.status });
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
function weekOptions(select) {
  for (let week = 1; week <= 8; week++) select.append(new Option(week + '주차', String(week)));
}
// Prices are relative to Sol. Real model IDs and prices are listed in _studio/README.md.
// Built here, not in the HTML, so a cached older page keeps working with this script.
function aiPicker() {
  const box = el('div', ''),
    model = el('select', ''),
    effort = el('select', '');
  box.className = 'aiPick';
  for (const [value, price] of [
    ['astra', '요금 4배'],
    ['sol', '기본'],
    ['terra', '요금 절반'],
    ['luna', '요금 1/20'],
  ])
    model.append(new Option(aiName(value) + ' · ' + price, value));
  for (const value of ['low', 'medium', 'high', 'xhigh']) effort.append(new Option(value));
  model.value = 'sol';
  model.setAttribute('aria-label', 'AI 모델');
  effort.setAttribute('aria-label', 'AI effort');
  model.title = 'AI 모델';
  effort.title = 'effort · 높을수록 오래 생각하고 요금이 늘어요';
  box.append(model, effort);
  return { box, model, effort };
}
const aiName = (model) => model[0].toUpperCase() + model.slice(1);
function savedIdeas(title, html) {
  const words = title + ' ' + html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ');
  if (/축구|야구|농구|선수|스포츠/.test(words))
    return [
      '선수마다 펼쳐 보는 소개를 만들자',
      '좋아하는 선수에 별표를 켤 수 있게 해 줘',
      '팀별로 카드를 분류해 줘',
    ];
  if (/체크|습관|할 일|계획|루틴|도전/.test(words) || /<input\b/i.test(html))
    return [
      '모두 체크하면 축하 문구를 보여 줘',
      '완료한 항목에는 줄을 그어 줘',
      '누르면 표시가 바뀌는 원리를 알려 줘',
    ];
  if (/퀴즈|문제|정답/.test(words))
    return [
      '정답을 보기 전에 힌트를 펼치게 해 줘',
      '같은 주제로 문제 하나를 더 내 줘',
      '정답을 펼치는 원리를 알려 줘',
    ];
  if (/여행|여정|여행지/.test(words))
    return [
      '여행 일정을 날짜별로 접어 보고 싶어',
      '준비물 체크리스트를 만들어 줘',
      '장소마다 추천 이유를 담아 줘',
    ];
  if (/도감|수집|동물|카드|모음/.test(words))
    return [
      '카드를 누르면 특징을 펼쳐 보여 줘',
      '좋아하는 카드에 표시할 수 있게 해 줘',
      '비슷한 카드를 한 줄에 모아 줘',
    ];
  if (/웹툰|만화|이야기/.test(words))
    return [
      '다음 장면을 눌러 펼치게 해 줘',
      '주인공 소개 카드를 추가해 줘',
      '등장인물마다 말풍선 색을 바꿔 줘',
    ];
  const topic = Array.from(title).slice(0, 15).join('');
  return [
    topic + '에 어울리는 기능 하나를 제안해 줘',
    /<details\b/i.test(html) ? '펼친 부분에 강조 색을 넣어 줘' : '내용을 접고 펼치는 버튼을 달아 줘',
    '작은 화면에서도 읽기 편하게 바꿔 줘',
  ];
}
function headingOf(value) {
  const template = document.createElement('template');
  template.innerHTML = value;
  const text = template.content.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim();
  return text
    ? Array.from(text)
        .slice(0, 24)
        .join('')
        .slice(0, 30)
        .replace(/[\uD800-\uDBFF]$/, '')
    : '';
}

// Only the standalone setup view creates a key. Granting access is an operator action
// outside the website. Student browsers never have to open a database.
const deviceFlag = 'swmirae-practice-linked';
const hex = (data) => Array.from(new Uint8Array(data), (n) => n.toString(16).padStart(2, '0')).join('');
async function deviceStore(value) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('swmirae-practice', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('identity');
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => reject(Error('브라우저 저장소를 열 수 없어요.'));
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('identity', value === undefined ? 'readonly' : 'readwrite');
      const keys = tx.objectStore('identity');
      const req =
        value === undefined
          ? keys.get('browser')
          : value === null
            ? keys.delete('browser')
            : keys.put(value, 'browser');
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(Error('브라우저 등록을 확인할 수 없어요.'));
    });
  } finally {
    db.close();
  }
}
async function setupBrowser() {
  if (window.top !== window.self) return;
  $('deviceSetup').hidden = false;
  let record = await deviceStore();
  if (!record) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
      'sign',
      'verify',
    ]);
    record = {
      publicKey: hex(await crypto.subtle.exportKey('raw', pair.publicKey)),
      privateKey: pair.privateKey,
    };
    await deviceStore(record);
  }
  localStorage.setItem(deviceFlag, '1');
  $('deviceKey').textContent = record.publicKey;
}
async function deviceTicket() {
  const device = await deviceStore();
  if (!device) {
    localStorage.removeItem(deviceFlag);
    return;
  }
  const { publicKey, privateKey } = device;
  const { nonce } = await api('device-challenge', { publicKey });
  const signature = hex(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      privateKey,
      new TextEncoder().encode('swmirae-studio/practice/v1:' + nonce),
    ),
  );
  const { token } = await api('device-login', { publicKey, nonce, signature });
  return 'Device ' + token;
}

function start() {
  const code = $('code'),
    title = $('title');
  let frame = $('editor').querySelector('iframe');
  title.value = '새 작품';
  code.value = '';
  let workId,
    storedTitle = title.value,
    week = 1,
    versions = [],
    selected,
    practice = false,
    sessionAI = false;
  const practiceLogin = new URLSearchParams(location.search).get('practice') === '1';
  if (practiceLogin) {
    $('lesson').value = 'TESTDESK';
    $('login').querySelector('.entry-tip').textContent =
      '강사 1인용 테스트예요. 유료 AI를 사용하면 요금이 발생해요. 120분 뒤 같은 개인 코드로 다시 입장할 수 있어요.';
  }
  function setWeek(value) {
    week = value;
    $('weekLabel').textContent = value + '주차';
    $('testWeek').value = String(value);
  }
  const originalSuggestions = Array.from(
    $('suggestions').querySelectorAll('span'),
    (item) => item.textContent,
  );
  function welcome() {
    const name = title.value || '새 작품',
      existing = !!code.value.trim();
    const suggestions = existing ? savedIdeas(name, code.value) : originalSuggestions;
    const last = versions.find((row) => row.title === name && row.code === code.value);
    $('feed').querySelector('.intro h2').textContent = existing
      ? '지난 작품을 이어서 만들어 볼까?'
      : '오늘은 뭘 만들어 볼까?';
    $('hello').textContent = existing
      ? (last ? last.week + '주차에 저장한 ' : '') +
        '「' +
        name +
        '」을 열었어. 오늘은 어떤 부분을 바꿔 볼까?'
      : '누가 쓰면 좋을지, 뭘 할 수 있으면 좋을지 한 문장으로 말해 줘.';
    $('prompt').placeholder = existing ? '다음엔 어떤 걸 바꿔 볼까?' : '나는 ___할 때 쓸 ___을 만들고 싶어';
    for (const [i, b] of [...$('suggestions').children].entries())
      b.querySelector('span').textContent = suggestions[i];
  }
  function emptyState(waiting = false) {
    const empty = !code.value.trim();
    $('emptyProject').hidden = !empty;
    frame.hidden = empty;
    $('emptyHeading').textContent = waiting ? '첫 아이디어를 살펴보고 있어' : '네 작품이 여기에 나타날 거야';
    $('emptyHint').textContent = waiting
      ? '완성되면 어떤 것부터 확인해 볼까?'
      : sessionAI
        ? '채팅창에 첫 아이디어를 적어 봐.'
        : '편집기에 HTML을 입력해 봐. 결과가 바로 보여.';
    $('tryOptions').hidden = !waiting;
    for (const b of $('tryOptions').children) {
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => {
        for (const item of $('tryOptions').children) item.setAttribute('aria-pressed', item === b);
        $('emptyHint').textContent = '좋아! 먼저 ' + b.textContent + '부터 확인해 보자.';
      };
    }
  }
  function showWeek(chosen) {
    selected = versions.find((v) => v.week === chosen);
    $('historyRestore').disabled = !selected;
    for (const b of $('historyList').children)
      b.setAttribute('aria-pressed', b.dataset.week === String(chosen));
    $('pastView').replaceChildren();
    if (!selected) {
      $('weekTitle').textContent = chosen + '주차';
      $('pastView').append(el('p', '아직 저장한 작품이 없어요.'));
      return;
    }
    const date = new Date(selected.updated).toLocaleDateString('ko-KR', {
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Seoul',
    });
    $('weekTitle').textContent = chosen + '주차 · ' + selected.title + ' · ' + date;
    const prior = el('iframe', '');
    prior.title = '주차별 작품 미리보기';
    prior.setAttribute('sandbox', '');
    preview(prior, selected.code);
    $('pastView').append(prior);
  }
  function historyVisibility(open) {
    $('historyPanel').hidden = !open;
    workspace.inert = open;
    $('editor').querySelector('.projectbar').inert = open;
    if (open) $('historyClose').focus();
    else {
      $('pastView').replaceChildren();
      $('historyOpen').focus();
    }
  }
  on($('historyOpen'), async () => {
    if (writing || dirty()) await flush();
    if (!lesson) return;
    $('historyList').replaceChildren();
    for (let n = 1; n <= 8; n++) {
      const recorded = versions.some((v) => v.week === n);
      const b = el('button', n + '주차');
      b.append(el('span', recorded ? '저장됨' : n === week ? '이번 주' : '미저장'));
      b.dataset.week = n;
      b.onclick = () => showWeek(n);
      $('historyList').append(b);
    }
    historyVisibility(true);
    const latest = versions.reduce((v, x) => (!v || v.updated < x.updated ? x : v), null);
    showWeek(latest?.week ?? week);
  });
  $('historyClose').onclick = () => historyVisibility(false);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('historyPanel').hidden) historyVisibility(false);
  });
  $('historyRestore').onclick = () => {
    if (
      !selected ||
      !confirm(selected.week + '주차 작품을 편집기에 불러올까요? 지금 저장하지 않은 내용은 바뀌어요.')
    )
      return;
    historyVisibility(false);
    title.value = selected.title;
    update(selected.code, 'preview');
    if (sessionAI) showCode(false);
    welcome();
    notice('작품을 불러왔어요. 편집하거나 저장을 누르면 ' + week + '주차에 반영돼요.');
  };
  weekOptions($('testWeek'));
  $('testWeek').onchange = async () => {
    if (!practice) return;
    const pick = Number($('testWeek').value);
    $('testWeek').disabled = true;
    try {
      if (!(await flush())) throw Error('작품을 먼저 저장한 뒤 주차를 바꿔 주세요.');
      await serialize(async () => {
        await api('test-week', { week: pick });
        setWeek(pick);
        notice('이제부터 바꾼 내용은 ' + pick + '주차에 기록돼요.');
      });
    } catch (e) {
      setWeek(week);
      notice(e.message);
    } finally {
      $('testWeek').disabled = false;
    }
  };
  const shortcut = $('ai').querySelector('.shortcut'),
    pick = aiPicker();
  pick.box.hidden = true;
  shortcut.after(pick.box);
  for (const field of ['model', 'effort']) {
    const select = pick[field],
      name = 'swmirae-practice-' + field;
    // A blocked store only means the choice is not remembered.
    try {
      const last = localStorage.getItem(name);
      if (Array.from(select.options, (o) => o.value).includes(last)) select.value = last;
    } catch {}
    select.onchange = () => {
      try {
        localStorage.setItem(name, select.value);
      } catch {}
    };
  }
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
    emptyState();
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
  function refresh(mode) {
    if (mode !== 'ai') messages.querySelector('.guideIdeas')?.remove();
    buttons();
    if (!stage.hidden) run();
    if (mode === 'preview') {
      clearTimeout(saveTimer);
      previewOnly = dirty();
      if (!conflict) state(previewOnly ? '불러옴 · 미저장' : '저장됨');
    } else schedule(mode === 'ai' ? 0 : 1000);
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
  function update(value, mode) {
    finishEdit();
    if (value !== code.value) remember(code.value);
    code.value = value;
    refresh(mode);
  }
  code.addEventListener('beforeinput', () => {
    if (editStart === null) editStart = code.value;
  });
  code.oninput = () => {
    clearTimeout(editTimer);
    editTimer = setTimeout(finishEdit, 600);
    schedule();
  };
  title.oninput = () => {
    schedule();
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
  // All writes for this tab share a queue. A delayed response can only acknowledge
  // its own snapshot. Edits made while it was in flight stay dirty.
  let revision = null,
    uncertain = null,
    endsAt = 0,
    writing,
    saveTimer,
    retryCount = 0,
    conflict = '',
    previewOnly = false;
  function serialize(fn) {
    const task = writing ? writing.then(fn, fn) : fn();
    writing = task;
    const finish = () => {
      if (writing === task) writing = null;
    };
    task.then(finish, finish);
    return task;
  }
  // Refuse local unlink while a different tab still has unsaved changes.
  const editLock = 'swmirae-practice-editing';
  let releaseEditing,
    generating = false;
  function protectEditing() {
    if (!key.startsWith('Device ') || !navigator.locks) return;
    if (!dirty() && !generating) {
      releaseEditing?.();
      releaseEditing = null;
    } else if (!releaseEditing) {
      const untilSaved = new Promise((resolve) => {
        releaseEditing = resolve;
      });
      navigator.locks.request(editLock, { mode: 'shared' }, () => untilSaved).catch(() => {});
    }
  }
  function state(text, kind = '') {
    protectEditing();
    $('state').textContent = text;
    $('state').dataset.kind = kind;
    $('state').title = conflict || text;
  }
  let shareVersion,
    visible = false,
    blocked = false,
    publishWarning = '';
  function sharing(s) {
    visible = !!s.visible;
    blocked = !!s.blocked;
    shareVersion = workId && typeof s.shareVersion === 'string' && s.shareVersion ? s.shareVersion : null;
    const direct = !!shareVersion && !blocked;
    const label = direct ? (visible ? '저장 · 갱신' : '저장 · 공개') : '비공개 저장';
    $('saveText').textContent = label;
    $('save').classList.toggle('primary', direct);
    $('submit').hidden = $('submit').disabled = !blocked || practice;
    $('shareInfo').dataset.mode = blocked ? 'blocked' : visible ? 'live' : 'private';
    $('shareState').textContent = blocked
      ? s.pending
        ? '검토 대기'
        : '공개 제한'
      : visible
        ? '전시 중'
        : shareVersion
          ? '비공개'
          : '전시 확인 필요';
    const target = practice ? '강사 작품' : '학생 작품';
    const detail = blocked
      ? '다시 공개하려면 선생님께 제출해 승인을 받아 주세요.'
      : !direct
        ? '공개 상태를 확인하지 못했어요. 지금은 개인 저장만 할 수 있어요.'
        : visible
          ? '‘저장 · 갱신’을 누르면 같은 링크의 공개 제목과 코드가 바뀌어요.'
          : '‘저장 · 공개’를 누르면 제목과 코드가 ' + target + '으로 전체 공개돼요.';
    $('shareHint').textContent = '자동 저장은 비공개예요. ' + detail + ' 이름·학교·연락처는 빼 주세요.';
    $('save').title = detail;
  }
  async function refreshSharing() {
    try {
      const { works } = await api('list-works');
      const current = works.find((work) => work.id === workId);
      if (lesson && current) return sharing(current);
    } catch {
      // Only an explicit save from a versioned state can publish.
    }
    if (lesson) sharing({ visible, blocked });
  }
  // Only a never-saved blank canvas may save just its name. Clearing the code
  // of an existing draft must not replace it or silently drop the local edit.
  function canSave() {
    return !!code.value.trim() || (!!workId && revision === null && !uncertain?.code.trim());
  }
  function schedule(delay = 1000) {
    clearTimeout(saveTimer);
    retryCount = 0;
    previewOnly = false;
    protectEditing();
    if (!lesson || conflict) return;
    if (!dirty() && !writing) return state(revision ? '저장됨' : '자동 저장 켜짐');
    if (!canSave()) return state('빈 작품 · 미저장');
    state('저장 대기 중');
    if (delay === 0 || endsAt - Date.now() <= 10000) auto();
    else saveTimer = setTimeout(auto, delay);
  }
  function auto() {
    clearTimeout(saveTimer);
    if (!lesson || previewOnly || conflict || !canSave()) return;
    return serialize(async () => {
      if (!lesson || previewOnly || conflict || !dirty() || !canSave()) return;
      await persist('save', project(), true);
    });
  }
  async function persist(cmd, data, automatic, publish) {
    if (!lesson || conflict) {
      if (conflict) notice(conflict);
      return;
    }
    if (!data.title.trim() || data.title === '새 작품') {
      const name = headingOf(data.code) || '새 작품';
      if (title.value === data.title && code.value === data.code) title.value = name;
      data.title = name;
    }
    const submitted = cmd === 'submit';
    state(submitted ? '제출 중…' : publish ? '전시관에 저장 중…' : '저장 중…');
    try {
      // The server may have committed a write even when we never saw the response.
      // Adopt its revision only if it matches our own attempt, never another tab's edits.
      if (uncertain) {
        const current = await api('load', { workId });
        if (!lesson) return;
        const ours = uncertain.code.trim()
          ? current.draft?.code === uncertain.code.trim() && current.draft?.title === uncertain.title.trim()
          : !current.draft && current.title === uncertain.title.trim();
        const unchanged =
          current.revision === revision && (current.draft || (current.title || '새 작품') === storedTitle);
        if (current.week !== week || (!unchanged && !ours))
          throw Object.assign(
            Error('다른 창에서 작품이나 주차가 바뀌었어요. 지금 코드를 내려받은 뒤 다시 입장해 주세요.'),
            { status: 409 },
          );
        sharing(current);
        revision = current.revision;
        versions = current.history;
        storedTitle = current.title || '새 작품';
        saved = JSON.stringify(current.draft || { title: storedTitle, code: '' });
        uncertain = null;
      }
      const result = await api(cmd, {
        ...data,
        workId,
        revision,
        expectedWeek: week,
        ...(publish ? { publish: true, shareVersion: publish.version } : {}),
        ...(revision === null && workId ? { previousTitle: storedTitle } : {}),
        ...(!data.code.trim() ? { emptyTitle: true, code: '' } : {}),
      });
      if (!lesson) return;
      revision = result.revision;
      retryCount = 0;
      const recorded = result.week || week;
      if (result.emptyTitle) storedTitle = result.title;
      else {
        versions = versions.filter((v) => v.week !== recorded);
        versions.push({ ...data, week: recorded, updated: result.updated || Date.now() });
      }
      if (!practice) setWeek(recorded);
      saved = JSON.stringify(data);
      let message = submitted ? '제출 완료 · 검토 대기' : automatic ? '자동 저장됨' : '비공개 저장 완료';
      if (publish) {
        if (result.published === true && typeof result.shareVersion === 'string' && result.shareVersion) {
          sharing({ visible: true, shareVersion: result.shareVersion });
          galleryChanged();
          publishWarning = '';
          message = publish.visible ? '저장 완료 · 전시 갱신' : '저장 완료 · 공개됨';
        } else {
          publishWarning = '공개 미확인';
          message = '공개 여부를 확인하지 못했어요. 내 프로젝트에서 확인해 주세요.';
          await refreshSharing();
        }
      } else if (submitted) {
        publishWarning = '';
        sharing({ visible, blocked, shareVersion, pending: true });
      } else if (!automatic) publishWarning = '';
      if (!dirty()) {
        previewOnly = false;
        if (publishWarning) state(publishWarning + ' · 개인 저장됨', 'error');
        else state(message, 'done');
      } else if (!previewOnly) {
        state(canSave() ? '저장 대기 중' : '빈 작품 · 미저장');
      }
      if (!automatic) notice(message);
    } catch (e) {
      if (!lesson) return;
      if (e.status === 412) {
        publishWarning = '전시 상태 변경';
        await refreshSharing();
        state(publishWarning, 'error');
        notice('공개 상태가 바뀌어 전시를 변경하지 않았어요. 내 프로젝트에서 확인해 주세요.');
      } else if (e.status === 409) {
        conflict = e.message;
        clearTimeout(saveTimer);
        state('저장 충돌', 'error');
        notice(conflict);
      } else if (!e.status || e.status >= 500 || e.status === 429) {
        uncertain ??= data;
        const retry = !previewOnly && dirty() && canSave();
        if (publish) publishWarning = '공개 미확인';
        state(
          publishWarning || (retry ? '저장 재시도 중' : submitted ? '제출 미확인' : '저장 미확인'),
          'error',
        );
        if (!automatic)
          notice(
            publish
              ? '공개 여부를 확인하지 못했어요. 개인 저장만 다시 시도해요.'
              : submitted
                ? '제출을 확인하지 못했어요. 검토 상태를 확인해 주세요.'
                : '저장 연결을 다시 시도할게요.',
          );
        // Only retry a private save, never an uncertain submission.
        if (retry) {
          clearTimeout(saveTimer);
          saveTimer = setTimeout(auto, Math.min(15000, 2000 * 2 ** Math.min(retryCount++, 3)));
        }
      } else {
        if (publish) publishWarning = '공개 실패';
        state(submitted ? '제출 실패' : publish ? publishWarning : '저장 실패', 'error');
        notice(e.message);
      }
      // A refused public write must not cancel a pending private autosave.
      if (
        publish &&
        e.status >= 400 &&
        e.status < 500 &&
        e.status !== 429 &&
        lesson &&
        !conflict &&
        !previewOnly &&
        dirty() &&
        canSave()
      ) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(auto, 250);
      }
    }
  }
  async function flush() {
    clearTimeout(saveTimer);
    if (writing) await writing.catch(() => {});
    if (dirty() && !previewOnly && !conflict) await auto();
    return !writing && !dirty();
  }
  function dirty() {
    return !!uncertain || saved !== JSON.stringify(project());
  }
  saved = JSON.stringify(project());
  window.onbeforeunload = (e) => {
    if (dirty() || writing) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  const saveOnHide = () => {
    if (dirty() || writing) auto();
  };
  window.addEventListener('pagehide', saveOnHide);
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
  const entryOptions = new URLSearchParams(location.search);
  if (entryOptions.has('closed')) {
    notice('수업이 종료됐어요. 다음 수업에서 다시 만나요!');
    history.replaceState(null, '', location.pathname + (practiceLogin ? '?practice=1' : ''));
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
    await enter(entry, token);
  });
  async function enter(entry, token) {
    const s = await api('load', { lesson: entry, library: true }, token);
    const linked = token.startsWith('Device ');
    if (linked && !s.practice) throw Error('강사 테스트 자리가 아니에요.');
    $('unlinkDevice').hidden = !linked;
    $('checkingDevice').hidden = true;
    key = token;
    lesson = entry;
    $('lesson').value = '';
    $('editor').hidden = false;
    sessionAI = s.ai;
    practice = s.practice === true;
    $('myProjects').hidden = !s.workId || !s.works;
    $('practiceBadge').hidden = pick.box.hidden = !practice;
    shortcut.hidden = practice;
    $('until').textContent = time(s.ends) + (practice ? ' 테스트 종료' : ' 수업 종료');
    endsAt = s.ends;
    const left = s.ends - Date.now();
    if (left > 300000)
      setTimeout(() => notice('수업이 5분 후에 끝나요. 저장 상태를 확인해 주세요.'), left - 300000);
    if (left > 10000) setTimeout(saveOnHide, left - 10000);
    if (left > 0) setTimeout(lock, left);
    let checking = false;
    function pause() {
      library.close();
      $('editor').hidden = true;
      $('reconnect').hidden = false;
    }
    async function verify() {
      if (checking || !lesson) return;
      checking = true;
      try {
        const current = await api('status');
        if (!lesson || current.ends !== s.ends) return lock();
        const reconnecting = !$('reconnect').hidden;
        $('editor').hidden = false;
        $('reconnect').hidden = true;
        if (reconnecting && dirty()) auto();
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
      if (document.hidden) saveOnHide();
      else {
        pause();
        verify();
      }
    });
    $('retry').onclick = verify;
    $('key').value = '';
    $('login').hidden = true;
    $('exit').hidden = false;
    openProject(s);
    $('save').disabled = false;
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
    if (linked) {
      window.addEventListener('storage', (event) => {
        if (lesson && (event.key === deviceFlag || event.key === null) && !event.newValue) lock();
      });
      if (sessionAI) $('prompt').focus();
    }
  }
  // Keep unsent text in this tab only, separate from saved conversations.
  const drafts = new Map();
  function openProject(s) {
    clearTimeout(editTimer);
    clearTimeout(liveTimer);
    clearTimeout(saveTimer);
    clearTimeout(timer);
    $('notice').hidden = true;
    if (workId && prompt.value) drafts.set(workId, prompt.value);
    else drafts.delete(workId);
    workId = s.workId;
    publishWarning = '';
    sharing(s);
    storedTitle = s.title || '새 작품';
    title.value = s.draft?.title || storedTitle;
    code.value = s.draft?.code || '';
    code.scrollTop = 0;
    saved = JSON.stringify(project());
    revision = s.revision ?? null;
    uncertain = editStart = selected = null;
    conflict = '';
    retryCount = 0;
    previewOnly = false;
    historyBack.length = historyForward.length = 0;
    versions = s.history || [];
    $('historyList').replaceChildren();
    $('pastView').replaceChildren();
    $('weekTitle').textContent = '';
    setWeek(s.week || 1);
    buttons();
    stage.classList.remove('narrow');
    $('phone').setAttribute('aria-pressed', 'false');
    run();
    if (sessionAI) {
      showCode(false);
      $('memory').checked = s.memory !== false;
      showMemoryHint();
      welcome();
      prompt.value = drafts.get(workId) || '';
      messages.replaceChildren();
      $('pastTurns').replaceChildren();
      $('pastChat').open = false;
      feed.scrollTop = 0;
      const turns = s.turns || [];
      $('pastChat').hidden = !turns.length;
      $('pastChat').querySelector('summary').textContent = '지난 대화 · ' + turns.length + '쌍';
      for (const item of turns) {
        $('pastTurns').append(el('strong', item.week + '주차'));
        say(item.prompt, 'mine', $('pastTurns'));
        say(item.reply, '', $('pastTurns'));
      }
    }
    state(s.draft ? '저장됨' : '자동 저장 켜짐');
  }
  const library = $('libraryDialog'),
    workList = $('libraryList'),
    toggle = $('toggleComplete'),
    controls = $('workSharing'),
    workLink = $('workLink'),
    withdraw = $('withdraw'),
    name = $('newWorkTitle');
  let creating;
  // The modal prevents edits while switching. Keep the editor inert through
  // reconnects too, since going offline can close a modal mid-request.
  async function libraryTask(message, task) {
    if (!library.open || library.hasAttribute('aria-busy')) return;
    library.setAttribute('aria-busy', 'true');
    workspace.inert = $('editor').querySelector('.projectbar').inert = true;
    $('libraryClose').disabled = true;
    workList.inert = true;
    $('newWork').disabled = name.disabled = true;
    $('libraryError').hidden = true;
    $('libraryStatus').textContent = message;
    $('libraryStatus').hidden = false;
    try {
      await task();
    } catch (e) {
      $('libraryError').textContent =
        e.status || !(e instanceof TypeError || e instanceof DOMException)
          ? e.message
          : '연결을 확인하지 못했어요. 인터넷 연결 후 다시 시도해 주세요.';
      $('libraryError').hidden = false;
    } finally {
      library.removeAttribute('aria-busy');
      workspace.inert = $('editor').querySelector('.projectbar').inert = false;
      $('libraryClose').disabled = false;
      workList.inert = false;
      $('newWork').disabled = name.disabled = !workList.childElementCount;
      $('libraryStatus').hidden = true;
    }
  }
  function displayWorks(works, withdrawOnly = false) {
    const current = works.find((work) => work.id === workId);
    if (!current) throw Error('내 프로젝트를 다시 열어 주세요.');
    sharing(current);
    $('libraryCount').textContent = works.length;
    controls.hidden = !visible;
    if (visible) {
      workLink.href = './?view=' + encodeURIComponent(workId);
      withdraw.disabled = !shareVersion;
      withdraw.onclick = () => {
        if (!confirm('전시관에서 이 작품을 내릴까요? 내 작품은 그대로 남아요. 직접 저장하면 다시 공개돼요.'))
          return;
        return libraryTask('전시를 내리고 있어요.', async () => {
          try {
            const next = await api('withdraw', { workId, shareVersion: current.shareVersion });
            galleryChanged();
            if (lesson) {
              displayWorks(next.works, withdrawOnly);
              if (withdrawOnly) notice('전시를 내렸어요. 편집 중인 내용은 아직 저장되지 않았어요.');
              else state('전시 내림 · 비공개', 'done');
            }
          } catch (e) {
            if (e.status === 412) {
              const next = await api('list-works');
              if (lesson) displayWorks(next.works, withdrawOnly);
            }
            throw e;
          }
        });
      };
    } else workLink.removeAttribute('href');
    // With an unsaved draft, keep project switching disabled but let the
    // owner take down the last public snapshot without losing local edits.
    if (withdrawOnly) {
      workList.before(controls);
      $('libraryError').textContent = conflict || '작품을 바꾸려면 편집 중인 내용을 먼저 저장해 주세요.';
      $('libraryError').hidden = false;
      return;
    }
    toggle.hidden = false;
    toggle.textContent = current.completed ? '제작 중으로 변경' : '제작 완료로 표시';
    toggle.disabled = !current.hasDraft;
    toggle.title = toggle.disabled
      ? '코드를 저장하면 완료로 표시할 수 있어요.'
      : '완료한 작품도 계속 수정할 수 있어요.';
    toggle.onclick = async () => {
      await libraryTask('제작 상태를 바꾸고 있어요.', async () => {
        const next = await api('complete-work', { workId, completed: !current.completed });
        if (lesson) displayWorks(next.works);
      });
      toggle.focus();
    };
    workList.replaceChildren();
    for (const work of [current, ...works.filter((w) => w !== current)]) {
      const row = $('workTemplate').content.firstElementChild.cloneNode(true);
      const card = row.querySelector('.workCard');
      card.dataset.workId = work.id;
      row.querySelector('strong').textContent = work.title || '새 작품';
      row.querySelector('.workStatus').textContent = [
        work === current && '열어 둔 작품',
        work.completed ? '제작 완료' : '제작 중',
        work.pending ? '검토 대기' : work.blocked && '공개 제한',
        work.visible ? '전시 중' : !work.blocked && '비공개',
      ]
        .filter(Boolean)
        .join(' · ');
      row.querySelector('.workDate').textContent = new Date(work.updated).toLocaleString('ko-KR', {
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Seoul',
      });
      if (work === current) {
        card.setAttribute('aria-current', 'true');
        card.onclick = () => library.close();
        row.append(toggle, controls);
      } else {
        card.onclick = () => switchWork(work.id);
      }
      if (work.completed) row.classList.add('finished');
      workList.append(row);
    }
    workList.scrollTop = 0;
  }
  function switchWork(nextId) {
    return libraryTask(nextId ? '작품을 열고 있어요.' : '새 프로젝트를 준비하고 있어요.', async () => {
      if (dirty() || writing || generating) throw Error('지금 작품을 먼저 저장한 뒤 다시 열어 주세요.');
      const requested = name.value.trim();
      // The same request can be retried after a timeout without duplicating a project.
      if (!nextId && creating?.title !== requested)
        creating = { requestId: crypto.randomUUID().replaceAll('-', ''), title: requested };
      const next = nextId
        ? await api('load', { workId: nextId, library: true })
        : await api('new-work', creating);
      if (!lesson) return;
      if (
        !next.workId ||
        (nextId && next.workId !== nextId) ||
        next.ends !== endsAt ||
        next.practice !== practice
      )
        throw Error('작품을 열지 못했어요. 다시 입장해 주세요.');
      creating = null;
      name.value = '';
      openProject(next);
      library.close();
    }).then(() => {
      if (!library.open && lesson && !$('editor').hidden) (sessionAI ? prompt : code).focus();
    });
  }
  $('newWorkForm').onsubmit = (e) => {
    e.preventDefault();
    if (!$('newWork').disabled) switchWork();
  };
  $('libraryClose').onclick = () => library.close();
  library.oncancel = (e) => {
    if (library.hasAttribute('aria-busy')) e.preventDefault();
  };
  $('myProjects').onclick = async () => {
    if (generating) return notice('AI가 작업을 마친 뒤 프로젝트를 바꿀 수 있어요.');
    if ($('ask').disabled || $('testWeek').disabled || $('historyOpen').disabled || $('exit').disabled)
      return notice('진행 중인 작업이 끝난 뒤 다시 눌러 주세요.');
    $('libraryCount').textContent = '';
    controls.hidden = toggle.hidden = true;
    workList.replaceChildren();
    library.showModal();
    await libraryTask('작품을 저장하고 목록을 확인하고 있어요.', async () => {
      const savedDraft = await flush();
      if (!lesson || !library.open) return;
      const { works } = await api('list-works');
      if (lesson) displayWorks(works, !savedDraft || !!conflict);
    });
    if (library.open) $('libraryClose').focus({ preventScroll: true });
  };
  on($('unlinkDevice'), async () => {
    if (
      !key.startsWith('Device ') ||
      !confirm(
        '이 브라우저의 자동 입장을 해제할까요? 다시 등록하려면 강사 승인이 필요해요. 작품은 그대로 남아요.',
      )
    )
      return;
    if (generating) throw Error('AI가 작업을 마친 뒤 해제해 주세요.');
    $('editor').inert = true;
    try {
      if (!(await flush())) throw Error('저장되지 않은 내용이 있어요. 저장한 뒤 해제해 주세요.');
      protectEditing();
      const unlink = async (lock) => {
        if (!lock) throw Error('다른 탭에 저장되지 않은 내용이 있어요. 저장한 뒤 해제해 주세요.');
        await api('device-unlink');
        clearTimeout(saveTimer);
        lesson = key = '';
        window.onbeforeunload = null;
        try {
          localStorage.removeItem(deviceFlag);
          await deviceStore(null);
        } finally {
          location.replace('./?student=1');
        }
      };
      if (navigator.locks) await navigator.locks.request(editLock, { ifAvailable: true }, unlink);
      else await unlink(true);
    } finally {
      if (lesson) $('editor').inert = false;
    }
  });
  on($('exit'), async () => {
    if ((await flush()) || confirm('저장되지 않은 내용이 있어요. 변경 사항을 버리고 나갈까요?')) {
      clearTimeout(saveTimer);
      lesson = key = '';
      window.onbeforeunload = null;
      if (practice) location.replace('./?student=1');
      else location.reload();
    }
  });
  for (const cmd of ['save', 'submit'])
    on($(cmd), async () => {
      if (!code.value.trim() && (cmd === 'submit' || !canSave())) throw Error('먼저 작품을 만들어 주세요.');
      const data = project();
      if (
        cmd === 'submit' &&
        (practice || !blocked || !confirm('작품에 개인정보가 없나요? 지금 버전을 선생님께 제출할까요?'))
      )
        return;
      // Capture the exact action seen by the user, even when another save is queued.
      const publish =
        cmd === 'save' && !blocked && shareVersion && data.code.trim()
          ? { version: shareVersion, visible }
          : null;
      clearTimeout(saveTimer);
      await serialize(() => persist(cmd, data, false, publish));
    });
  const prompt = $('prompt'),
    feed = $('feed'),
    messages = $('messages');
  function bottom() {
    feed.scrollTop = feed.scrollHeight;
  }
  function say(text, kind = '', destination = messages) {
    const turn = el('div', '');
    turn.className = 'turn ' + kind;
    if (kind !== 'mine') {
      const name = el('div', 'SW미래영재컴퓨터학원');
      name.className = 'speaker';
      name.prepend($('ai').querySelector('.intro .buddy').cloneNode(true));
      turn.append(name);
    }
    const body = el('p', text);
    body.className = 'bubble';
    turn.append(body);
    destination.append(turn);
    if (destination === messages) bottom();
    return turn;
  }
  function pickIdea(text) {
    if (prompt.value.trim() && prompt.value !== text && !confirm('지금 쓰던 문장을 이 제안으로 바꿀까?'))
      return;
    prompt.value = text;
    prompt.focus();
    prompt.setSelectionRange(text.length, text.length);
  }
  function guide(turn, result) {
    messages.querySelector('.guideIdeas')?.remove();
    if (!result.question || !result.ideas?.length) {
      prompt.placeholder = '다음엔 어떤 걸 해 볼까?';
      return;
    }
    const question = el('p', result.question);
    question.className = 'guideQuestion';
    const choices = el('div', '');
    choices.className = 'guideIdeas';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', '다음 아이디어를 골라 입력하기');
    result.ideas.forEach((text, i) => {
      const button = el('button', '');
      button.type = 'button';
      const number = el('span', String(i + 1));
      number.setAttribute('aria-hidden', 'true');
      button.append(number, el('span', text));
      button.onclick = () => pickIdea(text);
      choices.append(button);
    });
    turn.append(question, choices);
    prompt.placeholder = '위에서 골라도 되고, 네 생각을 적어도 돼';
    bottom();
  }
  const memoryHint = $('memoryHint').textContent;
  function showMemoryHint() {
    $('memoryHint').textContent = $('memory').checked
      ? memoryHint
      : '이번 요청과 코드만 OpenAI에 전송해요. 새 대화는 저장하지 않아요.';
  }
  $('memory').onchange = async () => {
    const choice = $('memory').checked;
    $('ask').disabled = $('memory').disabled = $('clearChat').disabled = true;
    try {
      await api('preference', { enabled: choice });
      notice(
        choice
          ? '모든 프로젝트에서 대화를 따로 기억할게요.'
          : '모든 프로젝트에서 새 대화를 기억하지 않아요. 지난 대화는 프로젝트별로 지울 수 있어요.',
      );
    } catch (e) {
      $('memory').checked = false;
      notice('설정을 저장하지 못했어요. 다음 입장 시 다시 확인해 주세요.');
    } finally {
      showMemoryHint();
      $('ask').disabled = $('memory').disabled = $('clearChat').disabled = false;
    }
  };
  on($('clearChat'), async () => {
    if (
      !confirm(
        '이 프로젝트에서 입력 중인 문장과 지난 대화, AI 기억을 지울까요? 작품과 제작 기록은 그대로 남아요.',
      )
    )
      return;
    $('ask').disabled = $('memory').disabled = true;
    try {
      await api('forget', { workId });
      drafts.delete(workId);
      prompt.value = '';
      messages.replaceChildren();
      $('pastTurns').replaceChildren();
      $('pastChat').hidden = true;
      $('pastChat').open = false;
      welcome();
      feed.scrollTop = 0;
      notice('대화와 AI 기억을 지웠어요.');
    } finally {
      $('ask').disabled = $('memory').disabled = false;
    }
  });
  for (const b of $('suggestions').children) b.onclick = () => pickIdea(b.querySelector('span').textContent);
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
    generating = true;
    protectEditing();
    $('clearChat').disabled = true;
    $('pastChat').open = false;
    $('memory').disabled = true;
    if (!original.trim()) {
      showCode(false);
      emptyState(true);
    }
    const sent = say(request, 'mine');
    const pending = say('작품을 살펴보고 있어요', 'waiting');
    const slow = setTimeout(() => {
      pending.querySelector('.bubble').textContent = '조금 더 생각하고 있어요. 이 창을 그대로 두세요';
    }, 20000);
    try {
      const result = await api('ai', {
        workId,
        chat: true,
        coach: true,
        memory: $('memory').checked,
        prompt: request,
        code: original.trim() ? original : '<main></main>',
        ...(practice ? { model: pick.model.value, effort: pick.effort.value } : {}),
      });
      pending.remove();
      if (!lesson) return;
      if (result.code === null) {
        guide(say(result.reply), result);
        return;
      }
      if (original !== code.value && !confirm('직접 편집한 코드를 AI 수정안으로 바꿀까요?')) {
        messages.querySelector('.guideIdeas')?.remove();
        say('지금 편집 중인 작품을 그대로 두었어요.');
        return;
      }
      if (!title.value.trim() || title.value === '새 작품') title.value = headingOf(result.code) || '새 작품';
      update(result.code, 'ai');
      showCode(false);
      const turn = say(result.reply || '수정한 작품을 미리보기에서 확인해 봐.');
      action(turn, '수정 전으로 되돌리기', () => {
        if (code.value !== result.code && !confirm('이 요청 직전 모습으로 돌아갈까요?')) return;
        update(original);
        showCode(false);
      });
      guide(turn, result);
      bottom();
    } catch (e) {
      pending.remove();
      if (!lesson) return;
      sent.remove();
      say(e instanceof TypeError ? '연결이 끊겼어요. 인터넷 연결을 확인해 주세요.' : e.message, 'failed');
      bottom();
    } finally {
      clearTimeout(slow);
      $('clearChat').disabled = false;
      $('memory').disabled = false;
      generating = false;
      protectEditing();
      if (!code.value.trim()) emptyState();
    }
  });
  async function begin() {
    if (window.top === window.self && !entryOptions.has('student') && !entryOptions.has('closed')) {
      try {
        if (localStorage.getItem(deviceFlag) === '1') {
          $('checkingDevice').hidden = false;
          const ticket = await deviceTicket();
          if (ticket) {
            await enter('TESTDESK', ticket);
            return;
          }
        }
      } catch (e) {
        if (lesson) throw e;
        if (e.status !== 401) notice('자동 입장을 확인하지 못했어요. 새로고침하거나 코드로 입장해 주세요.');
      } finally {
        $('checkingDevice').hidden = true;
      }
    }
    $('login').hidden = false;
    if (practiceLogin) $('key').focus();
  }
  return begin();
}
async function desk(before, reviewSeat, pages = []) {
  const {
    rows,
    next,
    session: active,
    ready,
  } = await api('desk', {
    before,
    reviewSeat,
    reviewBefore: pages.at(-1),
  });
  const refreshPage = () => desk(before, reviewSeat, pages);
  session = active;
  if (active?.ends !== currentEnds) currentCode = '';
  $('current').hidden = !currentCode;
  $('classCode').textContent = currentCode;
  $('controlsAI').hidden = !ready;
  $('aiUnavailable').hidden = ready;
  $('liveState').textContent = active
    ? (active.ai
        ? 'AI 수업 · ' + aiName(active.model ?? 'sol') + ' ' + (active.effort ?? 'low')
        : '직접 코딩') +
      ' · ' +
      time(active.ends) +
      ' 종료'
    : '입장 닫힘';
  $('stop').hidden = !active;
  $('start').textContent = active ? '새 수업 코드 발급' : '수업 코드 발급';
  $('start').disabled = false;
  const list = $('list');
  list.replaceChildren();
  if (!rows.length) {
    list.append(el('p', reviewSeat ? '이 자리를 찾을 수 없어요.' : '아직 발급한 자리가 없어요.'));
    if (reviewSeat) action(list, '전체 자리 목록으로', () => desk(before));
  }
  for (const row of rows) {
    const item = el('article', ''),
      id = row.id;
    const extra = row.extra || [];
    const reviews = [row, ...extra].filter((work) => work.pending || work.liveTitle);
    const awaiting = Number(!!row.pending) + (row.extraPending ?? extra.filter((w) => w.pending).length);
    const onDisplay = Number(!!row.liveTitle) + (row.extraVisible ?? extra.filter((w) => w.liveTitle).length);
    item.id = 'seat-' + id;
    item.append(
      el(
        'strong',
        [
          '자리 ' + id.slice(0, 6),
          awaiting ? '검토 대기 ' + awaiting + '개' : '검토 대기 없음',
          onDisplay && '전시 중 ' + onDisplay + '개',
        ]
          .filter(Boolean)
          .join(' · '),
      ),
    );
    if (reviewSeat || row.extraNext != null) {
      const nav = el('div', '');
      nav.className = 'reviewNav';
      item.append(nav);
      async function showPage(cursorStack) {
        await desk(before, cursorStack ? id : undefined, cursorStack);
        $('seat-' + id)?.scrollIntoView({ block: 'start' });
      }
      if (reviewSeat) {
        action(nav, '전체 자리 목록으로', () => showPage());
        if (pages.length) {
          action(nav, '처음 작품 보기', () => showPage([]));
          action(nav, '이전 작품 보기', () => showPage(pages.slice(0, -1)));
        }
      }
      if (row.extraNext != null)
        action(nav, reviewSeat ? '다음 작품 보기' : '해당 자리 작품 더 보기', () =>
          showPage([...pages, row.extraNext]),
        );
    }
    for (const work of reviews) {
      const workId = work.id;
      const number = '#' + workId.slice(0, 8);
      const review = el('section', '');
      review.className = 'reviewWork';
      item.append(review);
      const label = el('span', '작품 ' + number);
      label.className = 'reviewNumber';
      review.append(label);
      if (work.liveTitle) {
        const link = el('a', '공개본 보기 ↗ · ' + number);
        link.className = 'liveWork';
        link.href = './?view=' + encodeURIComponent(workId);
        link.target = '_blank';
        link.rel = 'noopener';
        review.append(el('p', '공개본 · ' + work.liveTitle), link);
        action(review, '전시 내리기', async () => {
          if (
            !confirm(
              '작품 ' + number + '을 비공개로 전환할까요? 학생이 다시 공개하려면 선생님의 승인이 필요해요.',
            )
          )
            return;
          await api('hide', { id, workId });
          galleryChanged();
          await refreshPage();
        });
      }
      if (work.pending) {
        const pending = JSON.parse(work.pending);
        review.append(el('h2', pending.title), el('pre', pending.code));
        const frame = el('iframe', '');
        frame.setAttribute('sandbox', '');
        frame.loading = 'lazy';
        frame.title = '제출본 ' + number;
        review.append(frame);
        preview(frame, pending.code);
        const agree = el('label', '작품과 개인정보를 검토했고 학생·보호자에게 공개 동의를 받았습니다. ');
        const check = el('input', '');
        check.type = 'checkbox';
        agree.prepend(check);
        review.append(agree, el('br', ''));
        action(review, '이 제출본 공개', async () => {
          if (!check.checked) throw Error('공개 동의를 확인하세요.');
          await api('publish', { id, workId, version: work.version, consent: true });
          galleryChanged();
          await refreshPage();
        });
      }
    }
    action(item, '자리 삭제', async () => {
      if (
        confirm('이 자리의 모든 프로젝트와 대화, 제작 기록, 제출본과 공개본을 삭제할까요? 되돌릴 수 없어요.')
      ) {
        await api('remove', { id });
        galleryChanged();
        await desk();
      }
    });
    list.append(item);
  }
  if (!reviewSeat && next) action(list, '이전 자리 보기', () => desk(next));
  if (!reviewSeat && before) action(list, '처음으로', () => desk());
}
async function init() {
  if (!teacher && !view) {
    if (new URLSearchParams(location.search).get('register') === '1') return setupBrowser();
    return start();
  }
  $('editor').hidden = true;
  if (teacher) {
    weekOptions($('lessonWeek'));
    const pick = aiPicker();
    pick.box.prepend('모델');
    pick.effort.before('effort');
    $('requirements').prepend(
      pick.box,
      el('p', 'effort가 높을수록 오래 생각하고 요금이 늘어요. xhigh는 답 하나에 몇 분 걸릴 수 있어요.'),
    );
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
            (ai
              ? '사용량에 따라 비용이 발생하는 AI 수업(' +
                aiName(pick.model.value) +
                ' ' +
                pick.effort.value +
                ')'
              : '직접 코딩 수업') +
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
      const result = await api('start', {
        week: Number($('lessonWeek').value),
        ai,
        verified: $('verified').checked,
        model: pick.model.value,
        effort: pick.effort.value,
      });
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
    const viewer = $('viewer'),
      caption = viewer.querySelector('small'),
      heading = viewer.querySelector('h1'),
      frame = viewer.querySelector('iframe'),
      status = $('viewStatus');
    viewer.hidden = false;
    if (!/^[a-f0-9]{32}$/.test(view)) {
      status.textContent = '작품 주소를 확인해 주세요.';
      return;
    }
    let displayed,
      loading = false,
      again = false;
    async function refreshView() {
      if (loading) {
        again = true;
        return;
      }
      loading = true;
      try {
        const p = await api('view/' + view);
        if (again) return;
        caption.textContent = p.instructor ? 'SW MIRAE　 /　 강사 작품' : 'SW MIRAE　 /　 학생 작품';
        heading.textContent = p.title;
        status.hidden = true;
        // Preserve an open accordion or checked item when the public code did not change.
        if (displayed !== p.code) preview(frame, p.code);
        displayed = p.code;
        frame.hidden = false;
      } catch (e) {
        if (again) return;
        displayed = undefined;
        frame.hidden = true;
        frame.removeAttribute('srcdoc');
        heading.textContent = '';
        caption.textContent = 'SW MIRAE';
        status.textContent =
          e.status === 404
            ? '지금은 공개되지 않은 작품이에요.'
            : '공개 상태를 확인하고 있어요. 연결이 돌아오면 다시 불러올게요.';
        status.hidden = false;
      } finally {
        loading = false;
        if (again) {
          again = false;
          refreshView();
        }
      }
    }
    const refreshVisible = () => {
      if (!document.hidden) refreshView();
    };
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    setInterval(refreshVisible, 20000);
    galleryChannel?.addEventListener('message', refreshView);
    await refreshView();
  }
}
init().catch((e) => notice(e.message));

window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
