import assert from 'node:assert/strict';
import { test } from 'node:test';
import { env } from '../src/config/env.js';
import { isBlockedAddress, resolveSafeTarget, UnsafeUrlError } from '../src/services/urlGuard.js';

const answers = (...addresses) => async () => addresses.map((address) => ({ address, family: 4 }));

test('blocks private and reserved addresses', () => {
  const addresses = [
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '0.0.0.0',
    '::1', '::', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1',
  ];
  for (const address of addresses) {
    assert.equal(isBlockedAddress(address), true, address);
  }
});

test('allows public addresses', () => {
  for (const address of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) {
    assert.equal(isBlockedAddress(address), false, address);
  }
});

test('rejects URLs that target internal addresses, including disguised forms', async () => {
  const urls = [
    'http://127.0.0.1',
    'http://localhost:4000/api/health',
    'http://2130706433', // 127.0.0.1 written as one number
    'http://0x7f.1',
    'http://[::1]',
    'http://[::ffff:127.0.0.1]',
    'http://169.254.169.254/latest/meta-data',
  ];
  for (const url of urls) {
    await assert.rejects(resolveSafeTarget(url), UnsafeUrlError, url);
  }
});

test('rejects other protocols, credentials and malformed URLs', async () => {
  for (const url of ['ftp://example.com', 'file:///etc/passwd', 'http://user:pw@example.com', 'nope']) {
    await assert.rejects(resolveSafeTarget(url), UnsafeUrlError, url);
  }
});

test('rejects a public-looking host if any of its addresses is private', async () => {
  await assert.rejects(
    resolveSafeTarget('https://sneaky.example', answers('8.8.8.8', '10.0.0.5')),
    UnsafeUrlError,
  );
});

test('demo mode allows only its one exact address', async (t) => {
  env.demoTarget = '127.0.0.1:4100';
  t.after(() => {
    env.demoTarget = undefined;
  });

  await resolveSafeTarget('http://127.0.0.1:4100/orders');
  for (const url of ['http://127.0.0.1', 'http://127.0.0.1:4000', 'http://10.0.0.1:4100']) {
    await assert.rejects(resolveSafeTarget(url), UnsafeUrlError, url);
  }
});

test('returns the validated address for a public host', async () => {
  const target = await resolveSafeTarget('https://public.example/health', answers('8.8.8.8'));
  assert.equal(target.address, '8.8.8.8');
  assert.equal(target.url.pathname, '/health');
});
