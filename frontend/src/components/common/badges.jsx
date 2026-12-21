import { Smile, Meh, Frown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn, titleCase } from '@/lib/utils';

const CATEGORY_TONE = { Urgent: 'danger', Important: 'violet', Work: 'blue', Personal: 'success', Promotional: 'warning', Social: 'cyan', Spam: 'neutral' };
export const CategoryBadge = ({ category }) => (category ? <Badge tone={CATEGORY_TONE[category] || 'neutral'}>{category}</Badge> : null);

export function PriorityIndicator({ value, className }) {
  if (value === undefined || value === null) return <span className={cn('text-xs text-muted-foreground', className)} title="Not classified yet">–</span>;
  const tone = value >= 70 ? 'bg-destructive' : value >= 40 ? 'bg-warning' : 'bg-muted-foreground/50';
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground', className)} title={`Priority ${value} of 100`}>
      <span className="h-1.5 w-9 overflow-hidden rounded-full bg-muted"><span className={cn('block h-full rounded-full', tone)} style={{ width: `${Math.max(6, value)}%` }} /></span>
      {value}
    </span>
  );
}

const URGENCY_TONE = { low: 'neutral', medium: 'blue', high: 'warning', critical: 'danger' };
export const UrgencyBadge = ({ urgency }) => (urgency ? <Badge tone={URGENCY_TONE[urgency]}>{titleCase(urgency)} urgency</Badge> : null);

export function SentimentBadge({ sentiment }) {
  if (!sentiment) return null;
  const Icon = { positive: Smile, neutral: Meh, negative: Frown }[sentiment];
  return <Badge tone={{ positive: 'success', neutral: 'neutral', negative: 'danger' }[sentiment]}><Icon className="size-3" />{titleCase(sentiment)}</Badge>;
}

const STATUS_TONE = { success: 'success', partial: 'warning', failed: 'danger', running: 'blue', draft: 'blue', sent: 'success', sending: 'warning' };
export const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || 'neutral'}>{titleCase(status)}</Badge>;
