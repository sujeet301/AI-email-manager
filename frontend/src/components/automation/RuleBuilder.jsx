import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useFieldArray, useForm } from 'react-hook-form';
import { Info, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Field } from '@/components/common/Field';
import { ACTIONS, FIELDS, OPERATORS_BY_KIND, OPERATOR_LABEL, TONE_OPTIONS, TRIGGERS, fieldMeta, kindOf, toPayload } from './ruleModel';
import { describeAction, describeCondition, describeTrigger } from './ruleModel';
import { CATEGORIES } from '@/lib/constants';
import { cn, titleCase } from '@/lib/utils';

const row = { initial: { opacity: 0, height: 0 }, animate: { opacity: 1, height: 'auto' }, exit: { opacity: 0, height: 0 }, transition: { duration: 0.18 } };

function Step({ title, children, last }) {
  return (
    <div className="relative pl-8">
      <span className="absolute left-0 top-1 grid size-5 place-items-center rounded-full border border-primary/50 bg-primary/10"><span className="size-1.5 rounded-full bg-primary" /></span>
      {!last && <span className="signal absolute bottom-[-1.25rem] left-[9.5px] top-7 w-px opacity-40" aria-hidden />}
      <h3 className="mb-3 font-display text-[15px] font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function ConditionRow({ index, form, onRemove, canRemove }) {
  const { register, setValue, watch, formState: { errors } } = form;
  const field = watch(`conditions.${index}.field`);
  const operator = watch(`conditions.${index}.operator`);
  const kind = kindOf(field);
  const meta = fieldMeta(field);
  const err = errors.conditions?.[index]?.value;
  const name = (k) => `conditions.${index}.${k}`;
  return (
    <motion.div {...row} className="overflow-hidden">
      <div className="grid gap-2 pb-3 sm:grid-cols-[1fr_9rem_1.2fr_auto]">
        <NativeSelect aria-label="Condition field" {...register(name('field'), { onChange: (e) => { const k = kindOf(e.target.value); setValue(name('operator'), 'equals'); setValue(name('value'), k === 'enum' ? fieldMeta(e.target.value).options[0] : ''); } })}>
          {FIELDS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Condition operator" {...register(name('operator'), { onChange: () => setValue(name('value'), '') })}>
          {OPERATORS_BY_KIND[kind].map((o) => <option key={o} value={o}>{OPERATOR_LABEL[o]}</option>)}
        </NativeSelect>
        <div>
          {kind === 'enum' && operator === 'equals'
            ? <NativeSelect aria-label="Condition value" {...register(name('value'), { required: 'Pick a value' })}>{meta.options.map((o) => <option key={o} value={o}>{titleCase(o)}</option>)}</NativeSelect>
            : <Input aria-label="Condition value" inputMode={kind === 'number' ? 'numeric' : undefined} placeholder={operator === 'in' ? 'a, b, c' : kind === 'number' ? '0 to 100' : kind === 'enum' ? meta.options.join(', ') : 'Value'}
                {...register(name('value'), {
                  required: 'Enter a value',
                  validate: (v) => {
                    const parts = operator === 'in' ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : [String(v).trim()];
                    if (!parts.length || parts.some((p) => !p)) return 'Enter a value';
                    if (kind === 'number' && parts.some((p) => Number.isNaN(Number(p)) || Number(p) < 0 || Number(p) > 100)) return 'Use numbers from 0 to 100';
                    if (kind === 'enum') { const ok = meta.options.map((o) => o.toLowerCase()); if (parts.some((p) => !ok.includes(p.toLowerCase()))) return `Allowed: ${meta.options.join(', ')}`; }
                    return true;
                  },
                })} />}
          {err && <p role="alert" className="mt-1 text-xs text-destructive">{err.message}</p>}
        </div>
        <Button type="button" variant="ghost" size="icon" disabled={!canRemove} onClick={onRemove} aria-label="Remove condition"><Trash2 /></Button>
      </div>
    </motion.div>
  );
}

function ActionRow({ index, form, onRemove, canRemove }) {
  const { register, watch, formState: { errors } } = form;
  const type = watch(`actions.${index}.type`);
  const name = (k) => `actions.${index}.${k}`;
  const err = errors.actions?.[index];
  return (
    <motion.div {...row} className="overflow-hidden">
      <div className="grid gap-2 pb-3 sm:grid-cols-[1.2fr_1.5fr_auto]">
        <NativeSelect aria-label="Action" {...register(name('type'))}>{ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</NativeSelect>
        <div>
          {type === 'set_category' && <NativeSelect aria-label="Category" {...register(name('category'), { required: 'Pick a category' })}><option value="">Choose category</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</NativeSelect>}
          {type === 'generate_draft' && <div className="grid grid-cols-2 gap-2"><NativeSelect aria-label="Tone" {...register(name('tone'))}><option value="">Default tone</option>{TONE_OPTIONS.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</NativeSelect><NativeSelect aria-label="Length" {...register(name('length'))}><option value="">Short</option><option value="detailed">Detailed</option></NativeSelect></div>}
          {type === 'create_reminder' && <div className="grid grid-cols-[7rem_1fr] gap-2"><Input type="number" min={1} max={720} aria-label="Remind in hours" placeholder="Hours" {...register(name('dueInHours'), { required: 'Hours needed', min: { value: 1, message: '1 to 720' }, max: { value: 720, message: '1 to 720' } })} /><Input aria-label="Reminder title" placeholder="Title (optional)" maxLength={200} {...register(name('title'))} /></div>}
          {type === 'notify' && <Input aria-label="Notification message" placeholder="Message (optional)" maxLength={200} {...register(name('message'))} />}
          {err?.category && <p role="alert" className="mt-1 text-xs text-destructive">{err.category.message}</p>}
          {err?.dueInHours && <p role="alert" className="mt-1 text-xs text-destructive">{err.dueInHours.message}</p>}
        </div>
        <Button type="button" variant="ghost" size="icon" disabled={!canRemove} onClick={onRemove} aria-label="Remove action"><Trash2 /></Button>
      </div>
    </motion.div>
  );
}

export function RuleBuilder({ initial, onSubmit, submitting, serverError, onCancel, submitLabel = 'Save automation' }) {
  const form = useForm({ defaultValues: initial });
  const { register, control, handleSubmit, watch, formState: { errors } } = form;
  const conditions = useFieldArray({ control, name: 'conditions' });
  const actions = useFieldArray({ control, name: 'actions' });
  const [mode] = useState(initial.matchMode);
  void mode;
  const values = watch();
  const trigger = TRIGGERS.find((t) => t.value === values.trigger);
  const joiner = values.matchMode === 'any' ? ' or ' : ' and ';
  const preview = `When ${describeTrigger(values.trigger).toLowerCase()}, if ${values.conditions.map(describeCondition).join(joiner)}, then ${values.actions.map((a) => describeAction(a).toLowerCase()).join(', ')}.`;

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(toPayload(v)))} noValidate className="space-y-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="rule-name" error={errors.name}><Input id="rule-name" maxLength={100} {...register('name', { required: 'Give the automation a name', validate: (v) => !!v.trim() || 'Give the automation a name' })} /></Field>
        <Field label="Description (optional)" htmlFor="rule-desc"><Input id="rule-desc" maxLength={300} {...register('description')} /></Field>
      </div>

      <div className="space-y-7">
        <Step title="When">
          <NativeSelect aria-label="Trigger" {...register('trigger')}>{TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</NativeSelect>
          <p className="mt-2 text-xs text-muted-foreground">{trigger?.hint}</p>
        </Step>

        <Step title="If">
          <div className="mb-3 inline-flex rounded-lg border border-border bg-secondary/60 p-0.5 text-[13px]" role="radiogroup" aria-label="Match mode">
            {[['all', 'All of these match'], ['any', 'Any of these matches']].map(([v, l]) => (
              <label key={v} className={cn('cursor-pointer rounded-md px-3 py-1 transition-colors', values.matchMode === v ? 'bg-background shadow-sm' : 'text-muted-foreground')}>
                <input type="radio" value={v} className="sr-only" {...register('matchMode')} />{l}
              </label>
            ))}
          </div>
          <AnimatePresence initial={false}>
            {conditions.fields.map((f, i) => <ConditionRow key={f.id} index={i} form={form} canRemove={conditions.fields.length > 1} onRemove={() => conditions.remove(i)} />)}
          </AnimatePresence>
          <Button type="button" variant="ghost" size="sm" disabled={conditions.fields.length >= 10} onClick={() => conditions.append({ field: 'sender', operator: 'contains', value: '' })}><Plus />Add condition</Button>
        </Step>

        <Step title="Then" last>
          <AnimatePresence initial={false}>
            {actions.fields.map((f, i) => <ActionRow key={f.id} index={i} form={form} canRemove={actions.fields.length > 1} onRemove={() => actions.remove(i)} />)}
          </AnimatePresence>
          <Button type="button" variant="ghost" size="sm" disabled={actions.fields.length >= 8} onClick={() => actions.append({ type: 'notify', message: '' })}><Plus />Add action</Button>
          <p className="mt-3 flex gap-2 rounded-lg border border-border bg-background/40 p-3 text-xs text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0 text-cyan" />Automations never send email on their own. “Write a reply draft” saves a draft in AI Drafts, and you confirm each send yourself.</p>
        </Step>
      </div>

      <p className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm leading-relaxed" aria-live="polite">{preview}</p>
      {serverError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p>}
      <div className="sticky -bottom-6 -mx-6 -mb-6 flex justify-end gap-2 border-t border-border bg-popover/95 px-6 py-4 backdrop-blur">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={submitting}>{submitLabel}</Button>
      </div>
    </form>
  );
}
