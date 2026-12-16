import { Queue, Worker, UnrecoverableError } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const NAME = 'email-agent';
const pending = new Set();
let connection, queue, worker;

const conn = () => (connection ||= new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null }));
const getQueue = () => (queue ||= new Queue(NAME, { connection: conn() }));
const loadProcessors = async () => (await import('../jobs/processors.js')).processors;

// QUEUE_MODE=redis: BullMQ. QUEUE_MODE=inline: runs in-process (dev without Redis, tests).
export async function enqueue(name, data, { jobId, delay } = {}) {
  if (env.QUEUE_MODE === 'inline') {
    const p = (async () => {
      await new Promise((r) => setImmediate(r));
      try { await (await loadProcessors())[name](data); } catch (err) { logger.error({ err, job: name }, 'inline job failed'); }
    })();
    pending.add(p);
    p.finally(() => pending.delete(p));
    return;
  }
  await getQueue().add(name, data, {
    jobId, delay, attempts: 3, backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 3600, count: 1000 }, removeOnFail: { age: 86400 },
  });
}

export async function drainInline() {
  while (pending.size) await Promise.allSettled([...pending]);
}

export async function startWorker() {
  if (env.QUEUE_MODE !== 'redis') return null;
  const processors = await loadProcessors();
  worker = new Worker(NAME, async (job) => {
    const fn = processors[job.name];
    if (!fn) throw new UnrecoverableError(`Unknown job ${job.name}`);
    try { return await fn(job.data); }
    catch (err) {
      if (err?.status && err.status < 500 && err.status !== 429) throw new UnrecoverableError(err.message); // no retry for 4xx
      throw err;
    }
  }, { connection: conn(), concurrency: 5, limiter: { max: 30, duration: 60000 } });
  worker.on('failed', (job, err) => logger.warn({ job: job?.name, err: err.message }, 'job failed'));
  return worker;
}

export async function closeQueues() {
  await worker?.close(); await queue?.close(); await connection?.quit().catch(() => {});
  worker = queue = connection = undefined;
}
