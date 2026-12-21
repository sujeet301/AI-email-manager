import { get, post, patch, put, del, baseURL } from '@/lib/api';

// Sending e-mail is the one irreversible action: every send helper refuses to run without explicit confirmation.
const confirmed = (flag) => {
  if (flag !== true) throw new Error('Sending requires explicit confirmation');
  return { confirm: true };
};
const clean = (o = {}) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null && v !== false));

export const authApi = {
  register: (b) => post('/auth/register', b),
  login: (b) => post('/auth/login', b),
  logout: () => post('/auth/logout'),
  googleUrl: `${baseURL}/auth/google`,
};
export const gmailApi = {
  connect: () => get('/gmail/connect'),
  status: () => get('/gmail/status'),
  disconnect: (id) => del(`/gmail/accounts/${id}`),
};
export const emailsApi = {
  list: (p) => get('/emails', clean(p)),
  detail: (id) => get(`/emails/${id}`),
  thread: (id) => get(`/emails/${id}/thread`),
  search: (p) => get('/emails/search', clean(p)),
  sync: (b) => post('/emails/sync', b),
  bulk: (ids, action) => post('/emails/bulk', { ids, action }),
  setRead: (id, read) => patch(`/emails/${id}/read`, { read }),
  archive: (id) => patch(`/emails/${id}/archive`),
  reply: (id, { body, replyAll = false }, confirm) => post(`/emails/${id}/reply`, { body, replyAll, ...confirmed(confirm) }),
};
export const aiApi = {
  classify: (id, force = false) => post(`/ai/emails/${id}/classify`, { force }),
  summary: (id, force = false) => post(`/ai/emails/${id}/summary`, { force }),
  threadSummary: (id, force = false) => post(`/ai/emails/${id}/thread-summary`, { force }),
  explain: (id) => post(`/ai/emails/${id}/explain`),
  generateReply: (id, opts) => post(`/ai/emails/${id}/reply`, clean(opts)),
  classifyPending: (limit = 50) => post('/ai/classify-pending', { limit }),
  drafts: (p) => get('/ai/drafts', clean(p)),
  draft: (id) => get(`/ai/drafts/${id}`),
  updateDraft: (id, b) => patch(`/ai/drafts/${id}`, b),
  deleteDraft: (id) => del(`/ai/drafts/${id}`),
  regenerate: (id, opts) => post(`/ai/drafts/${id}/regenerate`, clean(opts)),
  rewrite: (id, opts) => post(`/ai/drafts/${id}/rewrite`, clean(opts)),
  sendDraft: (id, confirm) => post(`/ai/drafts/${id}/send`, confirmed(confirm)),
};
export const automationsApi = {
  list: () => get('/automations'),
  create: (b) => post('/automations', b),
  update: (id, b) => patch(`/automations/${id}`, b),
  toggle: (id, enabled) => patch(`/automations/${id}/toggle`, { enabled }),
  remove: (id) => del(`/automations/${id}`),
  test: (id, emailId) => post(`/automations/${id}/test`, { emailId }),
  logs: (p) => get('/automations/logs', clean(p)),
};
export const analyticsApi = {
  overview: () => get('/analytics/overview'),
  trends: (days) => get('/analytics/trends', { days }),
  dailySummary: () => get('/analytics/daily-summary'),
  generateDailySummary: () => post('/analytics/daily-summary'),
};
export const notificationsApi = {
  list: (p) => get('/notifications', clean(p)),
  markRead: (id) => patch(`/notifications/${id}/read`),
  readAll: () => post('/notifications/read-all'),
  remove: (id) => del(`/notifications/${id}`),
};
export const settingsApi = { get: () => get('/settings'), update: (b) => patch('/settings', b) };
export const usersApi = {
  updateProfile: (b) => patch('/users/me', b),
  changePassword: (b) => put('/users/me/password', b),
  deleteAccount: (b) => del('/users/me', b),
};
