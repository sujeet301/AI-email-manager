import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'ConnectedAccount', required: true },
    gmailThreadId: { type: String, required: true },
    subject: String,
    participants: [String],
    messageCount: { type: Number, default: 1 },
    lastMessageAt: Date,
    snippet: String,
  },
  { timestamps: true }
);
schema.index({ user: 1, gmailThreadId: 1 }, { unique: true });
schema.index({ user: 1, lastMessageAt: -1 });
export const EmailThread = mongoose.model('EmailThread', schema);
