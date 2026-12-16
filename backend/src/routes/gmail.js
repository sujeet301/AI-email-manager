import { Router } from 'express';
import * as c from '../controllers/gmailController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { callbackQuery, idParam } from '../validators/gmail.js';

const r = Router();
r.get('/callback', validate({ query: callbackQuery }), c.callback);
r.use(requireAuth);
r.get('/connect', c.connect);
r.get('/status', c.status);
r.delete('/accounts/:id', validate({ params: idParam }), c.disconnect);
export default r;
