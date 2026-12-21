import { z } from 'zod';
import { stripTags } from '../utils/sanitize.js';
import { CATEGORIES } from '../constants.js';

const oid = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const noCRLF = (s) => !/[\r\n]/.test(s);
const addrs = z.array(z.string().email().max(254)).max(20);

export const idParam = z.object({ id: oid });
export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  folder: z.enum(['inbox', 'archived', 'all']).default('inbox'),
  unread: bool.optional(),
  from: z.string().email().toLowerCase().optional(),
  awaitingReply: bool.optional(),
  important: bool.optional(),
  urgent: bool.optional(),
  category: z.enum(CATEGORIES).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'priority']).default('newest'),
  accountId: oid.optional(),
});
export const syncBody = z.object({ accountId: oid.optional(), max: z.number().int().min(1).max(100).default(50), full: z.boolean().default(false), pageToken: z.string().max(500).optional() });
export const searchQuery = z.object({
  q: z.string().min(1).max(200), accountId: oid.optional(),
  limit: z.coerce.number().int().min(1).max(25).default(20), pageToken: z.string().max(500).optional(),
});
const confirm = z.literal(true, { errorMap: () => ({ message: 'Explicit confirmation (confirm: true) is required to send email' }) });
export const sendBody = z.object({
  to: addrs.min(1), cc: addrs.default([]), bcc: addrs.default([]),
  subject: z.string().min(1).max(300).refine(noCRLF, 'Invalid characters'),
  body: z.string().min(1).max(50000).transform((s) => s.replace(/\u0000/g, '')),
  accountId: oid.optional(), confirm,
});
export const replyBody = z.object({ body: z.string().min(1).max(50000), replyAll: z.boolean().default(false), confirm });
export const readBody = z.object({ read: z.boolean() });
export const bulkBody = z.object({ ids: z.array(oid).min(1).max(100), action: z.enum(['read', 'unread', 'archive', 'unarchive']) });
export { stripTags };
