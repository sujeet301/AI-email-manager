import { LayoutGroup, motion } from 'framer-motion';
import { NavLink, Link } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Logo } from './Logo';
import { NAV } from './nav';
import { GmailPill } from './GmailPill';
import { Tooltip } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { useOverview } from '@/hooks/queries';
import { useAuth } from '@/context/AuthContext';
import { cn, initials } from '@/lib/utils';

export function NavList({ collapsed, onNavigate, group }) {
  const { data } = useOverview();
  const counts = { unread: data?.totals.unreadEmails, urgent: data?.totals.urgentEmails };
  return (
    <LayoutGroup id={group}>
      <nav aria-label="Main" className="flex flex-col gap-0.5 px-3">
        {NAV.map(({ to, label, icon: Icon, end, badge }) => {
          const n = badge ? counts[badge] : 0;
          return (
            <Tooltip key={to} content={collapsed ? label : null} side="right">
              <NavLink to={to} end={end} onClick={onNavigate} className="group relative block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {({ isActive }) => (
                  <span className={cn('relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors', isActive ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground group-hover:bg-accent/60', collapsed && 'justify-center px-0')}>
                    {isActive && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-md bg-primary/10 ring-1 ring-primary/25" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                    {isActive && <span className="signal absolute -left-3 bottom-2 top-2 w-[3px] rounded-r-full" />}
                    <Icon className={cn('relative size-[18px] shrink-0', isActive && 'text-primary')} aria-hidden />
                    {!collapsed && <span className="relative flex-1 truncate">{label}</span>}
                    {!collapsed && n > 0 && <span className={cn('relative rounded-full px-1.5 text-[11px] font-semibold tabular-nums', badge === 'urgent' ? 'bg-destructive/15 text-destructive' : 'bg-primary/15 text-primary')}>{n > 99 ? '99+' : n}</span>}
                  </span>
                )}
              </NavLink>
            </Tooltip>
          );
        })}
      </nav>
    </LayoutGroup>
  );
}

export function SidebarFooter({ collapsed }) {
  const { user } = useAuth();
  return (
    <div className="space-y-3 border-t border-border p-3">
      {!collapsed && <GmailPill />}
      <Link to="/settings" className={cn('flex items-center gap-3 rounded-md p-1.5 transition-colors hover:bg-accent/60', collapsed && 'justify-center')}>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-violet text-xs font-semibold text-white" aria-hidden>{initials(user?.name)}</span>
        {!collapsed && <span className="min-w-0"><span className="block truncate text-sm font-medium">{user?.name}</span><span className="block truncate text-xs text-muted-foreground">{user?.email}</span></span>}
      </Link>
    </div>
  );
}

export function Sidebar({ collapsed, onToggle }) {
  return (
    <motion.aside initial={false} animate={{ width: collapsed ? 72 : 264 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} className="glass sticky top-0 hidden h-dvh shrink-0 flex-col rounded-none border-y-0 border-l-0 lg:flex">
      <div className={cn('flex h-16 items-center px-4', collapsed ? 'justify-center' : 'justify-between')}>
        <Link to="/" aria-label="Mailpilot home"><Logo showName={!collapsed} /></Link>
        {!collapsed && <Button variant="ghost" size="icon" onClick={onToggle} aria-label="Collapse sidebar"><PanelLeftClose /></Button>}
      </div>
      {collapsed && <Button variant="ghost" size="icon" className="mx-auto mb-2" onClick={onToggle} aria-label="Expand sidebar"><PanelLeftOpen /></Button>}
      <div className="flex-1 overflow-y-auto py-2"><NavList collapsed={collapsed} group="desktop" /></div>
      <SidebarFooter collapsed={collapsed} />
    </motion.aside>
  );
}
