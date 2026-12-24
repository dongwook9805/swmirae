'use strict';

function passwordProblem(password) {
  const min = 8;
  const length = Array.from(password).length;
  if (!password.trim()) return '공백만으로는 비밀번호를 만들 수 없어요.';
  if (length < min) return `비밀번호는 ${min}자 이상이어야 해요. ${min - length}자 더 입력해 주세요.`;
  if (length > 128) return '비밀번호는 128자까지 입력할 수 있어요.';
  return '';
}

// Each new password gets a fresh random salt. The label keeps the administrator's
// proof and a studio teacher's proof apart. Never persist or log either.
async function passwordFields(password, creating, label = 'swmirae-admin/v1/') {
  const problem = passwordProblem(password);
  if (problem) throw Error(problem);

  let salt;
  if (creating) {
    salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  } else {
    const r = await fetch(base + 'admin-salt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error('강사실에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.');
    salt = (await r.json()).salt;
  }
  if (typeof salt !== 'string' || !/^[a-f0-9]{32}$/.test(salt))
    throw Error('로그인 정보를 다시 확인해 주세요.');
  return { salt, proof: await passwordProof(password, label + salt) };
}
