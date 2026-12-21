import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { Bot, Flame, Inbox, Mail, MailQuestion, RefreshCw, Sparkles, Star, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi, analyticsApi, emailsApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader, EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { StatCard } from '@/components/common/StatCard';
import { GmailBanner } from '@/components/common/ConnectGmail';
import { AiLoader } from '@/components/common/AiLoader';
import { StatusBadge } from '@/components/common/badges';
import { CATEGORY_COLORS, COLORS, ChartCard, ChartTooltip, axisProps, useChartAnimation } from '@/components/common/charts';
import { EmailList } from '@/components/email/EmailList';
import { useAuth } from '@/context/AuthContext';
import { useDailySummary, useEmails, useOverview, useRuleLogs } from '@/hooks/queries';
import { stagger } from '@/lib/motion';
import { timeAgo, titleCase, weekday } from '@/lib/utils';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

// The one signature element: where your mail currently sits in the system, from synced to acted on.
function PipelineStrip({ totals, ai, loading, onClassify, classifying }) {
  const pct = totals?.totalEmails ? Math.round((totals.classified / totals.totalEmails) * 100) : 0;
  const stages = [
    { label: 'Synced', value: totals?.totalEmails, hint: 'emails in your workspace' },
    { label: 'Classified', value: totals?.classified, hint: `${pct}% of synced mail` },
    { label: 'Automated actions', value: ai?.automatedActions, hint: 'run by your rules' },
    { label: 'Drafts written', value: ai?.draftsGenerated, hint: `${ai?.draftsSent ?? 0} sent by you` },
  ];
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle>Mail pipeline</CardTitle>
        {totals?.unclassified > 0 && (
          <Button size="sm" variant="outline" loading={classifying} onClick={onClassify}><Sparkles />Classify {totals.unclassified} waiting</Button>
        )}
      </CardHeader>
      <CardContent>
        <div className="relative grid gap-5 sm:grid-cols-4">
          <div className="signal absolute left-0 right-0 top-[11px] hidden h-px animate-signal-flow opacity-50 sm:block" aria-hidden />
          {stages.map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08 }} className="relative">
              <span className="relative z-10 mb-3 block size-[9px] rounded-full bg-primary shadow-[0_0_0_4px_hsl(var(--background)),0_0_12px_hsl(var(--primary))]" aria-hidden />
              <p className="font-display text-2xl font-semibold tabular-nums">{loading ? '–' : (s.value ?? 0).toLocaleString()}</p>
              <p className="text-sm font-medium">{s.label}</p>
              <p className="text-xs text-muted-foreground">{s.hint}</p>
            </motion.div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function DailySummary() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useDailySummary();
  const gen = useMutation({ mutationFn: analyticsApi.generateDailySummary, onSuccess: () => qc.invalidateQueries({ queryKey: ['analytics', 'daily'] }), onError: (e) => toast.error(e.message) });
  const s = data?.summary;
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2"><Bot className="size-4 text-violet" />Daily briefing</CardTitle>
        <Button size="sm" variant="ghost" loading={gen.isPending} onClick={() => gen.mutate()}><RefreshCw />{s ? 'Refresh' : 'Generate'}</Button>
      </CardHeader>
      <CardContent className="flex-1">
        {gen.isPending ? <AiLoader steps={['Looking at the last 24 hours', 'Writing your briefing']} className="py-6" />
          : isLoading ? <ListSkeleton rows={2} />
          : isError ? <ErrorState error={error} onRetry={refetch} className="py-6" />
          : s ? <><p className="whitespace-pre-line text-[15px] leading-relaxed">{s.message}</p><p className="mt-3 text-xs text-muted-foreground">Written {timeAgo(s.createdAt)}</p></>
          : <EmptyState icon={Sparkles} title="No briefing yet" description="Generate one now, or turn on the daily briefing in Settings." className="py-6" />}
      </CardContent>
    </Card>
  );
}

function RecentEmails() {
  const { data, isLoading, isError, error, refetch } = useEmails({ limit: 6 });
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between"><CardTitle>Recent email activity</CardTitle><Button asChild variant="link" size="sm"><Link to="/inbox">View inbox</Link></Button></CardHeader>
      <CardContent className="px-0 pb-2">
        {isLoading ? <ListSkeleton rows={4} /> : isError ? <ErrorState error={error} onRetry={refetch} className="py-6" />
          : data.items.length ? <EmailList items={data.items} />
          : <EmptyState icon={Mail} title="No mail yet" description="Sync your mailbox to see messages here." className="py-8" />}
      </CardContent>
    </Card>
  );
}

