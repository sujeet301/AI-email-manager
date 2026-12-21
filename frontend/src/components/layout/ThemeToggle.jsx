import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { useTheme } from '@/context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  return <Tooltip content={label}><Button variant="ghost" size="icon" onClick={toggle} aria-label={label}>{theme === 'dark' ? <Sun /> : <Moon />}</Button></Tooltip>;
}
