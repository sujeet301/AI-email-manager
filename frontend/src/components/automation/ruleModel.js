import { CATEGORIES, SENTIMENT, TONES, URGENCY } from '@/lib/constants';

export const TRIGGERS = [
  { value: 'email_received', label: 'An email arrives', hint: 'Runs right after sync, before the AI has looked at it. Category, priority and urgency are not known yet.' },
  { value: 'email_classified', label: 'An email has been classified', hint: 'Runs once the AI has set category, priority and urgency.' },
  { value: 'unanswered', label: 'An important email stays unanswered', hint: 'Runs when a reply-worthy email is still unanswered after the wait time set in Settings.' },
];
export const FIELDS = [
  { value: 'category', label: 'Category', kind: 'enum', options: CATEGORIES },
  { value: 'priority', label: 'Priority (0-100)', kind: 'number' },
  { value: 'urgency', label: 'Urgency', kind: 'enum', options: URGENCY },
  { value: 'sentiment', label: 'Sentiment', kind: 'enum', options: SENTIMENT },
  { value: 'sender', label: 'Sender address', kind: 'text' },
  { value: 'senderDomain', label: 'Sender domain', kind: 'text' },
  { value: 'subject', label: 'Subject', kind: 'text' },
];
export const OPERATORS_BY_KIND = { enum: ['equals', 'in'], number: ['equals', 'gte', 'lte'], text: ['equals', 'contains', 'startsWith', 'endsWith', 'in'] };
export const OPERATOR_LABEL = { equals: 'is', contains: 'contains', startsWith: 'starts with', endsWith: 'ends with', in: 'is one of', gte: 'is at least', lte: 'is at most' };
export const ACTIONS = [
  { value: 'flag_important', label: 'Mark as important' },
  { value: 'flag_urgent', label: 'Mark as urgent' },
  { value: 'set_category', label: 'Set category' },
  { value: 'mark_read', label: 'Mark as read' },
  { value: 'archive', label: 'Archive' },
  { value: 'generate_draft', label: 'Write a reply draft (never sent)' },
  { value: 'create_reminder', label: 'Create a reminder' },
  { value: 'notify', label: 'Notify me' },
];

export const fieldMeta = (f) => FIELDS.find((x) => x.value === f) || FIELDS[0];
export const kindOf = (f) => fieldMeta(f).kind;
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null && !Number.isNaN(v)));

export const blankRule = () => ({
  name: '', description: '', trigger: 'email_classified', matchMode: 'all',
  conditions: [{ field: 'category', operator: 'equals', value: 'Urgent' }], actions: [{ type: 'flag_important' }],
});

// Starting points that mirror the examples in the product brief.
export const TEMPLATES = [
  { id: 'urgent', title: 'Urgent mail: mark important and notify', rule: { ...blankRule(), name: 'Urgent mail alert', trigger: 'email_classified', conditions: [{ field: 'category', operator: 'equals', value: 'Urgent' }], actions: [{ type: 'flag_important' }, { type: 'notify', message: 'An urgent email arrived' }] } },
  { id: 'sender', title: 'Specific sender: apply a category', rule: { ...blankRule(), name: 'Sender to Work', trigger: 'email_received', conditions: [{ field: 'sender', operator: 'equals', value: '' }], actions: [{ type: 'set_category', category: 'Work' }] } },
  { id: 'unanswered', title: 'Unanswered: remind me', rule: { ...blankRule(), name: 'Unanswered reminder', trigger: 'unanswered', conditions: [{ field: 'priority', operator: 'gte', value: '40' }], actions: [{ type: 'create_reminder', dueInHours: 24 }, { type: 'notify', message: 'This email is still waiting for your reply' }] } },
];

// form values -> API payload
export function toPayload(v) {
  const conditions = v.conditions.map((c) => {
    const kind = kindOf(c.field);
    let value;
    if (c.operator === 'in') {
      value = String(c.value).split(',').map((s) => s.trim()).filter(Boolean);
      if (kind === 'number') value = value.map(Number);
    } else value = kind === 'number' ? Number(c.value) : String(c.value).trim();
    return { field: c.field, operator: c.operator, value };
  });
  const actions = v.actions.map((a) => {
    switch (a.type) {
      case 'set_category': return { type: a.type, params: { category: a.category } };
      case 'generate_draft': return { type: a.type, params: compact({ tone: a.tone, length: a.length }) };
      case 'create_reminder': return { type: a.type, params: compact({ dueInHours: Number(a.dueInHours) || 24, title: a.title?.trim() }) };
      case 'notify': return { type: a.type, params: compact({ message: a.message?.trim() }) };
      default: return { type: a.type, params: {} };
    }
  });
  return { name: v.name.trim(), ...(v.description?.trim() && { description: v.description.trim() }), trigger: v.trigger, matchMode: v.matchMode, conditions, actions };
}

// saved rule -> form values
export function fromRule(rule) {
  return {
    name: rule.name, description: rule.description || '', trigger: rule.trigger, matchMode: rule.matchMode || 'all',
    conditions: rule.conditions.map((c) => ({ field: c.field, operator: c.operator, value: Array.isArray(c.value) ? c.value.join(', ') : String(c.value) })),
    actions: rule.actions.map((a) => ({ type: a.type, category: a.params?.category || '', tone: a.params?.tone || '', length: a.params?.length || '', dueInHours: a.params?.dueInHours ?? 24, title: a.params?.title || '', message: a.params?.message || '' })),
  };
}

const valueText = (v) => (Array.isArray(v) ? v.join(' or ') : String(v));
export const describeCondition = (c) => `${fieldMeta(c.field).label.replace(/ \(.*\)/, '').toLowerCase()} ${OPERATOR_LABEL[c.operator]} ${valueText(c.value) || '…'}`;
export function describeAction(a) {
  const base = ACTIONS.find((x) => x.value === a.type)?.label.replace(/ \(.*\)/, '') || a.type;
  const p = a.params || a;
  if (a.type === 'set_category') return `${base} to ${p.category || '…'}`;
  if (a.type === 'create_reminder') return `${base} in ${p.dueInHours ?? 24} h`;
  return base;
}
export const describeTrigger = (t) => TRIGGERS.find((x) => x.value === t)?.label || t;
export const TONE_OPTIONS = TONES;
