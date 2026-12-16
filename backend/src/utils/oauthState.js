import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { randomToken, sha256 } from './crypto.js';

const STATE_SECRET = sha256(`${env.JWT_ACCESS_SECRET}:oauth-state`);

// State = signed JWT (purpose, user, nonce). The nonce is also set in an httpOnly cookie and must match (CSRF protection).
export function createState(purpose, userId) {
  const nonce = randomToken(16);
  const state = jwt.sign({ purpose, sub: userId, nonce }, STATE_SECRET, { expiresIn: '10m' });
  return { state, nonce };
}
export function verifyState(state, purpose, nonceCookie) {
  let p;
  try { p = jwt.verify(state, STATE_SECRET); } catch { return null; }
  if (p.purpose !== purpose || !nonceCookie || p.nonce !== nonceCookie) return null;
  return p;
}
