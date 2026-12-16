import { AutomationRule } from '../../models/AutomationRule.js';
import { AutomationLog } from '../../models/AutomationLog.js';
import { Email } from '../../models/Email.js';
import { EmailClassification } from '../../models/EmailClassification.js';
import { ApiError } from '../../utils/ApiError.js';
import { deriveFlags } from '../../utils/flags.js';
import { bulk } from '../emailService.js';
import { generateReply } from '../ai/replyGenerationService.js';
import { notify } from '../notificationService.js';
import { emitToUser } from '../../sockets/index.js';

const norm = (v) => String(v ?? '').toLowerCase();

function fieldValue(field, { email, classification: c }) {
  switch (field) {
    case 'category': return c?.category;
    case 'priority': return c?.priority;
    case 'urgency': return c?.urgency;
    case 'sentiment': return c?.sentiment;
    case 'sender': return email.from?.email;
    case 'senderDomain': return email.from?.email?.split('@')[1];
    case 'subject': return email.subject;
    default: return undefined;
  }
}

export function conditionMatches({ field, operator, value }, ctx) {
  const v = fieldValue(field, ctx);
  if (v === undefined || v === null) return false; // e.g. category condition before the email is classified
  switch (operator) {
    case 'equals': return norm(v) === norm(value);
    case 'contains': return norm(v).includes(norm(value));
    case 'startsWith': return norm(v).startsWith(norm(value));
    case 'endsWith': return norm(v).endsWith(norm(value));
    case 'in': return [].concat(value).map(norm).includes(norm(v));
    case 'gte': return Number(v) >= Number(value);
    case 'lte': return Number(v) <= Number(value);
    default: return false;
  }
}

export function ruleMatches(rule, ctx) {
  const fn = (c) => conditionMatches(c, ctx);
  return rule.matchMode === 'any' ? rule.conditions.some(fn) : rule.conditions.every(fn);
}

async function patchClassification(userId, emailId, set) {
  const current = (await EmailClassification.findOne({ user: userId, email: emailId })) || {};
  const merged = { ...(current.toObject?.() ?? {}), ...set };
  return EmailClassification.findOneAndUpdate(
    { user: userId, email: emailId }, { $set: { ...set, ...deriveFlags(merged) }, $setOnInsert: { source: 'rule' } },
    { upsert: true, new: true });
}

const ACTIONS = {
  async flag_important({ userId, email, ctx }) {
    ctx.classification = await patchClassification(userId, email._id, { flaggedImportant: true });
    return 'flagged important';
  },
  async flag_urgent({ userId, email, ctx }) {
    ctx.classification = await patchClassification(userId, email._id, { flaggedUrgent: true });
    return 'flagged urgent';
  },
  async set_category({ userId, email, ctx, params }) {
    ctx.classification = await patchClassification(userId, email._id, { category: params.category, overridden: true });
    return `category set to ${params.category}`;
  },
  async mark_read({ userId, email }) { await bulk(userId, [email._id], 'read'); return 'marked as read'; },
  async archive({ userId, email }) { await bulk(userId, [email._id], 'archive'); return 'archived'; },
  async generate_draft({ userId, email, params }) {
    const d = await generateReply(userId, email._id, { tone: params.tone, length: params.length, origin: 'automation' });
    return `draft ${d.id} created (not sent)`;
  },
  async create_reminder({ userId, email, params, rule }) {
    const remindAt = new Date(Date.now() + (params.dueInHours ?? 24) * 3600e3);
    await notify(userId, {
      type: 'reminder', title: params.title || `Reminder: ${email.subject}`.slice(0, 200),
      message: `Created by rule "${rule.name}"`, data: { emailId: String(email._id) }, remindAt,
    });
    return `reminder set for ${remindAt.toISOString()}`;
  },
  async notify({ userId, email, params, rule }) {
    await notify(userId, { type: 'automation', title: params.message || `Rule "${rule.name}" matched`, message: email.subject, data: { emailId: String(email._id), ruleId: String(rule._id) } });
    return 'notification sent';
  },
};

export async function runRule(rule, ctx, trigger) {
  const userId = String(rule.user);
  let log;
  try {
    log = await AutomationLog.create({ user: userId, rule: rule._id, ruleName: rule.name, email: ctx.email._id, trigger });
  } catch (err) {
    if (err.code === 11000) return null; // already executed for this email: duplicate job, skip
    throw err;
  }
  const started = Date.now();
  const results = [];
  for (const a of rule.actions) {
    try {
      const detail = await ACTIONS[a.type]({ userId, email: ctx.email, ctx, params: a.params || {}, rule });
      results.push({ type: a.type, status: 'success', detail });
    } catch (err) {
      results.push({ type: a.type, status: 'failed', error: String(err.message || err).slice(0, 200) });
    }
  }
  const ok = results.filter((r) => r.status === 'success').length;
  log.set({ actions: results, status: ok === results.length ? 'success' : ok === 0 ? 'failed' : 'partial', durationMs: Date.now() - started });
  await log.save();
  await AutomationRule.updateOne({ _id: rule._id }, { $inc: { runCount: 1 }, $set: { lastRunAt: new Date() } });
  emitToUser(userId, 'automation:executed', { ruleId: String(rule._id), ruleName: rule.name, emailId: String(ctx.email._id), status: log.status, actions: results });
  return log;
}

export async function runRulesForEmail(userId, emailId, trigger) {
  const rules = await AutomationRule.find({ user: userId, enabled: true, trigger });
  if (!rules.length) return [];
  const email = await Email.findOne({ _id: emailId, user: userId });
  if (!email) return [];
  const ctx = { email, classification: await EmailClassification.findOne({ user: userId, email: emailId }) };
  const logs = [];
  for (const rule of rules) {
    if (!ruleMatches(rule, ctx)) continue;
    const log = await runRule(rule, ctx, trigger);
    if (log) logs.push(log);
  }
  return logs;
}

// Dry run for the rule builder: reports whether the rule would match, without executing anything.
export async function dryRun(userId, ruleId, emailId) {
  const rule = await AutomationRule.findOne({ _id: ruleId, user: userId });
  if (!rule) throw ApiError.notFound('Rule not found');
  const email = await Email.findOne({ _id: emailId, user: userId });
  if (!email) throw ApiError.notFound('Email not found');
  const ctx = { email, classification: await EmailClassification.findOne({ user: userId, email: emailId }) };
  return { matches: ruleMatches(rule, ctx), conditions: rule.conditions.map((c) => ({ ...c.toObject(), matched: conditionMatches(c, ctx) })) };
}
