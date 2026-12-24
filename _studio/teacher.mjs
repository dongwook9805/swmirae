// 본인 Cloudflare 인증이 있는 강사 Mac에서 4시간짜리 관리 세션을 연다.
import { randomBytes, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const key = randomBytes(16).toString('hex');
const hash = createHash('sha256').update(key).digest('hex');
const sql =
  'DELETE FROM teachers WHERE expires < ' +
  Date.now() +
  "; INSERT INTO teachers VALUES('" +
  hash +
  "'," +
  (Date.now() + 14400000) +
  ');';
execFileSync(
  'npx',
  ['--yes', 'wrangler@4.177.0', 'd1', 'execute', 'swmirae-studio', '--remote', '--command', sql],
  { stdio: 'ignore' },
);
const nonce = randomBytes(24).toString('hex');
const server = createServer((req, res) => {
  if (req.url !== '/' + nonce || req.headers.host !== '127.0.0.1:' + server.address().port) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(302, {
    Location: 'https://www.swmirae.ai.kr/admin/?v=login8#teacher=' + key,
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  });
  res.end();
  server.close();
});
server.listen(0, '127.0.0.1', () =>
  execFileSync('open', ['http://127.0.0.1:' + server.address().port + '/' + nonce]),
);
setTimeout(() => server.close(), 30000).unref();
