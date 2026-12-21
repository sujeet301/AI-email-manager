import { useReducedMotion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from './states';

export const COLORS = {
  primary: 'hsl(var(--primary))', cyan: 'hsl(var(--cyan))', violet: 'hsl(var(--violet))', warning: 'hsl(var(--warning))',
  success: 'hsl(var(--success))', danger: 'hsl(var(--destructive))', muted: 'hsl(var(--muted-foreground))', grid: 'hsl(var(--border))',
};
export const CATEGORY_COLORS = { Urgent: COLORS.danger, Important: COLORS.violet, Work: COLORS.primary, Personal: COLORS.success, Promotional: COLORS.warning, Social: COLORS.cyan, Spam: COLORS.muted };

export function useChartAnimation() {
  const reduce = useReducedMotion();
  return { isAnimationActive: !reduce, animationDuration: 700, animationEasing: 'ease-out' };
}

export const axisProps = { stroke: COLORS.muted, tick: { fill: COLORS.muted, fontSize: 12 }, tickLine: false, axisLine: false };

export function ChartTooltip({ active, payload, label, labelFormat = (l) => l }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-lg bg-popover/95 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium">{labelFormat(label ?? payload[0].payload?.name)}</p>
      {payload.map((p) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />{p.name}: <span className="font-medium tabular-nums text-foreground">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

export function ChartCard({ title, description, loading, error, onRetry, empty, emptyText = 'Nothing to show yet.', actions, children, className, height = 'h-64' }) {
  return (
    <Card className={className}>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div><CardTitle>{title}</CardTitle>{description && <CardDescription className="mt-1">{description}</CardDescription>}</div>
        {actions}
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className={`${height} w-full`} />
          : error ? <ErrorState error={error} onRetry={onRetry} className="py-8" />
          : empty ? <div className={`${height} grid place-items-center text-sm text-muted-foreground`}>{emptyText}</div>
          : <div className={height}>{children}</div>}
      </CardContent>
    </Card>
  );
}
