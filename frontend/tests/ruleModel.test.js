import { describe, expect, it } from 'vitest';
import { TEMPLATES, blankRule, describeAction, describeCondition, fromRule, toPayload } from '@/components/automation/ruleModel';
import { rule } from './fixtures';

describe('rule model', () => {
  it('builds the payload the backend validates (types, lists, params)', () => {
    const p = toPayload({
      name: '  VIP  ', description: '', trigger: 'email_received', matchMode: 'any',
      conditions: [{ field: 'priority', operator: 'gte', value: '60' }, { field: 'sender', operator: 'in', value: 'a@x.com, b@x.com ,' }, { field: 'subject', operator: 'contains', value: ' invoice ' }],
      actions: [{ type: 'set_category', category: 'Work' }, { type: 'create_reminder', dueInHours: '6', title: ' Call back ' }, { type: 'generate_draft', tone: '', length: 'detailed' }, { type: 'notify', message: '' }, { type: 'archive' }],
    });
    expect(p).toEqual({
      name: 'VIP', trigger: 'email_received', matchMode: 'any',
      conditions: [{ field: 'priority', operator: 'gte', value: 60 }, { field: 'sender', operator: 'in', value: ['a@x.com', 'b@x.com'] }, { field: 'subject', operator: 'contains', value: 'invoice' }],
      actions: [{ type: 'set_category', params: { category: 'Work' } }, { type: 'create_reminder', params: { dueInHours: 6, title: 'Call back' } }, { type: 'generate_draft', params: { length: 'detailed' } }, { type: 'notify', params: {} }, { type: 'archive', params: {} }],
    });
  });
  it('converts numeric "in" lists to numbers', () => {
    expect(toPayload({ ...blankRule(), name: 'x', conditions: [{ field: 'priority', operator: 'in', value: '10, 20' }] }).conditions[0].value).toEqual([10, 20]);
  });
  it('round-trips a saved rule through the form', () => {
    const again = toPayload(fromRule(rule));
    expect(again).toMatchObject({ name: 'Urgent alert', description: 'Flag and notify', trigger: 'email_classified', conditions: rule.conditions, actions: rule.actions });
  });
  it('never offers an action that sends email', () => {
    const types = TEMPLATES.flatMap((t) => t.rule.actions.map((a) => a.type));
    expect(types.some((t) => /send/.test(t))).toBe(false);
  });
  it('describes conditions and actions in plain words', () => {
    expect(describeCondition({ field: 'senderDomain', operator: 'in', value: ['a.com', 'b.com'] })).toBe('sender domain is one of a.com or b.com');
    expect(describeAction({ type: 'set_category', params: { category: 'Work' } })).toBe('Set category to Work');
    expect(describeAction({ type: 'create_reminder', params: { dueInHours: 2 } })).toBe('Create a reminder in 2 h');
    expect(describeAction({ type: 'generate_draft' })).toBe('Write a reply draft');
  });
});
