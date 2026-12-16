import { Router } from 'express';
import * as c from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/security.js';
import * as v from '../validators/ai.js';

const r = Router();
r.use(requireAuth);
const P = { params: v.idParam };

// AI-backed routes are rate limited per user
r.post('/emails/:id/classify', aiLimiter, validate({ ...P, body: v.forceBody }), c.classify);
r.get('/emails/:id/classification', validate(P), c.getClassification);
r.post('/emails/:id/summary', aiLimiter, validate({ ...P, body: v.forceBody }), c.summary);
r.post('/emails/:id/thread-summary', aiLimiter, validate({ ...P, body: v.forceBody }), c.threadSummary);
r.post('/emails/:id/explain', aiLimiter, validate(P), c.explain);
r.post('/emails/:id/reply', aiLimiter, validate({ ...P, body: v.generateBody }), c.generateReply);
r.post('/classify-pending', aiLimiter, validate({ body: v.pendingBody }), c.classifyPending);

r.get('/drafts', validate({ query: v.draftsQuery }), c.listDrafts);
r.get('/drafts/:id', validate(P), c.getDraft);
r.patch('/drafts/:id', validate({ ...P, body: v.draftPatch }), c.updateDraft);
r.delete('/drafts/:id', validate(P), c.deleteDraft);
r.post('/drafts/:id/regenerate', aiLimiter, validate({ ...P, body: v.regenerateBody }), c.regenerate);
r.post('/drafts/:id/rewrite', aiLimiter, validate({ ...P, body: v.rewriteBody }), c.rewrite);
r.post('/drafts/:id/send', validate({ ...P, body: v.sendDraftBody }), c.sendDraft); // requires confirm: true

export default r;
