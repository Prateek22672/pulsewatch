import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { startScheduler } from './services/scheduler.js';

try {
  await connectDb(env.mongoUri);
  createApp().listen(env.port, env.host, (error) => {
    if (error) {
      console.error(`Could not start the server: ${error.message}`);
      process.exit(1);
    }
    console.log(`API listening on http://${env.host}:${env.port}`);
    startScheduler({ tickMs: env.schedulerTickMs, concurrency: env.schedulerConcurrency });
  });
} catch (error) {
  console.error(`Startup failed: ${error.message}`);
  process.exit(1);
}
