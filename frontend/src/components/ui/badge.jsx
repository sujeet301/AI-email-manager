import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badge = cva('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium', {
  variants: {
    tone: {
      neutral: 'border-border bg-secondary text-muted-foreground',
      blue: 'border-primary/30 bg-primary/10 text-primary',
      violet: 'border-violet/30 bg-violet/10 text-violet',
      cyan: 'border-cyan/30 bg-cyan/10 text-cyan',
      success: 'border-success/30 bg-success/10 text-success',
      warning: 'border-warning/30 bg-warning/10 text-warning',
      danger: 'border-destructive/30 bg-destructive/10 text-destructive',
    },
  },
  defaultVariants: { tone: 'neutral' },
});
export const Badge = ({ className, tone, ...p }) => <span className={cn(badge({ tone }), className)} {...p} />;
