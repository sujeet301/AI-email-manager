import * as T from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

export const Tabs = T.Root;
export const TabsList = ({ className, ...p }) => <T.List className={cn('inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/60 p-1', className)} {...p} />;
export const TabsTrigger = ({ className, ...p }) => (
  <T.Trigger className={cn('inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition-all hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm [&_svg]:size-4', className)} {...p} />
);
export const TabsContent = ({ className, ...p }) => <T.Content className={cn('mt-4 focus-visible:ring-0', className)} {...p} />;
