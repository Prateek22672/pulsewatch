// Demo mode: three fake APIs to monitor, plus PulseWatch with an in-memory database.
// Run with "npm run demo".
import http from 'node:http';

const PORT = 4100;
let paymentsBroken = false;

function reply(res, status, body, delayMs = 0) {
  setTimeout(() => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  }, delayMs);
}

// A little variation, so the latency chart has something to show.
const jitter = (min, max) => min + Math.random() * (max - min);

const demoApis = http.createServer((req, res) => {
  switch (req.url) {
    case '/orders': // always healthy
      return reply(res, 200, { status: 'ok' }, jitter(40, 220));
    case '/payments': // healthy until toggled
      return reply(res, paymentsBroken ? 503 : 200, { broken: paymentsBroken }, jitter(60, 160));
    case '/reports': // too slow for a short timeout
      return reply(res, 200, { status: 'ok' }, 4000);
    case '/toggle': // open in a browser to break or repair /payments
      paymentsBroken = !paymentsBroken;
      return reply(res, 200, { paymentsBroken });
    default:
      return reply(res, 404, { error: 'Not found' });
  }
});

await new Promise((resolve) => demoApis.listen(PORT, '127.0.0.1', resolve));
console.log(`Demo APIs on http://127.0.0.1:${PORT} (/orders, /payments, /reports, /toggle)`);

// Allow monitoring this one local address. Every other private address stays blocked.
process.env.DEMO_TARGET = `127.0.0.1:${PORT}`;
await import('./devMemory.js');
