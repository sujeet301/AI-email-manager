import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { field } from './input';

export const Textarea = forwardRef(({ className, ...p }, ref) => <textarea ref={ref} className={cn(field, 'min-h-[88px] py-2 leading-relaxed', className)} {...p} />);
Textarea.displayName = 'Textarea';
