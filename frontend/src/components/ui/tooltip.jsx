import * as T from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';

export const TooltipProvider = T.Provider;
export function Tooltip({ content, children, side = 'top' }) {
  if (!content) return children;
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className={cn('z-[60] rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-lg animate-in fade-in-0 zoom-in-95')}>{content}</T.Content>
      </T.Portal>
    </T.Root>
  );
}
