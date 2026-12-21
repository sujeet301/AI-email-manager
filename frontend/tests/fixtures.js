export const user = { _id: 'u1', name: 'Test User', email: 'test@example.com' };
const cls = (o) => ({ _id: `c-${o.email}`, classifiedAt: '2026-12-16T09:00:00Z', ...o });

export const emails = [
  { _id: 'e1', gmailId: 'g1', subject: 'Server outage', snippet: 'Production is down since 9am', from: { name: 'Ann Lee', email: 'ann@x.com' }, to: [{ name: 'Me', email: 'me@x.com' }], cc: [], isRead: false, isArchived: false, awaitingReply: true, receivedAt: new Date(Date.now() - 3600e3).toISOString(),
    classification: cls({ email: 'e1', category: 'Urgent', priority: 92, urgency: 'critical', sentiment: 'negative', summary: 'Production outage needs action', recommendedAction: 'reply', isUrgent: true, isImportant: true }) },
  { _id: 'e2', gmailId: 'g2', subject: 'Quarterly report', snippet: 'Please find the numbers attached', from: { name: '', email: 'boss@corp.com' }, to: [], cc: [], isRead: true, isArchived: false, awaitingReply: false, receivedAt: new Date(Date.now() - 86400e3 * 2).toISOString(),
    classification: cls({ email: 'e2', category: 'Work', priority: 55, urgency: 'medium', sentiment: 'neutral', summary: 'Quarterly numbers', recommendedAction: 'read' }) },
];

export const draft = { _id: 'd1', email: { _id: 'e1', subject: 'Server outage', from: { name: 'Ann Lee', email: 'ann@x.com' }, receivedAt: emails[0].receivedAt }, subject: 'Re: Server outage', body: 'Hi Ann, thanks for flagging. We are on it.', tone: 'professional', length: 'short', version: 1, status: 'draft', origin: 'user', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
export const rule = { _id: 'r1', name: 'Urgent alert', description: 'Flag and notify', enabled: true, trigger: 'email_classified', matchMode: 'all', conditions: [{ field: 'category', operator: 'equals', value: 'Urgent' }], actions: [{ type: 'flag_important', params: {} }, { type: 'notify', params: { message: 'Urgent!' } }], runCount: 3, lastRunAt: new Date().toISOString() };
export const log = { _id: 'l1', ruleName: 'Urgent alert', rule: 'r1', email: { _id: 'e1', subject: 'Server outage' }, trigger: 'email_classified', status: 'success', durationMs: 12, createdAt: new Date().toISOString(), actions: [{ type: 'flag_important', status: 'success', detail: 'flagged important' }, { type: 'notify', status: 'success', detail: 'notification sent' }] };
const day = (i) => new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10);
const series = (f) => Array.from({ length: 7 }, (_, i) => ({ date: day(i), count: f(i) }));

export const overview = {
  totals: { totalEmails: 120, unreadEmails: 14, importantEmails: 9, urgentEmails: 3, awaitingReply: 2, classified: 100, unclassified: 20 },
  byCategory: { Urgent: 3, Work: 40, Promotional: 30, Personal: 27 },
  ai: { draftsGenerated: 8, draftsSent: 5, automatedActions: 31 },
  weekly: Array.from({ length: 7 }, (_, i) => ({ date: day(i), emails: i + 2, drafts: i % 3, automationRuns: i % 2 })),
};
export const trends = {
  days: 7, emailVolume: series((i) => i + 1), categoryDistribution: { Urgent: 3, Work: 40, Social: 5 }, priorityDistribution: { low: 20, medium: 30, high: 10 },
  automation: { byStatus: { success: 5, partial: 1 }, byAction: { notify: { success: 5 }, archive: { failed: 1 } } },
  responseActivity: { draftsCreated: series((i) => i % 3), emailsReplied: series((i) => i % 2) },
};
export const settings = { aiProvider: 'gemini', defaultTone: 'professional', autoClassify: true, dailySummary: false, dailySummaryHour: 8, unansweredAfterHours: 48, timezone: 'UTC', notifications: { newEmail: true, classification: true, draftReady: true, automation: true } };

const page = (items) => ({ items, pagination: { page: 1, limit: 20, total: items.length, pages: 1 } });
const detail = { email: { ...emails[0], bodyText: 'Please review the incident now. Can you confirm by 5pm?', attachments: [{ filename: 'incident.pdf', mimeType: 'application/pdf', size: 2048, attachmentId: 'a1' }] }, classification: emails[0].classification };
const summary = { summary: 'Production is down; a fix is needed today.', keyPoints: ['Outage since 9am'], dates: [], deadlines: [{ date: '5pm today', description: 'Confirm status' }], actionItems: ['Confirm status'], unansweredQuestions: ['Can you confirm by 5pm?'], cached: false };

