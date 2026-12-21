import { useNavigate } from 'react-router-dom';
import { LogOut, Settings, User } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/context/AuthContext';
import { initials } from '@/lib/utils';

export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-primary to-violet text-xs font-semibold text-white outline-none ring-offset-background transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" aria-label="Account menu">
        {initials(user?.name)}
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel><span className="block text-sm font-medium text-foreground">{user?.name}</span>{user?.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/settings')}><User />Profile and Gmail</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/settings#preferences')}><Settings />Preferences</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={async () => { await logout(); navigate('/login'); }}><LogOut />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
