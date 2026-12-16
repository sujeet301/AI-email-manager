import mongoose from 'mongoose';
import crypto from 'node:crypto';

const addr = new mongoose.Schema({ name: String, email: { type: String, lowercase: true } }, { _id: false });
const attachment = new mongoose.Schema(
  { filename: String, mimeType: String, size: Number, attachmentId: String }, { _id: false });

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'ConnectedAccount', required: true },
    gmailId: { type: String, required: true },
    threadId: { type: String, required: true },
    from: addr,
    to: [addr],
    cc: [addr],
    replyTo: addr,
    subject: { type: String, default: '(no subject)', maxlength: 1000 },
    snippet: { type: String, maxlength: 500 },
    // Plain-text body cached on first open only (capped). HTML is never stored.
    bodyText: { type: String, select: false },
    bodyHash: String, // sha1 of bodyText; lets AI jobs skip unchanged content
    bodyFetchedAt: Date,
    labels: [String],
    isRead: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    receivedAt: { type: Date, required: true },
    messageIdHeader: String,
    inReplyTo: String,
    references: { type: String, select: false },
    attachments: [attachment],
    repliedAt: Date,
    awaitingReply: { type: Boolean, default: false },
    // Cached AI extraction (summary, deadlines...) keyed by content hash
    analysis: { type: new mongoose.Schema({ hash: String, data: mongoose.Schema.Types.Mixed, at: Date }, { _id: false }), select: false },
  },
  { timestamps: true }
);
schema.index({ user: 1, gmailId: 1 }, { unique: true });
schema.index({ user: 1, isArchived: 1, receivedAt: -1 });
schema.index({ user: 1, isRead: 1, receivedAt: -1 });
schema.index({ user: 1, threadId: 1 });
schema.index({ user: 1, awaitingReply: 1 });
schema.index({ user: 1, 'from.email': 1 });

export const MAX_BODY = 20000;
export const hashBody = (t) => crypto.createHash('sha1').update(t).digest('hex');
export const Email = mongoose.model('Email', schema);
