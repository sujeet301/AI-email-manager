import { Router } from 'express';
import * as c from '../controllers/automationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as v from '../validators/automations.js';

const r = Router();
r.use(requireAuth);
const P = { params: v.idParam };
r.get('/', c.list);
r.post('/', validate({ body: v.createRuleBody }), c.create);
r.get('/logs', validate({ query: v.logsQuery }), c.logs);
r.get('/:id', validate(P), c.get);
r.patch('/:id', validate({ ...P, body: v.updateRuleBody }), c.update);
r.delete('/:id', validate(P), c.remove);
r.patch('/:id/toggle', validate({ ...P, body: v.toggleBody }), c.toggle);
r.post('/:id/test', validate({ ...P, body: v.dryRunBody }), c.test);
r.get('/:id/logs', validate({ ...P, query: v.logsQuery }), c.ruleLogs);
export default r;
