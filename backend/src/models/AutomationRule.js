import mongoose from 'mongoose';
import { TRIGGERS, CONDITION_FIELDS, OPERATORS, ACTION_TYPES } from '../constants.js';

const condition = new mongoose.Schema(
  { field: { type: String, enum: CONDITION_FIELDS, required: true }, operator: { type: String, enum: OPERATORS, required: true }, value: { type: mongoose.Schema.Types.Mixed, required: true } },
  { _id: false });
const action = new mongoose.Schema(
  { type: { type: String, enum: ACTION_TYPES, required: true }, params: { type: mongoose.Schema.Types.Mixed, default: {} } },
  { _id: false });

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, maxlength: 300 },
    enabled: { type: Boolean, default: true },
    trigger: { type: String, enum: TRIGGERS, required: true },
    matchMode: { type: String, enum: ['all', 'any'], default: 'all' },
    conditions: { type: [condition], validate: (v) => v.length >= 1 && v.length <= 10 },
    actions: { type: [action], validate: (v) => v.length >= 1 && v.length <= 8 },
    runCount: { type: Number, default: 0 },
    lastRunAt: Date,
  },
  { timestamps: true }
);
schema.index({ user: 1, enabled: 1, trigger: 1 });
schema.index({ user: 1, createdAt: -1 });

export const AutomationRule = mongoose.model('AutomationRule', schema);
