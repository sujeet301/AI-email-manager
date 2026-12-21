import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fail, mockApi, renderApp, resetAuth } from './helpers';

beforeEach(resetAuth);

describe('Automations', () => {
  it('lists rules in plain language with run stats', async () => {
    mockApi();
    renderApp('/automations');
    expect(await screen.findByText('Urgent alert')).toBeInTheDocument();
    expect(screen.getByText('category is Urgent')).toBeInTheDocument();
    expect(screen.getByText('mark as important, notify me')).toBeInTheDocument();
    expect(screen.getByText(/3 runs/)).toBeInTheDocument();
    expect(screen.getByText(/never send email by themselves/i)).toBeInTheDocument();
  });

  it('enables and disables a rule', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/automations');
    await user.click(await screen.findByRole('switch', { name: 'Disable Urgent alert' }));
    await waitFor(() => expect(m.last('PATCH', '/automations/r1/toggle').body).toEqual({ enabled: false }));
  });

  it('asks before deleting a rule', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/automations');
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Delete “Urgent alert”?');
    expect(m.to('DELETE', '/automations/r1')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Delete automation' }));
    await waitFor(() => expect(m.to('DELETE', '/automations/r1')).toHaveLength(1));
  });

  it('starts from an example template and saves it', async () => {
    const m = mockApi({ 'GET /automations': { rules: [] } });
    const user = userEvent.setup();
    renderApp('/automations');
    await user.click(await screen.findByRole('button', { name: 'Urgent mail: mark important and notify' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Urgent mail alert');
    await user.click(within(dialog).getByRole('button', { name: 'Save automation' }));
    await waitFor(() => expect(m.to('POST', '/automations')).toHaveLength(1));
    expect(m.last('POST', '/automations').body).toMatchObject({
      name: 'Urgent mail alert', trigger: 'email_classified',
      conditions: [{ field: 'category', operator: 'equals', value: 'Urgent' }],
      actions: [{ type: 'flag_important', params: {} }, { type: 'notify', params: { message: 'An urgent email arrived' } }],
    });
  });

  it('edits an existing rule with its values prefilled', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/automations');
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText('Name');
    expect(name).toHaveValue('Urgent alert');
    await user.clear(name);
    await user.type(name, 'Renamed');
    await user.click(within(dialog).getByRole('button', { name: 'Save automation' }));
    await waitFor(() => expect(m.last('PATCH', '/automations/r1').body).toMatchObject({ name: 'Renamed' }));
  });

  it('shows backend validation errors inside the editor', async () => {
    mockApi({ 'GET /automations': { rules: [] }, 'POST /automations': fail(400, 'Validation failed', [{ path: 'conditions.0.value', message: 'Allowed category values: Important' }]) });
    const user = userEvent.setup();
    renderApp('/automations');
    await user.click(await screen.findByRole('button', { name: 'Urgent mail: mark important and notify' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Save automation' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('conditions.0.value: Allowed category values: Important');
  });

  it('tests a rule against one email without running it', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/automations');
    await user.click(await screen.findByRole('button', { name: 'Test' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /Ann Lee: Server outage/ })).toBeInTheDocument());
    await user.selectOptions(within(dialog).getByLabelText('Email to test'), 'e1');
    await user.click(within(dialog).getByRole('button', { name: 'Run test' }));
    expect(await within(dialog).findByText('This email matches. The rule would run.')).toBeInTheDocument();
    expect(m.last('POST', '/automations/r1/test').body).toEqual({ emailId: 'e1' });
  });

  it('shows execution history with per-action results', async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp('/automations');
    await user.click(await screen.findByRole('tab', { name: 'Execution history' }));
    await user.click(await screen.findByRole('button', { name: /Urgent alert/ }));
    expect(await screen.findByText('flagged important')).toBeInTheDocument();
    expect(screen.getByText('notification sent')).toBeInTheDocument();
  });
});
