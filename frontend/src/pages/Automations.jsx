import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, FlaskConical, Info, Pencil, Plus, Trash2, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { automationsApi } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/common/badges';
import { ConfirmDialog } from '@/components/common/dialogs';
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/states';
import { Pagination } from '@/components/common/Pagination';
import { RuleBuilder } from '@/components/automation/RuleBuilder';
import { TEMPLATES, blankRule, describeAction, describeCondition, describeTrigger, fromRule } from '@/components/automation/ruleModel';
import { useEmails, useRuleLogs, useRules } from '@/hooks/queries';
import { fadeUp, stagger } from '@/lib/motion';
import { formatDate, senderName, timeAgo, titleCase } from '@/lib/utils';

const errorText = (e) => (e.details?.length ? e.details.map((d) => `${d.path || 'rule'}: ${d.message}`).join(' · ') : e.message);

function RuleCard({ rule, onEdit, onDelete, onTest, onToggle, toggling }) {
  const joiner = rule.matchMode === 'any' ? ' or ' : ' and ';
  return (
    <motion.div variants={fadeUp} layout>
      <Card className={`p-5 transition-opacity ${rule.enabled ? '' : 'opacity-70'}`}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-display text-base font-semibold">{rule.name}</h3><Badge tone="blue">{describeTrigger(rule.trigger)}</Badge></div>
            {rule.description && <p className="mt-1 text-[13px] text-muted-foreground">{rule.description}</p>}
          </div>
          <Switch checked={rule.enabled} disabled={toggling} onCheckedChange={(v) => onToggle(rule, v)} aria-label={`${rule.enabled ? 'Disable' : 'Enable'} ${rule.name}`} />
        </div>
        <div className="mt-4 space-y-1.5 text-sm">
          <p><span className="font-medium text-primary">If</span> <span className="text-foreground/90">{rule.conditions.map(describeCondition).join(joiner)}</span></p>
          <p><span className="font-medium text-violet">Then</span> <span className="text-foreground/90">{rule.actions.map((a) => describeAction(a).toLowerCase()).join(', ')}</span></p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="mr-auto text-xs text-muted-foreground">{rule.runCount} {rule.runCount === 1 ? 'run' : 'runs'}{rule.lastRunAt ? ` · last ${timeAgo(rule.lastRunAt)}` : ''}</span>
          <Button size="sm" variant="ghost" onClick={() => onTest(rule)}><FlaskConical />Test</Button>
          <Button size="sm" variant="ghost" onClick={() => onEdit(rule)}><Pencil />Edit</Button>
          <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => onDelete(rule)}><Trash2 />Delete</Button>
        </div>
      </Card>
    </motion.div>
  );
}

