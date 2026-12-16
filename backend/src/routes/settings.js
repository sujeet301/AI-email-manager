import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/ApiError.js';
import { settingsBody } from '../validators/misc.js';
import * as svc from '../services/accountService.js';

const r = Router();
r.use(requireAuth);
r.get('/', asyncHandler(async (req, res) => res.json({ success: true, data: { settings: await svc.getSettings(req.user.id) } })));
r.patch('/', validate({ body: settingsBody }), asyncHandler(async (req, res) =>
  res.json({ success: true, data: { settings: await svc.updateSettings(req.user.id, req.body) } })));
export default r;
