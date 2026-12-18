import http from 'node:http';
import https from 'node:https';
import { resolveSafeTarget } from './urlGuard.js';

// Requests the URL once. Never throws: a failure is a result too.
// resolveTarget is a parameter so tests can point at a local server.
export async function performCheck(monitor, resolveTarget = resolveSafeTarget) {
  const { url, expectedStatus, timeoutMs } = monitor;
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);

  try {
    const target = await resolveTarget(url);
    const statusCode = await requestStatus(target, timeoutMs);
    const ok = statusCode === expectedStatus;
    return {
      ok,
      statusCode,
      responseTimeMs: elapsed(),
      error: ok ? null : `Expected status ${expectedStatus}, got ${statusCode}`,
    };
  } catch (error) {
    return {
      ok: false,
      statusCode: null,
      responseTimeMs: elapsed(),
      error: describeError(error, timeoutMs),
    };
  }
}

// Redirects are not followed: a redirect could lead to a private address.
function requestStatus({ url, address, family }, timeoutMs) {
  const client = url.protocol === 'https:' ? https : http;

  // Connect to the address that was already validated. A second DNS lookup could
  // return a different (private) address: this is called DNS rebinding.
  const lookup = (hostname, options, callback) => {
    if (options.all) callback(null, [{ address, family }]);
    else callback(null, address, family);
  };

  return new Promise((resolve, reject) => {
    const request = client.request(
      url,
      {
        method: 'GET',
        agent: false,
        lookup,
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'User-Agent': 'PulseWatch/1.0' },
      },
      (response) => {
        resolve(response.statusCode);
        response.destroy(); // Only the status is needed, not the body.
      },
    );
    request.on('error', reject);
    request.end();
  });
}

function describeError(error, timeoutMs) {
  if (error.name === 'AbortError') return `Timed out after ${timeoutMs} ms`;
  if (error.code === 'ENOTFOUND') return 'DNS lookup failed';
  if (error.code === 'ECONNREFUSED') return 'Connection refused';
  return error.message || error.code || 'Request failed';
}
