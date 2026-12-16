const mocks = await import('./mocks.js');
const { ctl, messages, resetMocks } = mocks;
const h = await import('./helpers.js');
const { request, app, reg, authed, seedAccount, seedEmail } = h;
const { AutomationRule } = await import('../src/models/AutomationRule.js');
const { AutomationLog } = await import('../src/models/AutomationLog.js');
const { EmailClassification } = await import('../src/models/EmailClassification.js');
const { EmailDraft } = await import('../src/models/EmailDraft.js');
const { Notification } = await import('../src/models/Notification.js');
const { Email } = await import('../src/models/Email.js');
const { processors } = await import('../src/jobs/processors.js');
const { drainInline } = await import('../src/queues/index.js');
const { detectUnanswered } = await import('../src/services/automation/unansweredService.js');
const { deliverDueReminders } = await import('../src/services/notificationService.js');

let A, B, acc, uid;
beforeAll(async () => { await h.startDb(); A = await reg('a@example.com'); B = await reg('b@example.com'); acc = await seedAccount(A); uid = A.user._id; });
afterAll(h.stopDb);
beforeEach(async () => { resetMocks(); await AutomationRule.deleteMany({}); await AutomationLog.deleteMany({}); });

const base = {
  name: 'Urgent rule', trigger: 'email_classified',
  conditions: [{ field: 'category', operator: 'equals', value: 'Urgent' }],
  actions: [{ type: 'flag_important' }, { type: 'notify', params: { message: 'Urgent mail' } }],
};
const mk = async (over = {}, u = A) => (await request(app).post('/api/automations').set(authed(u)).send({ ...base, ...over })).body.data.rule;
const run = (emailId, trigger) => processors.runAutomations({ userId: uid, emailId: String(emailId), trigger });
const urgentAI = () => JSON.stringify({ category: 'Urgent', priority: 95, urgency: 'critical', sentiment: 'negative', summary: 's', recommendedAction: 'reply' });

describe('rule API', () => {
  test('invalid rules are rejected (including any "send email" action)', async () => {
    const bad = [
      { conditions: [] },
      { actions: [{ type: 'send_email', params: {} }] },
      { actions: [{ type: 'set_category', params: { category: 'Nope' } }] },
      { conditions: [{ field: 'priority', operator: 'contains', value: '5' }] },
      { conditions: [{ field: 'category', operator: 'in', value: 'Urgent' }] },
      { conditions: [{ field: 'category', operator: 'equals', value: 'Bogus' }] },
      { trigger: 'whenever' },
      { name: '' },
    ];
    for (const b of bad) expect((await request(app).post('/api/automations').set(authed(A)).send({ ...base, ...b })).status).toBe(400);
    expect(await AutomationRule.countDocuments()).toBe(0);
  });
  test('create, update, toggle, delete; other users get 404', async () => {
    const rule = await mk();
    expect(rule).toMatchObject({ enabled: true, matchMode: 'all', runCount: 0 });
    const up = await request(app).patch(`/api/automations/${rule._id}`).set(authed(A)).send({ name: '<i>Renamed</i>' });
    expect(up.body.data.rule.name).toBe('Renamed');
    const tg = await request(app).patch(`/api/automations/${rule._id}/toggle`).set(authed(A)).send({ enabled: false });
    expect(tg.body.data.rule.enabled).toBe(false);
    for (const [m, p] of [['get', ''], ['patch', ''], ['delete', ''], ['patch', '/toggle'], ['get', '/logs']]) {
      expect((await request(app)[m](`/api/automations/${rule._id}${p}`).set(authed(B)).send({ enabled: true, name: 'x' })).status).toBe(404);
    }
    expect((await request(app).get('/api/automations').set(authed(B))).body.data.rules).toHaveLength(0);
    expect((await request(app).delete(`/api/automations/${rule._id}`).set(authed(A))).status).toBe(200);
  });
});

