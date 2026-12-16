import * as auth from '../services/authService.js';
import { asyncHandler } from '../utils/ApiError.js';
import { env, isProd } from '../config/env.js';
import { createState, verifyState } from '../utils/oauthState.js';
import * as oauth from '../services/gmail/oauthClient.js';
import { validate } from '../middleware/validate.js';

const cookieOpts = {
  httpOnly: true, secure: isProd, sameSite: isProd ? 'strict' : 'lax',
  maxAge: env.REFRESH_TOKEN_TTL_DAYS * 864e5, path: '/api/auth',
};
const respond = (res, status, { user, accessToken, refreshToken }) => {
  res.cookie('refreshToken', refreshToken, cookieOpts);
  res.status(status).json({ success: true, data: { user, accessToken, refreshToken } });
};

export const register = asyncHandler(async (req, res) => respond(res, 201, await auth.register(req.body)));
export const login = asyncHandler(async (req, res) => respond(res, 200, await auth.login(req.body)));
export const refresh = asyncHandler(async (req, res) => {
  const token = req.body.refreshToken || req.cookies?.refreshToken;
  respond(res, 200, await auth.refresh(token || ''));
});
export const logout = asyncHandler(async (req, res) => {
  await auth.logout(req.user.id, req.body?.refreshToken || req.cookies?.refreshToken);
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Logged out' });
});
export const me = (req, res) => res.json({ success: true, data: { user: req.user } });

const nonceOpts = { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 10 * 60 * 1000, path: '/api/auth' };

export const googleStart = (_req, res) => {
  const { state, nonce } = createState('google-login');
  res.cookie('google_login_nonce', nonce, nonceOpts);
  res.redirect(oauth.buildAuthUrl({ redirectUri: env.GOOGLE_LOGIN_REDIRECT_URI, scopes: oauth.LOGIN_SCOPES, state, prompt: 'select_account' }));
};

export const googleCallback = async (req, res) => {
  const { code, state, error } = req.validatedQuery;
  const nonce = req.cookies?.google_login_nonce;
  res.clearCookie('google_login_nonce', { path: '/api/auth' });
  try {
    if (error || !code || !verifyState(state, 'google-login', nonce)) throw new Error('invalid');
    const { profile } = await oauth.exchangeCode({ redirectUri: env.GOOGLE_LOGIN_REDIRECT_URI, code });
    if (!profile.emailVerified) throw new Error('unverified');
    const { refreshToken } = await auth.loginWithGoogleProfile({ ...profile, email: profile.email.toLowerCase() });
    res.cookie('refreshToken', refreshToken, cookieOpts);
    // Frontend then calls POST /api/auth/refresh (cookie) to obtain its access token. No tokens in the URL.
    res.redirect(`${env.CLIENT_URL}/auth/callback`);
  } catch {
    res.redirect(`${env.CLIENT_URL}/login?error=google`);
  }
};
