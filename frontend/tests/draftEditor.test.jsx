import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DraftEditor } from '@/components/email/DraftEditor';
import { draft } from './fixtures';
import { fail, mockApi, renderUi, resetAuth } from './helpers';

beforeEach(resetAuth);
const open = async () => { const user = userEvent.setup(); renderUi(<DraftEditor draft={draft} to="Ann Lee <ann@x.com>" />); await screen.findByLabelText('Reply text'); return user; };

describe('DraftEditor sending', () => {
  it('shows exactly what will be sent and sends nothing until confirmed', async () => {
    const m = mockApi();
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Send…' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Send this email?');
    expect(dialog).toHaveTextContent('Ann Lee <ann@x.com>');
    expect(dialog).toHaveTextContent('Re: Server outage');
    expect(dialog).toHaveTextContent('Hi Ann, thanks for flagging');
    expect(m.to('POST', '/ai/drafts/d1/send')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Send now' }));
    await waitFor(() => expect(m.to('POST', '/ai/drafts/d1/send')).toHaveLength(1));
    expect(m.last('POST', '/ai/drafts/d1/send').body).toEqual({ confirm: true });
  });

  it('cancelling the confirmation sends nothing', async () => {
    const m = mockApi();
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Send…' }));
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(m.to('POST', '/ai/drafts/d1/send')).toHaveLength(0);
  });

  it('saves edits first so the sent text is the edited text', async () => {
    const m = mockApi();
    const user = await open();
    const box = screen.getByLabelText('Reply text');
    await user.clear(box);
    await user.type(box, 'Edited reply');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send…' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Edited reply');
    await user.click(screen.getByRole('button', { name: 'Send now' }));
    await waitFor(() => expect(m.to('POST', '/ai/drafts/d1/send')).toHaveLength(1));
    const order = m.calls.filter((c) => c.url.startsWith('/ai/drafts/d1')).map((c) => `${c.method} ${c.url}`);
    expect(order).toEqual(['PATCH /ai/drafts/d1', 'POST /ai/drafts/d1/send']);
    expect(m.last('PATCH', '/ai/drafts/d1').body).toEqual({ body: 'Edited reply' });
  });

  it('keeps the draft editable and explains when sending fails', async () => {
    mockApi({ 'POST /ai/drafts/:id/send': fail(409, 'Gmail access was revoked; please reconnect your account') });
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Send…' }));
    await user.click(await screen.findByRole('button', { name: 'Send now' }));
    expect(await screen.findByText(/Gmail access was revoked/)).toBeInTheDocument();
    expect(screen.getByLabelText('Reply text')).not.toHaveAttribute('readonly');
  });

  it('regenerate replaces the text with the new AI version', async () => {
    const m = mockApi();
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Regenerate' }));
    await waitFor(() => expect(screen.getByLabelText('Reply text')).toHaveValue('Regenerated reply'));
    expect(m.last('POST', '/ai/drafts/d1/regenerate').body).toEqual({ tone: 'professional', length: 'short' });
  });

  it('a sent draft is read-only and cannot be sent again', async () => {
    mockApi();
    renderUi(<DraftEditor draft={{ ...draft, status: 'sent' }} to="x" />);
    expect(await screen.findByLabelText('Reply text')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Send…' })).not.toBeInTheDocument();
  });
});
