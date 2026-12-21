import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export const Card = forwardRef(({ className, ...p }, ref) => <div ref={ref} className={cn('glass rounded-lg', className)} {...p} />);
Card.displayName = 'Card';
export const CardHeader = ({ className, ...p }) => <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...p} />;
export const CardTitle = ({ className, ...p }) => <h3 className={cn('font-display text-[15px] font-semibold', className)} {...p} />;
export const CardDescription = ({ className, ...p }) => <p className={cn('text-[13px] text-muted-foreground', className)} {...p} />;
export const CardContent = ({ className, ...p }) => <div className={cn('p-5 pt-2', className)} {...p} />;
