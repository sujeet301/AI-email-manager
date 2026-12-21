import { LayoutDashboard, Inbox, Star, Flame, Sparkles, FileText, Workflow, BarChart3, Settings } from 'lucide-react';

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/inbox', label: 'Inbox', icon: Inbox, badge: 'unread' },
  { to: '/important', label: 'Important', icon: Star },
  { to: '/urgent', label: 'Urgent', icon: Flame, badge: 'urgent' },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/drafts', label: 'AI Drafts', icon: FileText },
  { to: '/automations', label: 'Automations', icon: Workflow },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];
