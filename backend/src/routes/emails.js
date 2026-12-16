import { Router } from 'express';
import * as c from '../controllers/emailController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import rateLimit from 'express-rate-limit';
import * as v from '../validators/emails.js';

const sendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: process.env.NODE_ENV === 'test' ? 1000 : 50, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => req.user.id, message: { success: false, message: 'Hourly send limit reached' },
});

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: v.listQuery }), c.list);
r.get('/search', validate({ query: v.searchQuery }), c.search);
r.post('/sync', validate({ body: v.syncBody }), c.sync);
r.post('/send', sendLimiter, validate({ body: v.sendBody }), c.send);
r.post('/bulk', validate({ body: v.bulkBody }), c.bulk);
r.get('/:id', validate({ params: v.idParam }), c.detail);
r.get('/:id/thread', validate({ params: v.idParam }), c.thread);
r.post('/:id/reply', sendLimiter, validate({ params: v.idParam, body: v.replyBody }), c.reply);
r.patch('/:id/read', validate({ params: v.idParam, body: v.readBody }), c.setRead);
r.patch('/:id/archive', validate({ params: v.idParam }), c.archive);
export default r;
