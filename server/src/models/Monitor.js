import mongoose from 'mongoose';

const monitorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    url: { type: String, required: true, trim: true, maxlength: 2048 },
    intervalSeconds: { type: Number, default: 60, min: 10, max: 86400 },
    expectedStatus: { type: Number, default: 200, min: 100, max: 599 },
    timeoutMs: { type: Number, default: 5000, min: 1000, max: 30000 },
    failureThreshold: { type: Number, default: 3, min: 1, max: 10 },
    isPaused: { type: Boolean, default: false },

    // Current state, written by the checker.
    status: { type: String, enum: ['pending', 'up', 'down'], default: 'pending' },
    consecutiveFailures: { type: Number, default: 0 },
    nextCheckAt: { type: Date, default: Date.now },
    lastCheckedAt: Date,
    lastStatusCode: Number,
    lastResponseTimeMs: Number,
    lastError: String,
  },
  { timestamps: true },
);

// Used by the scheduler to find due monitors.
monitorSchema.index({ isPaused: 1, nextCheckAt: 1 });

export const Monitor = mongoose.model('Monitor', monitorSchema);
