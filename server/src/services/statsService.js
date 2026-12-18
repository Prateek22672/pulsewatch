import mongoose from 'mongoose';
import { Check } from '../models/Check.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';

const RANGES = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

export function rangeStart(range = '24h') {
  if (!Object.hasOwn(RANGES, range)) {
    throw new AppError(400, `range must be one of ${Object.keys(RANGES).join(', ')}`);
  }
  return new Date(Date.now() - RANGES[range]);
}

// Two decimals, rounded down so that a single failure is never shown as 100 %.
// null means "no data", which is different from 0 % uptime.
export const percent = (up, total) => (total ? Math.floor((up * 10000) / total) / 100 : null);

const countUp = { $sum: { $cond: ['$ok', 1, 0] } };

export async function uptimeByMonitor(since) {
  const rows = await Check.aggregate([
    { $match: { checkedAt: { $gte: since } } },
    { $group: { _id: '$monitorId', total: { $sum: 1 }, up: countUp } },
  ]);
  return new Map(rows.map((row) => [String(row._id), percent(row.up, row.total)]));
}

export async function getStats(monitorId, since) {
  const match = {
    monitorId: new mongoose.Types.ObjectId(monitorId),
    checkedAt: { $gte: since },
  };

  const [row] = await Check.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        up: countUp,
        // Latency is averaged over successful checks only; $avg skips null.
        avgMs: { $avg: { $cond: ['$ok', '$responseTimeMs', null] } },
      },
    },
  ]);
  const total = row?.total ?? 0;
  const up = row?.up ?? 0;

  // p95: 95 % of successful checks were this fast or faster.
  let p95Ms = null;
  if (up > 0) {
    const check = await Check.findOne({ ...match, ok: true })
      .sort({ responseTimeMs: 1 })
      .skip(Math.ceil(up * 0.95) - 1)
      .lean();
    p95Ms = check?.responseTimeMs ?? null;
  }

  return {
    total,
    failed: total - up,
    uptimePercent: percent(up, total),
    avgMs: row?.avgMs == null ? null : Math.round(row.avgMs),
    p95Ms,
  };
}

export function listChecks(monitorId, since, limit = 200) {
  return Check.find({ monitorId, checkedAt: { $gte: since } })
    .sort({ checkedAt: -1 })
    .limit(limit)
    .lean();
}

export function listIncidents(filter = {}) {
  return Incident.find(filter)
    .sort({ startedAt: -1 })
    .limit(20)
    .populate('monitorId', 'name')
    .lean();
}
