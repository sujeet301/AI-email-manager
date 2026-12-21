import * as D from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

export const DropdownMenu = D.Root;
export const DropdownMenuTrigger = D.Trigger;
export const DropdownMenuContent = ({ className, align = 'end', sideOffset = 8, ...p }) => (
  <D.Portal>
    <D.Content align={align} sideOffset={sideOffset} className={cn('glass z-50 min-w-[12rem] rounded-lg bg-popover/95 p-1.5 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95', className)} {...p} />
  </D.Portal>
);
export const DropdownMenuItem = ({ className, destructive, ...p }) => (
  <D.Item className={cn('flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none transition-colors data-[highlighted]:bg-accent [&_svg]:size-4 [&_svg]:text-muted-foreground', destructive && 'text-destructive [&_svg]:text-destructive', className)} {...p} />
);
export const DropdownMenuLabel = ({ className, ...p }) => <D.Label className={cn('px-2.5 py-1.5 text-xs text-muted-foreground', className)} {...p} />;
export const DropdownMenuSeparator = ({ className, ...p }) => <D.Separator className={cn('-mx-1 my-1.5 h-px bg-border', className)} {...p} />;
