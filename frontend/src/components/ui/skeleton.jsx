import { cn } from '@/lib/utils';
export const Skeleton = ({ className, ...p }) => <div className={cn('skeleton h-4 w-full', className)} aria-hidden {...p} />;
