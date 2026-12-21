import { AlertTriangle, Inbox, WifiOff, Sparkles, MailX } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { fadeUp } from '@/lib/motion';

export function PageHeader({ title, description, actions, className }) {
  return (
    <div className={cn('mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-tight sm:text-[30px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <motion.div variants={fadeUp} initial="hidden" animate="show" className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <div className="mb-4 grid size-12 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><Icon className="size-5" /></div>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}

function describe(err) {
  switch (err?.status) {
    case 0: return { icon: WifiOff, title: "Can't reach the server", text: 'Check that the backend is running and that you are online.' };
    case 503: return { icon: Sparkles, title: 'Feature not configured', text: err.message };
    case 502: return { icon: Sparkles, title: 'The AI service had a problem', text: 'It failed or returned an unusable answer. Your data is unchanged; try again in a moment.' };
    case 409: return { icon: MailX, title: 'Gmail needs attention', text: err.message };
    case 429: return { icon: AlertTriangle, title: 'Slow down a little', text: err.message };
    default: return { icon: AlertTriangle, title: 'Something went wrong', text: err?.message || 'Unexpected error.' };
  }
}
export function ErrorState({ error, onRetry, className }) {
  const d = describe(error);
  return <EmptyState className={className} icon={d.icon} title={d.title} description={d.text} action={onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>} />;
}

export function ListSkeleton({ rows = 6 }) {
  return (
    <div className="divide-y divide-border" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <Skeleton className="size-[18px] rounded-[5px]" />
          <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3.5 w-1/3" /><Skeleton className="h-3 w-3/4" /></div>
          <Skeleton className="hidden h-5 w-16 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}
export const CardSkeleton = ({ className }) => <div className={cn('skeleton h-40 rounded-lg', className)} aria-busy="true" aria-label="Loading" />;
