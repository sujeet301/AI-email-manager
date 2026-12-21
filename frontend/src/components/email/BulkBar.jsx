import { AnimatePresence, motion } from 'framer-motion';
import { Archive, ArchiveRestore, MailCheck, MailOpen, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function BulkBar({ count, archived, pending, onAction, onClear }) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}
          className="glass sticky top-[4.75rem] z-20 mb-3 flex flex-wrap items-center gap-2 rounded-lg border-primary/30 px-3 py-2">
          <span className="mr-1 text-sm font-medium tabular-nums">{count} selected</span>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => onAction('read')}><MailCheck />Mark read</Button>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => onAction('unread')}><MailOpen />Mark unread</Button>
          {archived
            ? <Button size="sm" variant="secondary" disabled={pending} onClick={() => onAction('unarchive')}><ArchiveRestore />Move to inbox</Button>
            : <Button size="sm" variant="secondary" disabled={pending} onClick={() => onAction('archive')}><Archive />Archive</Button>}
          <Button size="icon" variant="ghost" className="ml-auto size-8" onClick={onClear} aria-label="Clear selection"><X /></Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
