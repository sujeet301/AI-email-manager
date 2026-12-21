import { Suspense, useEffect, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar, NavList, SidebarFooter } from './Sidebar';
import { Topbar } from './Topbar';
import { Logo } from './Logo';
import { Dialog, SheetContent } from '@/components/ui/dialog';
import { CardSkeleton } from '@/components/common/states';
import { pageVariants } from '@/lib/motion';

const readCollapsed = () => { try { return localStorage.getItem('sidebar') === 'collapsed'; } catch { return false; } };

export function AppShell() {
  const location = useLocation();
  const outlet = useOutlet();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [menu, setMenu] = useState(false);
  useEffect(() => { try { localStorage.setItem('sidebar', collapsed ? 'collapsed' : 'open'); } catch { /* ignore */ } }, [collapsed]);
  useEffect(() => { setMenu(false); }, [location.pathname]);

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only z-[70] rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <Dialog open={menu} onOpenChange={setMenu}>
        <SheetContent aria-describedby={undefined}>
          <div className="flex h-full flex-col">
            <div className="flex h-16 items-center px-5"><Logo /></div>
            <div className="flex-1 overflow-y-auto py-2"><NavList group="mobile" onNavigate={() => setMenu(false)} /></div>
            <SidebarFooter />
          </div>
        </SheetContent>
      </Dialog>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMenu(true)} />
        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={location.pathname} variants={pageVariants} initial="initial" animate="animate" exit="exit">
              <Suspense fallback={<div className="space-y-4"><CardSkeleton className="h-20" /><CardSkeleton className="h-72" /></div>}>{outlet}</Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
