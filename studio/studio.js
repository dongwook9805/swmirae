'use strict';
const base = 'https://swmirae-studio.donguk9805.workers.dev/api/';
const $ = (id) => document.getElementById(id);
const isAdminPage = document.body.hasAttribute('data-admin');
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
// Once a minute at most, so a session the server keeps refusing never reloads in a loop.
function mayReopen() {
  try {
    const last = Number(sessionStorage.getItem('swmirae-reopened'));
    sessionStorage.setItem('swmirae-reopened', Date.now());
    return Date.now() - last > 60000;
  } catch {
    return false;
  }
}
// A teacher who signed in with an ID stays signed in for this tab only, so a reload does not ask again.
// Student works run in a separate origin and cannot read this.
const ticketKey = 'swmirae-practice-ticket';
function teacherTicket(value) {
  try {
    if (value === null) sessionStorage.removeItem(ticketKey);
    else if (value) sessionStorage.setItem(ticketKey, value);
    const ticket = sessionStorage.getItem(ticketKey);
    return /^[a-f0-9]{32}$/.test(ticket) ? ticket : null;
  } catch {
    return null;
  }
}
function lock() {
  const linked = key.startsWith('Device ');
  const byPassword = linked && key === 'Device ' + teacherTicket();
  key = lesson = '';
  window.onbeforeunload = null;
  $('libraryDialog').close();
  $('editor').hidden = true;
  // A registered browser or a saved sign-in opens again by itself and returns to the same work.
  if (linked && mayReopen()) return location.replace('./');
  if (byPassword) {
    teacherTicket(null);
    return location.replace('./?teacher=1&closed');
  }
  location.replace($('practiceBadge').hidden ? './?closed' : './?practice=1&closed');
}
let key = '',
  saved = '',
  timer;
