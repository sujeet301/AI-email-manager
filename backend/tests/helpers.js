import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import app from '../src/app.js';
import { ConnectedAccount } from '../src/models/ConnectedAccount.js';
import { Email } from '../src/models/Email.js';
import { encrypt } from '../src/utils/crypto.js';

let mongod, n = 0;
export { app, request };
export const startDb = async () => { mongod = await MongoMemoryServer.create(); await connectDB(mongod.getUri()); };
export const stopDb = async () => { await disconnectDB(); await mongod.stop(); };
export const reg = async (email) =>
  (await request(app).post('/api/auth/register').send({ name: 'U', email, password: 'Passw0rdOK' })).body.data;
export const authed = (u) => ({ Authorization: `Bearer ${u.accessToken}` });
export const seedAccount = (u, email = 'me@gmail.com') => ConnectedAccount.create({ user: u.user._id, email, refreshTokenEnc: encrypt('r') });
export async function seedEmail(u, account, o = {}) {
  n++;
  return Email.create({
    user: u.user._id, account: account._id, gmailId: o.gmailId || `g${n}`, threadId: `t-g${n}`,
    from: { name: 'S', email: o.from || 'sender@x.com' }, to: [{ email: 'me@gmail.com' }], subject: o.subject || `Subject ${n}`,
    snippet: o.snippet || 'snippet text', labels: ['INBOX', 'UNREAD'], isRead: false, isArchived: false, receivedAt: o.receivedAt || new Date(), ...o.extra,
  });
}