describe('engine', () => {
  test('classification triggers rule: flags, notifies, logs; runs only once per email', async () => {
    const rule = await mk();
    const e = await seedEmail(A, acc);
    ctl.ai = urgentAI;
    await processors.classifyEmail({ userId: uid, emailId: e.id });
    await drainInline();
    const logs = await AutomationLog.find({ rule: rule._id });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ status: 'success', trigger: 'email_classified' });
    expect(logs[0].actions.map((a) => a.type)).toEqual(['flag_important', 'notify']);
    expect((await EmailClassification.findOne({ email: e._id })).flaggedImportant).toBe(true);
    expect(await Notification.countDocuments({ user: uid, type: 'automation' })).toBe(1);
    await run(e.id, 'email_classified'); // duplicate job
    expect(await AutomationLog.countDocuments({ rule: rule._id })).toBe(1);
    expect((await AutomationRule.findById(rule._id)).runCount).toBe(1);
  });
  test('non-matching and disabled rules do not run; toggling on enables', async () => {
    const e = await seedEmail(A, acc);
    ctl.ai = () => JSON.stringify({ category: 'Social', priority: 10, urgency: 'low', sentiment: 'positive', summary: 's', recommendedAction: 'ignore' });
    await mk();
    const off = await mk({ enabled: false, conditions: [{ field: 'priority', operator: 'lte', value: 20 }] });
    await processors.classifyEmail({ userId: uid, emailId: e.id }); await drainInline();
    expect(await AutomationLog.countDocuments()).toBe(0);
    await request(app).patch(`/api/automations/${off._id}/toggle`).set(authed(A)).send({ enabled: true });
    await run(e.id, 'email_classified');
    expect(await AutomationLog.countDocuments({ rule: off._id })).toBe(1);
  });
  test('matchMode any + operators', async () => {
    const e = await seedEmail(A, acc, { from: 'news@shop.com', subject: 'Big SALE today' });
    const rule = await mk({ trigger: 'email_received', matchMode: 'any', actions: [{ type: 'notify' }],
      conditions: [{ field: 'senderDomain', operator: 'equals', value: 'other.com' }, { field: 'subject', operator: 'contains', value: 'sale' }] });
    await run(e.id, 'email_received');
    expect(await AutomationLog.countDocuments({ rule: rule._id })).toBe(1);
  });
  test('sender rule sets category and AI classification respects the override', async () => {
    await mk({ trigger: 'email_received', conditions: [{ field: 'sender', operator: 'equals', value: 'VIP@x.com' }], actions: [{ type: 'set_category', params: { category: 'Work' } }] });
    const e = await seedEmail(A, acc, { from: 'vip@x.com' });
    await run(e.id, 'email_received');
    let c = await EmailClassification.findOne({ email: e._id });
    expect(c).toMatchObject({ category: 'Work', overridden: true });
    ctl.ai = () => JSON.stringify({ category: 'Promotional', priority: 5, urgency: 'low', sentiment: 'neutral', summary: 's', recommendedAction: 'ignore' });
    await request(app).post(`/api/ai/emails/${e.id}/classify`).set(authed(A)).send({});
    c = await EmailClassification.findOne({ email: e._id });
    expect(c).toMatchObject({ category: 'Work', source: 'rule', priority: 5 });
  });
  test('generate_draft creates a draft and never sends', async () => {
    await mk({ trigger: 'email_received', conditions: [{ field: 'subject', operator: 'contains', value: 'invoice' }], actions: [{ type: 'generate_draft', params: { tone: 'formal' } }] });
    const e = await seedEmail(A, acc, { subject: 'Invoice 42' });
    await run(e.id, 'email_received');
    const d = await EmailDraft.findOne({ email: e._id });
    expect(d).toMatchObject({ origin: 'automation', status: 'draft', tone: 'formal' });
    expect(messages.send).not.toHaveBeenCalled();
  });
  test('reminders stay hidden until due, then are delivered once', async () => {
    await mk({ trigger: 'email_received', conditions: [{ field: 'senderDomain', operator: 'equals', value: 'boss.com' }], actions: [{ type: 'create_reminder', params: { dueInHours: 2 } }] });
    const e = await seedEmail(A, acc, { from: 'ceo@boss.com' });
    await run(e.id, 'email_received');
    const n = await Notification.findOne({ user: uid, type: 'reminder' });
    expect(n.deliveredAt).toBeNull();
    let list = await request(app).get('/api/notifications').set(authed(A));
    expect(list.body.data.items.find((i) => i.type === 'reminder')).toBeUndefined();
    expect(await deliverDueReminders(new Date())).toBe(0);
    expect(await deliverDueReminders(new Date(Date.now() + 3 * 3600e3))).toBe(1);
    expect(await deliverDueReminders(new Date(Date.now() + 3 * 3600e3))).toBe(0);
    list = await request(app).get('/api/notifications').set(authed(A));
    expect(list.body.data.items.find((i) => i.type === 'reminder')).toBeDefined();
  });
  test('one failing action does not stop the others (partial)', async () => {
    const rule = await mk({ trigger: 'email_received', conditions: [{ field: 'subject', operator: 'contains', value: 'partial' }], actions: [{ type: 'flag_urgent' }, { type: 'archive' }] });
    const e = await seedEmail(A, acc, { subject: 'partial test' });
    ctl.batchFails = true;
    await run(e.id, 'email_received');
    const log = await AutomationLog.findOne({ rule: rule._id });
    expect(log.status).toBe('partial');
    expect(log.actions.map((a) => a.status)).toEqual(['success', 'failed']);
    expect((await EmailClassification.findOne({ email: e._id })).isUrgent).toBe(true);
    expect((await Email.findById(e._id)).isArchived).toBe(false);
  });
  test('dry run reports matches without executing; ownership enforced', async () => {
    const rule = await mk({ trigger: 'email_received', conditions: [{ field: 'subject', operator: 'contains', value: 'hello' }, { field: 'sender', operator: 'endsWith', value: '@x.com' }] });
    const e = await seedEmail(A, acc, { subject: 'Hello there', from: 'a@y.com' });
    const r = await request(app).post(`/api/automations/${rule._id}/test`).set(authed(A)).send({ emailId: e.id });
    expect(r.body.data.matches).toBe(false);
    expect(r.body.data.conditions.map((c) => c.matched)).toEqual([true, false]);
    expect(await AutomationLog.countDocuments()).toBe(0);
    expect((await request(app).post(`/api/automations/${rule._id}/test`).set(authed(B)).send({ emailId: e.id })).status).toBe(404);
    const eb = await seedEmail(B, await seedAccount(B, 'b@gmail.com'));
    expect((await request(app).post(`/api/automations/${rule._id}/test`).set(authed(A)).send({ emailId: eb.id })).status).toBe(404);
  });
});

