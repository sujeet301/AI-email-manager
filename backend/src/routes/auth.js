import { Router } from 'express';
import * as c from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';
import { callbackQuery } from '../validators/gmail.js';
import { registerSchema, loginSchema, refreshSchema } from '../validators/auth.js';

const r = Router();
r.post('/register', authLimiter, validate({ body: registerSchema }), c.register);
r.post('/login', authLimiter, validate({ body: loginSchema }), c.login);
r.post('/refresh', authLimiter, validate({ body: refreshSchema }), c.refresh);
r.get('/google', authLimiter, c.googleStart);
r.get('/google/callback', authLimiter, validate({ query: callbackQuery }), c.googleCallback);
r.post('/logout', requireAuth, c.logout);
r.get('/me', requireAuth, c.me);
export default r;
