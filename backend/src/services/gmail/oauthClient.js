import { google } from 'googleapis';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

// gmail.modify covers read, send, archive and mark read/unread (no permanent delete). Nothing broader is requested.
export const GMAIL_SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/gmail.modify'];
export const LOGIN_SCOPES = ['openid', 'email', 'profile'];

function make(redirectUri) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new ApiError(503, 'Google OAuth is not configured');
  return new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, redirectUri);
}

export const buildAuthUrl = ({ redirectUri, scopes, state, prompt, loginHint }) =>
  make(redirectUri).generateAuthUrl({
    access_type: 'offline', prompt, scope: scopes, state, login_hint: loginHint, include_granted_scopes: false,
  });

export async function exchangeCode({ redirectUri, code }) {
  const client = make(redirectUri);
  const { tokens } = await client.getToken(code);
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: env.GOOGLE_CLIENT_ID });
  const p = ticket.getPayload();
  return {
    tokens,
    profile: { googleId: p.sub, email: p.email, emailVerified: !!p.email_verified, name: p.name || p.email, avatar: p.picture },
  };
}

// OAuth client for Gmail API calls; googleapis refreshes the access token itself and emits 'tokens'.
export function authorizedClient({ refreshToken, accessToken, expiry, onTokens }) {
  const client = make(env.GOOGLE_REDIRECT_URI);
  client.setCredentials({ refresh_token: refreshToken, access_token: accessToken, expiry_date: expiry?.getTime() });
  client.on('tokens', onTokens);
  return client;
}

export async function revokeToken(token) {
  try { await make(env.GOOGLE_REDIRECT_URI).revokeToken(token); } catch { /* already revoked/invalid: fine */ }
}
