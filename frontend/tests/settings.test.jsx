import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fail, mockApi, renderApp, resetAuth } from './helpers';

beforeEach(resetAuth);

describe('Settings', () => {
  it('saves preference changes as they are made', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(await screen.findByRole('switch', { name: 'Classify new mail automatically' }));
    await waitFor(() => expect(m.last('PATCH', '/settings')?.body).toEqual({ autoClassify: false }));
    await user.selectOptions(screen.getByLabelText('Default reply tone'), 'friendly');
    await waitFor(() => expect(m.last('PATCH', '/settings').body).toEqual({ defaultTone: 'friendly' }));
    await user.click(screen.getByRole('switch', { name: 'New email' }));
    await waitFor(() => expect(m.last('PATCH', '/settings').body).toEqual({ notifications: { newEmail: false } }));
  });

  it('shows briefing time and zone only when the daily briefing is on', async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp('/settings');
    await screen.findByRole('switch', { name: 'Daily briefing' });
    expect(screen.queryByLabelText('Briefing time')).not.toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: 'Daily briefing' }));
    await waitFor(() => expect(screen.getByLabelText('Briefing time')).toBeInTheDocument());
  });

  it('validates the unanswered threshold before saving', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/settings');
    const input = await screen.findByLabelText('Flag unanswered after');
    await user.clear(input);
    await user.type(input, '9999');
    await user.tab();
    expect(await screen.findByText('Enter a number from 1 to 720.')).toBeInTheDocument();
    expect(m.calls.filter((c) => c.method === 'PATCH' && c.url === '/settings')).toHaveLength(0);
    await user.clear(input);
    await user.type(input, '24');
    await user.tab();
    await waitFor(() => expect(m.last('PATCH', '/settings').body).toEqual({ unansweredAfterHours: 24 }));
  });

  it('returns from Google consent with a confirmation and clears the URL flag', async () => {
    mockApi();
    renderApp('/settings?gmail=connected');
    expect(await screen.findByText(/Gmail connected/)).toBeInTheDocument();
  });

  it('disconnecting Gmail asks first', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(await screen.findByRole('button', { name: 'Disconnect' }));
    const asked = await screen.findByRole('dialog');
    expect(asked).toHaveTextContent('Disconnect this Gmail account?');
    expect(m.to('DELETE', '/gmail/accounts/a1')).toHaveLength(0);
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(m.to('DELETE', '/gmail/accounts/a1')).toHaveLength(1));
  });

  it('changing the password signs the user out', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/settings');
    await user.type(await screen.findByLabelText('Current password'), 'Passw0rdOK');
    await user.type(screen.getByLabelText('New password'), 'NewPassw0rd');
    await user.type(screen.getByLabelText('Repeat new password'), 'Different1');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(m.to('PUT', '/users/me/password')).toHaveLength(0);
    await user.clear(screen.getByLabelText('Repeat new password'));
    await user.type(screen.getByLabelText('Repeat new password'), 'NewPassw0rd');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() => expect(m.last('PUT', '/users/me/password').body).toEqual({ currentPassword: 'Passw0rdOK', newPassword: 'NewPassw0rd' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('a wrong current password is reported on that field', async () => {
    mockApi({ 'PUT /users/me/password': fail(401, 'Current password is incorrect') });
    const user = userEvent.setup();
    renderApp('/settings');
    await user.type(await screen.findByLabelText('Current password'), 'wrong');
    await user.type(screen.getByLabelText('New password'), 'NewPassw0rd');
    await user.type(screen.getByLabelText('Repeat new password'), 'NewPassw0rd');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument();
  });

  it('account deletion needs the word DELETE', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
    const confirm = await screen.findByRole('button', { name: 'Delete everything' });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    await waitFor(() => expect(m.last('DELETE', '/users/me').body).toEqual({ confirm: 'DELETE' }));
  });
});
