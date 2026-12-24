'use strict';
// Class and roster actions use the same in-memory grant as the dashboard.
const roomKey = ({ cohort, room }) => JSON.stringify([cohort, room]);
const managementNumber = ({ room, number }) => room + '-' + String(number).padStart(2, '0');
let rosterFilter = 'all',
  deskRequest = 0;
function updateClasses(classes) {
  const filter = $('classFilter');
  const ready = Array.isArray(classes);
  $('rosterUnavailable').hidden = ready;
  $('open').disabled = filter.disabled = !ready;
  if (!ready) return;
  filter.replaceChildren(new Option('전체 기수와 반', 'all'));
  const cohorts = new Set();
  for (const group of classes) {
    cohorts.add(group.cohort);
    filter.add(new Option(group.cohort + ' · ' + group.room + '반 (' + group.count + '명)', roomKey(group)));
  }
  $('knownCohorts').replaceChildren(...Array.from(cohorts, (name) => new Option(name, name)));
  filter.add(new Option('미배정', 'unassigned'));
  filter.value = rosterFilter;
  if (!filter.value) filter.add(new Option('선택한 반 · 0명', rosterFilter, true, true));
}
function maskIssuedCodes() {
  for (const row of $('codes').querySelectorAll('.codeRow')) {
    row.querySelector('code').textContent = '••••••••';
    row.querySelector('.revealCode').textContent = '보기';
  }
}
function showIssuedCodes(seats) {
  const codes = $('codes');
  codes.replaceChildren(el('strong', '개인 코드 · 이 화면에서 한 번만 확인할 수 있어요'));
  codes.append(
    el(
      'p',
      '화면 공유를 끄고 한 명씩 전달하세요. 개인 코드는 70일 동안 모든 프로젝트를 열 수 있는 열쇠예요.',
    ),
  );
  for (const { id, code, profile } of seats) {
    const row = el('p', '');
    row.className = 'codeRow';
    const label = el(
      'b',
      profile ? managementNumber(profile) + ' · ' + profile.nickname : '자리 ' + id.slice(0, 6),
    );
    label.id = 'issued-' + id;
    const text = el('code', '••••••••');
    const reveal = el('button', '보기');
    reveal.className = 'revealCode';
    reveal.type = 'button';
    reveal.onclick = () => {
      const hidden = text.textContent !== code;
      maskIssuedCodes();
      if (hidden) {
        text.textContent = code;
        reveal.textContent = '가리기';
      }
    };
    row.append(label, text, reveal);
    action(row, '복사', async () => {
      maskIssuedCodes();
      await navigator.clipboard.writeText(code);
      notice('개인 코드 하나를 복사했어요.');
    });
    row.lastElementChild.className = 'copyCode';
    codes.append(row);
  }
  action(codes, '코드 목록 닫기', () => {
    if (confirm('개인 코드를 모두 전달했나요? 닫으면 다시 볼 수 없어요.')) codes.replaceChildren();
  });
  codes.lastElementChild.id = 'hideCodes';
  codes.scrollIntoView({ block: 'nearest' });
}
const rosterDialog = $('rosterDialog');
let editing;
function rosterForm(row) {
  maskIssuedCodes();
  editing = row ? { id: row.id, profile: row.profile } : null;
  const profile = row?.profile;
  const selected = rosterFilter.startsWith('[') ? JSON.parse(rosterFilter) : [];
  $('rosterForm').reset();
  $('rosterError').hidden = true;
  $('rosterTitle').textContent = row ? (profile ? '작품실 수정' : '작품실 연결') : '학생 등록';
  $('rosterHint').textContent = row
    ? '자리 ' +
      row.id.slice(0, 6) +
      ' · 기존 개인 코드와 작품은 그대로 유지돼요. 반을 옮기면 새 관리 번호가 생겨요.'
    : '처음 등록하는 학생만 입력해 주세요. 같은 기수와 반을 입력하면 기존 명단에 추가돼요.';
  $('cohort').value = profile?.cohort || selected[0] || '';
  $('room').value = profile?.room || selected[1] || '';
  $('nicknameHint').textContent = row
    ? '한글, 영문, 숫자를 사용해 2~12자로 입력하세요.'
    : '등록할 학생만 한 칸에 한 명씩 입력하세요. 한글·영문·숫자 2~12자, 같은 기수에서 중복 불가.';
  $('nicknames').replaceChildren();
  for (let n = 1; n <= (row ? 1 : 6); n++) {
    const field = document.createElement('input');
    field.className = 'nickname';
    field.minLength = 2;
    field.maxLength = 12;
    field.spellcheck = false;
    field.value = profile?.nickname || '';
    field.placeholder = n === 1 ? '예) 코코' : '닉네임 ' + n;
    field.setAttribute('aria-label', '공개 닉네임 ' + n);
    $('nicknames').append(field);
  }
  $('saveRoster').textContent = row ? '저장' : '개인 코드 발급';
  rosterDialog.showModal();
}
function setupRoster() {
  const form = $('rosterForm');
  const error = $('rosterError');
  $('open').onclick = () => rosterForm();
  $('classFilter').onchange = async () => {
    maskIssuedCodes();
    rosterFilter = $('classFilter').value;
    $('list').replaceChildren();
    try {
      await desk();
    } catch (e) {
      notice(e.message);
    }
  };
  $('closeRoster').onclick = () => rosterDialog.close();
  rosterDialog.oncancel = (e) => {
    if (form.inert) e.preventDefault();
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (form.inert) return;
    error.hidden = true;
    const cohort = $('cohort').value.trim().replace(/\s+/g, ' ');
    const room = $('room').value.trim().toUpperCase();
    const nicknames = Array.from($('nicknames').children, (input) => input.value.trim()).filter(Boolean);
    try {
      if (!/^[가-힣a-zA-Z0-9 ]{2,24}$/.test(cohort))
        throw Error('기수는 한글, 영문, 숫자, 공백 2~24자로 입력해 주세요.');
      if (!/^[A-Z0-9]{1,6}$/.test(room)) throw Error('반은 영문이나 숫자만 1~6자로 입력해 주세요. 예) A');
      if (!nicknames.length || nicknames.some((n) => !/^[가-힣a-zA-Z0-9]{2,12}$/.test(n)))
        throw Error('닉네임을 한글, 영문, 숫자 2~12자로 입력해 주세요.');
      if (new Set(nicknames.map((n) => n.toLowerCase())).size !== nicknames.length)
        throw Error('겹치는 닉네임을 바꿔 주세요.');
      if (
        !editing &&
        $('codes').childElementCount &&
        !confirm('기존 개인 코드를 모두 전달했나요? 새로 발급하면 지금 코드가 가려져요.')
      )
        return;
      const message = editing
        ? '이 학생이 공개한 모든 작품이 기수와 닉네임으로 묶여요.'
        : cohort + ' · ' + room + '반 ' + nicknames.length + '명의 개인 코드를 발급해요.';
      if (
        !confirm(
          message + '\n기수와 닉네임이 홈페이지에 공개됩니다. 개인정보가 없고 학생과 보호자가 동의했나요?',
        )
      )
        return;
      form.inert = true;
      if (editing) {
        const { profile } = await api('profile', {
          id: editing.id,
          cohort,
          room,
          nickname: nicknames[0],
          version: editing.profile?.version ?? null,
        });
        const issued = $('issued-' + editing.id);
        if (issued) issued.textContent = managementNumber(profile) + ' · ' + profile.nickname;
        rosterFilter = roomKey(profile);
        galleryChanged();
        notice('작품실 정보를 저장했어요.');
      } else {
        const { seats } = await api('open', { cohort, room, nicknames });
        showIssuedCodes(seats);
        rosterFilter = seats[0]?.profile ? roomKey(seats[0].profile) : 'unassigned';
      }
    } catch (e) {
      error.textContent =
        e.status || !(e instanceof TypeError || e instanceof DOMException)
          ? e.message
          : '결과를 확인하지 못했어요. 다시 발급하기 전에 명단을 새로고침해 주세요.';
      error.hidden = false;
      return;
    } finally {
      form.inert = false;
    }
    rosterDialog.close();
    $('list').replaceChildren();
    try {
      await desk();
    } catch {
      notice('저장했어요. 새로고침해서 명단을 확인해 주세요.');
    }
  };
}
async function desk(before, reviewSeat, pages = []) {
  const currentRequest = ++deskRequest;
  const filter = {};
  if (!reviewSeat && rosterFilter === 'unassigned') filter.unassigned = true;
  else if (!reviewSeat && rosterFilter.startsWith('['))
    [filter.cohort, filter.room] = JSON.parse(rosterFilter);
  const {
    classes,
    rows,
    next,
    session: active,
    ready,
  } = await api('desk', {
    ...filter,
    before,
    reviewSeat,
    reviewBefore: pages.at(-1),
  });
  if (deskRequest !== currentRequest) return;
  updateClasses(classes);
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
  $('overviewLesson').textContent = active
    ? $('liveState').textContent
    : '아직 열린 수업이 없어요. 수업 코드부터 발급해 주세요.';
  $('stop').hidden = !active;
  $('start').textContent = active ? '새 수업 코드 발급' : '수업 코드 발급';
  $('start').disabled = false;
  const list = $('list');
  list.replaceChildren();
  if (!rows.length) {
    list.append(
      el(
        'p',
        reviewSeat
          ? '이 자리를 찾을 수 없어요.'
          : rosterFilter === 'all'
            ? '아직 발급한 자리가 없어요.'
            : '선택한 명단에 학생이 없어요.',
      ),
    );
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
    const { profile } = row;
    const head = el('div', '');
    head.className = 'rosterRow';
    const labels = el('div', '');
    labels.append(
      el('strong', profile ? profile.nickname : '미배정'),
      el(
        'span',
        profile
          ? profile.cohort + ' · ' + profile.room + '반 · ' + managementNumber(profile)
          : '자리 ' + id.slice(0, 6),
      ),
    );
    labels.append(
      el(
        'p',
        [
          Number.isInteger(row.workCount) && '저장 ' + row.workCount + '개',
          '전시 ' + onDisplay + '개',
          awaiting && '검토 대기 ' + awaiting + '개',
        ]
          .filter(Boolean)
          .join(' · '),
      ),
    );
    head.append(labels);
    if (profile && onDisplay) {
      const creator = el('a', '포트폴리오 ↗');
      creator.className = 'creatorLink';
      creator.href = portfolioUrl(profile);
      creator.target = '_blank';
      creator.rel = 'noopener';
      head.append(creator);
    }
    if (Array.isArray(classes)) {
      const edit = el('button', profile ? '작품실 수정' : '작품실 연결');
      edit.className = 'editProfile';
      edit.setAttribute('aria-haspopup', 'dialog');
      edit.onclick = () => rosterForm(row);
      head.append(edit);
    }
    item.append(head);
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
        link.href = '../studio/?view=' + encodeURIComponent(workId);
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
        $('issued-' + id)?.parentElement.remove();
        galleryChanged();
        await desk();
      }
    });
    list.append(item);
  }
  if (!reviewSeat && next) action(list, '이전 자리 보기', () => desk(next));
  if (!reviewSeat && before) action(list, '처음으로', () => desk());
}
function initDesk() {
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
  on($('refresh'), desk);
  setupRoster();
}
