import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';

// [method, path, tag, summary, auth, notes]
const OPS = [
  ['post', '/auth/register', 'Auth', 'Register (name, email, password)', false],
  ['post', '/auth/login', 'Auth', 'Login; returns access + refresh token', false],
  ['post', '/auth/refresh', 'Auth', 'Rotate refresh token (body or httpOnly cookie)', false],
  ['post', '/auth/logout', 'Auth', 'Logout current session', true],
  ['get', '/auth/me', 'Auth', 'Current user', true],
  ['get', '/auth/google', 'Auth', 'Start Google login (redirect)', false],
  ['get', '/auth/google/callback', 'Auth', 'Google login callback (redirect)', false],
  ['get', '/users/me', 'Users', 'Profile', true],
  ['patch', '/users/me', 'Users', 'Update name', true],
  ['put', '/users/me/password', 'Users', 'Change password; signs out all sessions', true],
  ['delete', '/users/me', 'Users', 'Delete account and all data (body: confirm "DELETE", password)', true],
  ['get', '/gmail/connect', 'Gmail', 'Returns the Google consent URL', true],
  ['get', '/gmail/callback', 'Gmail', 'OAuth redirect target', false],
  ['get', '/gmail/status', 'Gmail', 'Connected accounts (never returns tokens)', true],
  ['delete', '/gmail/accounts/{id}', 'Gmail', 'Disconnect account (revokes token at Google)', true],
  ['get', '/emails', 'Emails', 'List stored emails. Query: page, limit<=100, folder, unread, from, awaitingReply, important, urgent, category, search, sort (newest|oldest|priority), accountId. Each item includes its classification (or null)', true],
  ['get', '/emails/search', 'Emails', 'Search via Gmail query syntax. Query: q, limit<=25, pageToken', true],
  ['post', '/emails/sync', 'Emails', 'Sync new mail + label changes (incremental after the first run)', true],
  ['post', '/emails/send', 'Emails', 'Send an email. Requires body.confirm = true', true],
  ['post', '/emails/bulk', 'Emails', 'Bulk read/unread/archive/unarchive (max 100 ids)', true],
  ['get', '/emails/{id}', 'Emails', 'Email detail { email, classification } (plain-text body, attachment metadata)', true],
  ['get', '/emails/{id}/thread', 'Emails', 'Thread messages', true],
  ['post', '/emails/{id}/reply', 'Emails', 'Reply (replyAll optional). Requires body.confirm = true', true],
  ['patch', '/emails/{id}/read', 'Emails', 'Mark read/unread (body.read)', true],
  ['patch', '/emails/{id}/archive', 'Emails', 'Archive', true],
  ['post', '/ai/emails/{id}/classify', 'AI', 'Classify (cached unless force)', true],
  ['get', '/ai/emails/{id}/classification', 'AI', 'Stored classification', true],
  ['post', '/ai/emails/{id}/summary', 'AI', 'Summary + dates, deadlines, action items, unanswered questions', true],
  ['post', '/ai/emails/{id}/thread-summary', 'AI', 'Thread summary', true],
  ['post', '/ai/emails/{id}/explain', 'AI', 'Plain-language explanation', true],
  ['post', '/ai/emails/{id}/reply', 'AI', 'Generate reply draft (tone, length, includeThread, instructions). Never sends', true],
  ['post', '/ai/classify-pending', 'AI', 'Queue classification for unclassified inbox emails', true],
  ['get', '/ai/drafts', 'Drafts', 'List drafts. Query: page, limit, emailId, status, from, to', true],
  ['get', '/ai/drafts/{id}', 'Drafts', 'Get draft', true],
  ['patch', '/ai/drafts/{id}', 'Drafts', 'Edit subject/body', true],
  ['delete', '/ai/drafts/{id}', 'Drafts', 'Delete draft', true],
  ['post', '/ai/drafts/{id}/regenerate', 'Drafts', 'New AI version from the original email', true],
  ['post', '/ai/drafts/{id}/rewrite', 'Drafts', 'Rewrite current text (tone/length/instructions)', true],
  ['post', '/ai/drafts/{id}/send', 'Drafts', 'Send draft as a reply. Requires body.confirm = true', true],
  ['get', '/automations', 'Automations', 'List rules', true],
  ['post', '/automations', 'Automations', 'Create rule (trigger, matchMode, conditions[], actions[])', true],
  ['get', '/automations/logs', 'Automations', 'Execution logs. Query: page, limit, ruleId, status', true],
  ['get', '/automations/{id}', 'Automations', 'Get rule', true],
  ['patch', '/automations/{id}', 'Automations', 'Update rule', true],
  ['delete', '/automations/{id}', 'Automations', 'Delete rule and its logs', true],
  ['patch', '/automations/{id}/toggle', 'Automations', 'Enable/disable (body.enabled)', true],
  ['post', '/automations/{id}/test', 'Automations', 'Dry run against an email (body.emailId); executes nothing', true],
  ['get', '/automations/{id}/logs', 'Automations', 'Logs for one rule', true],
  ['get', '/analytics/overview', 'Analytics', 'Dashboard totals, categories, AI stats, weekly activity', true],
  ['get', '/analytics/trends', 'Analytics', 'Trends. Query: days = 7 | 30 | 90', true],
  ['get', '/analytics/daily-summary', 'Analytics', 'Latest AI daily summary', true],
  ['post', '/analytics/daily-summary', 'Analytics', 'Generate daily summary now', true],
  ['get', '/notifications', 'Notifications', 'List. Query: page, limit, unread', true],
  ['post', '/notifications/read-all', 'Notifications', 'Mark all read', true],
  ['patch', '/notifications/{id}/read', 'Notifications', 'Mark one read', true],
  ['delete', '/notifications/{id}', 'Notifications', 'Delete', true],
  ['get', '/settings', 'Settings', 'Get settings', true],
  ['patch', '/settings', 'Settings', 'Update settings', true],
  ['get', '/health', 'System', 'Health check', false],
];

const paths = {};
for (const [method, path, tag, summary, auth] of OPS) {
  const params = [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({ name, in: 'path', required: true, schema: { type: 'string' } }));
  (paths[path] ||= {})[method] = {
    tags: [tag], summary, ...(params.length && { parameters: params }), ...(auth && { security: [{ bearerAuth: [] }] }),
    ...(['post', 'put', 'patch', 'delete'].includes(method) && { requestBody: { content: { 'application/json': { schema: { type: 'object' } } } } }),
    responses: { 200: { description: 'OK ({ success, data })' }, 400: { description: 'Validation error' }, 401: { description: 'Unauthorized' }, 404: { description: 'Not found' } },
  };
}

export const spec = {
  openapi: '3.0.3',
  info: {
    title: 'AI Email Automation Agent API', version: '1.0.0',
    description: 'All responses: { success, data } or { success: false, message, details? }. Request body details are summarised per endpoint; validation errors list the exact fields. Realtime events (Socket.IO, auth: { token }): email:new, email:classified, draft:ready, automation:executed, notification:new.',
  },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths,
};

const r = Router();
r.get('/json', (_req, res) => res.json(spec));
r.use('/', swaggerUi.serve, swaggerUi.setup(spec));
export default r;
