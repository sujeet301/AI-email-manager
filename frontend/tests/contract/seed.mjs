// Seeds one user's mailbox straight into MongoDB (no Gmail/AI needed). Usage:
//   BACKEND_DIR=/path/to/backend USER_ID=<id> <backend env vars> node tests/contract/seed.mjs
import { pathToFileURL } from 'node:url';

const dir = process.env.BACKEND_DIR;
const imp = (p) => import(pathToFileURL(`${dir}/${p}`).href);
const { connectDB, disconnectDB } = await imp('src/config/db.js');
const { ConnectedAccount } = await imp('src/models/ConnectedAccount.js');
const { Email } = await imp('src/models/Email.js');
const { EmailClassification } = await imp('src/models/EmailClassification.js');
const { EmailDraft } = await imp('src/models/EmailDraft.js');
const { AutomationLog } = await imp('src/models/AutomationLog.js');
const { AutomationRule } = await imp('src/models/AutomationRule.js');
const { Notification } = await imp('src/models/Notification.js');
const { encrypt } = await imp('src/utils/crypto.js');

await connectDB(process.env.MONGO_URI);
const user = process.env.USER_ID;
const hours = (h) => new Date(Date.now() - h * 3600e3);

const account = await ConnectedAccount.create({ user, email: 'me@gmail.com', refreshTokenEnc: encrypt('r'), lastSyncAt: hours(1) });
const mk = (n, o) => Email.create({
  user, account: account._id, gmailId: `seed-${n}`, threadId: `seed-t${n}`, from: { name: o.name || '', email: o.from }, to: [{ name: 'Me', email: 'me@gmail.com' }], cc: [],
  subject: o.subject, snippet: o.snippet, labels: ['INBOX'], isRead: !!o.read, isArchived: !!o.archived, awaitingReply: !!o.waiting, receivedAt: hours(o.age),
  bodyText: `${o.subject} body text`, bodyFetchedAt: new Date(), attachments: o.attach ? [{ filename: 'report.pdf', mimeType: 'application/pdf', size: 20480, attachmentId: 'att1' }] : [],
});
const urgent = await mk(1, { from: 'ops@corp.com', name: 'Ops Team', subject: 'Server outage', snippet: 'Production is down', age: 1, waiting: true, attach: true });
const work = await mk(2, { from: 'boss@corp.com', subject: 'Quarterly report', snippet: 'Numbers attached', age: 30, read: true });
const promo = await mk(3, { from: 'deals@shop.com', name: 'Shop', subject: 'Big sale', snippet: 'Discount inside', age: 50 });
const plain = await mk(4, { from: 'new@x.com', subject: 'Unclassified hello', snippet: 'hi', age: 5 });
const old = await mk(5, { from: 'old@x.com', subject: 'Archived thing', snippet: 'old', age: 200, read: true, archived: true });

const cls = (email, o) => EmailClassification.create({ user, email: email._id, classifiedAt: new Date(), recommendedAction: 'read', sentiment: 'neutral', summary: `${o.category} summary`, ...o });
await cls(urgent, { category: 'Urgent', priority: 95, urgency: 'critical', sentiment: 'negative', isUrgent: true, isImportant: true, recommendedAction: 'reply' });
await cls(work, { category: 'Work', priority: 72, urgency: 'medium', isImportant: true });
await cls(promo, { category: 'Promotional', priority: 5, urgency: 'low' });

const draft = await EmailDraft.create({ user, email: urgent._id, subject: 'Re: Server outage', body: 'Thanks, investigating now.', tone: 'professional', length: 'short' });
await EmailDraft.create({ user, email: work._id, subject: 'Re: Quarterly report', body: 'Received, thanks.', status: 'sent', sentAt: new Date() });
const rule = await AutomationRule.create({ user, name: 'Seed rule', trigger: 'email_classified', conditions: [{ field: 'category', operator: 'equals', value: 'Urgent' }], actions: [{ type: 'flag_important', params: {} }] });
await AutomationLog.create({ user, rule: rule._id, ruleName: rule.name, email: urgent._id, trigger: 'email_classified', status: 'partial', durationMs: 9,
  actions: [{ type: 'flag_important', status: 'success', detail: 'flagged important' }, { type: 'archive', status: 'failed', error: 'boom' }] });
await Notification.create({ user, type: 'new_email', title: 'New email', message: 'Server outage', deliveredAt: new Date() });
await Notification.create({ user, type: 'daily_summary', title: 'Your daily email summary', message: 'One urgent email.', deliveredAt: new Date() });

console.log(JSON.stringify({ account: String(account._id), urgent: String(urgent._id), work: String(work._id), promo: String(promo._id), plain: String(plain._id), old: String(old._id), draft: String(draft._id), rule: String(rule._id) }));
await disconnectDB();
