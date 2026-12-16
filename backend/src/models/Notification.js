import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../constants.js';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 200 },
    message: { type: String, maxlength: 2000 },
    data: { type: mongoose.Schema.Types.Mixed },
    read: { type: Boolean, default: false },
    remindAt: Date, // reminders stay hidden (deliveredAt null) until due
    deliveredAt: Date,
  },
  { timestamps: true }
);
schema.index({ user: 1, read: 1, deliveredAt: -1 });
schema.index({ deliveredAt: 1, remindAt: 1 });
schema.index({ user: 1, type: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', schema);
