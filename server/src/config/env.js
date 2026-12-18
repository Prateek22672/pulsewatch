import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT) || 4000,
  // The API has no login, so by default it only accepts connections from this machine.
  host: process.env.HOST || '127.0.0.1',
  mongoUri: process.env.MONGODB_URI,
  // Demo only: one exact "host:port" that may be monitored although it is local.
  demoTarget: process.env.DEMO_TARGET,
  schedulerTickMs: Number(process.env.SCHEDULER_TICK_MS) || 5000,
  schedulerConcurrency: Number(process.env.SCHEDULER_CONCURRENCY) || 5,
};
