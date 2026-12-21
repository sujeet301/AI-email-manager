import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RuleBuilder } from '@/components/automation/RuleBuilder';
import { blankRule } from '@/components/automation/ruleModel';

const setup = (initial = blankRule()) => {
  const onSubmit = vi.fn();
  render(<RuleBuilder initial={initial} onSubmit={onSubmit} onCancel={() => {}} />);
  return { onSubmit, user: userEvent.setup() };
};

describe('RuleBuilder', () => {
  it('submits a valid default rule as an API payload', async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText('Name'), 'My rule');
    await user.click(screen.getByRole('button', { name: 'Save automation' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({
      name: 'My rule', trigger: 'email_classified', matchMode: 'all',
      conditions: [{ field: 'category', operator: 'equals', value: 'Urgent' }], actions: [{ type: 'flag_important', params: {} }],
    });
  });

  it('requires a name', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Save automation' }));
    expect(await screen.findByText('Give the automation a name')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('validates priority range, then accepts a corrected value as a number', async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText('Name'), 'Prio');
    await user.selectOptions(screen.getByLabelText('Condition field'), 'priority');
    expect(screen.getByLabelText('Condition operator')).toHaveDisplayValue('is');
    await user.type(screen.getByLabelText('Condition value'), '150');
    await user.click(screen.getByRole('button', { name: 'Save automation' }));
    expect(await screen.findByText('Use numbers from 0 to 100')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText('Condition operator'), 'gte');
    await user.type(screen.getByLabelText('Condition value'), '60');
    await user.click(screen.getByRole('button', { name: 'Save automation' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].conditions[0]).toEqual({ field: 'priority', operator: 'gte', value: 60 });
  });

  it('needs a category for "Set category" and sends it as a param', async () => {
    const { onSubmit, user } = setup();
    await user.type(screen.getByLabelText('Name'), 'Cat');
    await user.click(screen.getByRole('button', { name: 'Add action' }));
    const actionSelects = screen.getAllByLabelText('Action');
    await user.selectOptions(actionSelects[1], 'set_category');
    await user.click(screen.getByRole('button', { name: 'Save automation' }));
    expect(await screen.findByText('Pick a category')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Category'), 'Work');
    await user.click(screen.getByRole('button', { name: 'Save automation' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].actions[1]).toEqual({ type: 'set_category', params: { category: 'Work' } });
  });

  it('adds and removes conditions, but never removes the last one', async () => {
    const { user } = setup();
    expect(screen.getByRole('button', { name: 'Remove condition' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    expect(screen.getAllByLabelText('Condition field')).toHaveLength(2);
    await user.click(screen.getAllByRole('button', { name: 'Remove condition' })[0]);
    await waitFor(() => expect(screen.getAllByLabelText('Condition field')).toHaveLength(1));
  });

  it('says plainly that automations never send mail, and shows a live preview', () => {
    setup();
    expect(screen.getByText(/never send email on their own/i)).toBeInTheDocument();
    expect(screen.getByText(/When an email has been classified, if category is Urgent, then mark as important\./)).toBeInTheDocument();
  });
});
