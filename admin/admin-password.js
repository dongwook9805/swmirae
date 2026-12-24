'use strict';

// For this one administrator, each password change gets a fresh random salt.
// Treat the resulting login proof as a secret too. Never persist or log it.
async function passwordFields(password, creating) {
  const chars = Array.from(password).length;
  if (!password.trim() || chars < 15 || chars > 128) throw Error('비밀번호는 15~128자로 입력해 주세요.');
  if (!window.isSecureContext || !crypto.subtle)
    throw Error('학원 홈페이지의 안전한 연결에서 강사실을 열어 주세요.');

  function hexString(bytes) {
    return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
  }
  let salt;
  if (creating) {
    salt = hexString(crypto.getRandomValues(new Uint8Array(16)));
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
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: 600000,
      salt: encoder.encode('swmirae-admin/v1/' + salt),
    },
    material,
    256,
  );
  return { salt, proof: hexString(new Uint8Array(bits)) };
}
