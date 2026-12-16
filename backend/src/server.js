import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { logger } from './utils/logger.js';
import { initSocket, closeSocket } from './sockets/index.js';
import { startWorker, closeQueues } from './queues/index.js';
import { startScheduler, stopScheduler } from './jobs/scheduler.js';

await connectDB();
const server = http.createServer(app);
initSocket(server);
await startWorker();
if (env.ENABLE_SCHEDULER) startScheduler();
server.listen(env.PORT, () => logger.info(`API listening on :${env.PORT} (queues: ${env.QUEUE_MODE}, scheduler: ${env.ENABLE_SCHEDULER})`));

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  stopScheduler();
  await closeSocket();
  await closeQueues();
  server.close(async () => { await disconnectDB(); process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
