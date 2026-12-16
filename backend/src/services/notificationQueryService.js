import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';

const visible = (userId) => ({ user: userId, deliveredAt: { $ne: null } }); // undelivered reminders stay hidden

export async function list(userId, q) {
  const f = { ...visible(userId), ...(q.unread && { read: false }) };
  const [items, total, unread] = await Promise.all([
    Notification.find(f).sort({ deliveredAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit),
    Notification.countDocuments(f),
    Notification.countDocuments({ ...visible(userId), read: false }),
  ]);
  return { items, unread, pagination: { page: q.page, limit: q.limit, total, pages: Math.ceil(total / q.limit) } };
}
export async function markRead(userId, id) {
  const n = await Notification.findOneAndUpdate({ _id: id, ...visible(userId) }, { read: true }, { new: true });
  if (!n) throw ApiError.notFound('Notification not found');
  return n;
}
export const markAllRead = async (userId) => (await Notification.updateMany({ ...visible(userId), read: false }, { read: true })).modifiedCount;
export async function remove(userId, id) {
  const n = await Notification.findOneAndDelete({ _id: id, ...visible(userId) });
  if (!n) throw ApiError.notFound('Notification not found');
}
