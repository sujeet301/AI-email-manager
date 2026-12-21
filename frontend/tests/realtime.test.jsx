import { beforeEach, describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { fakeSocket } from './fakeSocket';
import { mockApi, renderApp, resetAuth } from './helpers';

beforeEach(resetAuth);

describe('Socket.IO updates', () => {
  it('refreshes caches and shows a toast when the server pushes events', async () => {
    const m = mockApi();
    renderApp('/');
    await screen.findByText('Mail pipeline');
    await waitFor(() => expect(Object.keys(fakeSocket.handlers).length).toBeGreaterThan(4));

    const before = { emails: m.to('GET', '/emails').length, notifs: m.to('GET', '/notifications').length, overview: m.to('GET', '/analytics/overview').length };
    act(() => fakeSocket.trigger('email:classified', { emailId: 'e1' }));
    await waitFor(() => expect(m.to('GET', '/emails').length).toBeGreaterThan(before.emails));
    await waitFor(() => expect(m.to('GET', '/analytics/overview').length).toBeGreaterThan(before.overview));

    act(() => fakeSocket.trigger('notification:new', { title: 'Urgent email', message: 'Server outage' }));
    expect(await screen.findByText('Urgent email')).toBeInTheDocument();
    await waitFor(() => expect(m.to('GET', '/notifications').length).toBeGreaterThan(before.notifs));
  });

  it('reports a failed automation run', async () => {
    mockApi();
    renderApp('/');
    await screen.findByText('Mail pipeline');
    await waitFor(() => expect(fakeSocket.handlers['automation:executed']).toBeTypeOf('function'));
    act(() => fakeSocket.trigger('automation:executed', { ruleName: 'Archive promos', status: 'failed' }));
    expect(await screen.findByText('Automation "Archive promos" failed')).toBeInTheDocument();
  });

  it('does not open a socket for signed-out visitors', async () => {
    mockApi({ 'POST /auth/refresh': { __fail: true, status: 401, message: 'no session' } });
    renderApp('/login');
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(Object.keys(fakeSocket.handlers)).toHaveLength(0);
  });
});
