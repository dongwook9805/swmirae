const site = 'https://www.swmirae.ai.kr';
const enc = new TextEncoder();
const digest = async (s) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');
const token = () => crypto.randomUUID().replaceAll('-', '');
function check(ok, error = '요청을 확인하세요.', status = 400) {
  if (!ok) throw new Response(error, { status });
}
function validId(value) {
  return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
}

export { site, enc, digest, token, check, validId };
