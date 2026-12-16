import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { UserSettings } from '../models/UserSettings.js';
import { ApiError } from '../utils/ApiError.js';
import { sha256 } from '../utils/crypto.js';

const MAX_SESSIONS = 5;

const signAccess = (user) => jwt.sign({ sub: user.id }, env.JWT_ACCESS_SECRET, { expiresIn: env.ACCESS_TOKEN_TTL });
const signRefresh = (user) =>
  jwt.sign({ sub: user.id, jti: crypto.randomUUID() }, env.JWT_REFRESH_SECRET, { expiresIn: `${env.REFRESH_TOKEN_TTL_DAYS}d` });

async function issueTokens(user) {
  const accessToken = signAccess(user);
  const refreshToken = signRefresh(user);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 864e5);
  const now = new Date();
  const fresh = (user.refreshTokens || []).filter((t) => t.expiresAt > now);
  user.refreshTokens = [...fresh, { tokenHash: sha256(refreshToken), expiresAt }].slice(-MAX_SESSIONS);
  await user.save();
  return { accessToken, refreshToken };
}

export async function register({ name, email, password }) {
  if (await User.exists({ email })) throw ApiError.conflict('Email already registered');
  const user = new User({ name, email });
  await user.setPassword(password);
  await user.save();
  await UserSettings.create({ user: user._id });
  const tokens = await issueTokens(await User.findById(user._id).select('+refreshTokens'));
  return { user, ...tokens };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash +refreshTokens');
  // same error for unknown email / wrong password
  if (!user || !(await user.checkPassword(password))) throw ApiError.unauthorized('Invalid email or password');
  user.lastLoginAt = new Date();
  const tokens = await issueTokens(user);
  return { user, ...tokens };
}

// Rotating refresh tokens: old one is invalidated; reuse of an unknown token wipes all sessions.
export async function refresh(refreshToken) {
  let payload;
  try { payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET); }
  catch { throw ApiError.unauthorized('Invalid refresh token'); }
  const user = await User.findById(payload.sub).select('+refreshTokens');
  if (!user) throw ApiError.unauthorized('Invalid refresh token');
  const hash = sha256(refreshToken);
  const known = user.refreshTokens.some((t) => t.tokenHash === hash);
  if (!known) {
    user.refreshTokens = [];
    await user.save();
    throw ApiError.unauthorized('Refresh token reuse detected; please log in again');
  }
  user.refreshTokens = user.refreshTokens.filter((t) => t.tokenHash !== hash);
  return { user, ...(await issueTokens(user)) };
}

export async function logout(userId, refreshToken) {
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) return;
  user.refreshTokens = refreshToken ? user.refreshTokens.filter((t) => t.tokenHash !== sha256(refreshToken)) : [];
  await user.save();
}

// Used by Google OAuth login (added with Gmail module)
export async function loginWithGoogleProfile({ googleId, email, name, avatar }) {
  let user = await User.findOne({ $or: [{ googleId }, { email }] }).select('+refreshTokens');
  if (!user) {
    user = await User.create({ googleId, email, name, avatar });
    await UserSettings.create({ user: user._id });
    user = await User.findById(user._id).select('+refreshTokens');
  } else if (!user.googleId) {
    user.googleId = googleId;
  } else if (user.googleId !== googleId) {
    throw ApiError.conflict('Email is linked to a different Google account');
  }
  user.lastLoginAt = new Date();
  return { user, ...(await issueTokens(user)) };
}
