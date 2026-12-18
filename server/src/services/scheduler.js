import { Monitor } from '../models/Monitor.js';
import { runCheck } from './monitorService.js';

// Finds one due monitor and moves its next check forward in a single atomic step,
// so the same check can never be picked up twice.
export function claimDueMonitor(now = new Date()) {
  return Monitor.findOneAndUpdate(
    { isPaused: false, nextCheckAt: { $lte: now } },
    [{ $set: { nextCheckAt: { $add: [now, { $multiply: ['$intervalSeconds', 1000] }] } } }],
    { sort: { nextCheckAt: 1 }, returnDocument: 'after', updatePipeline: true },
  );
}

export function startScheduler({ tickMs, concurrency }) {
  let running = 0;
  let claiming = false;

  async function tick() {
    if (claiming) return; // The previous tick is still picking monitors.
    claiming = true;
    try {
      while (running < concurrency) {
        const monitor = await claimDueMonitor();
        if (!monitor) break;
        running += 1;
        runCheck(monitor)
          .catch((error) => console.error(`Check failed for ${monitor.url}:`, error))
          .finally(() => {
            running -= 1;
          });
      }
    } finally {
      claiming = false;
    }
  }

  const timer = setInterval(() => {
    tick().catch((error) => console.error('Scheduler error:', error));
  }, tickMs);

  return () => clearInterval(timer);
}
