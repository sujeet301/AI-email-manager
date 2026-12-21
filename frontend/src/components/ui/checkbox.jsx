import * as C from '@radix-ui/react-checkbox';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Checkbox = ({ className, ...p }) => (
  <C.Root className={cn('flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border border-input bg-background/40 transition-colors hover:border-primary/60 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary', className)} {...p}>
    <C.Indicator className="text-primary-foreground">{p.checked === 'indeterminate' ? <Minus className="size-3.5" /> : <Check className="size-3.5" />}</C.Indicator>
  </C.Root>
);
