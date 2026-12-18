import { Check } from '../models/Check.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';
import { AppError } from '../utils/AppError.js';
import { performCheck } from './checkService.js';
import { rangeStart, uptimeByMonitor } from './statsService.js';
import { assertAllowedUrl } from './urlGuard.js';

const notFound = () => new AppError(404, 'Monitor not found');

export async function listMonitors() {
  const [monitors, uptime] = await Promise.all([
    Monitor.find().sort({ createdAt: -1 }).lean(),
    uptimeByMonitor(rangeStart('24h')),
  ]);
  return monitors.map((monitor) => ({
    ...monitor,
    uptime24h: uptime.get(String(monitor._id)) ?? null,
  }));
}

export async function getMonitor(id) {
  const monitor = await Monitor.findById(id).lean();
  if (!monitor) throw notFound();
  return monitor;
}

export async function createMonitor(data) {
  await assertAllowedUrl(data.url);
  return Monitor.create(data);
}

export async function updateMonitor(id, data) {
  const monitor = await Monitor.findById(id);
  if (!monitor) throw notFound();

  if (data.url && data.url !== monitor.url) {
    await assertAllowedUrl(data.url);
    // A new URL is a new target, so the old state no longer applies.
    monitor.set({ status: 'pending', consecutiveFailures: 0, lastError: null });
    await resolveIncident(id, new Date());
  }

  monitor.set({ ...data, nextCheckAt: new Date() }); // Apply the change on the next tick.
  return monitor.save();
}

export async function deleteMonitor(id) {
  const monitor = await Monitor.findByIdAndDelete(id);
  if (!monitor) throw notFound();
  await Promise.all([Check.deleteMany({ monitorId: id }), Incident.deleteMany({ monitorId: id })]);
}

export async function runCheck(monitor) {
  const result = await performCheck(monitor);
  return recordResult(monitor, result);
}

// Saves a check result and opens or closes an incident.
// `checked` is the monitor as it was when the request started.
export async function recordResult(checked, result) {
  const monitorId = checked._id;
  const now = new Date();
  const latest = {
    lastCheckedAt: now,
    lastStatusCode: result.statusCode,
    lastResponseTimeMs: result.responseTimeMs,
    lastError: result.error,
  };
  // $inc is atomic, so two checks running together cannot lose a failure.
  const update = result.ok
    ? { $set: { ...latest, status: 'up', consecutiveFailures: 0 } }
    : { $set: latest, $inc: { consecutiveFailures: 1 } };

  // Matching on the URL drops a late result for a URL that has since been edited.
  const monitor = await Monitor.findOneAndUpdate({ _id: monitorId, url: checked.url }, update, {
    returnDocument: 'after',
  });
  if (!monitor) return null; // Deleted or re-pointed while the request was in flight.

  await Check.create({ monitorId, ...result, checkedAt: now });

  if (result.ok) {
    await resolveIncident(monitorId, now);
  } else if (monitor.consecutiveFailures >= monitor.failureThreshold) {
    monitor.status = 'down';
    await monitor.save();
    await openIncident(monitorId, result.error, now);
  }
  return monitor;
}

async function openIncident(monitorId, cause, startedAt) {
  try {
    // Inserts only if there is no open incident for this monitor yet.
    await Incident.updateOne(
      { monitorId, resolvedAt: null },
      { $setOnInsert: { cause, startedAt } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error; // 11000: another check opened it first.
  }
}

function resolveIncident(monitorId, resolvedAt) {
  return Incident.updateOne({ monitorId, resolvedAt: null }, { $set: { resolvedAt } });
}
