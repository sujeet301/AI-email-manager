import * as L from '@radix-ui/react-label';
import { cn } from '@/lib/utils';
export const Label = ({ className, ...p }) => <L.Root className={cn('text-[13px] font-medium text-foreground/90', className)} {...p} />;
