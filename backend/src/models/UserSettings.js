import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    aiProvider: { type: String, enum: ['gemini', 'openai'], default: 'gemini' },
    defaultTone: { type: String, enum: ['formal', 'friendly', 'professional'], default: 'professional' },
    autoClassify: { type: Boolean, default: true },
    dailySummary: { type: Boolean, default: false },
    dailySummaryHour: { type: Number, min: 0, max: 23, default: 8 },
    unansweredAfterHours: { type: Number, min: 1, max: 720, default: 48 },
    lastDailySummaryAt: Date,
    timezone: { type: String, default: 'UTC' },
    notifications: {
      newEmail: { type: Boolean, default: true },
      classification: { type: Boolean, default: true },
      draftReady: { type: Boolean, default: true },
      automation: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);
export const UserSettings = mongoose.model('UserSettings', schema);
