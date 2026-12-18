import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { performCheck } from '../src/services/checkService.js';

let server;
let port;

before(async () => {
  server = http.createServer((req, res) => {
    if (req.url === '/slow') return; // Never answers.
    if (req.url === '/redirect') {
      res.writeHead(302, { Location: 'http://127.0.0.1/secret' });
    } else {
      res.writeHead(req.url === '/broken' ? 500 : 200);
    }
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

// Stands in for the URL guard, which would (correctly) refuse a local server.
const toLocalServer = async (url) => ({ url: new URL(url), address: '127.0.0.1', family: 4 });

const check = (path, overrides = {}) =>
  performCheck(
    { url: `http://pulsewatch.invalid:${port}${path}`, expectedStatus: 200, timeoutMs: 2000, ...overrides },
    toLocalServer,
  );

test('succeeds on the expected status, using the address it was given', async () => {
  // The host name does not exist, so this only works if the validated IP is used.
  const result = await check('/ok');
  assert.equal(result.ok, true);
  assert.equal(result.statusCode, 200);
  assert.equal(result.error, null);
});

test('fails on an unexpected status', async () => {
  const result = await check('/broken');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Expected status 200, got 500');
});

test('does not follow redirects', async () => {
  const result = await check('/redirect');
  assert.equal(result.statusCode, 302);
});

test('reports a timeout', async () => {
  const result = await check('/slow', { timeoutMs: 200 });
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Timed out after 200 ms');
});

test('records a blocked address as a failed check instead of throwing', async () => {
  const result = await performCheck({ url: 'http://127.0.0.1', expectedStatus: 200, timeoutMs: 1000 });
  assert.equal(result.ok, false);
  assert.match(result.error, /private or reserved/);
});