function notice(s) {
  clearTimeout(timer);
  $('notice').hidden = false;
  $('notice').textContent = s;
  timer = setTimeout(() => ($('notice').hidden = true), 5400);
}
async function api(path, data = {}, credential = key) {
  if (isAdminPage && !credential) throw Error('강사실에 다시 로그인해 주세요.');
  const body = JSON.stringify(lesson ? { ...data, lesson } : data);
  const r = await fetch(
    base + path,
    credential || path.startsWith('device-') || path.startsWith('practice-')
      ? {
          method: 'POST',
          ...(isAdminPage ? { redirect: 'error', credentials: 'omit', cache: 'no-store' } : {}),
          // Browsers refuse a keepalive request over 64 KB, and a large game can exceed that.
          keepalive: path === 'save' && new Blob([body]).size < 60000,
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
                  path === 'check-task' ||
                  path === 'undo-plan' ||
                  path.startsWith('device-') ||
                  path.startsWith('practice-')
                ? AbortSignal.timeout(12000)
                : // The server gives up on its own well before this. It only covers a connection that went silent.
                  AbortSignal.timeout(430000),
          headers: {
            ...(credential
              ? { Authorization: credential.startsWith('Device ') ? credential : 'Bearer ' + credential }
              : {}),
            'Content-Type': 'application/json',
          },
          body,
        }
      : { cache: 'no-store', signal: AbortSignal.timeout(12000) },
  );
  const out = await r.json();
  if (!r.ok) {
    if (r.status === 401 && isAdminPage) window.dispatchEvent(new Event('admin-expired'));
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
// A work runs only inside play.html, in a sandbox whose origin is opaque and which cannot reach the network.
// Whatever comes back from it is untrusted: show it as text and never act on it alone.
const players = new Map(),
  records = new Map();
function player(title, code, { keep, lazy, on } = {}) {
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.setAttribute('sandbox', 'allow-scripts allow-forms');
  if (lazy) frame.loading = 'lazy';
  frame.src = '/studio/play.html?v=open1';
  players.set(frame, { code, keep, on });
  return frame;
}
window.addEventListener('message', (e) => {
  const kind = e.data?.studio;
  if (typeof kind !== 'string') return;
  for (const [frame, { code, keep, on }] of players) {
    if (!frame.isConnected) players.delete(frame);
    else if (frame.contentWindow === e.source) {
      // A work that reloads itself announces ready again and gets the same code back.
      if (kind === 'ready') e.source.postMessage({ code, store: records.get(keep) }, '*');
      const { store } = e.data;
      if (kind === 'store' && keep && Array.isArray(store) && JSON.stringify(store).length < 50000)
        records.set(keep, store);
      on?.(kind, e.data);
    }
  }
});
const scripted = (code) => /<script\b|\son[a-z]+\s*=/i.test(code);
function portfolioUrl(profile) {
  return '../gallery/creator/?id=' + encodeURIComponent(profile.creatorId);
}
// The same eight names as _studio/guide.mjs, for menus shown before any work is loaded.
const stageNames = ['기획', '첫 버전', '핵심 규칙', '화면 다듬기', '테스트', '나만의 기능', '정리', '발표'];
const weekName = (week) => week + '주차 · ' + stageNames[week - 1];
function weekOptions(select) {
  for (let week = 1; week <= 8; week++) select.append(new Option(weekName(week), String(week)));
}
// The teacher dashboard labels past usage by model.
const aiName = (model) => model[0].toUpperCase() + model.slice(1);
function savedIdeas(title, html) {
  const words =
    title + ' ' + html.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ');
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
// The slow hashing of a password happens here, and the password itself never leaves the browser.
// Treat the result as a secret too. Never persist or log it.
const practiceLabel = 'swmirae-practice/v1/';
async function passwordProof(password, salt) {
  if (!window.isSecureContext || !crypto.subtle)
    throw Error('학원 홈페이지의 안전한 연결에서 다시 열어 주세요.');
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  return hex(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: encoder.encode(salt) },
      material,
      256,
    ),
  );
}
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
async function copyKey() {
  const code = $('deviceKey');
  try {
    await navigator.clipboard.writeText(code.textContent);
    notice('복사했어요. 메시지에 붙여 넣어 보내 주세요.');
  } catch {
    getSelection().selectAllChildren(code);
    notice('코드를 선택해 두었어요. 직접 복사해 주세요.');
  }
}
async function setupBrowser() {
  on($('copyKey'), copyKey);
  if (window.top !== window.self) return;
  $('deviceSetup').hidden = false;
  // A browser inside another app has its own storage, so what it registers is not found again.
  if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FB_IAB|; wv\)/i.test(navigator.userAgent)) {
    $('deviceGuide').textContent =
      '이 앱 안에서는 등록할 수 없어요. 화면 메뉴에서 다른 브라우저로 열거나, 크롬 주소창에 아래 주소를 넣어 주세요.';
    $('deviceKey').textContent = location.origin + location.pathname + '?register=1';
    $('copyKey').textContent = '주소 복사';
    $('openLinked').hidden = true;
    return;
  }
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
  navigator.storage?.persist?.().catch(() => {});
  $('deviceKey').textContent = record.publicKey;
  // Opened again after approval, for example from a bookmark: go straight in.
  api('device-challenge', { publicKey: record.publicKey }).then(
    () => location.replace('./'),
    () => {},
  );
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
      '강사 1인용 테스트예요. 유료 AI를 사용하면 요금이 발생해요. 시간이 끝나면 같은 개인 코드로 다시 입장할 수 있어요.';
  }
  // Topic, features and weekly tasks from the server. Absent with a server that predates them.
  let plan = null;
  // The last question of an interview that was cut short, so a returning student answers that one.
  let asked = null;
  function setWeek(value) {
    const moved = week !== value;
    week = value;
    $('weekLabel').textContent = value + '주차';
    $('testWeek').value = String(value);
    if (moved) showMission();
  }
  const originalSuggestions = Array.from(
    $('suggestions').querySelectorAll('span'),
    (item) => item.textContent,
  );
  function welcome() {
    const name = title.value || '새 작품',
      existing = !!code.value.trim();
    $('feed').querySelector('.intro .guideIdeas')?.remove();
    $('feed').querySelector('.intro').classList.toggle('brief', !!plan?.topic);
    $('suggestions').hidden = false;
    if (plan && (plan.topic || !existing)) return welcomeStage(name);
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
  function welcomeStage(name) {
    const heading = $('feed').querySelector('.intro h2');
    $('suggestions').hidden = !!plan.topic || !!plan.cards.length;
    if (plan.topic) {
      heading.textContent = '「' + name + '」 이어서 만들자';
      $('hello').textContent =
        (week === 8 ? '드디어 마지막 단계야. ' : '이번에는 ' + stageNames[week - 1] + ' 단계야. ') +
        '위에서 할 일을 하나 골라 봐. 다른 걸 먼저 하고 싶으면 그냥 적어도 돼.';
      $('prompt').placeholder = '할 일을 고르거나 하고 싶은 걸 적어 봐';
      return;
    }
    if (plan.cards.length) {
      heading.textContent = '어떤 작품을 만들까?';
      $('hello').textContent = '네 이야기를 듣고 고른 주제야. 마음에 드는 걸 눌러 봐.';
      $('hello').after(choiceList(openChoices()));
      $('prompt').placeholder = '섞거나 바꾸고 싶으면 적어 봐';
      return;
    }
    if (asked) {
      heading.textContent = '하던 이야기를 이어서 하자';
      $('hello').textContent = asked.question;
      $('hello').after(choiceList(openChoices()));
      $('suggestions').hidden = true;
      $('prompt').placeholder = '골라도 되고, 네 생각을 적어도 돼';
      return;
    }
    heading.textContent = plan.started ? '하던 이야기를 이어서 하자' : '먼저 네 이야기를 들려줘';
    $('hello').textContent =
      (plan.started ? '' : '네가 좋아하는 걸로 작품을 만들 거야. ') + '요즘 제일 재미있는 게 뭐야?';
    const examples = ['게임하는 게 제일 재미있어', '동물 영상 보는 걸 좋아해', '잘 모르겠어. 같이 찾아보자'];
    for (const [i, b] of [...$('suggestions').children].entries())
      b.querySelector('span').textContent = examples[i];
    $('prompt').placeholder = '요즘 재미있는 걸 편하게 적어 봐';
  }
  function emptyState(waiting = false) {
    const empty = !code.value.trim();
    $('emptyProject').hidden = !empty;
    frame.hidden = empty;
    $('emptyHeading').textContent = waiting ? '첫 아이디어를 살펴보고 있어' : '네 작품이 여기에 나타날 거야';
    $('emptyHint').textContent = waiting
      ? '완성되면 어떤 것부터 확인해 볼까?'
      : sessionAI
        ? plan && !plan.topic
          ? '채팅으로 이야기하다가 주제를 고르면 첫 화면이 생겨.'
          : '채팅창에 첫 아이디어를 적어 봐.'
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
      $('weekTitle').textContent = weekName(chosen);
      $('pastView').append(el('p', '아직 저장한 작품이 없어요.'));
      return;
    }
    const date = new Date(selected.updated).toLocaleDateString('ko-KR', {
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Seoul',
    });
    $('weekTitle').textContent = chosen + '주차 · ' + selected.title + ' · ' + date;
    $('pastView').append(player('주차별 작품 미리보기', selected.code));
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
      b.append(el('small', stageNames[n - 1]));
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
        welcome();
        notice('이제부터 바꾼 내용은 ' + pick + '주차에 기록돼요.');
      });
    } catch (e) {
      setWeek(week);
      notice(e.message);
    } finally {
      $('testWeek').disabled = false;
    }
  };
  const project = () => ({ title: title.value, code: code.value });
  const workspace = $('editor').querySelector('.workspace'),
    stage = frame.parentElement,
    source = code.parentElement;
  // Built here, not in the HTML, so a cached older page keeps working with this script.
  const playBar = el('div', ''),
    halt = el('button', '멈춤');
  playBar.className = 'playBar';
  playBar.setAttribute('role', 'status');
  playBar.hidden = halt.hidden = true;
  halt.id = 'halt';
  halt.title = '작품 멈추기';
  stage.append(playBar);
  $('run').before(halt);
  function playNote(text, ...actions) {
    playBar.replaceChildren(el('span', text));
    for (const [label, fn] of actions) {
      const b = el('button', label);
      b.type = 'button';
      b.onclick = fn;
      playBar.append(b);
    }
    playBar.hidden = false;
  }
  const closeNote = ['닫기', () => (playBar.hidden = true)];
  const askAbout = (label, text) =>
    sessionAI
      ? [
          label,
          () => {
            playBar.hidden = true;
            pickIdea(text);
          },
        ]
      : closeNote;
  // A work that freezes the tab never reports that it started. Remember that across a reload,
  // so opening the project again does not freeze it again.
  const frozenKey = 'swmirae-running';
  let starting = false;
  function unfinished(id) {
    try {
      const last = localStorage.getItem(frozenKey);
      starting = id !== undefined;
      if (id === undefined) localStorage.removeItem(frozenKey);
      else localStorage.setItem(frozenKey, id);
      return last;
    } catch {
      return null;
    }
  }
  let rendered = '',
    heard = 0,
    grabKeys = false;
  function replaceFrame(next) {
    // A frame restored from a hidden tab can retain a non-rendering document in Chrome.
    frame.replaceWith(next);
    frame = next;
    emptyState();
  }
  function stopWork(text = '작품을 멈췄어요.') {
    heard = 0;
    unfinished();
    halt.hidden = true;
    const blank = el('iframe', '');
    blank.title = frame.title;
    blank.setAttribute('sandbox', '');
    replaceFrame(blank);
    playNote(text, ['다시 실행', () => run()]);
  }
  halt.onclick = () => stopWork();
  function run() {
    rendered = code.value;
    playBar.hidden = true;
    const live = scripted(rendered);
    halt.hidden = !live;
    heard = live ? Date.now() : 0;
    if (live) unfinished(workId || 'new');
    let told = false;
    const next = player(frame.title, rendered, {
      keep: workId,
      on(kind, data) {
        if (next !== frame) return;
        if (heard) heard = Date.now();
        if (kind === 'started') {
          unfinished();
          if (grabKeys) next.contentWindow.focus();
          grabKeys = false;
        }
        if (told || (kind !== 'error' && kind !== 'blocked')) return;
        told = true;
        const detail = String(data.text ?? '').slice(0, 160);
        if (kind === 'error')
          playNote(
            '작품에서 오류가 났어요. ' + detail,
            askAbout('AI에게 고쳐 달라고 하기', '작품에서 오류가 났어. 원인을 찾아서 고쳐 줘. ' + detail),
            closeNote,
          );
        else
          playNote(
            '작품에서는 다른 사이트로 연결하거나 인터넷의 그림과 도구를 가져올 수 없어요.',
            askAbout('AI에게 다른 방법 부탁하기', '인터넷에서 가져오는 것 대신 직접 그리거나 만들어 줘'),
            closeNote,
          );
      },
    });
    replaceFrame(next);
  }
  setInterval(() => {
    if (!heard) return;
    // Hidden frames are throttled by the browser, which is not the same as being stuck.
    if (document.hidden || stage.hidden) heard = Date.now();
    else if (Date.now() - heard > 8000) {
      playNote(
        '작품이 멈춘 것 같아요.',
        ['멈추기', () => stopWork()],
        [
          '기다리기',
          () => {
            heard = Date.now();
            playBar.hidden = true;
          },
        ],
      );
    }
  }, 1000);
  // Leaving normally before the start signal is not a freeze.
  window.addEventListener('pagehide', () => starting && unfinished());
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
    // Writing the first line by hand starts the work without a topic.
    if (plan && listed !== stageNow()) showMission();
    schedule();
  };
  title.oninput = () => {
    schedule();
  };
  code.onblur = finishEdit;
  $('showCode').onclick = () => showCode(true);
  $('showPreview').onclick = () => showCode(false);
  $('run').onclick = () => {
    grabKeys = true;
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
  let profile;
  function identify(student) {
    profile = student;
    $('studentName').hidden = !profile;
    $('studentName').textContent = profile?.nickname || '';
  }
  let author = '';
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
    const target = practice
      ? '강사 작품' + (author ? '(' + author + ')' : '')
      : profile
        ? '내 작품실'
        : '학생 작품';
    const detail = blocked
      ? '다시 공개하려면 선생님께 제출해 승인을 받아 주세요.'
      : !direct
        ? '공개 상태를 확인하지 못했어요. 지금은 개인 저장만 할 수 있어요.'
        : visible
          ? '‘저장 · 갱신’을 누르면 같은 링크의 공개 제목과 코드가 바뀌어요.'
          : '‘저장 · 공개’를 누르면 ' + target + '에 제목과 코드가 공개돼요.';
    $('shareHint').textContent =
      '자동 저장은 비공개예요. ' +
      detail +
      (profile ? ' 기수·닉네임도 공개돼요.' : '') +
      ' 이름·학교·연락처는 빼 주세요.';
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
  const teacherLogin = entryOptions.has('teacher');
  if (entryOptions.has('closed')) {
    notice(
      teacherLogin
        ? '로그인 시간이 끝났어요. 다시 로그인해 주세요.'
        : '수업이 종료됐어요. 다음 수업에서 다시 만나요!',
    );
    history.replaceState(
      null,
      '',
      location.pathname + (teacherLogin ? '?teacher=1' : practiceLogin ? '?practice=1' : ''),
    );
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
  function teacherError(message) {
    $('teacherError').textContent = message;
    $('teacherError').hidden = !message;
  }
  $('teacherId').oninput = $('teacherPassword').oninput = () => teacherError('');
  $('teacherEntry').onsubmit = async (event) => {
    event.preventDefault();
    const join = $('teacherJoin'),
      id = $('teacherId').value.trim(),
      password = $('teacherPassword').value;
    if (join.disabled) return;
    if (!id || !password) return teacherError('아이디와 비밀번호를 모두 입력해 주세요.');
    join.disabled = true;
    join.textContent = '로그인하고 있어요';
    teacherError('');
    try {
      const { salt } = await api('practice-salt', { id });
      const proof = await passwordProof(password, practiceLabel + salt);
      const { token } = await api('practice-login', { id, salt, proof });
      await enter('TESTDESK', 'Device ' + token, true);
      teacherTicket(token);
      $('teacherPassword').value = '';
    } catch (e) {
      const offline = e instanceof TypeError || e instanceof SyntaxError || e.name === 'TimeoutError';
      const message = offline ? '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.' : e.message;
      if (lesson) notice(message);
      else teacherError(message);
    } finally {
      join.disabled = false;
      join.textContent = '로그인';
    }
  };
  // byPassword: the teacher typed an ID and password, instead of using a registered browser.
  async function enter(entry, token, byPassword = false) {
    const s = await api('load', { lesson: entry, library: true }, token);
    const linked = token.startsWith('Device ');
    if (linked && !s.practice) throw Error('강사 테스트 자리가 아니에요.');
    $('unlinkDevice').hidden = !linked || byPassword;
    $('checkingDevice').hidden = true;
    key = token;
    lesson = entry;
    $('lesson').value = '';
    $('editor').hidden = false;
    sessionAI = s.ai;
    practice = s.practice === true;
    author = s.author || '';
    $('myProjects').hidden = !s.workId || !s.works;
    $('practiceBadge').hidden = !practice;
    if (author) $('practiceBadge').querySelector('span').textContent = author + ' · 유료 AI';
    $('until').textContent = time(s.ends) + (practice ? ' 테스트 종료' : ' 수업 종료');
    endsAt = s.ends;
    const left = s.ends - Date.now();
    if (left > 300000)
      setTimeout(
        () =>
          notice(
            linked
              ? byPassword
                ? '5분 뒤에 다시 로그인해야 할 수 있어요. 저장 상태를 확인해 주세요.'
                : '5분 뒤에 작업실을 새로 열어요. 저장 상태를 확인해 주세요.'
              : '수업이 5분 후에 끝나요. 저장 상태를 확인해 주세요.',
          ),
        left - 300000,
      );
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
    if (linked && !byPassword)
      window.addEventListener('storage', (event) => {
        if (lesson && (event.key === deviceFlag || event.key === null) && !event.newValue) lock();
      });
    if (linked && sessionAI) $('prompt').focus();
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
    identify(s.profile);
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
    plan = s.plan ?? null;
    asked = plan?.started && !plan.topic ? lastQuestion(s.turns?.at(-1)) : null;
    $('historyList').replaceChildren();
    $('pastView').replaceChildren();
    $('weekTitle').textContent = '';
    setWeek(s.week || 1);
    buttons();
    stage.classList.remove('narrow');
    $('phone').setAttribute('aria-pressed', 'false');
    if (scripted(code.value) && unfinished() === workId) {
      rendered = code.value;
      stopWork('지난번에 이 작품이 멈췄어요. 고친 뒤 실행하거나 다시 실행해 보세요.');
    } else run();
    if (sessionAI) {
      showCode(false);
      $('memory').checked = s.memory !== false;
      showMemoryHint();
      showMission();
      // Before the topic is chosen the conversation itself is the task, so leave the room to it.
      mission.open = !!plan?.topic && matchMedia('(min-width: 821px) and (min-height: 760px)').matches;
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
  function displayPortfolio(works) {
    const panel = $('myPortfolio'),
      link = $('portfolioLink'),
      copy = $('copyPortfolio'),
      message = $('portfolioStatus');
    panel.hidden = !profile;
    link.removeAttribute('href');
    link.hidden = copy.hidden = true;
    if (!profile) return;
    $('portfolioCohort').textContent = profile.cohort;
    $('portfolioName').textContent = profile.nickname + '의 작품실';
    const live = works.some((work) => work.visible);
    message.hidden = live;
    message.textContent = live ? '' : '작품을 공개하면 여기에 포트폴리오 주소가 생겨요.';
    if (live) {
      link.href = portfolioUrl(profile);
      link.hidden = copy.hidden = false;
    }
  }
  $('copyPortfolio').onclick = async () => {
    const link = $('portfolioLink');
    if (link.hidden) return;
    const message = $('portfolioStatus');
    try {
      await navigator.clipboard.writeText(link.href);
      message.textContent = '포트폴리오 주소를 복사했어요.';
    } catch {
      message.textContent = '포트폴리오 보기 링크에서 주소를 직접 복사해 주세요.';
    }
    message.hidden = link.hidden;
  };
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
    displayPortfolio(works);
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
        if (!lesson) return;
        if (plan) plan.done = current.completed ? plan.done & ~taskBit(8, 2) : plan.done | taskBit(8, 2);
        showMission();
        displayWorks(next.works);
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
    $('myPortfolio').hidden = controls.hidden = toggle.hidden = true;
    workList.replaceChildren();
    library.showModal();
    await libraryTask('작품을 저장하고 목록을 확인하고 있어요.', async () => {
      const savedDraft = await flush();
      if (!lesson || !library.open) return;
      const result = await api('list-works');
      if (!lesson || !library.open) return;
      if ('profile' in result) identify(result.profile);
      displayWorks(result.works, !savedDraft || !!conflict);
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
      const ticket = teacherTicket(),
        byPassword = ticket && key === 'Device ' + ticket;
      lesson = key = '';
      window.onbeforeunload = null;
      if (byPassword) {
        teacherTicket(null);
        await api('practice-logout', { lesson: 'TESTDESK' }, 'Device ' + ticket).catch(() => {});
        location.replace('./?teacher=1');
      } else if (practice) location.replace('./?student=1');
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
    // An answer taller than the panel is read from its first line, not from its last choice.
    const turn = messages.lastElementChild;
    if (turn && !turn.matches('.mine')) {
      const above = feed.getBoundingClientRect().top - turn.getBoundingClientRect().top;
      if (above > 0) feed.scrollTop -= above + 10;
    }
  }
  function say(text, kind = '', destination = messages) {
    const turn = el('div', '');
    turn.className = 'turn ' + kind;
    if (kind !== 'mine') {
      const name = el('div', 'SW미래영재컴퓨터학원');
      name.className = 'speaker';
      const mark = el('span', '');
      mark.className = 'mark';
      mark.setAttribute('aria-hidden', 'true');
      name.prepend(mark);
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
  // One line above the chat with this week's stage. Opening it shows the three tasks.
  const mission = el('details', '');
  mission.id = 'mission';
  mission.hidden = true;
  // A phone has no height to spare, so there the line scrolls away with the conversation.
  const compact = matchMedia('(max-width: 820px)');
  const placeMission = () => (compact.matches ? feed.prepend(mission) : feed.before(mission));
  compact.addEventListener('change', placeMission);
  placeMission();
  const taskBit = (stage, index) => 1 << ((stage - 1) * 3 + index);
  const tasksLeft = (stage) =>
    plan.stages[stage - 1].tasks.filter((_, index) => !(plan.done & taskBit(stage, index)));
  function taskRow(stage, index) {
    const text = plan.stages[stage - 1].tasks[index],
      row = el('li', ''),
      box = el('input', ''),
      begin = el('button', text);
    box.type = 'checkbox';
    box.checked = !!(plan.done & taskBit(stage, index));
    box.setAttribute('aria-label', text + ' 끝냄');
    // The box stays enabled while saving so that a keyboard user keeps their place.
    let busy = false;
    box.onchange = async () => {
      if (busy) return void (box.checked = !box.checked);
      const target = plan,
        id = workId,
        bit = taskBit(stage, index);
      busy = true;
      try {
        const { done } = await api('check-task', {
          workId: id,
          week: stage,
          task: index + 1,
          done: box.checked,
        });
        if (id !== workId) return;
        // Replies can arrive out of order, so take only the check this one is about.
        plan.done = (plan.done & ~bit) | (done & bit);
        if (target === plan) countTasks();
        else showMission();
      } catch (e) {
        box.checked = !box.checked;
        if (lesson) notice(e.status ? e.message : '체크를 저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
      } finally {
        busy = false;
      }
    };
    begin.type = 'button';
    begin.title = '이 할 일로 대화 시작하기';
    begin.onclick = () => pickIdea('「' + text + '」를 같이 해 보자. 뭐부터 하면 돼?');
    row.append(box, begin);
    return row;
  }
  // A work started in a later week still begins by finding its topic.
  const stageNow = () => (plan.topic || code.value.trim() ? week : 1);
  let listed = 0;
  function countTasks() {
    const left = tasksLeft(listed);
    const late = mission.querySelector('.missionLate'),
      rest = late?.querySelectorAll('input:not(:checked)').length;
    if (late)
      late.querySelector('summary').textContent = rest
        ? '지난 단계에서 남은 일 ' + rest + '개'
        : '지난 단계 일도 다 했어!';
    mission.querySelector('.missionNext').textContent = left.length
      ? '다음: ' + left[0]
      : '이번 단계 할 일을 다 했어!';
    mission.querySelector('.missionCount').textContent = 3 - left.length + '/3';
    mission.classList.toggle('cleared', !left.length);
  }
  function showMission() {
    mission.hidden = !plan;
    mission.replaceChildren();
    listed = 0;
    if (!plan) return;
    const summary = el('summary', ''),
      next = el('span', ''),
      count = el('span', ''),
      tasks = el('ul', '');
    next.className = 'missionNext';
    count.className = 'missionCount';
    const now = (listed = stageNow());
    summary.append(el('strong', now === week ? weekName(week) : '먼저 주제 찾기'), next, count);
    for (const index of [0, 1, 2]) tasks.append(taskRow(now, index));
    mission.append(summary, el('p', plan.stages[now - 1].goal), tasks);
    const late = el('ul', '');
    for (let stage = 1; plan.topic && stage < week; stage++)
      for (const index of [0, 1, 2])
        if (!(plan.done & taskBit(stage, index))) late.append(taskRow(stage, index));
    if (late.childElementCount) {
      const rest = el('details', '');
      rest.className = 'missionLate';
      rest.append(el('summary', ''), late);
      mission.append(rest);
    }
    countTasks();
  }
  // Refusing an answer, or taking it back, also takes back the topic and checks that came with it.
  async function undoPlan(result, turn, named) {
    if (!result.plan) return;
    const id = workId,
      given = title.value;
    let answer;
    try {
      answer = await api('undo-plan', { workId: id, turn: result.plan.turn });
    } catch {
      if (!lesson || id !== workId) return;
      plan = result.plan;
      showMission();
      notice('작품은 그대로 두었지만 주제와 할 일은 되돌리지 못했어요. 인터넷 연결을 확인해 주세요.');
      return;
    }
    if (!lesson || id !== workId) return;
    plan = answer.plan;
    showMission();
    // Only the latest answer can be taken back this way. An older one gives back just the code.
    if (!answer.undone) return;
    turn.querySelector('.doneNote')?.remove();
    if (given === result.plan.topic && plan.topic !== given && named !== given) {
      title.value = named;
      schedule();
    }
    if (openChoices().length && !code.value.trim()) {
      say('주제를 고르기 전으로 돌아왔어. 다시 골라 봐.').append(choiceList(openChoices()));
      bottom();
    }
  }
  // What the AI just finished, so the student sees the checklist move without opening it.
  function takePlan(next, turn) {
    const finished = [];
    if (plan)
      for (let stage = 1; stage <= week; stage++)
        for (const index of [0, 1, 2])
          if (next.done & ~plan.done & taskBit(stage, index))
            finished.push(next.stages[stage - 1].tasks[index]);
    if (
      next.topic &&
      next.topic !== plan?.topic &&
      ['', '새 작품', plan?.topic].includes(title.value.trim())
    ) {
      title.value = next.topic;
      schedule();
    }
    plan = next;
    showMission();
    if (finished.length) {
      const note = el('p', '할 일 완료 · ' + finished.join(', '));
      note.className = 'doneNote';
      turn.append(note);
    }
  }
  // What a student can still answer before a topic is chosen.
  const openChoices = () =>
    plan?.topic ? [] : plan?.cards.length ? [...topicChoices(), '다른 주제도 보여 줘'] : (asked?.ideas ?? []);
  function lastQuestion(turn) {
    const lines = turn?.reply.split('\n') ?? [],
      first = lines.findIndex((line) => line.startsWith('① '));
    return first > 0
      ? { question: lines[first - 1], ideas: lines.slice(first).map((v) => v.slice(2)) }
      : null;
  }
  const topicChoices = () =>
    plan?.topic
      ? []
      : (plan?.cards ?? []).map(({ title, why }) => ({
          title,
          why,
          text: '「' + title + '」 이걸로 정할래!',
        }));
  function choiceList(items) {
    const choices = el('div', '');
    choices.className = 'guideIdeas';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', '다음 아이디어를 골라 입력하기');
    items.forEach((item, i) => {
      const button = el('button', ''),
        number = el('span', String(i + 1)),
        label = el('span', item.title ?? item);
      button.type = 'button';
      number.setAttribute('aria-hidden', 'true');
      if (item.title) {
        button.className = 'topicCard';
        if (item.why) label.append(el('small', item.why));
      }
      button.append(number, label);
      button.onclick = () => pickIdea(item.text ?? item);
      choices.append(button);
    });
    return choices;
  }
  function guide(turn, result) {
    messages.querySelector('.guideIdeas')?.remove();
    const cards = result.plan ? topicChoices() : [];
    if (!result.question || !result.ideas?.length) {
      prompt.placeholder = '다음엔 어떤 걸 해 볼까?';
      if (cards.length) turn.append(choiceList(cards));
      bottom();
      return;
    }
    const question = el('p', result.question);
    question.className = 'guideQuestion';
    turn.append(question, choiceList([...cards, ...result.ideas]));
    prompt.placeholder = '위에서 골라도 되고, 네 생각을 적어도 돼';
    bottom();
  }
  const memoryHint = $('memoryHint').textContent;
  function showMemoryHint() {
    $('memoryHint').textContent = $('memory').checked
      ? memoryHint
      : '이번 요청과 코드, 추천하거나 정한 주제와 할 일만 OpenAI에 전송해요. 새 대화는 저장하지 않아요.';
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
        '이 프로젝트에서 입력 중인 문장과 지난 대화, AI 기억을 지울까요? 작품과 정한 주제, 제작 기록은 그대로 남아요.',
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
      asked = null;
      if (plan) Object.assign(plan, { cards: [], started: false });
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

    if (new TextEncoder().encode(original).length > 40000)
      throw Error('작품이 길어요. 코드를 줄인 뒤 다시 요청해 주세요.');
    prompt.value = '';
    generating = true;
    protectEditing();
    $('clearChat').disabled = true;
    $('pastChat').open = false;
    $('memory').disabled = true;
    if (!original.trim()) {
      showCode(false);
      emptyState(!plan || !!plan.topic || !!plan.cards.length);
    }
    const talking = !!plan && !plan.topic && !original.trim();
    mission.open = false;
    const sent = say(request, 'mine');
    const pending = say(talking ? '이야기를 읽고 있어요' : '작품을 살펴보고 있어요', 'waiting');
    const waits = [
      [20000, '조금 더 생각하고 있어요. 이 창을 그대로 두세요'],
      [60000, '아직 만들고 있어요. 큰 작품은 몇 분 걸릴 수 있어요'],
    ].map(([ms, text]) => setTimeout(() => (pending.querySelector('.bubble').textContent = text), ms));
    try {
      const result = await api('ai', {
        workId,
        chat: true,
        coach: true,
        guide: true,
        memory: $('memory').checked,
        prompt: request,
        code: original.trim() ? original : '<main></main>',
      });
      pending.remove();
      if (!lesson) return;
      if (result.plan) asked = null;
      if (result.code === null) {
        const turn = say(result.reply);
        if (result.plan) takePlan(result.plan, turn);
        guide(turn, result);
        return;
      }
      if (original !== code.value && !confirm('직접 편집한 코드를 AI 수정안으로 바꿀까요?')) {
        messages.querySelector('.guideIdeas')?.remove();
        await undoPlan(result, say('지금 편집 중인 작품을 그대로 두었어요.'), title.value);
        return;
      }
      const named = title.value;
      if (!title.value.trim() || title.value === '새 작품')
        title.value = result.plan?.topic || headingOf(result.code) || '새 작품';
      update(result.code, 'ai');
      showCode(false);
      const turn = say(result.reply || '수정한 작품을 미리보기에서 확인해 봐.');
      if (result.plan) takePlan(result.plan, turn);
      action(turn, '수정 전으로 되돌리기', async () => {
        if (generating) throw Error('AI가 답을 마친 뒤 되돌릴 수 있어요.');
        if (code.value !== result.code && !confirm('이 요청 직전 모습으로 돌아갈까요?')) return;
        update(original);
        showCode(false);
        await undoPlan(result, turn, named);
      });
      guide(turn, result);
      bottom();
    } catch (e) {
      pending.remove();
      if (!lesson) return;
      sent.remove();
      // Give the sentence back so a short outage does not mean typing it again.
      if (!prompt.value) prompt.value = request;
      const lost =
        e.name === 'TimeoutError'
          ? '답이 오지 않아요. 잠시 뒤 다시 보내 주세요.'
          : '연결이 끊겼어요. 인터넷 연결을 확인해 주세요.';
      const turn = say(e.status ? e.message : lost, 'failed');
      // The greeting, and any choices in it, makes way for the first message.
      if (openChoices().length && !code.value.trim() && !messages.querySelector('.guideIdeas'))
        turn.append(choiceList(openChoices()));
      bottom();
    } finally {
      waits.forEach(clearTimeout);
      $('clearChat').disabled = false;
      $('memory').disabled = false;
      generating = false;
      protectEditing();
      if (!code.value.trim()) emptyState();
    }
  });
  // The entry form asks for a class code, which the owner of a registered browser does not have.
  function deviceHelp(refused) {
    const help = el(
        'p',
        refused ? '이 기기는 아직 등록되지 않았거나 등록이 풀렸어요. ' : '등록한 기기예요. ',
      ),
      link = el('a', refused ? '아이디로 로그인 →' : '작업실 바로 열기 →');
    help.className = 'deviceHelp';
    link.href = refused ? './?teacher=1' : './';
    help.append(link);
    $('entryHeading').after(help);
  }
  function showTeacher(message = '') {
    $('studentEntry').hidden = true;
    $('teacherEntry').hidden = false;
    $('login').setAttribute('aria-labelledby', 'teacherHeading');
    $('login').hidden = false;
    teacherError(message);
    if (matchMedia('(hover: hover)').matches) $('teacherId').focus();
  }
  async function begin() {
    let linked = false,
      refused = false;
    const top = window.top === window.self,
      ticket = top && !entryOptions.has('student') && !entryOptions.has('closed') && teacherTicket();
    if (ticket) {
      $('checkingDevice').hidden = false;
      try {
        await enter('TESTDESK', 'Device ' + ticket, true);
        return;
      } catch (e) {
        if (lesson) throw e;
        if (e.status === 401) teacherTicket(null);
        return showTeacher(
          e.status === 401
            ? '로그인 시간이 끝났어요. 다시 로그인해 주세요.'
            : '연결하지 못했어요. 새로고침하거나 다시 로그인해 주세요.',
        );
      } finally {
        $('checkingDevice').hidden = true;
      }
    }
    if (teacherLogin && top) return showTeacher();
    if (top) {
      try {
        linked = localStorage.getItem(deviceFlag) === '1';
        if (linked && !entryOptions.has('student') && !entryOptions.has('closed')) {
          $('checkingDevice').hidden = false;
          const ticket = await deviceTicket();
          if (ticket) {
            await enter('TESTDESK', ticket);
            return;
          }
          linked = false;
        }
      } catch (e) {
        if (lesson) throw e;
        refused = e.status === 401;
        if (!refused) notice('자동 입장을 확인하지 못했어요. 새로고침하거나 코드로 입장해 주세요.');
      } finally {
        $('checkingDevice').hidden = true;
      }
    }
    if (linked) deviceHelp(refused);
    $('login').hidden = false;
    if (practiceLogin) $('key').focus();
  }
  return begin();
}
async function init() {
  // Keep the original Mac shortcut usable. Replace the transient fragment
  // before painting any studio content or attempting student auto-login.
  if (location.hash.startsWith('#teacher=')) {
    const fragment = location.hash;
    history.replaceState(null, '', location.pathname);
    location.replace('../admin/?v=login8' + (/^#teacher=[0-9a-f]{32}$/.test(fragment) ? fragment : ''));
    return;
  }
  if (!view) {
    if (new URLSearchParams(location.search).get('register') === '1') return setupBrowser();
    return start();
  }
  $('editor').hidden = true;
  const viewer = $('viewer'),
    caption = viewer.querySelector('small'),
    heading = viewer.querySelector('h1'),
    status = $('viewStatus'),
    creator = $('creatorLink');
  let frame = viewer.querySelector('iframe');
  const show = (next) => {
    frame.replaceWith(next);
    frame = next;
  };
  function showCreator(profile) {
    creator.hidden = !profile;
    creator.removeAttribute('href');
    creator.textContent = '';
    if (profile) {
      creator.href = portfolioUrl(profile);
      creator.textContent = profile.cohort + ' · ' + profile.nickname + '의 작품실 ↗';
    }
  }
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
      caption.textContent =
        'SW MIRAE　 /　 ' + (p.instructor ? (p.author ? p.author + ' 작품' : '강사 작품') : '학생 작품');
      showCreator(p.profile);
      heading.textContent = p.title;
      status.hidden = true;
      // Preserve an open accordion or checked item when the public code did not change.
      if (displayed !== p.code) show(player('전시 작품', p.code, { keep: view }));
      displayed = p.code;
    } catch (e) {
      if (again) return;
      displayed = undefined;
      // Removing the frame also stops any sound or timer in a work that was just taken down.
      const blank = el('iframe', '');
      blank.hidden = true;
      show(blank);
      heading.textContent = '';
      showCreator(null);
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
if (!isAdminPage) init().catch((e) => notice(e.message));

window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
