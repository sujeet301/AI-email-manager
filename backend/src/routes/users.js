import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/security.js';
import { asyncHandler } from '../utils/ApiError.js';
import { profileBody, passwordBody, deleteAccountBody } from '../validators/misc.js';
import * as svc from '../services/accountService.js';

const r = Router();
r.use(requireAuth);
r.get('/me', (req, res) => res.json({ success: true, data: { user: req.user } }));
r.patch('/me', validate({ body: profileBody }), asyncHandler(async (req, res) =>
  res.json({ success: true, data: { user: await svc.updateProfile(req.user, req.body) } })));
r.put('/me/password', authLimiter, validate({ body: passwordBody }), asyncHandler(async (req, res) => {
  await svc.changePassword(req.user.id, req.body);
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Password updated; all sessions were signed out' });
}));
// Permanently deletes the account and all stored data; Gmail tokens are revoked at Google.
r.delete('/me', authLimiter, validate({ body: deleteAccountBody }), asyncHandler(async (req, res) => {
  await svc.deleteAccount(req.user.id, req.body);
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Account deleted' });
}));
export default r;
