import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { CategoryBadge, PriorityIndicator } from '@/components/common/badges';
import { fadeUp, stagger } from '@/lib/motion';
import { cn, senderName, timeAgo } from '@/lib/utils';

export function EmailRow({ email, selectable, selected, onToggle }) {
  const unread = !email.isRead;
  const c = email.classification;
  return (
    <motion.li variants={fadeUp} className={cn('group relative flex items-start gap-3 px-3 py-3 transition-colors hover:bg-accent/40 sm:px-4', selected && 'bg-primary/5')}>
      {unread && <span className="absolute left-0 top-0 h-full w-0.5 bg-primary" aria-hidden />}
      {selectable && <Checkbox className="mt-1" checked={!!selected} onCheckedChange={() => onToggle(email._id)} aria-label={`Select email from ${senderName(email.from)}`} />}
      <Link to={`/mail/${email._id}`} className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="flex items-baseline justify-between gap-3">
          <span className={cn('truncate text-sm', unread ? 'font-semibold' : 'text-foreground/85')}>{senderName(email.from)}</span>
          <time dateTime={email.receivedAt} className="shrink-0 text-xs text-muted-foreground">{timeAgo(email.receivedAt)}</time>
        </div>
        <p className={cn('mt-0.5 truncate text-sm', unread ? 'font-medium' : 'text-foreground/80')}>{email.subject}</p>
        {email.snippet && <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{email.snippet}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {c?.category ? <CategoryBadge category={c.category} /> : <span className="text-xs text-muted-foreground/80">Not classified yet</span>}
          {c?.priority !== undefined && <PriorityIndicator value={c.priority} />}
          {email.awaitingReply && <span className="inline-flex items-center gap-1 text-xs text-warning"><Clock className="size-3" />Awaiting your reply</span>}
        </div>
      </Link>
    </motion.li>
  );
}

export function EmailList({ items, selectable = false, selected, onToggle, motionKey }) {
  return (
    <motion.ul key={motionKey} variants={stagger(0.025)} initial="hidden" animate="show" className="divide-y divide-border">
      {items.map((e) => <EmailRow key={e._id} email={e} selectable={selectable} selected={selected?.has(e._id)} onToggle={onToggle} />)}
    </motion.ul>
  );
}
