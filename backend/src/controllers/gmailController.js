import * as svc from '../services/gmail/accountService.js';
import { asyncHandler } from '../utils/ApiError.js';
import { env, isProd } from '../config/env.js';

const nonceCookie = { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 10 * 60 * 1000, path: '/api/gmail' };

export const connect = (req, res) => {
  const { url, nonce } = svc.startConnect(req.user.id);
  res.cookie('gmail_oauth_nonce', nonce, nonceCookie);
  res.json({ success: true, data: { url } });
};

// Browser redirect from Google: no bearer token, identity comes from the signed state.
export const callback = async (req, res) => {
  const { code, state, error } = req.validatedQuery;
  const nonce = req.cookies?.gmail_oauth_nonce;
  res.clearCookie('gmail_oauth_nonce', { path: '/api/gmail' });
  try {
    if (error || !code) throw new Error(error || 'missing code');
    await svc.completeConnect({ code, state, nonce });
    res.redirect(`${env.CLIENT_URL}/settings?gmail=connected`);
  } catch {
    res.redirect(`${env.CLIENT_URL}/settings?gmail=error`);
  }
};

export const status = asyncHandler(async (req, res) => {
  const accounts = await svc.listAccounts(req.user.id);
  res.json({ success: true, data: { connected: accounts.some((a) => a.status === 'active'), accounts } });
});

export const disconnect = asyncHandler(async (req, res) => {
  await svc.disconnect(req.user.id, req.validatedParams.id);
  res.json({ success: true, message: 'Gmail account disconnected' });
});
