import { jest } from '@jest/globals';

// Shared fakes for Google/Gmail and the AI provider. Import this BEFORE loading the app.
export const ctl = {
  ai: null,              // (args) => text | undefined, per-test override
  bodies: {},            // gmailId -> plain body
  meta: {},              // gmailId -> { from, subject, labels }
  repliedThreads: new Set(),
  listIds: [],
  historyFn: async () => ({ data: { history: [], historyId: '101' } }),
  batchFails: false,
};

const respond = (system) => {
  if (system.includes('You classify emails')) return JSON.stringify({ category: 'Work', priority: 55, urgency: 'medium', sentiment: 'neutral', summary: 'Needs contract review', recommendedAction: 'reply' });
  if (system.includes('summarise an email thread')) return JSON.stringify({ summary: 'Thread about contract', keyPoints: ['a'], dates: [], deadlines: [], actionItems: ['reply'], unansweredQuestions: [] });
  if (system.includes('summarise an email')) return JSON.stringify({ summary: 'Contract review requested', keyPoints: ['Review contract'], dates: [], deadlines: [{ date: 'Friday', description: 'Confirm' }], actionItems: ['Confirm by Friday'], unansweredQuestions: ['Can you confirm?'] });
  if (system.includes('draft an email reply')) return JSON.stringify({ body: 'Hi, thanks. I will confirm by Friday.' });
  if (system.includes('plain, simple language')) return 'This email asks you to review a contract.';
  if (system.includes('daily email digest')) return 'You have 1 item needing attention.';
  return '{}';
};

export const complete = jest.fn(async (args) => {
  const o = ctl.ai?.(args);
  return { text: o !== undefined ? o : respond(args.system), provider: 'gemini' };
});

const b64 = (s) => Buffer.from(s).toString('base64url');
const hdr = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));
const metaMsg = (id) => {
  const m = ctl.meta[id] || {};
  return { id, threadId: `t-${id}`, labelIds: m.labels || ['INBOX', 'UNREAD'], snippet: `snippet ${id}`, internalDate: String(Date.now()),
    payload: { headers: hdr({ From: m.from || 'Ann <ann@x.com>', To: 'me@gmail.com', Subject: m.subject || `Subject ${id}`, 'Message-ID': `<${id}@x>` }) } };
};
const fullMsg = (id) => ({ ...metaMsg(id), payload: { headers: metaMsg(id).payload.headers, mimeType: 'text/plain', body: { data: b64(ctl.bodies[id] ?? 'Please review the contract by Friday. Can you confirm?') } } });

export const messages = {
  list: jest.fn(async () => ({ data: { messages: ctl.listIds.map((id) => ({ id })) } })),
  get: jest.fn(async ({ id, format }) => ({ data: format === 'full' ? fullMsg(id) : metaMsg(id) })),
  send: jest.fn(async () => ({ data: { id: 'sent1', threadId: 't1' } })),
  batchModify: jest.fn(async () => { if (ctl.batchFails) throw Object.assign(new Error('boom'), { code: 500 }); return {}; }),
};
export const threads = {
  get: jest.fn(async ({ id, format }) => ({
    data: { messages: format === 'minimal'
      ? [{ id: 'm', labelIds: ctl.repliedThreads.has(id) ? ['SENT'] : ['INBOX'], internalDate: String(Date.now() + 1000) }]
      : [fullMsg('thread-msg')] },
  })),
};
export const history = { list: jest.fn((a) => ctl.historyFn(a)) };
export const fakeGmail = { users: { messages, threads, history, getProfile: jest.fn(async () => ({ data: { historyId: '100' } })) } };

export const resetMocks = () => {
  [complete, ...Object.values(messages), threads.get, history.list, fakeGmail.users.getProfile].forEach((f) => f.mockClear());
  Object.assign(ctl, { ai: null, bodies: {}, meta: {}, repliedThreads: new Set(), listIds: [], batchFails: false, historyFn: async () => ({ data: { history: [], historyId: '101' } }) });
};

jest.unstable_mockModule('../src/services/ai/provider.js', () => ({ complete, resolveProvider: () => 'gemini' }));
jest.unstable_mockModule('../src/services/gmail/oauthClient.js', () => ({
  GMAIL_SCOPES: [], LOGIN_SCOPES: [], buildAuthUrl: jest.fn(), exchangeCode: jest.fn(), authorizedClient: jest.fn(() => ({})), revokeToken: jest.fn(async () => {}),
}));
jest.unstable_mockModule('../src/services/gmail/gmailApi.js', () => ({ gmailClient: () => fakeGmail }));