function TestDialog({ rule, onClose }) {
  const { data } = useEmails({ limit: 15, folder: 'all' }, { enabled: !!rule });
  const [emailId, setEmailId] = useState('');
  const test = useMutation({ mutationFn: () => automationsApi.test(rule._id, emailId) });
  return (
    <Dialog open={!!rule} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Test “{rule?.name}”</DialogTitle><DialogDescription>Pick one of your emails to see whether the rule would match. Nothing is executed.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <NativeSelect aria-label="Email to test" value={emailId} onChange={(e) => { setEmailId(e.target.value); test.reset(); }}>
            <option value="">Choose an email…</option>
            {data?.items.map((e) => <option key={e._id} value={e._id}>{`${senderName(e.from)}: ${e.subject}`.slice(0, 80)}</option>)}
          </NativeSelect>
          <Button disabled={!emailId} loading={test.isPending} onClick={() => test.mutate()}>Run test</Button>
          {test.isError && <p role="alert" className="text-sm text-destructive">{test.error.message}</p>}
          {test.data && (
            <div className="space-y-2 rounded-lg border border-border bg-background/40 p-4" aria-live="polite">
              <p className="font-medium">{test.data.matches ? 'This email matches. The rule would run.' : 'This email does not match.'}</p>
              <ul className="space-y-1 text-sm">{test.data.conditions.map((c, i) => <li key={i} className="flex items-center gap-2"><span className={`size-2 rounded-full ${c.matched ? 'bg-success' : 'bg-destructive'}`} />{describeCondition(c)}<span className="text-xs text-muted-foreground">{c.matched ? 'matched' : 'not matched'}</span></li>)}</ul>
              {rule?.trigger !== 'email_received' || test.data.conditions.some((c) => ['category', 'priority', 'urgency', 'sentiment'].includes(c.field)) ? <p className="text-xs text-muted-foreground">Conditions on category, priority, urgency or sentiment only match once the email has been classified.</p> : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function History() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(null);
  const { data, isLoading, isError, error, refetch } = useRuleLogs({ page, limit: 15, status: status || undefined });
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <p className="text-sm text-muted-foreground">Every rule execution with the result of each action.</p>
        <NativeSelect aria-label="Filter by result" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-36"><option value="">All results</option><option value="success">Success</option><option value="partial">Partial</option><option value="failed">Failed</option></NativeSelect>
      </div>
      {isLoading ? <ListSkeleton rows={6} /> : isError ? <ErrorState error={error} onRetry={refetch} />
        : data.items.length === 0 ? <EmptyState icon={Workflow} title="No executions yet" description="When a rule matches an email it appears here." />
        : (
          <ul className="divide-y divide-border">
            {data.items.map((l) => (
              <li key={l._id}>
                <button className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/40" onClick={() => setOpen(open === l._id ? null : l._id)} aria-expanded={open === l._id}>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{l.ruleName}</p><p className="truncate text-xs text-muted-foreground">{l.email?.subject || 'Email removed'} · {timeAgo(l.createdAt)}</p></div>
                  <StatusBadge status={l.status} />
                  <ChevronDown className={`size-4 text-muted-foreground transition-transform ${open === l._id ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {open === l._id && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="space-y-2 bg-background/30 px-4 py-3 text-sm">
                        <p className="text-xs text-muted-foreground">{formatDate(l.createdAt, true)} · {titleCase(l.trigger)}{l.durationMs != null && ` · ${l.durationMs} ms`}</p>
                        {l.actions.map((a, i) => <p key={i} className="flex flex-wrap items-center gap-2"><StatusBadge status={a.status} /><span className="font-medium">{titleCase(a.type)}</span><span className="text-muted-foreground">{a.detail || a.error}</span></p>)}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            ))}
          </ul>
        )}
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </Card>
  );
}

export default function Automations() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useRules();
  const [editor, setEditor] = useState(null); // { rule?: saved rule, values }
  const [formError, setFormError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [testing, setTesting] = useState(null);
  const done = () => ['automations', 'automation-logs'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const save = useMutation({
    mutationFn: (payload) => (editor.rule ? automationsApi.update(editor.rule._id, payload) : automationsApi.create(payload)),
    onSuccess: () => { toast.success(editor.rule ? 'Automation updated' : 'Automation created'); setEditor(null); done(); },
    onError: (e) => setFormError(errorText(e)),
  });
  const toggle = useMutation({ mutationFn: ({ rule, enabled }) => automationsApi.toggle(rule._id, enabled), onSuccess: (_r, { enabled }) => { toast.success(enabled ? 'Automation enabled' : 'Automation paused'); done(); }, onError: (e) => toast.error(e.message) });
  const remove = useMutation({ mutationFn: (rule) => automationsApi.remove(rule._id), onSuccess: () => { setDeleting(null); toast.success('Automation deleted'); done(); }, onError: (e) => { setDeleting(null); toast.error(e.message); } });

  const openEditor = (rule, values) => { setFormError(''); setEditor({ rule, values: values || (rule ? fromRule(rule) : blankRule()) }); };
  const rules = data?.rules || [];

  return (
    <>
      <PageHeader title="Automations" description="Rules that classify, flag, label, remind and draft while you are away." actions={<Button onClick={() => openEditor()}><Plus />New automation</Button>} />
      <p className="mb-5 flex items-start gap-2 rounded-lg border border-border bg-secondary/40 px-4 py-3 text-[13px] text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0 text-cyan" />Automations never send email by themselves. Drafts they write wait in AI Drafts until you review and confirm.</p>

      <Tabs defaultValue="rules">
        <TabsList><TabsTrigger value="rules">Rules{rules.length ? ` (${rules.length})` : ''}</TabsTrigger><TabsTrigger value="history">Execution history</TabsTrigger></TabsList>
        <TabsContent value="rules">
          {isLoading ? <div className="grid gap-4 md:grid-cols-2"><div className="skeleton h-44 rounded-lg" /><div className="skeleton h-44 rounded-lg" /></div>
            : isError ? <ErrorState error={error} onRetry={refetch} />
            : rules.length === 0 ? (
              <Card>
                <EmptyState icon={Workflow} title="No automations yet" description="Start from an example, or build your own." />
                <div className="grid gap-3 px-5 pb-6 md:grid-cols-3">
                  {TEMPLATES.map((t) => <button key={t.id} onClick={() => openEditor(null, t.rule)} className="rounded-lg border border-border bg-background/40 p-4 text-left text-sm transition-colors hover:border-primary/40 hover:bg-accent/40"><span className="font-medium">{t.title}</span></button>)}
                </div>
              </Card>
            ) : (
              <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="grid gap-4 md:grid-cols-2">
                {rules.map((r) => <RuleCard key={r._id} rule={r} onEdit={(x) => openEditor(x)} onDelete={setDeleting} onTest={setTesting} onToggle={(rule, enabled) => toggle.mutate({ rule, enabled })} toggling={toggle.isPending} />)}
              </motion.div>
            )}
        </TabsContent>
        <TabsContent value="history"><History /></TabsContent>
      </Tabs>

      <Dialog open={!!editor} onOpenChange={(o) => !o && setEditor(null)}>
        <DialogContent size="xl">
          {editor && (
            <>
              <DialogHeader><DialogTitle>{editor.rule ? 'Edit automation' : 'New automation'}</DialogTitle><DialogDescription>Describe when it runs, which emails it applies to, and what it does.</DialogDescription></DialogHeader>
              <RuleBuilder key={editor.rule?._id || 'new'} initial={editor.values} submitting={save.isPending} serverError={formError} onSubmit={(p) => { setFormError(''); save.mutate(p); }} onCancel={() => setEditor(null)} />
            </>
          )}
        </DialogContent>
      </Dialog>
      <TestDialog rule={testing} onClose={() => setTesting(null)} />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete “${deleting?.name}”?`} description="The rule and its execution history are removed. Emails it already processed are not changed." confirmLabel="Delete automation" destructive loading={remove.isPending} onConfirm={() => remove.mutate(deleting)} />
    </>
  );
}
