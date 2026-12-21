import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/api';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useNotifications } from '@/hooks/queries';
import { timeAgo } from '@/lib/utils';

export function NotificationsMenu() {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useNotifications({ limit: 10 });
  const unread = data?.unread ?? 0;
  const bell = useAnimationControls();
  const prev = useRef(unread);
  useEffect(() => {
    if (unread > prev.current) bell.start({ rotate: [0, -14, 12, -8, 5, 0], transition: { duration: 0.6 } });
    prev.current = unread;
  }, [unread, bell]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const readOne = useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: notificationsApi.readAll, onSuccess: refresh });
  const remove = useMutation({ mutationFn: notificationsApi.remove, onSuccess: refresh });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <motion.span animate={bell} className="inline-flex"><Bell /></motion.span>
          <AnimatePresence>
            {unread > 0 && <motion.span key="dot" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-white">{unread > 9 ? '9+' : unread}</motion.span>}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[22rem] max-w-[92vw]">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-display text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="sm" disabled={!unread} onClick={() => readAll.mutate()}><CheckCheck />Mark all read</Button>
        </div>
        <div className="max-h-[22rem] overflow-y-auto">
          {isLoading && <div className="space-y-3 p-4"><Skeleton className="h-4" /><Skeleton className="h-4 w-2/3" /></div>}
          {isError && <p className="p-4 text-sm text-muted-foreground">Could not load notifications.</p>}
          {data && data.items.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">You're all caught up.</p>}
          <AnimatePresence initial={false}>
            {data?.items.map((n, i) => (
              <motion.div key={n._id} layout initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0, transition: { delay: i * 0.03 } }} exit={{ opacity: 0, height: 0 }}
                className="group flex gap-3 border-b border-border/60 px-4 py-3 last:border-0">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-primary'}`} aria-hidden />
                <button className="min-w-0 flex-1 text-left" onClick={() => !n.read && readOne.mutate(n._id)}>
                  <span className="block truncate text-sm font-medium">{n.title}</span>
                  {n.message && <span className="line-clamp-2 text-[13px] text-muted-foreground">{n.message}</span>}
                  <span className="mt-0.5 block text-xs text-muted-foreground/80">{timeAgo(n.deliveredAt || n.createdAt)}</span>
                </button>
                <button className="self-start rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100" onClick={() => remove.mutate(n._id)} aria-label="Delete notification"><Trash2 className="size-3.5" /></button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <Link to="/settings" className="block border-t border-border px-4 py-2.5 text-center text-xs text-muted-foreground transition-colors hover:text-foreground">Notification settings</Link>
      </PopoverContent>
    </Popover>
  );
}
