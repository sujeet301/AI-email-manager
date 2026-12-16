import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/security.js';
import { asyncHandler } from '../utils/ApiError.js';
import { analyticsQuery } from '../validators/misc.js';
import * as analytics from '../services/analyticsService.js';
import { generateDailySummary, latestDailySummary } from '../services/ai/dailySummaryService.js';

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const r = Router();
r.use(requireAuth);
r.get('/overview', asyncHandler(async (req, res) => ok(res, await analytics.overview(req.user.id))));
r.get('/trends', validate({ query: analyticsQuery }), asyncHandler(async (req, res) => ok(res, await analytics.trends(req.user.id, req.validatedQuery.days))));
r.get('/daily-summary', asyncHandler(async (req, res) => ok(res, { summary: await latestDailySummary(req.user.id) })));
r.post('/daily-summary', aiLimiter, asyncHandler(async (req, res) => ok(res, { summary: await generateDailySummary(req.user.id) }, 201)));
export default r;
