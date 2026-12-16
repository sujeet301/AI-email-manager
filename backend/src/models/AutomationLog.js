import mongoose from 'mongoose';
import { TRIGGERS } from '../constants.js';

// `type` must be declared as { type: String } inside sub-documents, otherwise Mongoose reads it as the schema type
const actionResult = new mongoose.Schema(
  { type: { type: String }, status: String, detail: String, error: String }, { _id: false });

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rule: { type: mongoose.Schema.Types.ObjectId, ref: 'AutomationRule', required: true },
    ruleName: String,
    email: { type: mongoose.Schema.Types.ObjectId, ref: 'Email', required: true },
    trigger: { type: String, enum: TRIGGERS, required: true },
    status: { type: String, enum: ['running', 'success', 'partial', 'failed'], default: 'running' },
    actions: { type: [actionResult], default: [] },
    durationMs: Number,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
// Execution claim: a rule runs at most once per (email, trigger), even with concurrent workers.
schema.index({ rule: 1, email: 1, trigger: 1 }, { unique: true });
schema.index({ user: 1, createdAt: -1 });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

export const AutomationLog = mongoose.model('AutomationLog', schema);
