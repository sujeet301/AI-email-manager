import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import app from '../src/app.js';
import { encrypt, decrypt } from '../src/utils/crypto.js';

let mongod;
beforeAll(async () => { mongod = await MongoMemoryServer.create(); await connectDB(mongod.getUri()); });
afterAll(async () => { await disconnectDB(); await mongod.stop(); });

const creds = { name: 'Test', email: 'test@example.com', password: 'Passw0rdOK' };

test('crypto roundtrip', () => {
  const c = encrypt('secret-token');
  expect(c).not.toContain('secret-token');
  expect(decrypt(c)).toBe('secret-token');
});

describe('auth', () => {
  let tokens;
  test('register validates input', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...creds, password: 'short' });
    expect(res.status).toBe(400);
  });
  test('register + duplicate', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(201);
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect((await request(app).post('/api/auth/register').send(creds)).status).toBe(409);
  });
  test('login wrong password rejected, right accepted', async () => {
    expect((await request(app).post('/api/auth/login').send({ email: creds.email, password: 'nope1234' })).status).toBe(401);
    const res = await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password });
    expect(res.status).toBe(200);
    tokens = res.body.data;
  });
  test('protected route', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokens.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(creds.email);
  });
  test('refresh rotates; reuse is rejected', async () => {
    const r1 = await request(app).post('/api/auth/refresh').send({ refreshToken: tokens.refreshToken });
    expect(r1.status).toBe(200);
    const reuse = await request(app).post('/api/auth/refresh').send({ refreshToken: tokens.refreshToken });
    expect(reuse.status).toBe(401);
    // reuse detection revoked all sessions
    const r2 = await request(app).post('/api/auth/refresh').send({ refreshToken: r1.body.data.refreshToken });
    expect(r2.status).toBe(401);
  });
  test('NoSQL operator injection is neutralised', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: 'x' });
    expect(res.status).toBe(400);
  });
  test('logout', async () => {
    const l = await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password });
    const res = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${l.body.data.accessToken}`).send({});
    expect(res.status).toBe(200);
  });
});
