import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { draft } from './fixtures';
import { fail, mockApi, renderApp, resetAuth } from './helpers';

beforeEach(resetAuth);

describe('Email detail', () => {
  it('shows the message, recipients, attachment metadata and AI classification', async () => {
    mockApi();
    renderApp('/mail/e1');
    expect(await screen.findByRole('heading', { name: 'Server outage' })).toBeInTheDocument();
    expect(screen.getByText(/Please review the incident now/)).toBeInTheDocument();
    expect(screen.getByText(/To: Me <me@x.com>/)).toBeInTheDocument();
    expect(screen.getByText('incident.pdf')).toBeInTheDocument();
    expect(screen.getByText('2 KB')).toBeInTheDocument();
    expect(screen.getByText('Production outage needs action')).toBeInTheDocument();
    expect(screen.getByTitle('Priority 92 of 100')).toBeInTheDocument();
    expect(screen.getByText('Reply to this email')).toBeInTheDocument();
  });

  it('marks an unread email as read once it is opened', async () => {
    const m = mockApi();
    renderApp('/mail/e1');
    await screen.findByRole('heading', { name: 'Server outage' });
    await waitFor(() => expect(m.to('PATCH', '/emails/e1/read')).toHaveLength(1));
    expect(m.last('PATCH', '/emails/e1/read').body).toEqual({ read: true });
  });

  it('renders message text as plain text (no HTML injection)', async () => {
    mockApi({ 'GET /emails/:id': { email: { ...(await import('./fixtures')).emails[1], bodyText: '<img src=x onerror=alert(1)><b>bold</b>', attachments: [] }, classification: null } });
    renderApp('/mail/e2');
    expect(await screen.findByText(/<img src=x onerror=alert\(1\)>/)).toBeInTheDocument();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });

  it('loads the thread on demand', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/mail/e1');
    await screen.findByRole('heading', { name: 'Server outage' });
    expect(m.to('GET', '/emails/e1/thread')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: /Thread history/ }));
    expect(await screen.findByText('First message in thread')).toBeInTheDocument();
  });

  it('summarises with extracted deadlines, actions and open questions', async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp('/mail/e1');
    await user.click(await screen.findByRole('button', { name: /Summarise and extract actions/ }));
    expect(await screen.findByText('Production is down; a fix is needed today.')).toBeInTheDocument();
    expect(screen.getByText('5pm today')).toBeInTheDocument();
    expect(screen.getByText('Can you confirm by 5pm?')).toBeInTheDocument();
  });

  it('shows a clear state when the AI provider is not configured', async () => {
    mockApi({ 'POST /ai/emails/:id/summary': fail(503, 'No AI provider is configured (set GEMINI_API_KEY or OPENAI_API_KEY)') });
    const user = userEvent.setup();
    renderApp('/mail/e1');
    await user.click(await screen.findByRole('button', { name: /Summarise and extract actions/ }));
    expect(await screen.findByText('Feature not configured')).toBeInTheDocument();
    expect(screen.getByText(/No AI provider is configured/)).toBeInTheDocument();
  });

  it('generates a reply draft with the chosen options, then sends only after confirmation', async () => {
    const created = { ...draft, _id: 'd7', body: 'Thanks Ann, confirming now.', tone: 'friendly', length: 'detailed' };
    const m = mockApi({ 'GET /ai/drafts': { items: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } }, 'POST /ai/emails/:id/reply': { draft: created }, 'POST /ai/drafts/:id/send': { draft: { ...created, status: 'sent' } } });
    const user = userEvent.setup();
    renderApp('/mail/e1');
    await screen.findByRole('heading', { name: 'Server outage' });
    await user.selectOptions(screen.getByLabelText('Tone'), 'friendly');
    await user.selectOptions(screen.getByLabelText('Length'), 'detailed');
    await user.type(screen.getByLabelText(/Anything the reply should say/), 'Confirm by 5pm');
    await user.click(screen.getByRole('button', { name: /Generate reply/ }));
    expect(await screen.findByDisplayValue('Thanks Ann, confirming now.')).toBeInTheDocument();
    expect(m.last('POST', '/ai/emails/e1/reply').body).toEqual({ tone: 'friendly', length: 'detailed', instructions: 'Confirm by 5pm' });
    expect(m.to('POST', '/ai/drafts/d7/send')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Send…' }));
    await user.click(await screen.findByRole('button', { name: 'Send now' }));
    await waitFor(() => expect(m.last('POST', '/ai/drafts/d7/send').body).toEqual({ confirm: true }));
  });

  it('manual replies also need confirmation and go to the Reply-To address', async () => {
    const m = mockApi({ 'GET /ai/drafts': { items: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } } });
    const user = userEvent.setup();
    renderApp('/mail/e1');
    await screen.findByRole('heading', { name: 'Server outage' });
    await user.click(screen.getByRole('button', { name: /Write my own/ }));
    await user.type(screen.getByLabelText('Your reply'), 'On it.');
    await user.click(screen.getByLabelText('Reply to all'));
    await user.click(screen.getByRole('button', { name: /Review and send/ }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Ann Lee <ann@x.com>');
    expect(m.to('POST', '/emails/e1/reply')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Send now' }));
    await waitFor(() => expect(m.last('POST', '/emails/e1/reply').body).toEqual({ body: 'On it.', replyAll: true, confirm: true }));
  });

  it('archiving updates through the API', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/mail/e1');
    await user.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(m.to('PATCH', '/emails/e1/archive')).toHaveLength(1));
  });

  it('missing emails get a clear message', async () => {
    mockApi({ 'GET /emails/:id': fail(404, 'Email not found') });
    renderApp('/mail/nope');
    expect(await screen.findByText('This email does not exist or was removed.')).toBeInTheDocument();
  });
});

describe('AI Assistant', () => {
  it('picks an email and runs summary, actions, explain and reply tools', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/assistant');
    await user.click(await screen.findByRole('option', { name: /Ann Lee/ }));
    await user.click(await screen.findByRole('button', { name: 'Summarise this email' }));
    expect(await screen.findByText('Production is down; a fix is needed today.')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Actions and deadlines/ }));
    expect(await screen.findByText('5pm today')).toBeInTheDocument();
    expect(screen.getByText('Can you confirm by 5pm?')).toBeInTheDocument();
    expect(m.to('POST', '/ai/emails/e1/summary')).toHaveLength(1); // result is shared, not fetched twice

    await user.click(screen.getByRole('tab', { name: /Explain/ }));
    await user.click(await screen.findByRole('button', { name: /Explain this email/ }));
    expect(await screen.findByText('This email asks you to confirm the outage status.')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Reply/ }));
    expect(await screen.findByRole('button', { name: /Generate reply|Generate another draft/ })).toBeInTheDocument();
  });
});
