import { useEffect, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { fadeUp } from '@/lib/motion';
import { cn } from '@/lib/utils';

export function useCountUp(target = 0) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? target : 0);
  useEffect(() => {
    if (reduce) { setV(target); return undefined; }
    const c = animate(0, target, { duration: 0.9, ease: 'easeOut', onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [target, reduce]);
  return v;
}

export function StatCard({ label, value, icon: Icon, tone = 'text-primary', hint, loading, className }) {
  const shown = useCountUp(value || 0);
  return (
    <motion.div variants={fadeUp} whileHover={{ y: -2 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }} className={className}>
      <Card className="relative h-full overflow-hidden p-4 transition-colors hover:border-primary/40">
        <div className="flex items-start justify-between">
          <p className="text-[13px] text-muted-foreground">{label}</p>
          <Icon className={cn('size-4', tone)} aria-hidden />
        </div>
        {loading ? <Skeleton className="mt-3 h-8 w-20" /> : <p className="mt-2 font-display text-[28px] font-semibold tabular-nums leading-none">{shown.toLocaleString()}</p>}
        {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
      </Card>
    </motion.div>
  );
}
