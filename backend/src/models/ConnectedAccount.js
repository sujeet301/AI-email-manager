import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['google'], default: 'google' },
    email: { type: String, required: true, lowercase: true },
    // AES-256-GCM encrypted; never returned by APIs
    refreshTokenEnc: { type: String, required: true, select: false },
    accessTokenEnc: { type: String, select: false },
    accessTokenExpiry: Date,
    scopes: [String],
    status: { type: String, enum: ['active', 'revoked', 'error'], default: 'active' },
    historyId: String,
    lastSyncAt: Date,
  },
  { timestamps: true }
);
schema.index({ user: 1, email: 1, provider: 1 }, { unique: true });
export const ConnectedAccount = mongoose.model('ConnectedAccount', schema);
