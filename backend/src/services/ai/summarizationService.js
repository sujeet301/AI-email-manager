import crypto from 'node:crypto';
import { Email } from '../../models/Email.js';
import { runStructured } from './structured.js';
import { complete } from './provider.js';
import { SYSTEM_GUARD, wrap, emailBlock, excerpt, PROMPT_VERSION } from './prompt.js';
import { summaryOut } from '../../validators/aiOutputs.js';
import { loadForAI } from './emailAnalysisService.js';
import { getThread } from '../emailService.js';
import { TTLCache } from '../../utils/cache.js';
import { stripTags } from '../../utils/sanitize.js';

const SCHEMA_HINT = `Return one JSON object: {"summary": string (max 80 words), "keyPoints": string[] (max 6), "dates": [{"date": string, "description": string}], "deadlines": [{"date": string, "description": string}], "actionItems": string[] (what the recipient is asked to do), "unansweredQuestions": string[] (questions addressed to the recipient still needing an answer)}. Use empty arrays when nothing applies. Do not invent dates.`;
const EMAIL_SYSTEM = `You summarise an email and extract key information. ${SYSTEM_GUARD}\n${SCHEMA_HINT}`;
const THREAD_SYSTEM = `You summarise an email thread (oldest first) and extract key information. ${SYSTEM_GUARD}\n${SCHEMA_HINT}`;
const EXPLAIN_SYSTEM = `You explain emails in plain, simple language for the recipient (max 150 words): what it is, what is being asked, why it matters. ${SYSTEM_GUARD} Reply with plain text only.`;

const cache = new TTLCache();
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex');

export async function summarizeEmail(userId, emailId, { force = false } = {}) {
  const { email, body, contentHash } = await loadForAI(userId, emailId);
  const withAnalysis = await Email.findById(email._id).select('+analysis');
  if (!force && withAnalysis.analysis?.hash === contentHash) return { ...withAnalysis.analysis.data, cached: true };
  const { data } = await runStructured({ system: EMAIL_SYSTEM, user: wrap('email', emailBlock(email, body)), schema: summaryOut, maxTokens: 700 });
  await Email.updateOne({ _id: email._id }, { $set: { analysis: { hash: contentHash, data, at: new Date() } } });
  return { ...data, cached: false };
}

export async function summarizeThread(userId, emailId, { force = false } = {}) {
  const { messages } = await getThread(userId, emailId);
  const recent = messages.slice(-8);
  const block = recent.map((m, i) =>
    `[${i + 1}] From: ${m.from.email} | ${m.date?.toISOString?.() ?? ''}\n${excerpt(m.text, 700)}`).join('\n---\n');
  const key = `${userId}:${sha(PROMPT_VERSION + block)}`;
  if (!force && cache.get(key)) return { ...cache.get(key), cached: true };
  const { data } = await runStructured({ system: THREAD_SYSTEM, user: wrap('thread', block), schema: summaryOut, maxTokens: 800 });
  const out = { ...data, messageCount: messages.length };
  cache.set(key, out);
  return { ...out, cached: false };
}

export async function explainEmail(userId, emailId) {
  const { email, body, contentHash } = await loadForAI(userId, emailId);
  const key = `${userId}:explain:${contentHash}`;
  if (cache.get(key)) return { explanation: cache.get(key), cached: true };
  const { text } = await complete({ system: EXPLAIN_SYSTEM, user: wrap('email', emailBlock(email, body)), json: false, maxTokens: 350 });
  const explanation = stripTags(text).slice(0, 1500);
  cache.set(key, explanation);
  return { explanation, cached: false };
}
