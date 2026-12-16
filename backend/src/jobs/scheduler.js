import cron from 'node-cron';
import { ConnectedAccount } from '../models/ConnectedAccount.js';
import { UserSettings } from '../models/UserSettings.js';
import { enqueue } from '../queues/index.js';
import { deliverDueReminders } from '../services/notificationService.js';
import { logger } from '../utils/logger.js';

const bucket = (ms) => Math.floor(Date.now() / ms);

export function localHour(timezone, date = new Date()) {
  try { return Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: timezone }).format(date)); }
  catch { return date.getUTCHours(); }
}

// jobId buckets make enqueueing idempotent when several instances run the scheduler.
export async function enqueueSyncs() {
  for await (const a of ConnectedAccount.find({ status: 'active' }).select('user').cursor()) {
    await enqueue('syncAccount', { userId: String(a.user), accountId: a.id }, { jobId: `sync-${a.id}-${bucket(5 * 60e3)}` });
  }
}
export async function enqueueUnanswered() {
  const users = await ConnectedAccount.distinct('user', { status: 'active' });
  for (const u of users) await enqueue('detectUnanswered', { userId: String(u) }, { jobId: `unanswered-${u}-${bucket(3600e3)}` });
}
export async function enqueueDailySummaries(now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  for await (const s of UserSettings.find({ dailySummary: true }).cursor()) {
    const recent = s.lastDailySummaryAt && now - s.lastDailySummaryAt < 20 * 3600e3;
    if (!recent && localHour(s.timezone, now) === s.dailySummaryHour) {
      await enqueue('dailySummary', { userId: String(s.user) }, { jobId: `summary-${s.user}-${day}` });
    }
  }
}

const tasks = [];
export function startScheduler() {
  const safe = (name, fn) => () => fn().catch((err) => logger.error({ err, task: name }, 'scheduled task failed'));
  tasks.push(
    cron.schedule('*/5 * * * *', safe('sync', enqueueSyncs)),
    cron.schedule('0 * * * *', safe('unanswered', enqueueUnanswered)),
    cron.schedule('* * * * *', safe('reminders', deliverDueReminders)),
    cron.schedule('5 * * * *', safe('dailySummary', enqueueDailySummaries)),
  );
}
export const stopScheduler = () => { tasks.splice(0).forEach((t) => t.stop()); };
