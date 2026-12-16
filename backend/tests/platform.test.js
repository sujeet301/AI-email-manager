import http from 'node:http';
import mongoose from 'mongoose';
const mocks = await import('./mocks.js');
const { ctl, messages, resetMocks } = mocks;
const h = await import('./helpers.js');
const { request, app, reg, authed, seedAccount, seedEmail } = h;
const M = {
  Email: (await import('../src/models/Email.js')).Email,
  Cls: (await import('../src/models/EmailClassification.js')).EmailClassification,
  Draft: (await import('../src/models/EmailDraft.js')).EmailDraft,
  Log: (await import('../src/models/AutomationLog.js')).AutomationLog,
  Rule: (await import('../src/models/AutomationRule.js')).AutomationRule,
  Notif: (await import('../src/models/Notification.js')).Notification,
  Settings: (await import('../src/models/UserSettings.js')).UserSettings,
  Account: (await import('../src/models/ConnectedAccount.js')).ConnectedAccount,
};
const { processors } = await import('../src/jobs/processors.js');
const { drainInline } = await import('../src/queues/index.js');
const { notify } = await import('../src/services/notificationService.js');
const { initSocket, closeSocket } = await import('../src/sockets/index.js');
const { enqueueDailySummaries, enqueueSyncs, localHour } = await import('../src/jobs/scheduler.js');
const { io: Client } = await import('socket.io-client');

beforeAll(h.startDb);
afterAll(async () => { await closeSocket(); await h.stopDb(); });
beforeEach(resetMocks);
const oid = () => new mongoose.Types.ObjectId();

describe('incremental Gmail sync (history API)', () => {
  let u, acc;
  beforeAll(async () => { u = await reg('hist@example.com'); acc = await seedAccount(u); });
  test('applies label changes and new inbox mail; advances historyId', async () => {
    const e1 = await seedEmail(u, acc, { gmailId: 'h1' });
    await M.Account.updateOne({ _id: acc._id }, { historyId: '100' });
    ctl.historyFn = async () => ({ data: { historyId: '150', history: [
      { messagesAdded: [{ message: { id: 'h-new', labelIds: ['INBOX', 'UNREAD'] } }, { message: { id: 'h-sent', labelIds: ['SENT'] } }] },
      { labelsRemoved: [{ message: { id: 'h1', labelIds: ['INBOX'] }, labelIds: ['UNREAD'] }] },
      { labelsAdded: [{ message: { id: 'h-moved', labelIds: ['INBOX'] }, labelIds: ['INBOX'] }, { message: { id: 'h-other', labelIds: ['STARRED'] }, labelIds: ['STARRED'] }] },
    ] } });
    const r = await request(app).post('/api/emails/sync').set(authed(u)).send({});
    expect(r.body.data).toMatchObject({ mode: 'history', fetched: 2, updated: 1 });
    expect((await M.Email.findById(e1._id)).isRead).toBe(true);
    expect(await M.Email.countDocuments({ user: u.user._id, gmailId: { $in: ['h-new', 'h-moved'] } })).toBe(2);
    expect(await M.Email.countDocuments({ user: u.user._id, gmailId: { $in: ['h-sent', 'h-other'] } })).toBe(0);
    expect((await M.Account.findById(acc._id)).historyId).toBe('150');
    expect(messages.list).not.toHaveBeenCalled();
  });
  test('expired history falls back to a list sync', async () => {
    ctl.historyFn = async () => { throw Object.assign(new Error('not found'), { code: 404 }); };
    ctl.listIds = ['l1'];
    const r = await request(app).post('/api/emails/sync').set(authed(u)).send({});
    expect(r.body.data).toMatchObject({ mode: 'list', fetched: 1 });
    expect((await M.Account.findById(acc._id)).historyId).toBe('100');
  });
});

