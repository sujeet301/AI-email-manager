import { jest } from '@jest/globals';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

const b64 = (s) => Buffer.from(s).toString('base64url');
const hdr = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));
const meta = (id, thread, from, subject, labels, ts) => ({
  id, threadId: thread, labelIds: labels, snippet: `snippet ${id}`, internalDate: String(ts),
  payload: { headers: hdr({ From: from, To: 'me@gmail.com', Subject: subject, 'Message-ID': `<${id}@x>` }) },
});
const full = (id, thread, from, subject) => ({
  ...meta(id, thread, from, subject, ['INBOX'], 1000),
  payload: {
    headers: hdr({ From: from, To: 'me@gmail.com, "Bob B" <bob@x.com>', Cc: 'carol@x.com', Subject: subject, 'Message-ID': `<${id}@x>`, 'Reply-To': 'replies@sender.com' }),
    mimeType: 'multipart/mixed',
    parts: [
      { mimeType: 'text/plain', body: { data: b64('Hello body') } },
      { mimeType: 'application/pdf', filename: 'a.pdf', body: { attachmentId: 'att1', size: 10 } },
    ],
  },
});
const store = {
  m1: meta('m1', 't1', '"Ann" <ann@x.com>', 'First', ['INBOX', 'UNREAD'], 2000),
  m2: meta('m2', 't2', 'dan@x.com', 'Second', ['INBOX'], 3000),
};
const fullStore = { m1: full('m1', 't1', '"Ann" <ann@x.com>', 'First') };

const messages = {
  list: jest.fn(async () => ({ data: { messages: [{ id: 'm1' }, { id: 'm2' }] } })),
  get: jest.fn(async ({ id, format }) => ({ data: format === 'full' ? fullStore[id] : store[id] })),
  send: jest.fn(async () => ({ data: { id: 'sent1', threadId: 't1' } })),
  batchModify: jest.fn(async () => ({})),
};
const threads = { get: jest.fn(async () => ({ data: { messages: [fullStore.m1] } })) };
const history = { list: jest.fn(async () => ({ data: { history: [], historyId: '101' } })) };
const fakeGmail = { users: { messages, threads, history, getProfile: jest.fn(async () => ({ data: { historyId: '100' } })) } };

jest.unstable_mockModule('../src/services/gmail/oauthClient.js', () => ({
  GMAIL_SCOPES: [], LOGIN_SCOPES: [], buildAuthUrl: jest.fn(), exchangeCode: jest.fn(),
  authorizedClient: jest.fn(() => ({})), revokeToken: jest.fn(),
}));
jest.unstable_mockModule('../src/services/gmail/gmailApi.js', () => ({ gmailClient: () => fakeGmail }));

const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: app } = await import('../src/app.js');
const { ConnectedAccount } = await import('../src/models/ConnectedAccount.js');
const { Email } = await import('../src/models/Email.js');
const { encrypt } = await import('../src/utils/crypto.js');

let mongod, A, B, ids;
const reg = async (email) => (await request(app).post('/api/auth/register').send({ name: 'U', email, password: 'Passw0rdOK' })).body.data;
const authed = (u) => ({ Authorization: `Bearer ${u.accessToken}` });
const decodeRaw = (raw) => Buffer.from(raw, 'base64url').toString('utf8');

beforeAll(async () => {
  mongod = await MongoMemoryServer.create(); await connectDB(mongod.getUri());
  A = await reg('a@example.com'); B = await reg('b@example.com');
  await ConnectedAccount.create({ user: A.user._id, email: 'me@gmail.com', refreshTokenEnc: encrypt('r') });
  await ConnectedAccount.create({ user: B.user._id, email: 'b@gmail.com', refreshTokenEnc: encrypt('r2') });
});
afterAll(async () => { await disconnectDB(); await mongod.stop(); });

test('sync stores metadata once; resync is deduplicated', async () => {
  const r1 = await request(app).post('/api/emails/sync').set(authed(A)).send({});
  expect(r1.status).toBe(200);
  expect(r1.body.data.fetched).toBe(2);
  expect(messages.get).toHaveBeenCalledTimes(2);
  const r2 = await request(app).post('/api/emails/sync').set(authed(A)).send({});
  expect(r2.body.data.fetched).toBe(0);
  expect(messages.get).toHaveBeenCalledTimes(2);
});

test('list: pagination, unread filter, newest first, user isolation', async () => {
  const res = await request(app).get('/api/emails').query({ limit: 1 }).set(authed(A));
  expect(res.body.data.pagination).toMatchObject({ total: 2, pages: 2, page: 1 });
  expect(res.body.data.items[0].gmailId).toBe('m2');
  expect(res.body.data.items[0].bodyText).toBeUndefined();
  const unread = await request(app).get('/api/emails?unread=true').set(authed(A));
  expect(unread.body.data.items.map((e) => e.gmailId)).toEqual(['m1']);
  ids = Object.fromEntries((await Email.find()).map((e) => [e.gmailId, e.id]));
  const other = await request(app).get('/api/emails').set(authed(B));
  expect(other.body.data.pagination.total).toBe(0);
  expect((await request(app).get('/api/emails?limit=1000').set(authed(A))).status).toBe(400);
});

