import { jest } from '@jest/globals';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

const GMAIL = 'https://www.googleapis.com/auth/gmail.modify';
let nextExchange;
const oauthMock = {
  GMAIL_SCOPES: ['openid', GMAIL], LOGIN_SCOPES: ['openid'],
  buildAuthUrl: jest.fn(({ state }) => `https://accounts.google.com/auth?state=${encodeURIComponent(state)}`),
  exchangeCode: jest.fn(async () => nextExchange),
  authorizedClient: jest.fn(({ onTokens }) => ({ onTokens })),
  revokeToken: jest.fn(async () => {}),
};
jest.unstable_mockModule('../src/services/gmail/oauthClient.js', () => oauthMock);

const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: app } = await import('../src/app.js');
const { ConnectedAccount } = await import('../src/models/ConnectedAccount.js');
const { decrypt } = await import('../src/utils/crypto.js');
const { getAuthorizedClient } = await import('../src/services/gmail/accountService.js');

let mongod;
beforeAll(async () => { mongod = await MongoMemoryServer.create(); await connectDB(mongod.getUri()); });
afterAll(async () => { await disconnectDB(); await mongod.stop(); });

const reg = async (email) =>
  (await request(app).post('/api/auth/register').send({ name: 'U', email, password: 'Passw0rdOK' })).body.data;
const stateOf = (url) => new URL(url).searchParams.get('state');
const goodExchange = (email = 'me@gmail.com') => ({
  tokens: { refresh_token: 'REFRESH-SECRET', access_token: 'ACCESS-1', expiry_date: Date.now() + 3600e3, scope: `openid ${GMAIL}` },
  profile: { googleId: 'g1', email, emailVerified: true, name: 'Me' },
});

describe('gmail connect', () => {
  let a, b, aid;
  beforeAll(async () => { a = await reg('a@example.com'); b = await reg('b@example.com'); });

  test('connect requires auth', async () => {
    expect((await request(app).get('/api/gmail/connect')).status).toBe(401);
  });

  test('callback with wrong nonce is rejected and stores nothing', async () => {
    const agent = request.agent(app);
    const { body } = await agent.get('/api/gmail/connect').set('Authorization', `Bearer ${a.accessToken}`);
    nextExchange = goodExchange();
    const res = await request(app).get('/api/gmail/callback').query({ code: 'c', state: stateOf(body.data.url) }); // no cookie
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('gmail=error');
    expect(await ConnectedAccount.countDocuments()).toBe(0);
  });

  test('successful connect stores encrypted tokens', async () => {
    const agent = request.agent(app);
    const { body } = await agent.get('/api/gmail/connect').set('Authorization', `Bearer ${a.accessToken}`);
    nextExchange = goodExchange();
    const res = await agent.get('/api/gmail/callback').query({ code: 'c', state: stateOf(body.data.url) });
    expect(res.headers.location).toContain('gmail=connected');
    const acc = await ConnectedAccount.findOne().select('+refreshTokenEnc +accessTokenEnc');
    aid = acc.id;
    expect(acc.refreshTokenEnc).not.toContain('REFRESH-SECRET');
    expect(decrypt(acc.refreshTokenEnc)).toBe('REFRESH-SECRET');
    expect(String(acc.user)).toBe(a.user._id);
  });

  test('refuses connect when no refresh token is returned', async () => {
    const agent = request.agent(app);
    const { body } = await agent.get('/api/gmail/connect').set('Authorization', `Bearer ${b.accessToken}`);
    nextExchange = goodExchange('b@gmail.com'); delete nextExchange.tokens.refresh_token;
    const res = await agent.get('/api/gmail/callback').query({ code: 'c', state: stateOf(body.data.url) });
    expect(res.headers.location).toContain('gmail=error');
  });

  test('status never leaks tokens', async () => {
    const res = await request(app).get('/api/gmail/status').set('Authorization', `Bearer ${a.accessToken}`);
    expect(res.body.data.connected).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/REFRESH|Enc/);
  });

  test('refreshed tokens are persisted encrypted', async () => {
    await getAuthorizedClient(a.user._id, aid);
    const { onTokens } = oauthMock.authorizedClient.mock.calls.at(-1)[0];
    await onTokens({ access_token: 'ACCESS-2', expiry_date: Date.now() + 3600e3 });
    const acc = await ConnectedAccount.findById(aid).select('+accessTokenEnc');
    expect(decrypt(acc.accessTokenEnc)).toBe('ACCESS-2');
  });

  test("cannot use or disconnect another user's account", async () => {
    await expect(getAuthorizedClient(b.user._id, aid)).rejects.toThrow();
    const res = await request(app).delete(`/api/gmail/accounts/${aid}`).set('Authorization', `Bearer ${b.accessToken}`);
    expect(res.status).toBe(404);
  });

  test('disconnect revokes at Google and deletes account', async () => {
    const res = await request(app).delete(`/api/gmail/accounts/${aid}`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(res.status).toBe(200);
    expect(oauthMock.revokeToken).toHaveBeenCalledWith('REFRESH-SECRET');
    expect(await ConnectedAccount.findById(aid)).toBeNull();
  });
});

describe('google login', () => {
  test('creates user, sets refresh cookie, refresh works', async () => {
    const agent = request.agent(app);
    const start = await agent.get('/api/auth/google');
    expect(start.status).toBe(302);
    nextExchange = { tokens: {}, profile: { googleId: 'gX', email: 'New@Example.com', emailVerified: true, name: 'New' } };
    const cb = await agent.get('/api/auth/google/callback').query({ code: 'c', state: stateOf(start.headers.location) });
    expect(cb.headers.location).toContain('/auth/callback');
    const r = await agent.post('/api/auth/refresh').send({});
    expect(r.status).toBe(200);
    expect(r.body.data.user.email).toBe('new@example.com');
  });
  test('unverified google email is rejected', async () => {
    const agent = request.agent(app);
    const start = await agent.get('/api/auth/google');
    nextExchange = { tokens: {}, profile: { googleId: 'gY', email: 'x@example.com', emailVerified: false, name: 'X' } };
    const cb = await agent.get('/api/auth/google/callback').query({ code: 'c', state: stateOf(start.headers.location) });
    expect(cb.headers.location).toContain('error=google');
  });
});
