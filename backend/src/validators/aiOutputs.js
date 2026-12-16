import { z } from 'zod';
import { CATEGORIES, URGENCY, SENTIMENT, RECOMMENDED_ACTIONS } from '../constants.js';
import { stripTags } from '../utils/sanitize.js';

const ci = (values) => z.preprocess(
  (v) => (typeof v === 'string' ? values.find((x) => x.toLowerCase() === v.trim().toLowerCase().replace(/[\s-]+/g, '_')) ?? v : v),
  z.enum(values));
const text = (max) => z.string().transform((s) => stripTags(s).slice(0, max));
const list = (max, len = 200) => z.array(text(len)).max(max).default([]);

export const classificationOut = z.object({
  category: ci(CATEGORIES),
  priority: z.coerce.number().transform((n) => Math.round(Math.min(100, Math.max(0, n)))),
  urgency: ci(URGENCY),
  sentiment: ci(SENTIMENT),
  summary: text(300),
  recommendedAction: ci(RECOMMENDED_ACTIONS),
});

const dated = z.array(z.object({ date: text(40), description: text(200) })).max(10).default([]);
export const summaryOut = z.object({
  summary: text(600),
  keyPoints: list(8),
  dates: dated,
  deadlines: dated,
  actionItems: list(10),
  unansweredQuestions: list(8),
});
export const replyOut = z.object({ body: z.string().min(1).transform((s) => s.replace(/\u0000/g, '').trim().slice(0, 5000)) });
