import mongoose from 'mongoose';

export async function connectDb(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env, or run "npm run dev:memory".');
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
}
