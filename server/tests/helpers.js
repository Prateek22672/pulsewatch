import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Check } from '../src/models/Check.js';
import { Incident } from '../src/models/Incident.js';
import { Monitor } from '../src/models/Monitor.js';

const models = [Monitor, Check, Incident];

export async function startTestDb() {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(models.map((model) => model.init())); // Build indexes first.

  return {
    clear: () => Promise.all(models.map((model) => model.deleteMany())),
    async stop() {
      await mongoose.disconnect();
      await mongo.stop();
    },
  };
}
