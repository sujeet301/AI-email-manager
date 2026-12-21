import { useId } from 'react';
import { cn } from '@/lib/utils';

export function Logo({ className, showName = true }) {
  const gid = `logo-${useId().replace(/:/g, '')}`;
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3d7bff" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
        <rect width="32" height="32" rx="9" className="fill-card" />
        <rect width="32" height="32" rx="9" fill="none" stroke={`url(#${gid})`} strokeOpacity=".5" />
        <path d="M7 22V11l9 7 9-7v11" fill="none" stroke={`url(#${gid})`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="9" r="2.4" fill="#22d3ee" />
      </svg>
      {showName && <span className="font-display text-[17px] font-semibold tracking-tight">Mailpilot</span>}
    </div>
  );
}
