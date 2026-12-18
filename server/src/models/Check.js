import mongoose from 'mongoose';

export const CHECK_RETENTION_DAYS = 7;

const checkSchema = new mongoose.Schema(
  {
    monitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
    ok: { type: Boolean, required: true },
    statusCode: Number,
    responseTimeMs: Number,
    error: String,
    checkedAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

checkSchema.index({ monitorId: 1, checkedAt: -1 });
// TTL index: MongoDB deletes old checks itself, so the collection cannot grow forever.
checkSchema.index({ checkedAt: 1 }, { expireAfterSeconds: CHECK_RETENTION_DAYS * 24 * 60 * 60 });

export const Check = mongoose.model('Check', checkSchema);
