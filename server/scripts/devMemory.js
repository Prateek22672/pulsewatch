// Runs the API with a temporary in-memory MongoDB, so no database setup is needed.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('pulsewatch');
console.log('Using a temporary in-memory MongoDB. Data is lost when the server stops.');

await import('../src/index.js');