describe('background pipeline: sync -> notify -> classify -> automate', () => {
  test('new mail is classified and triggers rules; autoClassify=false skips AI', async () => {
    const u = await reg('pipe@example.com'); const acc = await seedAccount(u);
    await M.Rule.create({ user: u.user._id, name: 'on received', trigger: 'email_received', conditions: [{ field: 'sender', operator: 'contains', value: '@' }], actions: [{ type: 'notify', params: { message: 'got mail' } }] });
    await M.Rule.create({ user: u.user._id, name: 'on classified', trigger: 'email_classified', conditions: [{ field: 'category', operator: 'equals', value: 'Work' }], actions: [{ type: 'flag_important' }] });
    ctl.listIds = ['s1', 's2'];
    await processors.syncAccount({ userId: u.user._id, accountId: acc.id });
    await drainInline();
    expect(await M.Email.countDocuments({ user: u.user._id })).toBe(2);
    expect((await M.Notif.findOne({ user: u.user._id, type: 'new_email' })).title).toBe('2 new emails');
    expect(await M.Cls.countDocuments({ user: u.user._id, classifiedAt: { $exists: true } })).toBe(2);
    expect(await M.Log.countDocuments({ user: u.user._id, trigger: 'email_received' })).toBe(2);
    expect(await M.Log.countDocuments({ user: u.user._id, trigger: 'email_classified' })).toBe(2);
    expect(await M.Cls.countDocuments({ user: u.user._id, isImportant: true })).toBe(2);

    const v = await reg('noai@example.com'); const acc2 = await seedAccount(v, 'v@gmail.com');
    await request(app).patch('/api/settings').set(authed(v)).send({ autoClassify: false });
    ctl.listIds = ['q1']; mocks.complete.mockClear();
    await processors.syncAccount({ userId: v.user._id, accountId: acc2.id });
    await drainInline();
    expect(await M.Email.countDocuments({ user: v.user._id })).toBe(1);
    expect(mocks.complete).not.toHaveBeenCalled();
  });
});

describe('analytics', () => {
  test('overview + trends reflect stored data; isolated per user', async () => {
    const u = await reg('stats@example.com'); const acc = await seedAccount(u); const uid = u.user._id;
    const e1 = await seedEmail(u, acc); const e2 = await seedEmail(u, acc);
    const e3 = await seedEmail(u, acc, { extra: { isRead: true, isArchived: true } });
    await M.Cls.create({ user: uid, email: e1._id, category: 'Urgent', priority: 90, urgency: 'high', isUrgent: true, isImportant: true, classifiedAt: new Date() });
    await M.Cls.create({ user: uid, email: e2._id, category: 'Work', priority: 50, classifiedAt: new Date() });
    await M.Draft.create({ user: uid, email: e1._id, body: 'x', status: 'sent', sentAt: new Date() });
    await M.Log.create({ user: uid, rule: oid(), email: e1._id, trigger: 'email_classified', status: 'partial',
      actions: [{ type: 'notify', status: 'success' }, { type: 'flag_urgent', status: 'success' }, { type: 'archive', status: 'failed' }] });

    const o = (await request(app).get('/api/analytics/overview').set(authed(u))).body.data;
    expect(o.totals).toMatchObject({ totalEmails: 3, unreadEmails: 2, importantEmails: 1, urgentEmails: 1, classified: 2, unclassified: 1 });
    expect(o.byCategory).toEqual({ Urgent: 1, Work: 1 });
    expect(o.ai).toEqual({ draftsGenerated: 1, draftsSent: 1, automatedActions: 2 });
    expect(o.weekly).toHaveLength(7);
    expect(o.weekly.at(-1)).toMatchObject({ emails: 3, drafts: 1, automationRuns: 1 });

    const t = (await request(app).get('/api/analytics/trends?days=7').set(authed(u))).body.data;
    expect(t.emailVolume).toHaveLength(7);
    expect(t.priorityDistribution).toEqual({ low: 0, medium: 1, high: 1 });
    expect(t.categoryDistribution).toEqual({ Urgent: 1, Work: 1 });
    expect(t.automation.byStatus).toEqual({ partial: 1 });
    expect(t.automation.byAction.archive).toEqual({ failed: 1 });
    expect(t.responseActivity.emailsReplied.at(-1).count).toBe(1);
    expect((await request(app).get('/api/analytics/trends?days=5').set(authed(u))).status).toBe(400);
    expect((await request(app).get('/api/analytics/trends?days=30').set(authed(u))).body.data.emailVolume).toHaveLength(30);

    const other = await reg('stats2@example.com');
    const z = (await request(app).get('/api/analytics/overview').set(authed(other))).body.data;
    expect(z.totals.totalEmails).toBe(0);
    expect(z.ai.automatedActions).toBe(0);
    expect(e3.id).toBeTruthy();
  });
});

