import mongoose from 'mongoose';
import { Email } from '../models/Email.js';
import { EmailClassification } from '../models/EmailClassification.js';
import { EmailDraft } from '../models/EmailDraft.js';
import { AutomationLog } from '../models/AutomationLog.js';

const DAY = 864e5;
const startOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const perDay = (field, since, extra = {}) => [
  { $match: { [field]: { $gte: since }, ...extra } },
  { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: `$${field}` } }, count: { $sum: 1 } } },
];
function fill(days, rows) {
  const m = new Map(rows.map((r) => [r._id, r.count]));
  const today = startOfDay(new Date());
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(today - (days - 1 - i) * DAY).toISOString().slice(0, 10);
    return { date, count: m.get(date) || 0 };
  });
}
const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
const count = (key) => [{ $group: { _id: key, count: { $sum: 1 } } }];
const actionsOk = (uid, match = {}) => AutomationLog.aggregate([
  { $match: { user: uid, ...match } }, { $unwind: '$actions' }, { $match: { 'actions.status': 'success' } }, { $count: 'n' }]);

export async function overview(userId) {
  const uid = new mongoose.Types.ObjectId(userId);
  const since = new Date(startOfDay(new Date()) - 6 * DAY);
  const [total, unread, awaiting, important, urgent, classified, cats, draftsTotal, draftsSent, actions, wEmails, wDrafts, wRuns] = await Promise.all([
    Email.countDocuments({ user: uid }),
    Email.countDocuments({ user: uid, isRead: false, isArchived: false }),
    Email.countDocuments({ user: uid, awaitingReply: true }),
    EmailClassification.countDocuments({ user: uid, isImportant: true }),
    EmailClassification.countDocuments({ user: uid, isUrgent: true }),
    EmailClassification.countDocuments({ user: uid, classifiedAt: { $exists: true } }),
    EmailClassification.aggregate([{ $match: { user: uid, category: { $exists: true } } }, ...count('$category')]),
    EmailDraft.countDocuments({ user: uid, aiGenerated: true }),
    EmailDraft.countDocuments({ user: uid, status: 'sent' }),
    actionsOk(uid),
    Email.aggregate(perDay('receivedAt', since, { user: uid })),
    EmailDraft.aggregate(perDay('createdAt', since, { user: uid })),
    AutomationLog.aggregate(perDay('createdAt', since, { user: uid })),
  ]);
  const w1 = fill(7, wEmails), w2 = fill(7, wDrafts), w3 = fill(7, wRuns);
  return {
    totals: { totalEmails: total, unreadEmails: unread, importantEmails: important, urgentEmails: urgent, awaitingReply: awaiting, classified, unclassified: Math.max(0, total - classified) },
    byCategory: toMap(cats),
    ai: { draftsGenerated: draftsTotal, draftsSent, automatedActions: actions[0]?.n || 0 },
    weekly: w1.map((d, i) => ({ date: d.date, emails: d.count, drafts: w2[i].count, automationRuns: w3[i].count })),
  };
}

export async function trends(userId, days) {
  const uid = new mongoose.Types.ObjectId(userId);
  const since = new Date(startOfDay(new Date()) - (days - 1) * DAY);
  const [vol, cats, prio, runStatus, runActions, created, sent] = await Promise.all([
    Email.aggregate(perDay('receivedAt', since, { user: uid })),
    EmailClassification.aggregate([{ $match: { user: uid, category: { $exists: true }, classifiedAt: { $gte: since } } }, ...count('$category')]),
    EmailClassification.aggregate([
      { $match: { user: uid, priority: { $exists: true }, classifiedAt: { $gte: since } } },
      { $bucket: { groupBy: '$priority', boundaries: [0, 40, 70, 101], default: 'other', output: { count: { $sum: 1 } } } }]),
    AutomationLog.aggregate([{ $match: { user: uid, createdAt: { $gte: since } } }, ...count('$status')]),
    AutomationLog.aggregate([{ $match: { user: uid, createdAt: { $gte: since } } }, { $unwind: '$actions' }, ...count({ type: '$actions.type', status: '$actions.status' })]),
    EmailDraft.aggregate(perDay('createdAt', since, { user: uid })),
    EmailDraft.aggregate(perDay('sentAt', since, { user: uid, status: 'sent' })),
  ]);
  const label = { 0: 'low', 40: 'medium', 70: 'high' };
  const bucketCount = (k) => prio.find((b) => label[b._id] === k)?.count || 0;
  return {
    days,
    emailVolume: fill(days, vol),
    categoryDistribution: toMap(cats),
    priorityDistribution: { low: bucketCount('low'), medium: bucketCount('medium'), high: bucketCount('high') },
    automation: {
      byStatus: toMap(runStatus),
      byAction: runActions.reduce((a, r) => { (a[r._id.type] ||= {})[r._id.status] = r.count; return a; }, {}),
    },
    responseActivity: { draftsCreated: fill(days, created), emailsReplied: fill(days, sent) },
  };
}
