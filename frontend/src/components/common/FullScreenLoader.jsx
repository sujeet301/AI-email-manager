import { Logo } from '@/components/layout/Logo';

export function FullScreenLoader() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Loading">
      <div className="flex flex-col items-center gap-5"><Logo /><div className="signal h-px w-32 animate-signal-flow rounded-full" /></div>
    </div>
  );
}
