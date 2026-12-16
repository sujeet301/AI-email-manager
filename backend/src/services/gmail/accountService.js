import { ConnectedAccount } from '../../models/ConnectedAccount.js';
import { ApiError } from '../../utils/ApiError.js';
import { encrypt, decrypt } from '../../utils/crypto.js';
import { env } from '../../config/env.js';
import { createState, verifyState } from '../../utils/oauthState.js';
import * as oauth from './oauthClient.js';

const GMAIL_MODIFY = 'https://www.googleapis.com/auth/gmail.modify';

export function startConnect(userId) {
  const { state, nonce } = createState('gmail-connect', userId);
  const url = oauth.buildAuthUrl({ redirectUri: env.GOOGLE_REDIRECT_URI, scopes: oauth.GMAIL_SCOPES, state, prompt: 'consent' });
  return { url, nonce };
}

export async function completeConnect({ code, state, nonce }) {
  const payload = verifyState(state, 'gmail-connect', nonce);
  if (!payload) throw ApiError.badRequest('Invalid or expired OAuth state');
  const { tokens, profile } = await oauth.exchangeCode({ redirectUri: env.GOOGLE_REDIRECT_URI, code });
  if (!tokens.refresh_token) throw ApiError.badRequest('Google did not return a refresh token; reconnect and grant access');
  if (!(tokens.scope || '').includes(GMAIL_MODIFY)) throw ApiError.badRequest('Gmail access was not granted');
  const email = profile.email.toLowerCase();
  const account = await ConnectedAccount.findOneAndUpdate(
    { user: payload.sub, provider: 'google', email },
    {
      refreshTokenEnc: encrypt(tokens.refresh_token),
      accessTokenEnc: tokens.access_token ? encrypt(tokens.access_token) : undefined,
      accessTokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
      scopes: (tokens.scope || '').split(' '),
      status: 'active',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return account;
}

export const listAccounts = (userId) => ConnectedAccount.find({ user: userId }).sort({ createdAt: 1 });

async function loadOwned(userId, accountId) {
  const q = { user: userId, ...(accountId && { _id: accountId }), status: 'active' };
  const account = await ConnectedAccount.findOne(q).select('+refreshTokenEnc +accessTokenEnc');
  if (!account) throw new ApiError(409, 'No connected Gmail account');
  return account;
}

// Returns an authorized Google client for the user's account; refreshed tokens are persisted (encrypted).
export async function getAuthorizedClient(userId, accountId) {
  const account = await loadOwned(userId, accountId);
  const auth = oauth.authorizedClient({
    refreshToken: decrypt(account.refreshTokenEnc),
    accessToken: account.accessTokenEnc ? decrypt(account.accessTokenEnc) : undefined,
    expiry: account.accessTokenExpiry,
    onTokens: async (t) => {
      const set = {};
      if (t.access_token) set.accessTokenEnc = encrypt(t.access_token);
      if (t.expiry_date) set.accessTokenExpiry = new Date(t.expiry_date);
      if (t.refresh_token) set.refreshTokenEnc = encrypt(t.refresh_token);
      if (Object.keys(set).length) await ConnectedAccount.updateOne({ _id: account._id }, set);
    },
  });
  return { auth, account };
}

// Call when Google reports invalid_grant (user revoked access) so we stop retrying.
export const markRevoked = (accountId) => ConnectedAccount.updateOne({ _id: accountId }, { status: 'revoked' });

export async function disconnect(userId, accountId) {
  const account = await ConnectedAccount.findOne({ _id: accountId, user: userId }).select('+refreshTokenEnc');
  if (!account) throw ApiError.notFound('Account not found');
  await oauth.revokeToken(decrypt(account.refreshTokenEnc));
  await account.deleteOne();
  return account;
}