// Default route table: 'METHOD /path' (with :params) -> value or handler.
export const defaults = () => ({
  'POST /auth/refresh': { user, accessToken: 'tok-1' },
  'POST /auth/login': { user, accessToken: 'tok-2' },
  'POST /auth/register': { user, accessToken: 'tok-3' },
  'POST /auth/logout': {},
  'GET /gmail/status': { connected: true, accounts: [{ _id: 'a1', email: 'test@gmail.com', status: 'active', lastSyncAt: new Date().toISOString() }] },
  'GET /gmail/connect': { url: 'https://accounts.google.com/o/oauth2/v2/auth?x=1' },
  'GET /analytics/overview': overview,
  'GET /analytics/trends': trends,
  'GET /analytics/daily-summary': { summary: { _id: 'n9', message: 'You have 1 urgent email waiting.', createdAt: new Date().toISOString() } },
  'POST /analytics/daily-summary': { summary: { _id: 'n10', message: 'Fresh briefing', createdAt: new Date().toISOString() } },
  'GET /emails': page(emails),
  'GET /emails/search': { items: emails.slice(0, 1), nextPageToken: null },
  'GET /emails/:id': detail,
  'GET /emails/:id/thread': { threadId: 't1', messages: [{ gmailId: 'm1', from: { email: 'ann@x.com', name: 'Ann Lee' }, to: [], date: new Date().toISOString(), subject: 'Server outage', text: 'First message in thread' }] },
  'POST /emails/sync': { fetched: 2, updated: 0, newEmailIds: ['e1'], mode: 'history' },
  'POST /emails/bulk': ({ body }) => ({ modified: body.ids.length }),
  'PATCH /emails/:id/read': { modified: 1 },
  'PATCH /emails/:id/archive': { modified: 1 },
  'POST /emails/:id/reply': { gmailId: 's1', threadId: 't1' },
  'POST /ai/emails/:id/classify': { classification: emails[0].classification, cached: false },
  'POST /ai/emails/:id/summary': summary,
  'POST /ai/emails/:id/thread-summary': { ...summary, summary: 'Thread summary text', messageCount: 3 },
  'POST /ai/emails/:id/explain': { explanation: 'This email asks you to confirm the outage status.', cached: false },
  'POST /ai/emails/:id/reply#': {},
  'POST /ai/classify-pending': { queued: 20 },
  'GET /ai/drafts': page([draft]),
  'PATCH /ai/drafts/:id': ({ body }) => ({ draft: { ...draft, ...body } }),
  'DELETE /ai/drafts/:id': { deleted: true },
  'POST /ai/drafts/:id/regenerate': { draft: { ...draft, body: 'Regenerated reply', version: 2 } },
  'POST /ai/drafts/:id/rewrite': { draft: { ...draft, body: 'Rewritten reply', version: 2 } },
  'POST /ai/drafts/:id/send': { draft: { ...draft, status: 'sent' } },
  'GET /automations': { rules: [rule] },
  'POST /automations': ({ body }) => ({ rule: { ...rule, ...body, _id: 'r2' } }),
  'PATCH /automations/:id': ({ body }) => ({ rule: { ...rule, ...body } }),
  'PATCH /automations/:id/toggle': ({ body }) => ({ rule: { ...rule, enabled: body.enabled } }),
  'DELETE /automations/:id': { deleted: true },
  'POST /automations/:id/test': { matches: true, conditions: [{ field: 'category', operator: 'equals', value: 'Urgent', matched: true }] },
  'GET /automations/logs': page([log]),
  'GET /notifications': { items: [{ _id: 'n1', type: 'draft_ready', title: 'Reply draft ready', message: 'Server outage', read: false, deliveredAt: new Date().toISOString() }], unread: 1, pagination: { page: 1, limit: 10, total: 1, pages: 1 } },
  'PATCH /notifications/:id/read': { notification: {} },
  'POST /notifications/read-all': { modified: 1 },
  'DELETE /notifications/:id': { deleted: true },
  'GET /settings': { settings },
  'PATCH /settings': ({ body }) => ({ settings: { ...settings, ...body } }),
  'PATCH /users/me': ({ body }) => ({ user: { ...user, ...body } }),
  'PUT /users/me/password': {},
  'DELETE /users/me': {},
  'DELETE /gmail/accounts/:id': {},
});
