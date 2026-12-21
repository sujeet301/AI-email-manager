import * as P from '@radix-ui/react-popover';
import { cn } from '@/lib/utils';

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverClose = P.Close;
export const PopoverContent = ({ className, align = 'end', sideOffset = 8, ...p }) => (
  <P.Portal>
    <P.Content align={align} sideOffset={sideOffset} className={cn('glass z-50 rounded-lg bg-popover/95 p-0 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0', className)} {...p} />
  </P.Portal>
);
