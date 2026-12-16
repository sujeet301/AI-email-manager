import { z } from 'zod';
import { TRIGGERS, CONDITION_FIELDS, OPERATORS, CATEGORIES, URGENCY, SENTIMENT, TONES, LENGTHS } from '../constants.js';
import { stripTags } from '../utils/sanitize.js';

const oid = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const scalar = z.union([z.string().max(200), z.number()]);
const ENUM_FIELDS = { category: CATEGORIES, urgency: URGENCY, sentiment: SENTIMENT };

const condition = z.object({
  field: z.enum(CONDITION_FIELDS), operator: z.enum(OPERATORS), value: z.union([scalar, z.array(scalar).min(1).max(20)]),
}).superRefine((c, ctx) => {
  const bad = (message) => ctx.addIssue({ code: 'custom', message, path: ['value'] });
  const numeric = c.field === 'priority';
  if (numeric && !['equals', 'gte', 'lte'].includes(c.operator)) return bad('priority supports equals, gte, lte');
  if (!numeric && ['gte', 'lte'].includes(c.operator)) return bad('gte/lte only apply to priority');
  if (c.operator === 'in' !== Array.isArray(c.value)) return bad(c.operator === 'in' ? '"in" needs a list' : 'Value must be a single value');
  const vals = [].concat(c.value);
  if (numeric && vals.some((v) => Number.isNaN(Number(v)))) return bad('priority value must be a number');
  if (ENUM_FIELDS[c.field] && ['equals', 'in'].includes(c.operator)) {
    const allowed = ENUM_FIELDS[c.field].map((x) => x.toLowerCase());
    if (vals.some((v) => !allowed.includes(String(v).toLowerCase()))) return bad(`Allowed ${c.field} values: ${ENUM_FIELDS[c.field].join(', ')}`);
  }
});

const none = z.object({}).strict().default({});
const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('flag_important'), params: none }),
  z.object({ type: z.literal('flag_urgent'), params: none }),
  z.object({ type: z.literal('mark_read'), params: none }),
  z.object({ type: z.literal('archive'), params: none }),
  z.object({ type: z.literal('set_category'), params: z.object({ category: z.enum(CATEGORIES) }).strict() }),
  z.object({ type: z.literal('generate_draft'), params: z.object({ tone: z.enum(TONES).optional(), length: z.enum(LENGTHS).optional() }).strict().default({}) }),
  z.object({ type: z.literal('create_reminder'), params: z.object({ dueInHours: z.number().int().min(1).max(720).default(24), title: z.string().max(200).transform(stripTags).optional() }).strict().default({ dueInHours: 24 }) }),
  z.object({ type: z.literal('notify'), params: z.object({ message: z.string().max(200).transform(stripTags).optional() }).strict().default({}) }),
]);

const base = z.object({
  name: z.string().min(1).max(100).transform(stripTags),
  description: z.string().max(300).transform(stripTags).optional(),
  enabled: z.boolean().optional(),
  trigger: z.enum(TRIGGERS),
  matchMode: z.enum(['all', 'any']).optional(),
  conditions: z.array(condition).min(1).max(10),
  actions: z.array(action).min(1).max(8),
});
export const createRuleBody = base;
export const updateRuleBody = base.partial().refine((b) => Object.keys(b).length > 0, 'Nothing to update');
export const toggleBody = z.object({ enabled: z.boolean() });
export const idParam = z.object({ id: oid });
export const dryRunBody = z.object({ emailId: oid });
export const logsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
  ruleId: oid.optional(), status: z.enum(['success', 'partial', 'failed', 'running']).optional(),
});
