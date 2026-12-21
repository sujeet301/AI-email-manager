import { useState } from 'react';
import { motion } from 'framer-motion';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { Mail, Send, Sparkles, Workflow } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/states';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/badges';
import { CATEGORY_COLORS, COLORS, ChartCard, ChartTooltip, axisProps, useChartAnimation } from '@/components/common/charts';
import { useTrends } from '@/hooks/queries';
import { stagger } from '@/lib/motion';
import { shortDay, titleCase } from '@/lib/utils';

const sum = (rows = []) => rows.reduce((n, r) => n + r.count, 0);
const RANGES = [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']];

export default function Analytics() {
  const [days, setDays] = useState(7);
  const anim = useChartAnimation();
  const { data, isLoading, isError, error, refetch } = useTrends(days);
  const common = { loading: isLoading, error: isError ? error : null, onRetry: refetch };

  const volume = data?.emailVolume || [];
  const response = (data?.responseActivity.draftsCreated || []).map((d, i) => ({ date: d.date, created: d.count, replied: data.responseActivity.emailsReplied[i]?.count ?? 0 }));
  const cats = Object.entries(data?.categoryDistribution || {}).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const pr = data ? [{ name: 'Low (0-39)', value: data.priorityDistribution.low, fill: COLORS.muted }, { name: 'Medium (40-69)', value: data.priorityDistribution.medium, fill: COLORS.warning }, { name: 'High (70-100)', value: data.priorityDistribution.high, fill: COLORS.danger }] : [];
  const actions = Object.entries(data?.automation.byAction || {}).map(([type, s]) => ({ name: titleCase(type), success: s.success || 0, failed: s.failed || 0 }));
  const statuses = Object.entries(data?.automation.byStatus || {});
  const runs = statuses.reduce((n, [, c]) => n + c, 0);
  const xTick = { ...axisProps, tickFormatter: shortDay, minTickGap: 28, interval: 'preserveStartEnd' };

  return (
    <>
      <PageHeader title="Analytics" description="How much mail arrives, how the AI sorts it, and how much work your automations take off you."
        actions={<Tabs value={String(days)} onValueChange={(v) => setDays(Number(v))}><TabsList>{RANGES.map(([d, l]) => <TabsTrigger key={d} value={String(d)}>{l}</TabsTrigger>)}</TabsList></Tabs>} />
      <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Emails received" value={sum(volume)} icon={Mail} loading={isLoading} />
          <StatCard label="AI drafts written" value={sum(data?.responseActivity.draftsCreated)} icon={Sparkles} tone="text-violet" loading={isLoading} />
          <StatCard label="Replies sent" value={sum(data?.responseActivity.emailsReplied)} icon={Send} tone="text-cyan" loading={isLoading} />
          <StatCard label="Automation runs" value={runs} icon={Workflow} tone="text-warning" loading={isLoading} />
        </div>

        <ChartCard {...common} title="Email volume" description="Emails received per day" empty={data && sum(volume) === 0} emptyText="No emails in this period.">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={volume} margin={{ left: -18, right: 8, top: 8 }}>
              <defs><linearGradient id="gVol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={COLORS.primary} stopOpacity=".4" /><stop offset="1" stopColor={COLORS.primary} stopOpacity="0" /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke={COLORS.grid} strokeDasharray="3 3" />
              <XAxis dataKey="date" {...xTick} /><YAxis allowDecimals={false} {...axisProps} />
              <RTooltip content={<ChartTooltip labelFormat={shortDay} />} cursor={{ stroke: COLORS.grid }} />
              <Area dataKey="count" name="Emails" stroke={COLORS.primary} strokeWidth={2} fill="url(#gVol)" {...anim} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="grid gap-5 lg:grid-cols-2">
          <ChartCard {...common} title="Category distribution" description="Emails classified in this period" empty={data && cats.length === 0} emptyText="Nothing classified in this period.">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cats} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid horizontal={false} stroke={COLORS.grid} strokeDasharray="3 3" />
                <XAxis type="number" allowDecimals={false} {...axisProps} /><YAxis type="category" dataKey="name" width={86} {...axisProps} />
                <RTooltip content={<ChartTooltip />} cursor={{ fill: 'hsl(var(--accent))' }} />
                <Bar dataKey="value" name="Emails" radius={[0, 6, 6, 0]} maxBarSize={28} {...anim}>{cats.map((c) => <Cell key={c.name} fill={CATEGORY_COLORS[c.name] || COLORS.muted} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard {...common} title="Priority distribution" description="How urgent the AI judged your mail" empty={data && pr.every((p) => !p.value)} emptyText="Nothing classified in this period.">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pr} margin={{ left: -18, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke={COLORS.grid} strokeDasharray="3 3" />
                <XAxis dataKey="name" {...axisProps} /><YAxis allowDecimals={false} {...axisProps} />
                <RTooltip content={<ChartTooltip />} cursor={{ fill: 'hsl(var(--accent))' }} />
                <Bar dataKey="value" name="Emails" radius={[6, 6, 0, 0]} maxBarSize={72} {...anim}>{pr.map((p) => <Cell key={p.name} fill={p.fill} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <ChartCard {...common} title="Automation activity" description="Actions run by your rules" empty={data && actions.length === 0} emptyText="No automation actions in this period."
            actions={<div className="flex flex-wrap justify-end gap-1.5">{statuses.map(([s, c]) => <span key={s} className="flex items-center gap-1 text-xs"><StatusBadge status={s} />{c}</span>)}</div>}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={actions} margin={{ left: -18, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke={COLORS.grid} strokeDasharray="3 3" />
                <XAxis dataKey="name" {...axisProps} interval={0} /><YAxis allowDecimals={false} {...axisProps} />
                <RTooltip content={<ChartTooltip />} cursor={{ fill: 'hsl(var(--accent))' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="success" name="Succeeded" stackId="a" fill={COLORS.success} maxBarSize={72} {...anim} />
                <Bar dataKey="failed" name="Failed" stackId="a" fill={COLORS.danger} radius={[6, 6, 0, 0]} maxBarSize={72} {...anim} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard {...common} title="Response activity" description="Drafts written by AI and replies you sent" empty={data && sum(data.responseActivity.draftsCreated) + sum(data.responseActivity.emailsReplied) === 0} emptyText="No drafts or replies in this period.">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={response} margin={{ left: -18, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke={COLORS.grid} strokeDasharray="3 3" />
                <XAxis dataKey="date" {...xTick} /><YAxis allowDecimals={false} {...axisProps} />
                <RTooltip content={<ChartTooltip labelFormat={shortDay} />} cursor={{ stroke: COLORS.grid }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Line dataKey="created" name="Drafts written" stroke={COLORS.violet} strokeWidth={2} dot={false} {...anim} />
                <Line dataKey="replied" name="Replies sent" stroke={COLORS.cyan} strokeWidth={2} dot={false} {...anim} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </motion.div>
    </>
  );
}
