import { EmailDraft } from '../../models/EmailDraft.js';
import { UserSettings } from '../../models/UserSettings.js';
import { ApiError } from '../../utils/ApiError.js';
import { runStructured } from './structured.js';
import { SYSTEM_GUARD, wrap, emailBlock, excerpt } from './prompt.js';
import { replyOut } from '../../validators/aiOutputs.js';
import { loadForAI } from './emailAnalysisService.js';
import { getThread, reply as sendReply } from '../emailService.js';
import { emitToUser } from '../../sockets/index.js';
import { notify } from '../notificationService.js';

const LENGTH_RULE = { short: '2-4 sentences', detailed: 'up to about 200 words, structured in short paragraphs' };
const system = (tone, length) =>
  `You draft an email reply on behalf of the recipient. ${SYSTEM_GUARD}
Tone: ${tone}. Length: ${LENGTH_RULE[length]}. Write the reply body only (greeting and sign-off allowed, no subject line). Do not invent facts, prices, dates or commitments that are not in the email or the user's instructions; if information is missing, use [brackets]. Return JSON: {"body": string}.`;

const reSubject = (s = '') => (/^re:/i.test(s) ? s : `Re: ${s}`);

async function buildContext(userId, email, body, { includeThread, instructions }) {
  let ctx = wrap('email', emailBlock(email, body));
  if (includeThread) {
    try {
      const { messages } = await getThread(userId, email._id);
      const prior = messages.slice(-4, -1).map((m) => `From: ${m.from.email}\n${excerpt(m.text, 600)}`).join('\n---\n');
      if (prior) ctx += `\n\nEarlier messages in the thread:\n${wrap('thread', prior)}`;
    } catch { /* thread context is optional */ }
  }
  if (instructions) ctx += `\n\nThe user asks for:\n${wrap('user_instructions', instructions.slice(0, 500))}`;
  return ctx;
}

// Generates a draft only: nothing is sent without a separate, explicit confirmation.
export async function generateReply(userId, emailId, { tone, length = 'short', includeThread = false, instructions, origin = 'user' } = {}) {
  const settings = await UserSettings.findOne({ user: userId }).select('aiProvider defaultTone');
  tone ||= settings?.defaultTone || 'professional';
  const { email, body } = await loadForAI(userId, emailId);
  const ctx = await buildContext(userId, email, body, { includeThread, instructions });
  const { data, provider } = await runStructured({ system: system(tone, length), user: ctx, schema: replyOut, maxTokens: length === 'short' ? 300 : 600, provider: settings?.aiProvider });
  const draft = await EmailDraft.create({ user: userId, email: email._id, subject: reSubject(email.subject), body: data.body, tone, length, origin, provider });
  emitToUser(userId, 'draft:ready', { draftId: draft.id, emailId: String(email._id) });
  await notify(userId, { type: 'draft_ready', title: 'Reply draft ready', message: email.subject, data: { draftId: draft.id, emailId: String(email._id) } });
  return draft;
}

async function owned(userId, draftId) {
  const d = await EmailDraft.findOne({ _id: draftId, user: userId });
  if (!d) throw ApiError.notFound('Draft not found');
  if (d.status !== 'draft') throw ApiError.conflict('Draft was already sent');
  return d;
}

// New AI version of the draft from the original email.
export async function regenerateDraft(userId, draftId, opts = {}) {
  const d = await owned(userId, draftId);
  const { email, body } = await loadForAI(userId, d.email);
  const tone = opts.tone || d.tone, length = opts.length || d.length;
  const ctx = await buildContext(userId, email, body, { includeThread: opts.includeThread, instructions: opts.instructions });
  const { data, provider } = await runStructured({ system: system(tone, length), user: ctx, schema: replyOut, maxTokens: length === 'short' ? 300 : 600 });
  Object.assign(d, { body: data.body, tone, length, provider, version: d.version + 1, edited: false });
  await d.save();
  emitToUser(userId, 'draft:ready', { draftId: d.id, emailId: String(d.email) });
  return d;
}

// Rewrites the (possibly user-edited) draft text, e.g. to change tone.
export async function rewriteDraft(userId, draftId, { tone, length, instructions }) {
  const d = await owned(userId, draftId);
  const t = tone || d.tone, l = length || d.length;
  const user = `Rewrite this draft reply.\n${wrap('user_instructions', `Draft:\n${d.body.slice(0, 4000)}\n\nChange: ${instructions || `rewrite in a ${t} tone`}`.slice(0, 4500))}`;
  const { data, provider } = await runStructured({ system: system(t, l), user, schema: replyOut, maxTokens: l === 'short' ? 300 : 600 });
  Object.assign(d, { body: data.body, tone: t, length: l, provider, version: d.version + 1 });
  await d.save();
  return d;
}

// Sending an existing draft: caller must have verified explicit confirmation. Atomic claim prevents double sends.
export async function sendDraft(userId, draftId) {
  const d = await EmailDraft.findOneAndUpdate({ _id: draftId, user: userId, status: 'draft' }, { status: 'sending' }, { new: true });
  if (!d) {
    const exists = await EmailDraft.exists({ _id: draftId, user: userId });
    throw exists ? ApiError.conflict('Draft is already being sent or was sent') : ApiError.notFound('Draft not found');
  }
  try {
    const res = await sendReply(userId, d.email, { body: d.body, replyAll: false });
    d.set({ status: 'sent', sentAt: new Date(), gmailMessageId: res.gmailId });
    await d.save();
    return d;
  } catch (err) {
    d.status = 'draft';
    await d.save();
    throw err;
  }
}

export async function updateDraft(userId, draftId, { subject, body }) {
  const d = await owned(userId, draftId);
  if (subject !== undefined) d.subject = subject;
  if (body !== undefined && body !== d.body) { d.body = body; d.edited = true; }
  await d.save();
  return d;
}

export async function deleteDraft(userId, draftId) {
  const d = await EmailDraft.findOneAndDelete({ _id: draftId, user: userId, status: { $ne: 'sending' } });
  if (!d) throw ApiError.notFound('Draft not found');
}

export async function listDrafts(userId, q) {
  const f = { user: userId };
  if (q.emailId) f.email = q.emailId;
  if (q.status) f.status = q.status;
  if (q.from || q.to) f.createdAt = { ...(q.from && { $gte: q.from }), ...(q.to && { $lte: q.to }) };
  const [items, total] = await Promise.all([
    EmailDraft.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).populate('email', 'subject from receivedAt threadId'),
    EmailDraft.countDocuments(f),
  ]);
  return { items, pagination: { page: q.page, limit: q.limit, total, pages: Math.ceil(total / q.limit) } };
}
