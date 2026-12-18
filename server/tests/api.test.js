import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Check } from '../src/models/Check.js';
import { Incident } from '../src/models/Incident.js';
import { Monitor } from '../src/models/Monitor.js';
import { recordResult } from '../src/services/monitorService.js';
import { claimDueMonitor } from '../src/services/scheduler.js';
import { percent } from '../src/services/statsService.js';
import { startTestDb } from './helpers.js';

const app = createApp();
let db;

before(async () => {
  db = await startTestDb();
});
beforeEach(() => db.clear());
after(() => db.stop());

// ".invalid" never resolves, so these tests do not depend on the network.
const valid = { name: 'Test API', url: 'https://api.example.invalid/health' };
const createMonitor = (overrides = {}) => Monitor.create({ ...valid, ...overrides });

const success = { ok: true, statusCode: 200, responseTimeMs: 100, error: null };
const failure = { ok: false, statusCode: 500, responseTimeMs: 50, error: 'Expected status 200, got 500' };

describe('monitor CRUD', () => {
  test('creates a monitor with default settings', async () => {
    const res = await request(app).post('/api/monitors').send(valid).expect(201);
    assert.equal(res.body.intervalSeconds, 60);
    assert.equal(res.body.status, 'pending');
  });

  test('reports every invalid field', async () => {
    const res = await request(app)
      .post('/api/monitors')
      .send({ name: '  ', intervalSeconds: 5, status: 'up' })
      .expect(400);
    assert.deepEqual(Object.keys(res.body.error.details).sort(), [
      'intervalSeconds', 'name', 'status', 'url',
    ]);
  });

  test('reports a malformed URL together with the other errors', async () => {
    const res = await request(app).post('/api/monitors').send({ name: '', url: 'abc' }).expect(400);
    assert.deepEqual(Object.keys(res.body.error.details).sort(), ['name', 'url']);
  });

  test('says what is wrong with a value of the wrong type', async () => {
    const res = await request(app).post('/api/monitors').send({ name: 123, url: valid.url }).expect(400);
    assert.equal(res.body.error.details.name, 'Must be text');
  });

  test('refuses a private address', async () => {
    const res = await request(app)
      .post('/api/monitors')
      .send({ name: 'Internal', url: 'http://169.254.169.254' })
      .expect(400);
    assert.match(res.body.error.details.url, /private or reserved/);
    assert.equal(await Monitor.countDocuments(), 0);
  });

  test('handles malformed JSON, bad ids, missing records and unknown routes', async () => {
    await request(app).post('/api/monitors').type('json').send('{oops').expect(400);
    await request(app).get('/api/monitors/123').expect(400);
    await request(app).get('/api/monitors/000000000000000000000000').expect(404);
    await request(app).get('/api/nothing').expect(404);
  });

  test('updates a monitor and resets its state when the URL changes', async () => {
    const monitor = await createMonitor({ status: 'down', consecutiveFailures: 3 });
    const res = await request(app)
      .patch(`/api/monitors/${monitor.id}`)
      .send({ url: 'https://other.example.invalid' })
      .expect(200);
    assert.equal(res.body.status, 'pending');
    assert.equal(res.body.consecutiveFailures, 0);
  });

  test('deletes a monitor together with its history', async () => {
    const monitor = await createMonitor({ failureThreshold: 1 });
    await recordResult(monitor, failure);
    await request(app).delete(`/api/monitors/${monitor.id}`).expect(204);
    assert.equal(await Check.countDocuments(), 0);
    assert.equal(await Incident.countDocuments(), 0);
  });

  test('check now stores a failed result for an unreachable host', async () => {
    const monitor = await createMonitor();
    const res = await request(app).post(`/api/monitors/${monitor.id}/check`).expect(200);
    assert.equal(res.body.lastError, 'DNS lookup failed');
    assert.equal(await Check.countDocuments(), 1);
  });
});

describe('incidents', () => {
  test('opens one incident at the threshold and resolves it on recovery', async () => {
    const monitor = await createMonitor({ failureThreshold: 3 });

    await recordResult(monitor, failure);
    await recordResult(monitor, failure);
    assert.equal(await Incident.countDocuments(), 0);

    const down = await recordResult(monitor, failure);
    assert.equal(down.status, 'down');
    await recordResult(monitor, failure);
    assert.equal(await Incident.countDocuments(), 1);

    const up = await recordResult(monitor, success);
    assert.equal(up.status, 'up');
    assert.equal(up.consecutiveFailures, 0);
    const [incident] = await Incident.find();
    assert.ok(incident.resolvedAt instanceof Date);
  });

  test('simultaneous failures still create only one open incident', async () => {
    const monitor = await createMonitor({ failureThreshold: 1 });
    await Promise.all([1, 2, 3, 4, 5].map(() => recordResult(monitor, failure)));
    assert.equal(await Incident.countDocuments({ resolvedAt: null }), 1);
  });
});

describe('late results', () => {
  test('ignores a result for a URL that was edited during the check', async () => {
    const before = await createMonitor({ failureThreshold: 1 });
    await request(app)
      .patch(`/api/monitors/${before.id}`)
      .send({ url: 'https://other.example.invalid' })
      .expect(200);

    assert.equal(await recordResult(before, failure), null);
    assert.equal(await Check.countDocuments(), 0);
    assert.equal(await Incident.countDocuments(), 0);
  });
});

describe('stats', () => {
  test('never rounds a failure up to 100 %', () => {
    assert.equal(percent(20159, 20160), 99.99);
    assert.equal(percent(20160, 20160), 100);
    assert.equal(percent(0, 0), null);
  });

  test('calculates uptime and latency from stored checks', async () => {
    const monitor = await createMonitor();
    for (const responseTimeMs of [100, 200, 300]) {
      await recordResult(monitor, { ...success, responseTimeMs });
    }
    await recordResult(monitor, failure);

    const res = await request(app).get(`/api/monitors/${monitor.id}/stats?range=1h`).expect(200);
    assert.deepEqual(res.body, { total: 4, failed: 1, uptimePercent: 75, avgMs: 200, p95Ms: 300 });
  });

  test('returns null, not zero, when there is no data', async () => {
    const monitor = await createMonitor();
    const res = await request(app).get(`/api/monitors/${monitor.id}/stats`).expect(200);
    assert.equal(res.body.uptimePercent, null);
    assert.equal(res.body.p95Ms, null);
  });

  test('rejects an unknown range', async () => {
    const monitor = await createMonitor();
    await request(app).get(`/api/monitors/${monitor.id}/stats?range=1y`).expect(400);
  });
});

describe('scheduler', () => {
  test('claims a due monitor only once and skips paused ones', async () => {
    await createMonitor({ intervalSeconds: 60 });
    await createMonitor({ isPaused: true });

    const now = new Date();
    const claimed = await claimDueMonitor(now);
    assert.equal(claimed.nextCheckAt.getTime(), now.getTime() + 60_000);
    assert.equal(await claimDueMonitor(now), null);
  });
});
