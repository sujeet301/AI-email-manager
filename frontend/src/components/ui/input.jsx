import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export const field = 'w-full rounded-md border border-input bg-background/40 px-3 text-sm placeholder:text-muted-foreground/70 transition-colors focus-visible:border-primary/60 focus-visible:ring-1 focus-visible:ring-offset-0 disabled:opacity-50';
export const Input = forwardRef(({ className, type = 'text', ...p }, ref) => <input ref={ref} type={type} className={cn(field, 'h-9', className)} {...p} />);
Input.displayName = 'Input';