describe('notifications', () => {
  test('list, unread count, read, read-all, delete, isolation', async () => {
    const u = await reg('notif@example.com'); const o = await reg('notif2@example.com');
    for (let i = 0; i < 3; i++) await notify(u.user._id, { type: 'system', title: `n${i}` });
    let r = (await request(app).get('/api/notifications?limit=2').set(authed(u))).body.data;
    expect(r).toMatchObject({ unread: 3 });
    expect(r.items).toHaveLength(2);
    expect(r.pagination).toMatchObject({ total: 3, pages: 2 });
    const id = r.items[0]._id;
    expect((await request(app).patch(`/api/notifications/${id}/read`).set(authed(o))).status).toBe(404);
    await request(app).patch(`/api/notifications/${id}/read`).set(authed(u));
    expect((await request(app).get('/api/notifications?unread=true').set(authed(u))).body.data.pagination.total).toBe(2);
    expect((await request(app).post('/api/notifications/read-all').set(authed(u))).body.data.modified).toBe(2);
    expect((await request(app).delete(`/api/notifications/${id}`).set(authed(o))).status).toBe(404);
    expect((await request(app).delete(`/api/notifications/${id}`).set(authed(u))).status).toBe(200);
    expect((await request(app).get('/api/notifications').set(authed(o))).body.data.pagination.total).toBe(0);
  });
});

describe('settings', () => {
  test('validated, partial and nested updates; notification toggles are honoured', async () => {
    const u = await reg('set@example.com'); const patch = (b) => request(app).patch('/api/settings').set(authed(u)).send(b);
    expect((await request(app).get('/api/settings').set(authed(u))).body.data.settings).toMatchObject({ defaultTone: 'professional', autoClassify: true });
    await patch({ defaultTone: 'friendly', notifications: { newEmail: false } });
    const s = (await patch({ notifications: { draftReady: false }, dailySummaryHour: 7 })).body.data.settings;
    expect(s).toMatchObject({ defaultTone: 'friendly', dailySummaryHour: 7 });
    expect(s.notifications).toMatchObject({ newEmail: false, draftReady: false, classification: true });
    for (const bad of [{ timezone: 'Mars/Base' }, { foo: 1 }, { dailySummaryHour: 24 }, {}, { aiProvider: 'skynet' }]) expect((await patch(bad)).status).toBe(400);
    expect(await notify(u.user._id, { type: 'new_email', title: 'x' })).toBeNull();
    expect(await notify(u.user._id, { type: 'automation', title: 'y' })).not.toBeNull();
  });
});

describe('users', () => {
  test('profile, password change (revokes sessions), account deletion cascades', async () => {
    const u = await reg('user@example.com'); const acc = await seedAccount(u); const e = await seedEmail(u, acc);
    await M.Draft.create({ user: u.user._id, email: e._id, body: 'x' });
    expect((await request(app).patch('/api/users/me').set(authed(u)).send({ name: '<b>Bob</b>' })).body.data.user.name).toBe('Bob');

    const pw = (b) => request(app).put('/api/users/me/password').set(authed(u)).send(b);
    expect((await pw({ currentPassword: 'wrong1234', newPassword: 'NewPassw0rd' })).status).toBe(401);
    expect((await pw({ currentPassword: 'Passw0rdOK', newPassword: 'weak' })).status).toBe(400);
    expect((await pw({ currentPassword: 'Passw0rdOK', newPassword: 'NewPassw0rd' })).status).toBe(200);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: u.refreshToken })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'user@example.com', password: 'Passw0rdOK' })).status).toBe(401);
    const login = (await request(app).post('/api/auth/login').send({ email: 'user@example.com', password: 'NewPassw0rd' })).body.data;

    const del = (b) => request(app).delete('/api/users/me').set(authed(login)).send(b);
    expect((await del({ password: 'NewPassw0rd' })).status).toBe(400);
    expect((await del({ confirm: 'DELETE', password: 'nope' })).status).toBe(401);
    expect((await del({ confirm: 'DELETE', password: 'NewPassw0rd' })).status).toBe(200);
    for (const m of [M.Email, M.Draft, M.Account, M.Settings]) expect(await m.countDocuments({ user: u.user._id })).toBe(0);
    expect((await request(app).post('/api/auth/login').send({ email: 'user@example.com', password: 'NewPassw0rd' })).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(authed(login))).status).toBe(401);
  });
});

