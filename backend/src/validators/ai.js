import { z } from 'zod';
import { TONES, LENGTHS } from '../constants.js';
import { stripTags } from '../utils/sanitize.js';

const oid = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const instructions = z.string().max(500).transform(stripTags);
const confirm = z.literal(true, { errorMap: () => ({ message: 'Explicit confirmation (confirm: true) is required to send email' }) });

export const idParam = z.object({ id: oid });
export const forceBody = z.object({ force: z.boolean().default(false) });
export const generateBody = z.object({
  tone: z.enum(TONES).optional(), length: z.enum(LENGTHS).default('short'),
  includeThread: z.boolean().default(false), instructions: instructions.optional(),
});
export const regenerateBody = z.object({
  tone: z.enum(TONES).optional(), length: z.enum(LENGTHS).optional(), includeThread: z.boolean().optional(), instructions: instructions.optional(),
});
export const rewriteBody = z.object({ tone: z.enum(TONES).optional(), length: z.enum(LENGTHS).optional(), instructions: instructions.optional() })
  .refine((b) => b.tone || b.length || b.instructions, 'Provide tone, length or instructions');
export const draftPatch = z.object({
  subject: z.string().max(1000).refine((s) => !/[\r\n]/.test(s), 'Invalid characters').optional(),
  body: z.string().min(1).max(50000).optional(),
}).refine((b) => b.subject !== undefined || b.body !== undefined, 'Nothing to update');
export const sendDraftBody = z.object({ confirm });
export const draftsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
  emailId: oid.optional(), status: z.enum(['draft', 'sent']).optional(),
  from: z.coerce.date().optional(), to: z.coerce.date().optional(),
});
export const pendingBody = z.object({ limit: z.number().int().min(1).max(200).default(50) });