test('detail fetches full once, caches text and attachment metadata', async () => {
  const fullCalls = () => messages.get.mock.calls.filter(([a]) => a.format === 'full').length;
  const res = await request(app).get(`/api/emails/${ids.m1}`).set(authed(A));
  expect(res.body.data.email.bodyText).toBe('Hello body');
  expect(res.body.data.email.attachments[0]).toMatchObject({ filename: 'a.pdf', attachmentId: 'att1' });
  await request(app).get(`/api/emails/${ids.m1}`).set(authed(A));
  expect(fullCalls()).toBe(1);
});

test("another user cannot read, reply to or modify someone's email", async () => {
  expect((await request(app).get(`/api/emails/${ids.m1}`).set(authed(B))).status).toBe(404);
  expect((await request(app).post(`/api/emails/${ids.m1}/reply`).set(authed(B)).send({ body: 'x', confirm: true })).status).toBe(404);
  expect((await request(app).post('/api/emails/bulk').set(authed(B)).send({ ids: [ids.m1], action: 'archive' })).status).toBe(404);
  expect((await request(app).get('/api/emails/not-an-id').set(authed(A))).status).toBe(400);
});

test('thread endpoint returns messages', async () => {
  const res = await request(app).get(`/api/emails/${ids.m1}/thread`).set(authed(A));
  expect(res.body.data.messages).toHaveLength(1);
  expect(res.body.data.messages[0].text).toBe('Hello body');
});

test('send requires explicit confirmation and blocks header injection', async () => {
  const base = { to: ['x@y.com'], subject: 'Hi', body: 'Hello' };
  expect((await request(app).post('/api/emails/send').set(authed(A)).send(base)).status).toBe(400);
  expect((await request(app).post('/api/emails/send').set(authed(A)).send({ ...base, confirm: false })).status).toBe(400);
  expect((await request(app).post('/api/emails/send').set(authed(A)).send({ ...base, confirm: true, subject: 'Hi\r\nBcc: evil@z.com' })).status).toBe(400);
  expect(messages.send).not.toHaveBeenCalled();
  const ok = await request(app).post('/api/emails/send').set(authed(A)).send({ ...base, confirm: true });
  expect(ok.status).toBe(201);
  const raw = decodeRaw(messages.send.mock.calls[0][0].requestBody.raw);
  expect(raw).toContain('From: me@gmail.com');
  expect(raw).toContain('To: x@y.com');
});

test('reply threads correctly and goes to Reply-To', async () => {
  messages.send.mockClear();
  const res = await request(app).post(`/api/emails/${ids.m1}/reply`).set(authed(A)).send({ body: 'Thanks!', replyAll: true, confirm: true });
  expect(res.status).toBe(201);
  const { requestBody } = messages.send.mock.calls[0][0];
  expect(requestBody.threadId).toBe('t1');
  const raw = decodeRaw(requestBody.raw);
  expect(raw).toContain('To: replies@sender.com');
  expect(raw).toContain('In-Reply-To: <m1@x>');
  expect(raw).toContain('Subject: Re: First');
  expect(raw).toMatch(/Cc: .*bob@x\.com.*carol@x\.com/);
  expect(raw).not.toMatch(/Cc:.*me@gmail\.com/);
  expect((await request(app).post(`/api/emails/${ids.m1}/reply`).set(authed(A)).send({ body: 'x' })).status).toBe(400);
});

test('read/unread/archive update Gmail labels and DB', async () => {
  let r = await request(app).patch(`/api/emails/${ids.m1}/read`).set(authed(A)).send({ read: true });
  expect(r.status).toBe(200);
  expect(messages.batchModify.mock.calls.at(-1)[0].requestBody).toMatchObject({ ids: ['m1'], removeLabelIds: ['UNREAD'] });
  expect((await Email.findById(ids.m1)).isRead).toBe(true);
  await request(app).patch(`/api/emails/${ids.m1}/read`).set(authed(A)).send({ read: false });
  expect((await Email.findById(ids.m1)).labels).toContain('UNREAD');
  r = await request(app).post('/api/emails/bulk').set(authed(A)).send({ ids: [ids.m1, ids.m2], action: 'archive' });
  expect(r.body.data.modified).toBe(2);
  const e = await Email.findById(ids.m2);
  expect(e.isArchived).toBe(true);
  expect(e.labels).not.toContain('INBOX');
  const inbox = await request(app).get('/api/emails').set(authed(A));
  expect(inbox.body.data.pagination.total).toBe(0);
  const arch = await request(app).get('/api/emails?folder=archived').set(authed(A));
  expect(arch.body.data.pagination.total).toBe(2);
});

test('search passes query to Gmail and returns cached docs', async () => {
  const res = await request(app).get('/api/emails/search').query({ q: 'from:ann' }).set(authed(A));
  expect(res.status).toBe(200);
  expect(messages.list.mock.calls.at(-1)[0].q).toBe('from:ann');
  expect(res.body.data.items).toHaveLength(2);
  expect((await request(app).get('/api/emails/search').set(authed(A))).status).toBe(400);
});

test('revoked Google access maps to 409 and flags the account', async () => {
  messages.list.mockRejectedValueOnce(Object.assign(new Error('invalid_grant'), { code: 400 }));
  const res = await request(app).post('/api/emails/sync').set(authed(B)).send({});
  expect(res.status).toBe(409);
  expect((await ConnectedAccount.findOne({ user: B.user._id })).status).toBe('revoked');
  expect((await request(app).post('/api/emails/sync').set(authed(B)).send({})).status).toBe(409);
});
