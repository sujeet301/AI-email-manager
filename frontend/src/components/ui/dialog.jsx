import { createContext, useContext } from 'react';
import * as D from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ease } from '@/lib/motion';

// Controlled dialog whose enter/exit is driven by Framer Motion (Radix handles focus trap, aria and Escape).
const OpenCtx = createContext(false);
export function Dialog({ open, onOpenChange, children }) {
  return <OpenCtx.Provider value={!!open}><D.Root open={!!open} onOpenChange={onOpenChange}>{children}</D.Root></OpenCtx.Provider>;
}
export const DialogClose = D.Close;

function Overlay() {
  return (
    <D.Overlay asChild forceMount>
      <motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
    </D.Overlay>
  );
}
const CloseBtn = () => (
  <D.Close className="absolute right-3 top-3 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Close"><X className="size-4" /></D.Close>
);

export function DialogContent({ className, children, size = 'md', ...p }) {
  const open = useContext(OpenCtx);
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return (
    <AnimatePresence>
      {open && (
        <D.Portal forceMount>
          <Overlay />
          <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
            <D.Content asChild forceMount {...p}>
              <motion.div
                className={cn('glass pointer-events-auto relative max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-popover/95 p-6 sm:rounded-xl', width, className)}
                initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }} transition={{ duration: 0.2, ease }}
              >
                {children}
                <CloseBtn />
              </motion.div>
            </D.Content>
          </div>
        </D.Portal>
      )}
    </AnimatePresence>
  );
}

// Side drawer (mobile navigation)
export function SheetContent({ className, children, ...p }) {
  const open = useContext(OpenCtx);
  return (
    <AnimatePresence>
      {open && (
        <D.Portal forceMount>
          <Overlay />
          <D.Content asChild forceMount {...p}>
            <motion.div
              className={cn('glass fixed inset-y-0 left-0 z-50 w-[19rem] max-w-[88vw] rounded-none rounded-r-xl bg-popover/95 pt-[env(safe-area-inset-top)] outline-none', className)}
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ duration: 0.26, ease }}
            >
              {children}
            </motion.div>
          </D.Content>
        </D.Portal>
      )}
    </AnimatePresence>
  );
}
export const DialogHeader = ({ className, ...p }) => <div className={cn('mb-4 flex flex-col gap-1.5 pr-8', className)} {...p} />;
export const DialogTitle = ({ className, ...p }) => <D.Title className={cn('font-display text-lg font-semibold', className)} {...p} />;
export const DialogDescription = ({ className, ...p }) => <D.Description className={cn('text-sm text-muted-foreground', className)} {...p} />;
export const DialogFooter = ({ className, ...p }) => <div className={cn('mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} {...p} />;
