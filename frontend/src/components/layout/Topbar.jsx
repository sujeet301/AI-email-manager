import { Menu } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Logo } from './Logo';
import { GlobalSearch } from './GlobalSearch';
import { GmailPill } from './GmailPill';
import { NotificationsMenu } from './NotificationsMenu';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';
import { useSocketStatus } from '@/context/SocketContext';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export function Topbar({ onOpenMenu }) {
  const { connected } = useSocketStatus();
  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center gap-2 rounded-none border-x-0 border-t-0 px-3 pt-[env(safe-area-inset-top)] sm:gap-3 sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMenu} aria-label="Open navigation"><Menu /></Button>
      <Link to="/" className="lg:hidden" aria-label="Mailpilot home"><Logo showName={false} /></Link>
      <div className="flex flex-1 justify-center lg:justify-start"><GlobalSearch /></div>
      <div className="hidden md:block"><GmailPill className="max-w-[14rem]" /></div>
      <div className="md:hidden"><GmailPill compact /></div>
      <Tooltip content={connected ? 'Live updates on' : 'Live updates off (reconnecting)'}>
        <span className="hidden items-center sm:flex" role="status" aria-label={connected ? 'Live updates connected' : 'Live updates disconnected'}>
          <span className={cn('size-1.5 rounded-full', connected ? 'bg-cyan shadow-[0_0_8px_hsl(var(--cyan))]' : 'bg-muted-foreground/60')} />
        </span>
      </Tooltip>
      <ThemeToggle />
      <NotificationsMenu />
      <UserMenu />
    </header>
  );
}
