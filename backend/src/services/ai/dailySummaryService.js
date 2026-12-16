import mongoose from 'mongoose';
import { Email } from '../../models/Email.js';
import { EmailClassification } from '../../models/EmailClassification.js';
import { Notification } from '../../models/Notification.js';
import { UserSettings } from '../../models/UserSettings.js';
import { complete } from './provider.js';
import { SYSTEM_GUARD, wrap } from './prompt.js';
import { notify } from '../notificationService.js';
import { stripTags } from '../../utils/sanitize.js';

const SYSTEM = `You write a short daily email digest (max 120 words, plain text, no markdown headings) from the data provided: what needs attention first, then a one-line overview. ${SYSTEM_GUARD}`;

// Built from stored classification summaries only (no email bodies are sent to the model).
export async function generateDailySummary(userId) {
  const since = new Date(Date.now() - 24 * 3600e3);
  const emails = await Email.find({ user: userId, receivedAt: { $gte: since } }).select('subject from.email').limit(200);
  const settings = await UserSettings.findOne({ user: userId }).select('aiProvider');
  let message;
  if (!emails.length) {
    message = 'No new emails in the last 24 hours.';
  } else {
    const cls = await EmailClassification.find({ user: userId, email: { $in: emails.map((e) => e._id) }, classifiedAt: { $exists: true } })
      .sort({ priority: -1 }).limit(10).select('category priority summary email');
    const subj = new Map(emails.map((e) => [String(e._id), e.subject]));
    const counts = await EmailClassification.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(userId), email: { $in: emails.map((e) => e._id) }, category: { $exists: true } } },
      { $group: { _id: '$category', n: { $sum: 1 } } },
    ]);
    const data = `Total new emails: ${emails.length}\nBy category: ${counts.map((c) => `${c._id} ${c.n}`).join(', ') || 'unclassified'}\nTop items:\n` +
      cls.map((c) => `- [${c.category}, priority ${c.priority}] ${subj.get(String(c.email))}: ${c.summary || ''}`).join('\n');
    const { text } = await complete({ system: SYSTEM, user: wrap('email', data), json: false, maxTokens: 250, provider: settings?.aiProvider });
    message = stripTags(text).slice(0, 1500);
  }
  await UserSettings.updateOne({ user: userId }, { lastDailySummaryAt: new Date() });
  return notify(userId, { type: 'daily_summary', title: 'Your daily email summary', message, data: { total: emails.length } });
}

export const latestDailySummary = (userId) => Notification.findOne({ user: userId, type: 'daily_summary' }).sort({ createdAt: -1 });
