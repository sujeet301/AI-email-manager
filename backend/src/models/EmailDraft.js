import mongoose from 'mongoose';
import { TONES, LENGTHS } from '../constants.js';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: mongoose.Schema.Types.ObjectId, ref: 'Email', required: true },
    subject: { type: String, maxlength: 1000 },
    body: { type: String, required: true, maxlength: 50000 },
    tone: { type: String, enum: TONES, default: 'professional' },
    length: { type: String, enum: LENGTHS, default: 'short' },
    aiGenerated: { type: Boolean, default: true },
    edited: { type: Boolean, default: false },
    version: { type: Number, default: 1 },
    status: { type: String, enum: ['draft', 'sending', 'sent'], default: 'draft' },
    origin: { type: String, enum: ['user', 'automation'], default: 'user' },
    provider: String,
    sentAt: Date,
    gmailMessageId: String,
  },
  { timestamps: true }
);
schema.index({ user: 1, createdAt: -1 });
schema.index({ user: 1, email: 1 });
schema.index({ user: 1, status: 1 });

export const EmailDraft = mongoose.model('EmailDraft', schema);
