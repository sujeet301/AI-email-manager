import { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// Native <select> styled to match: best mobile behaviour and works directly with react-hook-form.
export const NativeSelect = forwardRef(({ className, children, ...p }, ref) => (
  <div className="relative">
    <select ref={ref} className={cn('h-9 w-full appearance-none rounded-md border border-input bg-background/40 pl-3 pr-8 text-sm transition-colors focus-visible:border-primary/60 focus-visible:ring-1 focus-visible:ring-offset-0 disabled:opacity-50 [&>option]:bg-popover', className)} {...p}>{children}</select>
    <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
  </div>
));
NativeSelect.displayName = 'NativeSelect';
