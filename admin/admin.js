'use strict';

// Only this page consumes a launcher grant. Keep all grants out of storage,
// query strings, form values and links. A reload starts a new login.
(() => {
  const fragment = location.hash;
  const expired = new URLSearchParams(location.search).has('expired');
  const changed = new URLSearchParams(location.search).has('changed');
  // Keep the current login page across reloads without carrying over any
  // incoming query parameters or the one-time launcher fragment.
  const loginUrl = './?v=login8';
  history.replaceState(null, '', loginUrl);
  const loginForm = $('loginForm');
  const currentPassword = $('currentPassword');
  const enter = $('passwordLogin');
  const firstForm = $('firstPasswordForm');
  const firstPassword = $('firstPassword');
  const firstRepeat = $('firstRepeat');
  const createPassword = $('createPassword');
  const passwordForm = $('passwordForm');
  const oldPassword = $('oldPassword');
  const newPassword = $('newPassword');
  const repeatPassword = $('repeatPassword');
  const savePassword = $('savePassword');
  const loginMessage = $('loginMessage');
  const securityMessage = $('securityMessage');
  const accountForm = $('accountForm');
  const accountSeat = $('accountSeat');
  const accountPassword = $('accountPassword');
  const accountRepeat = $('accountRepeat');
  const accountSave = $('accountSave');
  const accountMessage = $('accountMessage');
  let accounts = [];
  let grant,
    timeout,
    activePage,
    started = false,
    leaving = false;
  let cursor = null,
    listing = 0,
    overviewRequest = 0;

  const koreanDate = (value) =>
    new Date(value).toLocaleString('ko-KR', {
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Seoul',
    });
  const amount = (value) => value.toLocaleString('ko-KR');
  const usd = (value) =>
    value > 0 && value < 0.01
      ? 'US$0.01 미만'
      : value.toLocaleString('ko-KR', { style: 'currency', currency: 'USD' });
  function tell(target, message, error = false) {
    target.dataset.error = String(error);
    target.textContent = message;
  }
  function reason(error) {
    if (error instanceof TypeError || error.name === 'TimeoutError')
      return '기기 설정과 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
    return error.message || '다시 시도해 주세요.';
  }

  async function publicLogin(path, data) {
    const response = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    const value = await response.json();
    if (!response.ok)
      throw Object.assign(Error(value.error || '강사실 연결에 실패했어요.'), { status: response.status });
    return value;
  }
  function clearScreen() {
    clearTimeout(timeout);
    firstForm.reset();
    passwordForm.reset();
    accountForm.reset();
    currentPassword.value = '';
    key = currentCode = '';
    session = grant = null;
    rosterDialog.close();
    $('teacher').hidden = true;
    for (const id of ['codes', 'classCode', 'list', 'activityList', 'worksList']) $(id).replaceChildren();
  }
  function closeSession(token) {
    return fetch(base + 'admin-logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: '{}',
      keepalive: true,
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
  }
  function endSession() {
    if (leaving) return;
    leaving = true;
    clearScreen();
    location.replace(loginUrl + '&expired=1');
  }
  window.addEventListener('admin-expired', endSession);
  window.addEventListener('pagehide', () => {
    if (leaving) return;
    leaving = true;
    const token = key;
    clearScreen();
    if (token) void closeSession(token).catch(() => {});
  });
  $('logout').onclick = async () => {
    if (leaving) return;
    leaving = true;
    const token = key;
    clearScreen();
    $('adminLogin').hidden = false;
    enter.disabled = true;
    tell(loginMessage, '강사실을 닫고 있어요.');
    try {
      const result = await closeSession(token);
      if (!result.ok && result.status !== 401) throw Error();
      location.replace(loginUrl);
    } catch {
      // The local secret is already gone. Don't claim the server revoked it.
      tell(
        loginMessage,
        '이 화면에서는 로그아웃했어요. 연결 오류로 서버의 로그인 종료 여부는 확인하지 못했어요.',
        true,
      );
      enter.disabled = false;
      enter.type = 'button';
      enter.onclick = () => location.reload();
      enter.textContent = '로그인 화면 다시 열기';
    }
  };

  function showSettings(value) {
    if (grant && grant.changedAt !== value.changedAt && !savePassword.disabled && newPassword.value) {
      newPassword.value = repeatPassword.value = '';
      tell(securityMessage, '다른 창에서 비밀번호가 변경됐어요. 새 비밀번호를 다시 입력해 주세요.', true);
    }
    grant = value;
    const launcher = grant.source === 'launcher';
    $('sessionSource').textContent = launcher ? '강사 Mac 실행기' : '비밀번호';
    $('adminExpiry').textContent = time(grant.expires) + ' 로그아웃';
    $('passwordState').textContent = grant.passwordSet
      ? grant.changedAt
        ? koreanDate(grant.changedAt) + ' 설정'
        : '설정됨'
      : '아직 설정하지 않았어요';
    passwordForm.hidden = false;
    $('verifyCurrent').hidden = launcher;
    oldPassword.disabled = launcher || savePassword.disabled;
    oldPassword.required = !launcher;
    savePassword.textContent = grant.passwordSet ? '비밀번호 변경' : '비밀번호 설정';
    clearTimeout(timeout);
    timeout = setTimeout(endSession, Math.max(0, grant.expires - Date.now()));
  }
  async function settings() {
    const info = await api('admin-session');
    if (!leaving) showSettings(info);
  }
  function matchingPasswords(input, repeat, message) {
    const password = input.value;
    const problem = passwordProblem(password);
    if (problem) {
      tell(message, problem, true);
      input.focus();
      return false;
    }
    if (password !== repeat.value) {
      tell(message, '두 비밀번호가 일치하지 않아요. 다시 입력해 주세요.', true);
      repeat.value = '';
      repeat.focus();
      return false;
    }
    return true;
  }
  passwordForm.onsubmit = async (event) => {
    event.preventDefault();
    if (!grant || leaving || savePassword.disabled) return;
    if (!matchingPasswords(newPassword, repeatPassword, securityMessage)) return;
    const password = newPassword.value;
    const { passwordSet, changedAt } = grant;
    const recheck = grant.source === 'password';
    if (passwordSet && !confirm('비밀번호를 변경할까요? 기존 비밀번호로 로그인한 모든 창에서 로그아웃돼요.'))
      return;
    savePassword.disabled = oldPassword.disabled = newPassword.disabled = repeatPassword.disabled = true;
    tell(securityMessage, '비밀번호를 저장하고 있어요.');
    try {
      const current = recheck ? await passwordFields(oldPassword.value, false) : undefined;
      const fields = await passwordFields(password, true);
      if (leaving) return;
      await api('admin-password', { ...fields, changedAt, current });
      if (leaving) return;
      if (recheck) {
        leaving = true;
        clearScreen();
        location.replace(loginUrl + '&changed=1');
        return;
      }
      tell(
        securityMessage,
        passwordSet
          ? '비밀번호를 변경하고 이전 비밀번호로 로그인한 세션을 모두 종료했어요.'
          : '비밀번호를 설정했어요. 이제 홈페이지 강사실에서 로그인할 수 있어요.',
      );
      try {
        await settings();
      } catch {
        tell(securityMessage, '비밀번호를 저장했어요. 로그인 설정을 다시 열면 현재 상태를 확인할 수 있어요.');
      }
    } catch (e) {
      if (!leaving) {
        tell(securityMessage, reason(e), true);
        await settings().catch(() => {});
      }
    } finally {
      passwordForm.reset();
      oldPassword.disabled = !recheck;
      savePassword.disabled = newPassword.disabled = repeatPassword.disabled = false;
    }
  };

  // ID and password for each teacher's own studio seat.
  const accountName = (account) => account.name || '이동욱 강사';
  const chosenAccount = () => accounts.find((account) => account.seat === accountSeat.value);
  function showAccount() {
    const account = chosenAccount();
    $('accountId').value = account?.login ?? '';
    accountPassword.value = accountRepeat.value = '';
    $('accountState').textContent = account?.login
      ? '지금 아이디: ' + account.login + ' (' + koreanDate(account.changedAt) + '에 정함)'
      : '아직 아이디가 없어요.';
    accountSave.textContent = account?.login ? '아이디·비밀번호 바꾸기' : '아이디 만들기';
    accountSave.disabled = !account;
  }
  async function showAccounts() {
    const chosen = accountSeat.value;
    const list = (await api('accounts')).accounts;
    if (leaving) return;
    accounts = list;
    accountSeat.replaceChildren(
      ...accounts.map((account) => {
        const option = el('option', accountName(account));
        option.value = account.seat;
        return option;
      }),
    );
    if (accounts.some((account) => account.seat === chosen)) accountSeat.value = chosen;
    showAccount();
  }
  accountSeat.onchange = () => {
    tell(accountMessage, '');
    showAccount();
  };
  accountForm.onsubmit = async (event) => {
    event.preventDefault();
    const account = chosenAccount();
    if (!account || leaving || accountSave.disabled) return;
    const id = $('accountId').value.trim();
    if (!id) {
      tell(accountMessage, '아이디를 입력해 주세요.', true);
      return $('accountId').focus();
    }
    if (!matchingPasswords(accountPassword, accountRepeat, accountMessage)) return;
    const name = accountName(account);
    if (
      account.login &&
      !confirm(name + ' 아이디와 비밀번호를 바꿀까요? 이전 비밀번호로 열어 둔 작업실은 닫혀요.')
    )
      return;
    const fields = [...accountForm.elements];
    for (const field of fields) field.disabled = true;
    tell(accountMessage, '저장하고 있어요.');
    try {
      const proof = await passwordFields(accountPassword.value, true, practiceLabel);
      if (leaving) return;
      const saved = await api('save-account', {
        seat: account.seat,
        changedAt: account.changedAt,
        id,
        ...proof,
      });
      if (leaving) return;
      tell(
        accountMessage,
        '저장했어요. 아이디: ' +
          saved.id +
          ' · ' +
          location.host +
          '/studio/ 에서 「선생님 로그인」을 누르고 들어가면 돼요.',
      );
      await showAccounts().catch(() => {});
    } catch (e) {
      if (leaving) return;
      tell(accountMessage, reason(e), true);
      if (e.status === 409) await showAccounts().catch(() => {});
    } finally {
      for (const field of fields) field.disabled = false;
    }
  };

  function usagePanel(rows) {
    const metrics = $('aiStats'),
      models = $('aiModels');
    const total = (field) => rows.reduce((acc, row) => acc + row[field], 0);
    const month = new Date().toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      timeZone: 'Asia/Seoul',
    });
    $('aiSummary').textContent = month + ' · 학생 수업만 집계해요. 강사 개인 사용은 제외돼요.';
    metrics.replaceChildren();
    for (const [label, value] of [
      ['AI 응답', amount(total('requests')) + '건'],
      ['입력 토큰', amount(total('input'))],
      ['출력 토큰', amount(total('output'))],
      ['예상 비용', usd(total('estimatedUsd'))],
    ]) {
      const box = el('div', '');
      box.append(el('span', label), el('strong', value));
      metrics.append(box);
    }
    models.replaceChildren();
    if (!rows.length) models.append(el('li', '이번 달에 기록된 사용량이 없어요.'));
    for (const row of rows) {
      const item = el('li', '');
      item.append(
        el('strong', aiName(row.model)),
        el(
          'span',
          amount(row.requests) +
            '건 · 입력 ' +
            amount(row.input) +
            ' · 출력 ' +
            amount(row.output) +
            ' · 예상 ' +
            usd(row.estimatedUsd),
        ),
      );
      models.append(item);
    }
    $('aiNote').textContent =
      '집계 기능을 켠 이후 사용량이 기록된 응답만 포함해요. 학원에 설정된 표준 단가로 계산한 추정치라 할인과 누락된 응답 등에 따라 실제 청구액과 다를 수 있어요.';
  }
  async function overview() {
    const request = ++overviewRequest;
    const data = await api('dashboard');
    if (leaving || request !== overviewRequest) return;
    $('countStudents').textContent = amount(data.students) + '명';
    $('countWorks').textContent = amount(data.works) + '개';
    $('countLive').textContent = amount(data.live) + '개';
    $('countPending').textContent = amount(data.pending) + '개';
    const activity = $('activityList');
    activity.replaceChildren();
    if (!data.recent.length) activity.append(el('li', '아직 전시 중인 학생 작품이 없어요.'));
    for (const row of data.recent) {
      const item = el('li', '');
      item.append(
        el('strong', row.title),
        el('span', row.nickname ? row.cohort + ' · ' + row.nickname : '미배정'),
        el('time', row.updated ? koreanDate(row.updated) : ''),
      );
      activity.append(item);
    }
    usagePanel(data.usage);
  }

  async function worksPage(more = false) {
    const list = $('worksList');
    const next = $('worksNext');
    const status = $('worksStatus');
    const request = ++listing;
    next.disabled = true;
    if (!more) {
      cursor = null;
      next.hidden = true;
      list.replaceChildren();
    }
    status.textContent = '학생 작품을 불러오고 있어요.';
    try {
      const data = await api('exhibited', { before: cursor });
      if (leaving || request !== listing) return;
      for (const item of data.items) {
        const row = el('article', '');
        const identity = item.nickname
          ? [item.cohort, managementNumber(item), item.nickname].join(' · ')
          : '미배정';
        const link = el('a', '공개본 보기 ↗');
        link.href = '../studio/?view=' + encodeURIComponent(item.workId);
        link.target = '_blank';
        link.rel = 'noopener';
        row.append(
          el('strong', item.title),
          el('p', identity + (item.updated ? ' · ' + koreanDate(item.updated) : '')),
          link,
        );
        action(row, '전시 내리기', async () => {
          if (
            !confirm(
              identity + '의 「' + item.title + '」 전시를 내릴까요? 다시 공개하려면 강사의 승인이 필요해요.',
            )
          )
            return;
          await api('hide', { id: item.seat, workId: item.workId });
          galleryChanged();
          row.remove();
          await worksPage();
        });
        list.append(row);
      }
      cursor = data.next;
      next.hidden = !cursor;
      status.textContent = list.childElementCount
        ? '현재 전시 중인 학생 작품이에요. 제출본 검토와 재승인은 학생 관리에서 할 수 있어요.'
        : '전시 중인 학생 작품이 없어요.';
    } catch (e) {
      if (request !== listing) return;
      status.textContent = reason(e);
      next.hidden = false;
      next.textContent = '다시 불러오기';
    } finally {
      if (request === listing) next.disabled = false;
    }
  }
  $('worksNext').onclick = () => {
    $('worksNext').textContent = '더 보기';
    void worksPage(!!cursor);
  };

  function moveTo(panel) {
    maskIssuedCodes();
    activePage = panel;
    if (panel !== 'security') {
      passwordForm.reset();
      accountForm.reset();
    }
    for (const page of document.querySelectorAll('[data-page]')) page.hidden = page.dataset.page !== panel;
    for (const button of document.querySelectorAll('.adminNav [data-panel]')) {
      if (button.dataset.panel === panel) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    if (panel !== 'lesson') {
      $('classCode').hidden = true;
      $('conceal').textContent = '다시 보기';
    }
    window.scrollTo(0, 0);
  }
  async function selectPanel(panel) {
    if (!key || leaving) return;
    moveTo(panel);
    try {
      if (panel === 'overview') await Promise.all([overview(), desk()]);
      else if (panel === 'students' || panel === 'lesson') await desk();
      else if (panel === 'works') await worksPage();
      else if (panel === 'ai') await overview();
      else if (panel === 'security') {
        tell(securityMessage, '');
        tell(accountMessage, '');
        await Promise.all([settings(), showAccounts()]);
      }
    } catch (e) {
      if (!leaving && activePage === panel) notice(reason(e));
    }
  }
  for (const control of document.querySelectorAll('[data-panel]')) {
    control.onclick = () => selectPanel(control.dataset.panel);
  }

  async function openDesk(token) {
    if (!/^[a-f0-9]{32}$/.test(token)) throw Error('강사실 로그인을 다시 시도해 주세요.');
    key = token;
    try {
      await settings();
    } catch (e) {
      key = '';
      throw e;
    }
    if (leaving) return;
    if (!started) {
      initDesk();
      started = true;
    }
    const setup = grant.source === 'launcher' && !grant.passwordSet;
    $('adminLogin').hidden = true;
    $('teacher').hidden = false;
    if (setup) {
      moveTo('security');
      tell(securityMessage, '홈페이지에서 로그인할 때 쓸 강사실 비밀번호를 설정해 주세요.');
      newPassword.focus();
    } else await selectPanel('overview');
  }
  async function signIn(launcherToken) {
    if (leaving || enter.disabled) return;
    const password = currentPassword.value;
    const problem = !launcherToken && passwordProblem(password);
    if (problem) {
      tell(loginMessage, problem, true);
      currentPassword.focus();
      return;
    }
    enter.disabled = currentPassword.disabled = true;
    tell(loginMessage, launcherToken ? '강사 Mac 실행기를 확인하고 있어요.' : '로그인하고 있어요.');
    try {
      await openDesk(
        launcherToken || (await publicLogin('admin-login', await passwordFields(password, false))).token,
      );
    } catch (e) {
      if (!leaving) tell(loginMessage, reason(e), true);
    } finally {
      currentPassword.value = '';
      if (!leaving) {
        enter.disabled = currentPassword.disabled = false;
        if (!key) currentPassword.focus();
      }
    }
  }

  // Re-check suspended tabs and revoke access after expiry even if the
  // browser delayed its timer while the Mac was asleep.
  window.addEventListener('blur', maskIssuedCodes);
  document.addEventListener('visibilitychange', () => {
    maskIssuedCodes();
    if (!key || leaving || !grant) return;
    if (document.hidden) {
      $('classCode').hidden = true;
      $('conceal').textContent = '다시 보기';
      return;
    }
    if (grant.expires <= Date.now()) return endSession();
    settings().catch((e) => {
      if (!leaving) notice(reason(e));
    });
  });
  if (window.top !== window.self) {
    enter.disabled = true;
    tell(loginMessage, '강사실을 새 탭에서 직접 열어 주세요.', true);
    return;
  }
  loginForm.onsubmit = (event) => {
    event.preventDefault();
    void signIn();
  };
  function showLogin(message = '', error = false) {
    $('loginHeading').textContent = '강사실 로그인';
    firstForm.reset();
    firstForm.hidden = true;
    firstForm.onsubmit = null;
    loginForm.hidden = $('setupHelp').hidden = false;
    enter.disabled = currentPassword.disabled = false;
    tell(loginMessage, message, error);
  }

  // The studio's non-exportable key can sign a separate, operator-approved
  // first setup. A studio ticket is never exchanged for an admin session.
  function showFirstPassword(device, nonce) {
    $('loginHeading').textContent = '강사실 비밀번호 설정';
    loginForm.hidden = $('setupHelp').hidden = true;
    firstForm.hidden = false;
    tell(loginMessage, '');
    firstForm.onsubmit = async (event) => {
      event.preventDefault();
      if (leaving || createPassword.disabled || !matchingPasswords(firstPassword, firstRepeat, loginMessage))
        return;
      createPassword.disabled = firstPassword.disabled = firstRepeat.disabled = true;
      tell(loginMessage, '비밀번호를 설정하고 있어요.');
      let created = false;
      try {
        const fields = await passwordFields(firstPassword.value, true);
        const statement = 'swmirae-admin/first/v1:' + nonce + ':' + fields.salt + ':' + fields.proof;
        const signature = hex(
          await crypto.subtle.sign(
            { name: 'ECDSA', hash: 'SHA-256' },
            device.privateKey,
            new TextEncoder().encode(statement),
          ),
        );
        if (leaving) return;
        await publicLogin('admin-first-password', { publicKey: device.publicKey, signature, ...fields });
        created = true;
        if (leaving) return;
        showLogin('비밀번호를 설정했어요. 강사실을 열고 있어요.');
        enter.disabled = currentPassword.disabled = true;
        const { token } = await publicLogin('admin-login', fields);
        if (!leaving) await openDesk(token);
      } catch (e) {
        if (leaving) return;
        if (created) showLogin('비밀번호를 설정했어요. 방금 정한 비밀번호로 로그인해 주세요.');
        else if (e.status === 403 || e.status === 409) showLogin(reason(e), true);
        else tell(loginMessage, reason(e), true);
      } finally {
        firstForm.reset();
        createPassword.disabled = firstPassword.disabled = firstRepeat.disabled = false;
      }
    };
  }
  async function begin() {
    if (/^#teacher=[a-f0-9]{32}$/.test(fragment)) {
      showLogin();
      return signIn(fragment.slice(9));
    }
    if (changed) return showLogin('비밀번호를 변경했어요. 새 비밀번호로 로그인해 주세요.');
    if (expired) return showLogin('로그인 시간이 끝났어요. 다시 로그인해 주세요.');
    try {
      if (localStorage.getItem(deviceFlag) === '1') {
        loginForm.hidden = $('setupHelp').hidden = true;
        $('loginHeading').textContent = '강사실';
        tell(loginMessage, '강사실을 열고 있어요.');
        const device = await deviceStore();
        if (device?.privateKey && device.publicKey) {
          const { nonce } = await publicLogin('admin-setup', { publicKey: device.publicKey });
          if (leaving) return;
          if (/^[a-f0-9]{32}$/.test(nonce)) return showFirstPassword(device, nonce);
        }
      }
    } catch {
      return showLogin('첫 설정 권한을 확인하지 못했어요. 처음이라면 새로고침해 주세요.');
    }
    showLogin();
  }
  void begin();
})();
