import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { emails } from './fixtures';
import { fail, mockApi, renderApp, resetAuth } from './helpers';

beforeEach(resetAuth);

describe('Inbox', () => {
  it('lists mail with sender, subject, category and priority', async () => {
    mockApi();
    renderApp('/inbox');
    expect(await screen.findByText('Server outage')).toBeInTheDocument();
    expect(screen.getByText('Ann Lee')).toBeInTheDocument();
    expect(screen.getByText('boss@corp.com')).toBeInTheDocument(); // falls back to the address when there is no name
    expect(screen.getByTitle('Priority 92 of 100')).toBeInTheDocument();
    expect(screen.getByText('Awaiting your reply')).toBeInTheDocument();
    expect(screen.getByText('2 emails')).toBeInTheDocument();
  });

  it('asks the API for the right page, folder and sort', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/inbox');
    await screen.findByText('Server outage');
    expect(m.last('GET', '/emails').params).toMatchObject({ page: 1, limit: 20, folder: 'inbox', sort: 'newest' });
    await user.click(screen.getByRole('tab', { name: 'Archived' }));
    await waitFor(() => expect(m.last('GET', '/emails').params).toMatchObject({ folder: 'archived' }));
    await user.selectOptions(screen.getByLabelText('Sort'), 'priority');
    await waitFor(() => expect(m.last('GET', '/emails').params).toMatchObject({ sort: 'priority' }));
  });

  it('important and urgent views use the classification filters', async () => {
    const m = mockApi();
    const { unmount } = renderApp('/important');
    await screen.findByRole('heading', { name: 'Important' });
    await waitFor(() => expect(m.last('GET', '/emails').params).toMatchObject({ important: true, sort: 'priority' }));
    unmount();
    renderApp('/urgent');
    await screen.findByRole('heading', { name: 'Urgent' });
    await waitFor(() => expect(m.last('GET', '/emails').params).toMatchObject({ urgent: true }));
  });

  it('selects emails and applies a bulk action', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/inbox');
    await screen.findByText('Server outage');
    await user.click(screen.getByRole('checkbox', { name: 'Select email from Ann Lee' }));
    expect(await screen.findByText('1 selected')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Archive/ }));
    await waitFor(() => expect(m.to('POST', '/emails/bulk')).toHaveLength(1));
    expect(m.last('POST', '/emails/bulk').body).toEqual({ ids: ['e1'], action: 'archive' });
    await waitFor(() => expect(screen.queryByText('1 selected')).not.toBeInTheDocument());
  });

  it('select-all picks every email on the page', async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp('/inbox');
    await screen.findByText('Server outage');
    await user.click(screen.getByRole('checkbox', { name: 'Select all on this page' }));
    expect(await screen.findByText('2 selected')).toBeInTheDocument();
  });

  it('typing in the filter box searches stored mail', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/inbox');
    await screen.findByText('Server outage');
    await user.type(screen.getByLabelText('Filter emails'), 'report');
    await waitFor(() => expect(m.last('GET', '/emails').params).toMatchObject({ search: 'report' }), { timeout: 2000 });
  });

  it('explains an empty, disconnected mailbox instead of showing a blank list', async () => {
    mockApi({ 'GET /emails': { items: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } }, 'GET /gmail/status': { connected: false, accounts: [] } });
    renderApp('/inbox');
    expect(await screen.findByText('Gmail is not connected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeInTheDocument();
    expect(screen.getByText('No mail here yet')).toBeInTheDocument();
  });

  it('shows a retryable error state', async () => {
    let n = 0;
    mockApi({ 'GET /emails': () => (++n === 1 ? fail(500, 'boom') : { items: emails, pagination: { page: 1, limit: 20, total: 2, pages: 1 } }) });
    const user = userEvent.setup();
    renderApp('/inbox');
    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Server outage')).toBeInTheDocument();
  });

  it('reports sync results and Gmail problems', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/inbox');
    await screen.findByText('Server outage');
    await user.click(screen.getByRole('button', { name: 'Sync' }));
    expect(await screen.findByText('2 new emails')).toBeInTheDocument();
    expect(m.to('POST', '/emails/sync')).toHaveLength(1);
  });

  it('a revoked Gmail account is reported on sync', async () => {
    mockApi({ 'POST /emails/sync': fail(409, 'Gmail access was revoked; please reconnect your account') });
    const user = userEvent.setup();
    renderApp('/inbox');
    await screen.findByText('Server outage');
    await user.click(screen.getByRole('button', { name: 'Sync' }));
    expect(await screen.findByText(/Gmail is not connected/)).toBeInTheDocument();
  });

  it('pagination controls change the page', async () => {
    const m = mockApi({ 'GET /emails': () => ({ items: emails, pagination: { page: 1, limit: 20, total: 45, pages: 3 } }) });
    const user = userEvent.setup();
    renderApp('/inbox');
    await screen.findByText('Server outage');
    expect(within(screen.getByRole('navigation', { name: 'Pagination' })).getByText('1–20 of 45')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(m.last('GET', '/emails').params).toMatchObject({ page: 2 }));
  });
});