describe('socket.io realtime', () => {
  test('requires a valid token and delivers only to the owner', async () => {
    const server = http.createServer(app).listen(0);
    initSocket(server);
    const url = `http://localhost:${server.address().port}`;
    const u = await reg('rt@example.com'); const other = await reg('rt2@example.com'); const acc = await seedAccount(u);
    const connect = (token) => new Promise((res, rej) => {
      const s = Client(url, { auth: { token }, reconnection: false });
      s.on('connect', () => res(s)); s.on('connect_error', (e) => { s.close(); rej(e); });
    });
    await expect(connect('bad-token')).rejects.toThrow('unauthorized');
    const mine = await connect(u.accessToken); const theirs = await connect(other.accessToken);
    const got = { mine: [], theirs: [] };
    for (const ev of ['notification:new', 'email:classified', 'draft:ready', 'automation:executed']) {
      mine.on(ev, () => got.mine.push(ev)); theirs.on(ev, () => got.theirs.push(ev));
    }
    await M.Rule.create({ user: u.user._id, name: 'r', trigger: 'email_classified', conditions: [{ field: 'category', operator: 'equals', value: 'Work' }], actions: [{ type: 'notify' }] });
    const e = await seedEmail(u, acc);
    await processors.classifyEmail({ userId: u.user._id, emailId: e.id });
    await request(app).post(`/api/ai/emails/${e.id}/reply`).set(authed(u)).send({});
    await drainInline();
    await new Promise((r) => setTimeout(r, 200));
    expect(new Set(got.mine)).toEqual(new Set(['email:classified', 'automation:executed', 'notification:new', 'draft:ready']));
    expect(got.theirs).toEqual([]);
    mine.close(); theirs.close();
    await closeSocket(); await new Promise((r) => server.close(r));
  });
});

describe('scheduler', () => {
  test('localHour handles timezones and invalid zones', () => {
    expect(localHour('Asia/Kolkata', new Date('2026-01-01T00:00:00Z'))).toBe(5);
    expect(localHour('Not/AZone', new Date('2026-01-01T03:00:00Z'))).toBe(3);
  });
  test('daily summary is created once per day at the user-local hour', async () => {
    const u = await reg('daily@example.com'); const acc = await seedAccount(u);
    const e = await seedEmail(u, acc);
    await M.Cls.create({ user: u.user._id, email: e._id, category: 'Work', priority: 70, summary: 'Contract', classifiedAt: new Date() });
    await request(app).patch('/api/settings').set(authed(u)).send({ dailySummary: true, timezone: 'UTC', dailySummaryHour: new Date().getUTCHours() });
    await enqueueDailySummaries(); await drainInline();
    await enqueueDailySummaries(); await drainInline();
    expect(await M.Notif.countDocuments({ user: u.user._id, type: 'daily_summary' })).toBe(1);
    const r = await request(app).get('/api/analytics/daily-summary').set(authed(u));
    expect(r.body.data.summary.message).toMatch(/attention/);
    expect(complete_calls_system()).toMatch(/daily email digest/);
    // digest input contains classification summaries, never email bodies
    const prompt = mocks.complete.mock.calls.find(([a]) => a.system.includes('daily email digest'))[0].user;
    expect(prompt).toContain('Contract');
    expect(prompt).not.toContain('Please review the contract');
  });
  test('enqueueSyncs syncs every active account', async () => {
    const u = await reg('cron@example.com'); await seedAccount(u);
    ctl.listIds = ['z1'];
    await enqueueSyncs(); await drainInline();
    expect(await M.Email.countDocuments({ user: u.user._id, gmailId: 'z1' })).toBe(1);
  });
});

describe('misc', () => {
  test('health, docs, 404 and malformed JSON', async () => {
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
    const spec = (await request(app).get('/api/docs/json')).body;
    expect(Object.keys(spec.paths).length).toBeGreaterThan(40);
    const nf = await request(app).get('/api/nope');
    expect(nf.status).toBe(404);
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json');
    expect(bad.status).toBe(400);
    for (const p of ['/api/emails', '/api/ai/drafts', '/api/automations', '/api/analytics/overview', '/api/notifications', '/api/settings', '/api/users/me']) {
      expect((await request(app).get(p)).status).toBe(401);
    }
  });
});

function complete_calls_system() { return mocks.complete.mock.calls.map(([a]) => a.system).join('\n'); }
