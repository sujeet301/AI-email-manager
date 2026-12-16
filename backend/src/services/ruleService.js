import { AutomationRule } from '../models/AutomationRule.js';
import { AutomationLog } from '../models/AutomationLog.js';
import { ApiError } from '../utils/ApiError.js';

const MAX_RULES = 50;
const page = (q, total) => ({ page: q.page, limit: q.limit, total, pages: Math.ceil(total / q.limit) });

export const listRules = (userId) => AutomationRule.find({ user: userId }).sort({ createdAt: -1 });

export async function createRule(userId, dto) {
  if ((await AutomationRule.countDocuments({ user: userId })) >= MAX_RULES) throw ApiError.badRequest(`Rule limit reached (${MAX_RULES})`);
  return AutomationRule.create({ ...dto, user: userId });
}
export async function getRule(userId, id) {
  const r = await AutomationRule.findOne({ _id: id, user: userId });
  if (!r) throw ApiError.notFound('Rule not found');
  return r;
}
export async function updateRule(userId, id, dto) {
  const r = await getRule(userId, id);
  r.set(dto);
  await r.save();
  return r;
}
export async function removeRule(userId, id) {
  const r = await getRule(userId, id);
  await r.deleteOne();
  await AutomationLog.deleteMany({ user: userId, rule: id });
}
export async function listLogs(userId, q) {
  const f = { user: userId, ...(q.ruleId && { rule: q.ruleId }), ...(q.status && { status: q.status }) };
  const [items, total] = await Promise.all([
    AutomationLog.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).populate('email', 'subject from'),
    AutomationLog.countDocuments(f),
  ]);
  return { items, pagination: page(q, total) };
}
