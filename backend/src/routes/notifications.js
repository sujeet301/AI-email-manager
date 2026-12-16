import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/ApiError.js';
import { idParam, notificationsQuery } from '../validators/misc.js';
import * as svc from '../services/notificationQueryService.js';

const ok = (res, data) => res.json({ success: true, data });
const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: notificationsQuery }), asyncHandler(async (req, res) => ok(res, await svc.list(req.user.id, req.validatedQuery))));
r.post('/read-all', asyncHandler(async (req, res) => ok(res, { modified: await svc.markAllRead(req.user.id) })));
r.patch('/:id/read', validate({ params: idParam }), asyncHandler(async (req, res) => ok(res, { notification: await svc.markRead(req.user.id, req.validatedParams.id) })));
r.delete('/:id', validate({ params: idParam }), asyncHandler(async (req, res) => { await svc.remove(req.user.id, req.validatedParams.id); ok(res, { deleted: true }); }));
export default r;
