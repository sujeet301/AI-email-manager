import rateLimit from 'express-rate-limit';
import { stripMongoKeys } from '../utils/sanitize.js';

const limiter = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { success: false, message } });

export const globalLimiter = limiter(15 * 60 * 1000, 600, 'Too many requests, slow down');
export const authLimiter = limiter(15 * 60 * 1000, process.env.NODE_ENV === 'test' ? 1000 : 20, 'Too many auth attempts');
export const aiLimiter = rateLimit({
  windowMs: 60 * 1000, limit: process.env.NODE_ENV === 'test' ? 1000 : 20, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => req.user.id, // always mounted after requireAuth
  message: { success: false, message: 'AI rate limit reached, try again shortly' },
});

export const sanitizeBody = (req, _res, next) => {
  if (req.body) req.body = stripMongoKeys(req.body);
  next();
};
