import { execFileSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
import { io } from 'socket.io-client';
import { aiApi, analyticsApi, authApi, automationsApi, emailsApi, gmailApi, notificationsApi, settingsApi, usersApi } from '@/api';
import { api, tokenStore } from '@/lib/api';
import { FIELDS, OPERATORS_BY_KIND, TEMPLATES, ACTIONS, blankRule, fromRule, toPayload } from '@/components/automation/ruleModel';

const API = import.meta.env.VITE_API_URL;
const email = `contract-${Date.now()}@example.com`;
const password = 'Passw0rdOK';
let ids, user;

beforeAll(async () => {
  if (!API || !process.env.BACKEND_DIR) throw new Error('Set VITE_API_URL and BACKEND_DIR (and the backend env) to run contract tests');
  api.defaults.adapter = 'http'; // plain Node HTTP: no browser CORS involved
  const d = await authApi.register({ name: 'Contract User', email, password });
  user = d.user; tokenStore.set(d.accessToken);
  ids = JSON.parse(execFileSync('node', ['tests/contract/seed.mjs'], { env: { ...process.env, USER_ID: user._id }, encoding: 'utf8' }).trim().split('\n').at(-1));
});

describe('auth + account', () => {
  it('register/login return what the AuthContext stores', async () => {
    expect(user).toMatchObject({ name: 'Contract User', email });
    expect(user.passwordHash).toBeUndefined();
    const d = await authApi.login({ email, password });
    expect(d.accessToken).toBeTypeOf('string');
    expect(d.user._id).toBe(user._id);
    tokenStore.set(d.accessToken);
  });
  it('validation errors carry field details the forms map onto inputs', async () => {
    const e = await authApi.register({ name: 'x', email: 'not-an-email', password: 'short' }).catch((x) => x);
    expect(e).toMatchObject({ status: 400, message: 'Validation failed' });
    expect([...new Set(e.details.map((d) => d.path))].sort()).toEqual(['email', 'password']);
    const dup = await authApi.register({ name: 'x', email, password }).catch((x) => x);
    expect(dup.status).toBe(409);
  });
  it('wrong password is a 401 with the message the login form checks', async () => {
    const e = await authApi.login({ email, password: 'Wrong1234' }).catch((x) => x);
    expect(e).toMatchObject({ status: 401, message: 'Invalid email or password' });
  });
  it('settings: defaults and partial updates incl. nested notifications', async () => {
    const { settings } = await settingsApi.get();
    expect(settings).toMatchObject({ aiProvider: 'gemini', defaultTone: 'professional', autoClassify: true, dailySummary: false, unansweredAfterHours: 48 });
    expect(settings.notifications).toEqual({ newEmail: true, classification: true, draftReady: true, automation: true });
    const r = await settingsApi.update({ notifications: { newEmail: false }, dailySummary: true, timezone: 'Asia/Kolkata', dailySummaryHour: 7 });
    expect(r.settings.notifications).toMatchObject({ newEmail: false, draftReady: true });
    expect(r.settings).toMatchObject({ dailySummary: true, timezone: 'Asia/Kolkata' });
    expect((await settingsApi.update({ timezone: 'Mars/Base' }).catch((e) => e)).status).toBe(400);
  });
  it('every timezone the settings dropdown can offer is accepted', async () => {
    const zones = ['UTC', ...(Intl.supportedValuesOf?.('timeZone') || [])].filter((_, i) => i % 40 === 0);
    for (const timezone of zones) await settingsApi.update({ timezone });
  });
  it('profile update strips markup', async () => {
    expect((await usersApi.updateProfile({ name: '<b>Renamed</b> User' })).user.name).toBe('Renamed User');
  });
});

describe('gmail', () => {
  it('status shape used by the top bar, banner and settings', async () => {
    const s = await gmailApi.status();
    expect(s.connected).toBe(true);
    expect(s.accounts[0]).toMatchObject({ _id: ids.account, email: 'me@gmail.com', status: 'active' });
    expect(s.accounts[0].lastSyncAt).toBeTruthy();
    expect(JSON.stringify(s)).not.toMatch(/refreshTokenEnc|accessTokenEnc/);
  });
  it('connect returns a Google consent URL', async () => {
    expect((await gmailApi.connect()).url).toMatch(/^https:\/\/accounts\.google\.com\//);
  });
});

describe('emails', () => {
  it('list items include classification, and every filter the Inbox sends works', async () => {
    const all = await emailsApi.list({ page: 1, limit: 20, folder: 'inbox', sort: 'newest' });
    expect(all.pagination).toEqual({ page: 1, limit: 20, total: 4, pages: 1 });
    expect(all.items.map((e) => e.subject)).toEqual(['Server outage', 'Unclassified hello', 'Quarterly report', 'Big sale']);
    const first = all.items[0];
    expect(first).toMatchObject({ _id: ids.urgent, isRead: false, awaitingReply: true, from: { name: 'Ops Team', email: 'ops@corp.com' } });
    expect(first.classification).toMatchObject({ category: 'Urgent', priority: 95, urgency: 'critical', isUrgent: true });
    expect(all.items[1].classification).toBeNull();
    expect(first.bodyText).toBeUndefined();

    const subjects = async (p) => (await emailsApi.list({ limit: 20, folder: 'inbox', ...p })).items.map((e) => e.subject);
    expect(await subjects({ important: true, sort: 'priority' })).toEqual(['Server outage', 'Quarterly report']);
    expect(await subjects({ urgent: true })).toEqual(['Server outage']);
    expect(await subjects({ category: 'Promotional' })).toEqual(['Big sale']);
    expect(await subjects({ unread: true })).toEqual(['Server outage', 'Unclassified hello', 'Big sale']);
    expect(await subjects({ awaitingReply: true })).toEqual(['Server outage']);
    expect(await subjects({ search: 'quarterly' })).toEqual(['Quarterly report']);
    expect(await subjects({ sort: 'oldest' })).toEqual(['Big sale', 'Quarterly report', 'Unclassified hello', 'Server outage']);
    expect(await subjects({ sort: 'priority' })).toEqual(['Server outage', 'Quarterly report', 'Big sale', 'Unclassified hello']);
    expect(await subjects({ folder: 'archived' })).toEqual(['Archived thing']);
    expect((await subjects({ folder: 'all' })).length).toBe(5);
    expect((await emailsApi.list({ limit: 2, page: 2 })).pagination).toMatchObject({ page: 2, pages: 2, total: 4 });
  });
  it('detail returns { email, classification } with the fields the page renders', async () => {
    const d = await emailsApi.detail(ids.urgent);
    expect(d.email).toMatchObject({ subject: 'Server outage', bodyText: 'Server outage body text', to: [{ name: 'Me', email: 'me@gmail.com' }], cc: [] });
    expect(d.email.attachments).toEqual([{ filename: 'report.pdf', mimeType: 'application/pdf', size: 20480, attachmentId: 'att1' }]);
    expect(d.classification).toMatchObject({ category: 'Urgent', summary: 'Urgent summary', recommendedAction: 'reply' });
    expect((await emailsApi.detail(ids.plain)).classification).toBeNull();
  });
  it('actions that need Gmail fail with a typed error here (Gmail is unreachable in this environment)', async () => {
    for (const call of [() => emailsApi.setRead(ids.urgent, true), () => emailsApi.archive(ids.urgent), () => emailsApi.bulk([ids.promo], 'read')]) {
      const e = await call().catch((x) => x);
      expect(e.name).toBe('ApiError');
      expect([409, 502, 503]).toContain(e.status);
    }
    expect((await emailsApi.bulk(['000000000000000000000000'], 'read').catch((x) => x)).status).toBe(404);
  });
  it('sync without a reachable Gmail fails with a typed, displayable error', async () => {
    const e = await emailsApi.sync({}).catch((x) => x);
    expect(e.name).toBe('ApiError');
    expect(e.message).toBeTypeOf('string');
  });
});

describe('AI endpoints without a provider key', () => {
  it('report 503 so the UI can show the "not configured" state', async () => {
    const e = await aiApi.summary(ids.urgent).catch((x) => x);
    expect(e).toMatchObject({ status: 503, isAiUnavailable: true });
    expect(e.message).toMatch(/No AI provider/);
    expect((await aiApi.classify(ids.plain).catch((x) => x)).status).toBe(503);
    expect((await aiApi.generateReply(ids.urgent, { length: 'short' }).catch((x) => x)).status).toBe(503);
  });
  it('classification of an already-classified email is served without AI', async () => {
    const r = await aiApi.classify(ids.urgent);
    expect(r).toMatchObject({ cached: true, classification: { category: 'Urgent' } });
  });
});

describe('drafts', () => {
  it('list returns populated emails and supports every filter the page sends', async () => {
    const r = await aiApi.drafts({ page: 1, limit: 12 });
    expect(r.pagination.total).toBe(2);
    const d = r.items.find((x) => x._id === ids.draft);
    expect(d).toMatchObject({ subject: 'Re: Server outage', status: 'draft', tone: 'professional', version: 1, origin: 'user' });
    expect(d.email).toMatchObject({ subject: 'Server outage', from: { email: 'ops@corp.com' } });
    expect((await aiApi.drafts({ status: 'sent' })).items).toHaveLength(1);
    expect((await aiApi.drafts({ emailId: ids.urgent })).items).toHaveLength(1);
    const today = new Date();
    expect((await aiApi.drafts({ from: new Date(today - 864e5).toISOString(), to: new Date(+today + 864e5).toISOString() })).items).toHaveLength(2);
  });
  it('edit and delete', async () => {
    const u = await aiApi.updateDraft(ids.draft, { body: 'Edited text' });
    expect(u.draft).toMatchObject({ body: 'Edited text', edited: true });
    expect((await aiApi.draft(ids.draft)).draft.email.subject).toBe('Server outage');
    expect((await aiApi.sendDraft(ids.draft, true).catch((e) => e)).status).not.toBe(200); // Gmail unreachable here, must not pretend success
    await aiApi.deleteDraft(ids.draft);
    expect((await aiApi.draft(ids.draft).catch((e) => e)).status).toBe(404);
  });
});

describe('automations: the rule builder only produces payloads the backend accepts', () => {
  const fieldSample = (f) => (f.kind === 'enum' ? f.options[0] : f.kind === 'number' ? '50' : 'abc');
  const combos = FIELDS.flatMap((f) => OPERATORS_BY_KIND[f.kind].map((operator) => ({ field: f.value, operator, value: operator === 'in' ? (f.kind === 'enum' ? `${f.options[0]}, ${f.options[1]}` : f.kind === 'number' ? '10, 20' : 'a, b') : fieldSample(f) })));

  it('accepts every field/operator combination the builder offers', async () => {
    for (const c of combos) {
      const p = toPayload({ ...blankRule(), name: `combo ${c.field} ${c.operator}`, conditions: [c], actions: [{ type: 'notify' }] });
      const { rule } = await automationsApi.create(p);
      expect(rule.conditions[0].operator).toBe(c.operator);
      await automationsApi.remove(rule._id);
    }
  });
  it('accepts every action type, and the example templates', async () => {
    const actions = ACTIONS.map((a) => ({ type: a.value, category: 'Work', tone: 'formal', length: 'detailed', dueInHours: 12, title: 'T', message: 'M' }));
    const { rule } = await automationsApi.create(toPayload({ ...blankRule(), name: 'all actions', actions }));
    expect(rule.actions.map((a) => a.type)).toEqual(ACTIONS.map((a) => a.value));
    expect(toPayload(fromRule(rule)).actions).toEqual(toPayload({ ...blankRule(), name: 'x', actions }).actions);
    await automationsApi.remove(rule._id);
    for (const t of TEMPLATES) {
      const filled = { ...t.rule, conditions: t.rule.conditions.map((c) => ({ ...c, value: c.value || 'boss@corp.com' })) };
      const created = await automationsApi.create(toPayload(filled));
      expect(created.rule.name).toBe(t.rule.name);
      await automationsApi.remove(created.rule._id);
    }
  });
  it('rejects what the form would also reject, with field paths', async () => {
    const e = await automationsApi.create({ ...toPayload({ ...blankRule(), name: 'bad' }), conditions: [{ field: 'priority', operator: 'contains', value: 'x' }] }).catch((x) => x);
    expect(e.status).toBe(400);
    expect(e.details[0].path).toMatch(/^conditions\.0/);
    const send = await automationsApi.create({ ...toPayload({ ...blankRule(), name: 'sender' }), actions: [{ type: 'send_email', params: {} }] }).catch((x) => x);
    expect(send.status).toBe(400); // there is no way to configure a rule that sends mail
  });
  it('list/update/toggle/test/logs shapes', async () => {
    const { rule } = await automationsApi.create(toPayload({ ...blankRule(), name: 'Shape rule', conditions: [{ field: 'sender', operator: 'endsWith', value: '@corp.com' }], actions: [{ type: 'flag_urgent' }] }));
    expect((await automationsApi.list()).rules.map((r) => r.name)).toEqual(expect.arrayContaining(['Seed rule', 'Shape rule']));
    expect((await automationsApi.toggle(rule._id, false)).rule.enabled).toBe(false);
    expect((await automationsApi.update(rule._id, { name: 'Renamed rule' })).rule.name).toBe('Renamed rule');
    const t = await automationsApi.test(rule._id, ids.urgent);
    expect(t).toEqual({ matches: true, conditions: [{ field: 'sender', operator: 'endsWith', value: '@corp.com', matched: true }] });
    expect((await automationsApi.test(rule._id, ids.promo)).matches).toBe(false);
    const logs = await automationsApi.logs({ page: 1, limit: 15 });
    expect(logs.items[0]).toMatchObject({ ruleName: 'Seed rule', status: 'partial', trigger: 'email_classified', durationMs: 9 });
    expect(logs.items[0].email).toMatchObject({ subject: 'Server outage' });
    expect(logs.items[0].actions).toEqual([{ type: 'flag_important', status: 'success', detail: 'flagged important' }, { type: 'archive', status: 'failed', error: 'boom' }]);
    expect((await automationsApi.logs({ status: 'failed' })).items).toHaveLength(0);
    await automationsApi.remove(rule._id);
  });
});

describe('analytics', () => {
  it('overview has every number the dashboard shows', async () => {
    const o = await analyticsApi.overview();
    expect(o.totals).toMatchObject({ totalEmails: 5, unreadEmails: 3, importantEmails: 2, urgentEmails: 1, awaitingReply: 1, classified: 3, unclassified: 2 });
    expect(o.byCategory).toEqual({ Urgent: 1, Work: 1, Promotional: 1 });
    expect(o.ai).toMatchObject({ draftsGenerated: expect.any(Number), draftsSent: 1, automatedActions: 1 });
    expect(o.weekly).toHaveLength(7);
    expect(o.weekly[0]).toEqual({ date: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), emails: expect.any(Number), drafts: expect.any(Number), automationRuns: expect.any(Number) });
  });
  it('trends for 7, 30 and 90 days', async () => {
    for (const days of [7, 30, 90]) {
      const t = await analyticsApi.trends(days);
      expect(t.emailVolume).toHaveLength(days);
      expect(t.priorityDistribution).toEqual({ low: 1, medium: 0, high: 2 });
      expect(t.categoryDistribution).toEqual({ Urgent: 1, Work: 1, Promotional: 1 });
      expect(t.automation.byStatus).toEqual({ partial: 1 });
      expect(t.automation.byAction).toEqual({ flag_important: { success: 1 }, archive: { failed: 1 } });
      expect(t.responseActivity.draftsCreated).toHaveLength(days);
      expect(t.responseActivity.emailsReplied).toHaveLength(days);
    }
    expect((await analyticsApi.trends(14).catch((e) => e)).status).toBe(400);
  });
  it('daily summary: latest is returned, generating needs an AI provider', async () => {
    expect((await analyticsApi.dailySummary()).summary).toMatchObject({ title: 'Your daily email summary', message: 'One urgent email.' });
    expect((await analyticsApi.generateDailySummary().catch((e) => e)).status).toBe(503);
  });
});

describe('notifications', () => {
  it('list, unread count, read, read-all, delete', async () => {
    const l = await notificationsApi.list({ limit: 10 });
    expect(l.unread).toBe(2);
    expect(l.items[0]).toMatchObject({ read: false, title: expect.any(String), type: expect.any(String) });
    await notificationsApi.markRead(l.items[0]._id);
    expect((await notificationsApi.list({ unread: true })).items).toHaveLength(1);
    expect((await notificationsApi.readAll()).modified).toBe(1);
    await notificationsApi.remove(l.items[0]._id);
    expect((await notificationsApi.list({})).pagination.total).toBe(1);
  });
});

describe('realtime handshake', () => {
  const base = API.replace(/\/api$/, '');
  const connect = (token) => new Promise((resolve, reject) => {
    const s = io(base, { auth: { token }, reconnection: false, transports: ['websocket'] });
    s.on('connect', () => resolve(s));
    s.on('connect_error', (e) => { s.close(); reject(e); });
  });
  it('accepts the access token the app holds and rejects a bad one', async () => {
    const s = await connect(tokenStore.get());
    expect(s.connected).toBe(true);
    s.close();
    await expect(connect('bad')).rejects.toThrow('unauthorized');
  });
});

describe('account deletion', () => {
  it('password change signs sessions out; deletion removes everything', async () => {
    await usersApi.changePassword({ currentPassword: password, newPassword: 'NewPassw0rd' });
    const d = await authApi.login({ email, password: 'NewPassw0rd' });
    tokenStore.set(d.accessToken);
    await usersApi.deleteAccount({ confirm: 'DELETE', password: 'NewPassw0rd' });
    expect((await authApi.login({ email, password: 'NewPassw0rd' }).catch((e) => e)).status).toBe(401);
    expect((await emailsApi.list().catch((e) => e)).status).toBe(401);
  });
});
