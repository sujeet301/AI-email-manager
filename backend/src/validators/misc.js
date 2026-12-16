import { z } from 'zod';
import { TONES } from '../constants.js';
import { stripTags } from '../utils/sanitize.js';

const oid = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const password = z.string().min(8).max(100).regex(/[A-Za-z]/, 'Must contain a letter').regex(/\d/, 'Must contain a number');
const validTz = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

export const idParam = z.object({ id: oid });
export const notificationsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), unread: bool.optional(),
});
export const analyticsQuery = z.object({ days: z.coerce.number().int().refine((d) => [7, 30, 90].includes(d), 'days must be 7, 30 or 90').default(7) });
export const settingsBody = z.object({
  aiProvider: z.enum(['gemini', 'openai']), defaultTone: z.enum(TONES), autoClassify: z.boolean(), dailySummary: z.boolean(),
  dailySummaryHour: z.number().int().min(0).max(23), unansweredAfterHours: z.number().int().min(1).max(720),
  timezone: z.string().max(64).refine(validTz, 'Unknown timezone'),
  notifications: z.object({ newEmail: z.boolean(), classification: z.boolean(), draftReady: z.boolean(), automation: z.boolean() }).partial().strict(),
}).partial().strict().refine((b) => Object.keys(b).length > 0, 'Nothing to update');
export const profileBody = z.object({ name: z.string().min(1).max(80).transform(stripTags) });
export const passwordBody = z.object({ currentPassword: z.string().max(100).optional(), newPassword: password });
export const deleteAccountBody = z.object({ password: z.string().max(100).optional(), confirm: z.literal('DELETE') });
