import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Archive, ArchiveRestore, ChevronDown, MailCheck, MailOpen, Paperclip, Sparkles } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { emailsApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { CategoryBadge } from '@/components/common/badges';
import { ErrorState, ListSkeleton } from '@/components/common/states';
import { AiPanel } from '@/components/email/AiPanel';
import { ReplyGenerator } from '@/components/email/ReplyGenerator';
import { useEmail, useEmailMutation, useThread } from '@/hooks/queries';
import { formatBytes, formatDate, senderName } from '@/lib/utils';

const who = (list = []) => list.map((a) => (a.name ? `${a.name} <${a.email}>` : a.email)).join(', ');

function Thread({ id }) {
  const { data, isLoading, isError, error, refetch } = useThread(id, true);
  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError) return <ErrorState error={error} onRetry={refetch} className="py-8" />;
  return (
    <ol className="divide-y divide-border">
      {data.messages.map((m) => (
        <li key={m.gmailId} className="space-y-1.5 px-5 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="text-sm font-medium">{senderName(m.from)}</span><time className="text-xs text-muted-foreground">{formatDate(m.date, true)}</time></div>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/85">{m.text || '(no text content)'}</p>
        </li>
      ))}
    </ol>
  );
}

export default function EmailView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useEmail(id);
  const email = data?.email;
  const [showThread, setShowThread] = useState(false);
  const replyRef = useRef(null);
  const markedFor = useRef(null);

  const setRead = useEmailMutation((read) => emailsApi.setRead(id, read), { onError: (e) => toast.error(e.message) });
  const archive = useEmailMutation((undo) => (undo ? emailsApi.bulk([id], 'unarchive') : emailsApi.archive(id)), {
    onSuccess: (_r) => toast.success(email?.isArchived ? 'Moved to inbox' : 'Archived'),
  });

  // Opening a message marks it read, like any mail client.
  useEffect(() => {
    if (email && !email.isRead && markedFor.current !== email._id) {
      markedFor.current = email._id;
      // best effort and silent: if Gmail is unreachable the email simply stays unread
      emailsApi.setRead(email._id, true).then(() => ['emails', 'email', 'analytics'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))).catch(() => {});
    }
  }, [email, qc]);

  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/inbox'));
  const scrollToReply = () => replyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-64" /></div>;
  if (isError) return <><Button variant="ghost" onClick={back}><ArrowLeft />Back</Button><ErrorState error={error?.status === 404 ? { status: 404, message: 'This email does not exist or was removed.' } : error} onRetry={refetch} /></>;

  return (
    <>
      <Button variant="ghost" size="sm" className="-ml-2 mb-3" onClick={back}><ArrowLeft />Back</Button>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold leading-snug sm:text-[28px]">{email.subject}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2"><CategoryBadge category={data.classification?.category} />{email.isArchived && <Badge>Archived</Badge>}{email.awaitingReply && <Badge tone="warning">Awaiting your reply</Badge>}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" loading={setRead.isPending} onClick={() => setRead.mutate(!email.isRead)}>{email.isRead ? <><MailOpen />Mark unread</> : <><MailCheck />Mark read</>}</Button>
          <Button variant="outline" size="sm" loading={archive.isPending} onClick={() => archive.mutate(email.isArchived)}>{email.isArchived ? <><ArchiveRestore />Move to inbox</> : <><Archive />Archive</>}</Button>
          <Button asChild variant="outline" size="sm"><Link to={`/assistant?emailId=${email._id}`}><Sparkles />Open in assistant</Link></Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader className="gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-medium">{senderName(email.from)} <span className="font-normal text-muted-foreground">&lt;{email.from?.email}&gt;</span></span><time className="text-sm text-muted-foreground">{formatDate(email.receivedAt, true)}</time></div>
              <p className="break-words text-[13px] text-muted-foreground">To: {who(email.to) || 'you'}{email.cc?.length > 0 && <> · Cc: {who(email.cc)}</>}</p>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{email.bodyText || email.snippet || '(This message has no text content.)'}</div>
              {email.attachments?.length > 0 && (
                <div className="mt-6 border-t border-border pt-4">
                  <p className="mb-2 text-[13px] text-muted-foreground">{email.attachments.length} {email.attachments.length === 1 ? 'attachment' : 'attachments'}</p>
                  <ul className="flex flex-wrap gap-2">{email.attachments.map((a) => <li key={a.attachmentId} className="flex items-center gap-2 rounded-md border border-border bg-background/40 px-2.5 py-1.5 text-sm"><Paperclip className="size-3.5 text-muted-foreground" /><span className="max-w-[16rem] truncate">{a.filename}</span><span className="text-xs text-muted-foreground">{formatBytes(a.size)}</span></li>)}</ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <button className="flex w-full items-center justify-between px-5 py-4 text-left" onClick={() => setShowThread((s) => !s)} aria-expanded={showThread}>
              <span className="font-display text-[15px] font-semibold">Thread history</span>
              <ChevronDown className={`size-4 text-muted-foreground transition-transform ${showThread ? 'rotate-180' : ''}`} />
            </button>
            {showThread && <div className="border-t border-border"><Thread id={id} /></div>}
          </Card>

          <Card ref={replyRef} id="reply" className="scroll-mt-24">
            <CardHeader><CardTitle>Reply</CardTitle></CardHeader>
            <CardContent><ReplyGenerator email={email} /></CardContent>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start"><AiPanel email={email} classification={data.classification} onReply={scrollToReply} /></aside>
      </div>
    </>
  );
}
