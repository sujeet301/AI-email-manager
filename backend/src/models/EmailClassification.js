import mongoose from 'mongoose';
import { CATEGORIES, URGENCY, SENTIMENT, RECOMMENDED_ACTIONS } from '../constants.js';

// category..recommendedAction are absent until the AI (or a rule) has produced them.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: mongoose.Schema.Types.ObjectId, ref: 'Email', required: true },
    category: { type: String, enum: CATEGORIES },
    priority: { type: Number, min: 0, max: 100 },
    urgency: { type: String, enum: URGENCY },
    sentiment: { type: String, enum: SENTIMENT },
    summary: { type: String, maxlength: 400 },
    recommendedAction: { type: String, enum: RECOMMENDED_ACTIONS },
    isImportant: { type: Boolean, default: false },
    isUrgent: { type: Boolean, default: false },
    flaggedImportant: { type: Boolean, default: false }, // set by automations, survives re-classification
    flaggedUrgent: { type: Boolean, default: false },
    overridden: { type: Boolean, default: false }, // category forced by a rule/user
    source: { type: String, enum: ['ai', 'rule', 'manual'], default: 'ai' },
    contentHash: String,
    promptVersion: String,
    provider: String,
    classifiedAt: Date,
  },
  { timestamps: true }
);
schema.index({ user: 1, email: 1 }, { unique: true });
schema.index({ user: 1, category: 1 });
schema.index({ user: 1, isImportant: 1 });
schema.index({ user: 1, isUrgent: 1 });
schema.index({ user: 1, classifiedAt: -1 });

export const EmailClassification = mongoose.model('EmailClassification', schema);
