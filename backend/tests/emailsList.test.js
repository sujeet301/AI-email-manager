const mocks = await import('./mocks.js');
const h = await import('./helpers.js');
const { request, app, reg, authed, seedAccount, seedEmail } = h;
const { EmailClassification: Cls } = await import('../src/models/EmailClassification.js');

let A, B, e;
beforeAll(async () => {
  await h.startDb();
  A = await reg('a@example.com'); B = await reg('b@example.com');
  const acc = await seedAccount(A); const accB = await seedAccount(B, 'b@gmail.com');
  const t = (n) => new Date(Date.now() - n * 3600e3);
  e = {
    urgent: await seedEmail(A, acc, { subject: 'Server down', from: 'ops@x.com', receivedAt: t(1) }),
    work: await seedEmail(A, acc, { subject: 'Quarterly report', from: 'boss@corp.com', receivedAt: t(2) }),
    promo: await seedEmail(A, acc, { subject: 'Big sale', from: 'shop@store.com', receivedAt: t(3), snippet: 'discount inside' }),
    plain: await seedEmail(A, acc, { subject: 'No class yet', from: 'new@x.com', receivedAt: t(4) }),
    archived: await seedEmail(A, acc, { subject: 'Old thing', receivedAt: t(5), extra: { isArchived: true } }),
    theirs: await seedEmail(B, accB, { subject: 'Server down too' }),
  };
  const mk = (email, o) => Cls.create({ user: A.user._id, email: email._id, classifiedAt: new Date(), ...o });
  await mk(e.urgent, { category: 'Urgent', priority: 95, urgency: 'critical', isUrgent: true, isImportant: true });
  await mk(e.work, { category: 'Work', priority: 72, isImportant: true });
  await mk(e.promo, { category: 'Promotional', priority: 5 });
});
afterAll(h.stopDb);

const get = (q, u = A) => request(app).get('/api/emails').query(q).set(authed(u));
const subjects = (r) => r.body.data.items.map((i) => i.subject);

test('items carry their classification (or null)', async () => {
  const r = await get({});
  expect(subjects(r)).toEqual(['Server down', 'Quarterly report', 'Big sale', 'No class yet']);
  expect(r.body.data.items[0].classification).toMatchObject({ category: 'Urgent', priority: 95 });
  expect(r.body.data.items[3].classification).toBeNull();
  expect(r.body.data.items[0].bodyText).toBeUndefined();
});
test('important / urgent / category filters with correct totals', async () => {
  expect(subjects(await get({ important: 'true' }))).toEqual(['Server down', 'Quarterly report']);
  const u = await get({ urgent: 'true' });
  expect(subjects(u)).toEqual(['Server down']);
  expect(u.body.data.pagination.total).toBe(1);
  expect(subjects(await get({ category: 'Promotional' }))).toEqual(['Big sale']);
  expect((await get({ category: 'Nope' })).status).toBe(400);
});
test('sorting: oldest, priority (unclassified last)', async () => {
  expect(subjects(await get({ sort: 'oldest' }))[0]).toBe('No class yet');
  expect(subjects(await get({ sort: 'priority' }))).toEqual(['Server down', 'Quarterly report', 'Big sale', 'No class yet']);
});
test('search matches subject, sender and snippet; regex characters are literal', async () => {
  expect(subjects(await get({ search: 'quarterly' }))).toEqual(['Quarterly report']);
  expect(subjects(await get({ search: 'corp.com' }))).toEqual(['Quarterly report']);
  expect(subjects(await get({ search: 'discount' }))).toEqual(['Big sale']);
  expect(subjects(await get({ search: '.*' }))).toEqual([]);
});
test('filters combine, paginate and stay per-user', async () => {
  const r = await get({ important: 'true', limit: 1, page: 2 });
  expect(subjects(r)).toEqual(['Quarterly report']);
  expect(r.body.data.pagination).toMatchObject({ total: 2, pages: 2, page: 2 });
  expect(subjects(await get({ folder: 'archived' }))).toEqual(['Old thing']);
  expect(subjects(await get({ search: 'server' }, B))).toEqual(['Server down too']);
  expect(subjects(await get({ urgent: 'true' }, B))).toEqual([]);
});
test('detail returns classification next to the email', async () => {
  const r = await request(app).get(`/api/emails/${e.urgent.id}`).set(authed(A));
  expect(r.body.data.email.subject).toBe('Server down');
  expect(r.body.data.classification.category).toBe('Urgent');
  const none = await request(app).get(`/api/emails/${e.plain.id}`).set(authed(A));
  expect(none.body.data.classification).toBeNull();
});
test('Gmail search results include classification', async () => {
  mocks.ctl.listIds = [e.urgent.gmailId];
  const r = await request(app).get('/api/emails/search').query({ q: 'server' }).set(authed(A));
  expect(r.body.data.items[0].classification.category).toBe('Urgent');
});

test('a cached email opens without touching Gmail, even if the account was revoked', async () => {
  const { Email } = await import('../src/models/Email.js');
  const { ConnectedAccount } = await import('../src/models/ConnectedAccount.js');
  await Email.updateOne({ _id: e.work._id }, { bodyText: 'cached text', bodyFetchedAt: new Date() });
  await ConnectedAccount.updateMany({ user: A.user._id }, { status: 'revoked' });
  mocks.resetMocks();
  const r = await request(app).get(`/api/emails/${e.work.id}`).set(authed(A));
  expect(r.status).toBe(200);
  expect(r.body.data.email.bodyText).toBe('cached text');
  expect(mocks.messages.get).not.toHaveBeenCalled();
  // an uncached email still needs Gmail, and reports that clearly
  expect((await request(app).get(`/api/emails/${e.archived.id}`).set(authed(A))).status).toBe(409);
});
