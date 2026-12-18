import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    monitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
    cause: String,
    startedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
  },
  { versionKey: false },
);

// The database itself guarantees at most one OPEN incident per monitor.
incidentSchema.index(
  { monitorId: 1 },
  { unique: true, partialFilterExpression: { resolvedAt: { $type: 'null' } } },
);
incidentSchema.index({ startedAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
