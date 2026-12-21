import { beforeEach, describe, expect, it } from 'vitest';
import { aiApi, emailsApi, authApi } from '@/api';
import { ApiError, tokenStore } from '@/lib/api';
import { fail, mockApi, resetAuth } from './helpers';

beforeEach(resetAuth);

describe('API client', () => {
  it('sends the in-memory access token as a bearer header', async () => {
    const m = mockApi();
    tokenStore.set('abc');
    await emailsApi.list({ page: 1 });
    expect(m.last('GET', '/emails').headers.Authorization).toBe('Bearer abc');
  });

  it('drops empty filter values and keeps real ones', async () => {
    const m = mockApi();
    await emailsApi.list({ page: 2, search: '', unread: false, category: 'Work', sort: undefined });
    expect(m.last('GET', '/emails').params).toEqual({ page: 2, category: 'Work' });
  });

  it('refreshes once when many requests hit an expired token, then retries them all', async () => {
    tokenStore.set('expired');
    const stale = ({ headers }) => (headers.Authorization === 'Bearer expired' ? fail(401, 'Invalid or expired access token') : { items: [], pagination: {} });
    const m = mockApi({ 'GET /emails': stale, 'GET /ai/drafts': stale, 'GET /automations/logs': stale, 'POST /auth/refresh': { user: {}, accessToken: 'fresh' } });
    await Promise.all([emailsApi.list(), aiApi.drafts(), emailsApi.list({ page: 2 })]);
    expect(m.to('POST', '/auth/refresh')).toHaveLength(1);
    expect(tokenStore.get()).toBe('fresh');
    expect(m.to('GET', '/emails').at(-1).headers.Authorization).toBe('Bearer fresh');
  });

  it('signals session expiry when the refresh itself fails', async () => {
    tokenStore.set('expired');
    mockApi({ 'GET /emails': fail(401, 'expired'), 'POST /auth/refresh': fail(401, 'Invalid refresh token') });
    let expired = false;
    window.addEventListener('auth:expired', () => { expired = true; }, { once: true });
    await expect(emailsApi.list()).rejects.toMatchObject({ status: 401 });
    expect(expired).toBe(true);
    expect(tokenStore.get()).toBeNull();
  });

  it('does not try to refresh on a wrong password', async () => {
    const m = mockApi({ 'POST /auth/login': fail(401, 'Invalid email or password') });
    await expect(authApi.login({ email: 'a@b.co', password: 'x' })).rejects.toMatchObject({ status: 401, message: 'Invalid email or password' });
    expect(m.to('POST', '/auth/refresh')).toHaveLength(0);
  });

  it('normalises errors: network, AI unavailable, validation details', async () => {
    mockApi({ 'GET /emails': fail(0), 'POST /ai/emails/:id/summary': fail(503, 'No AI provider is configured'), 'POST /automations': fail(400, 'Validation failed', [{ path: 'name', message: 'Required' }]) });
    const net = await emailsApi.list().catch((e) => e);
    expect(net).toBeInstanceOf(ApiError);
    expect(net.isNetwork).toBe(true);
    const ai = await aiApi.summary('e1').catch((e) => e);
    expect(ai).toMatchObject({ status: 503, isAiUnavailable: true });
    const { automationsApi } = await import('@/api');
    const v = await automationsApi.create({}).catch((e) => e);
    expect(v.details).toEqual([{ path: 'name', message: 'Required' }]);
  });
});

describe('sending requires explicit confirmation at the API layer', () => {
  it('refuses to send a reply or a draft unless confirm === true', () => {
    const m = mockApi();
    expect(() => emailsApi.reply('e1', { body: 'x' })).toThrow(/confirmation/);
    expect(() => emailsApi.reply('e1', { body: 'x' }, 'yes')).toThrow(/confirmation/);
    expect(() => aiApi.sendDraft('d1')).toThrow(/confirmation/);
    expect(m.calls.filter((c) => /reply|send/.test(c.url))).toHaveLength(0);
  });
  it('sends confirm: true once confirmed', async () => {
    const m = mockApi();
    await aiApi.sendDraft('d1', true);
    await emailsApi.reply('e1', { body: 'Hello', replyAll: true }, true);
    expect(m.last('POST', '/ai/drafts/d1/send').body).toEqual({ confirm: true });
    expect(m.last('POST', '/emails/e1/reply').body).toEqual({ body: 'Hello', replyAll: true, confirm: true });
  });
});