describe('unanswered detection', () => {
  test('flags unanswered, skips replied and no-reply senders, triggers rules', async () => {
    await Email.deleteMany({ user: uid });
    const old = new Date(Date.now() - 3 * 864e5);
    const mkClassified = async (o) => {
      const e = await seedEmail(A, acc, { receivedAt: old, ...o });
      await EmailClassification.create({ user: uid, email: e._id, category: 'Work', priority: 60, recommendedAction: 'reply', classifiedAt: new Date() });
      return e;
    };
    const waiting = await mkClassified({});
    const replied = await mkClassified({});
    const bot = await mkClassified({ from: 'noreply@x.com' });
    ctl.repliedThreads.add(replied.threadId);
    const rule = await mk({ trigger: 'unanswered', conditions: [{ field: 'sender', operator: 'contains', value: '@' }], actions: [{ type: 'notify', params: { message: 'Unanswered' } }] });

    const res = await detectUnanswered(uid);
    await drainInline();
    expect(res.flagged).toEqual([waiting.id]);
    expect((await Email.findById(waiting._id)).awaitingReply).toBe(true);
    expect((await Email.findById(replied._id)).repliedAt).toBeTruthy();
    expect((await Email.findById(bot._id)).awaitingReply).toBe(false);
    expect(await AutomationLog.countDocuments({ rule: rule._id, email: waiting._id, trigger: 'unanswered' })).toBe(1);
    const list = await request(app).get('/api/emails?awaitingReply=true').set(authed(A));
    expect(list.body.data.items.map((i) => i._id)).toEqual([waiting.id]);
    expect((await detectUnanswered(uid)).flagged).toEqual([]); // not flagged twice
  });
});