function AutomationActivity() {
  const { data, isLoading, isError, error, refetch } = useRuleLogs({ limit: 6 });
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between"><CardTitle>Automation activity</CardTitle><Button asChild variant="link" size="sm"><Link to="/automations">Manage</Link></Button></CardHeader>
      <CardContent className="px-0 pb-2">
        {isLoading ? <ListSkeleton rows={4} /> : isError ? <ErrorState error={error} onRetry={refetch} className="py-6" />
          : data.items.length ? (
            <ul className="divide-y divide-border">
              {data.items.map((l) => (
                <li key={l._id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{l.ruleName}</p><p className="truncate text-xs text-muted-foreground">{l.email?.subject || 'Email removed'} · {timeAgo(l.createdAt)}</p></div>
                  <StatusBadge status={l.status} />
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Workflow} title="No automation runs yet" description="Rules run as new mail arrives." action={<Button asChild size="sm" variant="outline"><Link to="/automations">Create a rule</Link></Button>} className="py-8" />}
      </CardContent>
    </Card>
  );
}

export default function Overview() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const anim = useChartAnimation();
  const { data, isLoading, isError, error, refetch } = useOverview();
  const refreshAll = () => ['analytics', 'emails'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const sync = useMutation({
    mutationFn: () => emailsApi.sync({}),
    onSuccess: (r) => { refreshAll(); toast.success(r.fetched ? `${r.fetched} new ${r.fetched === 1 ? 'email' : 'emails'}` : 'Mailbox is up to date'); },
    onError: (e) => toast.error(e.status === 409 ? 'Connect Gmail first (or reconnect it) in Settings.' : e.message),
  });
  const classify = useMutation({
    mutationFn: () => aiApi.classifyPending(100),
    onSuccess: (r) => { toast.success(`Classifying ${r.queued} emails in the background`); setTimeout(refreshAll, 4000); },
    onError: (e) => toast.error(e.message),
  });
  const t = data?.totals;
  const cats = Object.entries(data?.byCategory || {}).map(([name, value]) => ({ name, value }));

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user?.name?.split(' ')[0] || 'there'}`}
        description="Your AI command center: what arrived, what the AI did about it, and what still needs you."
        actions={<>
          <Button variant="outline" loading={sync.isPending} onClick={() => sync.mutate()}><RefreshCw />Sync mail</Button>
          <Button asChild variant="outline"><Link to="/urgent"><Flame />Urgent</Link></Button>
          <Button asChild><Link to="/assistant"><Sparkles />AI Assistant</Link></Button>
        </>}
      />
      <GmailBanner />
      {isError ? <ErrorState error={error} onRetry={refetch} /> : (
        <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard label="Total emails" value={t?.totalEmails} icon={Mail} loading={isLoading} />
            <StatCard label="Unread" value={t?.unreadEmails} icon={Inbox} tone="text-cyan" loading={isLoading} />
            <StatCard label="Important" value={t?.importantEmails} icon={Star} tone="text-violet" loading={isLoading} />
            <StatCard label="Urgent" value={t?.urgentEmails} icon={Flame} tone="text-destructive" loading={isLoading} hint={t?.awaitingReply ? `${t.awaitingReply} awaiting your reply` : undefined} />
            <StatCard label="AI drafts" value={data?.ai.draftsGenerated} icon={MailQuestion} tone="text-warning" loading={isLoading} className="col-span-2 lg:col-span-1" />
          </div>

          <PipelineStrip totals={t} ai={data?.ai} loading={isLoading} onClassify={() => classify.mutate()} classifying={classify.isPending} />

          <div className="grid gap-5 lg:grid-cols-3">
            <ChartCard className="lg:col-span-2" title="Email activity" description="Last 7 days" loading={isLoading} empty={data && data.weekly.every((d) => !d.emails && !d.drafts && !d.automationRuns)} emptyText="No activity this week.">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.weekly} margin={{ left: -18, right: 8, top: 8 }}>
                  <defs><linearGradient id="gEmails" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={COLORS.primary} stopOpacity=".35" /><stop offset="1" stopColor={COLORS.primary} stopOpacity="0" /></linearGradient></defs>
                  <CartesianGrid vertical={false} stroke={COLORS.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={weekday} {...axisProps} />
                  <YAxis allowDecimals={false} {...axisProps} />
                  <RTooltip content={<ChartTooltip labelFormat={(d) => weekday(d)} />} cursor={{ stroke: COLORS.grid }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Area dataKey="emails" name="Emails" stroke={COLORS.primary} strokeWidth={2} fill="url(#gEmails)" {...anim} />
                  <Area dataKey="drafts" name="AI drafts" stroke={COLORS.violet} strokeWidth={2} fill="none" {...anim} />
                  <Area dataKey="automationRuns" name="Automation runs" stroke={COLORS.cyan} strokeWidth={2} fill="none" {...anim} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Categories" description="Classified emails" loading={isLoading} empty={!cats.length} emptyText="Nothing classified yet.">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={cats} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none" {...anim}>
                    {cats.map((c) => <Cell key={c.name} fill={CATEGORY_COLORS[c.name] || COLORS.muted} />)}
                  </Pie>
                  <RTooltip content={<ChartTooltip />} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} formatter={(v) => titleCase(v)} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <DailySummary />
            <RecentEmails />
            <AutomationActivity />
          </div>
        </motion.div>
      )}
    </>
  );
}
