import { Link } from 'react-router-dom';
import { useGmailStatus } from '@/hooks/queries';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function GmailPill({ compact, className }) {
  const { data, isLoading, isError } = useGmailStatus();
  if (isLoading) return <Skeleton className="h-8 w-32 rounded-full" />;
  const active = data?.accounts?.find((a) => a.status === 'active');
  const state = isError ? 'error' : active ? 'ok' : data?.accounts?.length ? 'revoked' : 'none';
  const label = { ok: active?.email, error: 'Status unavailable', revoked: 'Gmail disconnected', none: 'Gmail not connected' }[state];
  return (
    <Link to="/settings" title={label} className={cn('flex max-w-full items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs transition-colors hover:border-primary/40', className)}>
      <span className={cn('size-2 shrink-0 rounded-full', state === 'ok' ? 'bg-success shadow-[0_0_8px_hsl(var(--success))]' : state === 'error' ? 'bg-muted-foreground' : 'bg-warning')} aria-hidden />
      {!compact && <span className="truncate">{label}</span>}
      {compact && <span className="sr-only">{label}</span>}
    </Link>
  );
}
