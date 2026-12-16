// Exercises the real BullMQ path against a local redis-server (skipped when REDIS_SERVER_BIN is not set).
import { spawn } from 'node:child_process';

const BIN = process.env.REDIS_SERVER_BIN;
const run = BIN ? describe : describe.skip;
const PORT = 6391;
let redis;

run('BullMQ worker (real Redis)', () => {
  let h, mocks, q, M;
  beforeAll(async () => {
    redis = spawn(BIN, ['--port', String(PORT), '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
    await new Promise((r) => setTimeout(r, 600));
    process.env.QUEUE_MODE = 'redis';
    process.env.REDIS_URL = `redis://127.0.0.1:${PORT}`;
    mocks = await import('./mocks.js');
    h = await import('./helpers.js');
    q = await import('../src/queues/index.js');
    M = { Cls: (await import('../src/models/EmailClassification.js')).EmailClassification };
    await h.startDb();
    await q.startWorker();
  });
  afterAll(async () => {
    await q?.closeQueues();
    await h?.stopDb();
    redis?.kill();
  });

  const waitFor = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };

  test('jobs run on the worker; a duplicate jobId is processed once', async () => {
    mocks.resetMocks();
    const u = await h.reg('q@example.com'); const acc = await h.seedAccount(u); const e = await h.seedEmail(u, acc);
    const data = { userId: u.user._id, emailId: e.id };
    await Promise.all([q.enqueue('classifyEmail', data, { jobId: `classify-${e.id}` }), q.enqueue('classifyEmail', data, { jobId: `classify-${e.id}` })]);
    expect(await waitFor(() => M.Cls.countDocuments({ email: e._id, classifiedAt: { $exists: true } }))).toBe(true);
    await new Promise((r) => setTimeout(r, 500));
    expect(mocks.complete).toHaveBeenCalledTimes(1);
  });

  test('client errors (4xx) are not retried', async () => {
    mocks.resetMocks();
    const u = await h.reg('q2@example.com');
    await q.enqueue('classifyEmail', { userId: u.user._id, emailId: '64b000000000000000000000' }, { jobId: 'bad-1' });
    const { Queue } = await import('bullmq'); const IORedis = (await import('ioredis')).default;
    const conn = new IORedis(process.env.REDIS_URL, { maxRetriesPerRequest: null });
    const queue = new Queue('email-agent', { connection: conn });
    expect(await waitFor(async () => (await queue.getJobCounts('failed')).failed >= 1)).toBe(true);
    const job = await queue.getJob('bad-1');
    expect(job.attemptsMade).toBe(1);
    await queue.close(); await conn.quit();
  });
});
