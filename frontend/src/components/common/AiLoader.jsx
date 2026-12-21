import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

// Shown while a model call is running: an orbiting signal ring plus rotating status text.
export function AiLoader({ steps = ['Reading the email', 'Thinking it through', 'Writing the result'], className }) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % steps.length), 1800);
    return () => clearInterval(t);
  }, [steps.length]);
  return (
    <div role="status" aria-live="polite" className={cn('flex flex-col items-center gap-4 py-10', className)}>
      <div className="relative size-14">
        <motion.span className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary border-r-cyan" animate={reduce ? undefined : { rotate: 360 }} transition={{ repeat: Infinity, duration: 1.1, ease: 'linear' }} />
        <motion.span className="absolute inset-2 rounded-full border-2 border-transparent border-b-violet border-l-primary" animate={reduce ? undefined : { rotate: -360 }} transition={{ repeat: Infinity, duration: 1.7, ease: 'linear' }} />
        <motion.span className="absolute inset-[21px] rounded-full bg-primary" animate={reduce ? undefined : { scale: [1, 1.5, 1], opacity: [0.9, 0.5, 0.9] }} transition={{ repeat: Infinity, duration: 1.4 }} />
      </div>
      <div className="h-5 overflow-hidden text-sm text-muted-foreground">
        <motion.p key={i} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.25 }}>{steps[i]}…</motion.p>
      </div>
      <div className="signal h-px w-40 animate-signal-flow rounded-full opacity-70" />
    </div>
  );
}
