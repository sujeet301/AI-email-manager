import { Notification } from '../models/Notification.js';
import { UserSettings } from '../models/UserSettings.js';
import { emitToUser } from '../sockets/index.js';

const SETTING_KEY = { new_email: 'newEmail', classification_done: 'classification', draft_ready: 'draftReady', automation: 'automation' };

// Persists a notification and pushes it over Socket.IO. Reminders (remindAt in the future) are stored hidden until due.
export async function notify(userId, { type, title, message, data, remindAt }) {
  const key = SETTING_KEY[type];
  if (key) {
    const s = await UserSettings.findOne({ user: userId }).select('notifications');
    if (s && s.notifications?.[key] === false) return null;
  }
  const due = !remindAt || remindAt <= new Date();
  const n = await Notification.create({
    user: userId, type, title: String(title).slice(0, 200), message: message && String(message).slice(0, 2000), data,
    remindAt, deliveredAt: due ? new Date() : null,
  });
  if (due) emitToUser(userId, 'notification:new', n);
  return n;
}

export async function deliverDueReminders(now = new Date()) {
  let delivered = 0;
  for (let i = 0; i < 200; i++) {
    // atomic claim: safe with several instances running the scheduler
    const n = await Notification.findOneAndUpdate({ deliveredAt: null, remindAt: { $lte: now } }, { deliveredAt: now }, { new: true });
    if (!n) break;
    emitToUser(String(n.user), 'notification:new', n);
    delivered++;
  }
  return delivered;
}
