import * as S from '@radix-ui/react-switch';
import { cn } from '@/lib/utils';

export const Switch = ({ className, ...p }) => (
  <S.Root className={cn('relative h-5 w-9 shrink-0 rounded-full border border-transparent bg-muted transition-colors data-[state=checked]:bg-primary', className)} {...p}>
    <S.Thumb className="block size-4 translate-x-0.5 rounded-full bg-foreground shadow transition-transform data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-white" />
  </S.Root>
);
