import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { BrainCircuit, Copy, ListChecks, MessageSquareText, Reply, Search, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AiLoader } from '@/components/common/AiLoader';
import { CategoryBadge } from '@/components/common/badges';
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/states';
import { ReplyGenerator } from '@/components/email/ReplyGenerator';
import { SummaryView } from '@/components/email/SummaryView';
import { useEmail, useEmails } from '@/hooks/queries';
import { cn, senderName, timeAgo } from '@/lib/utils';

function Run({ mutation, label, icon: Icon = Sparkles, steps, children, again }) {
  if (mutation.isPending) return <AiLoader steps={steps} />;
  if (mutation.isError) return <ErrorState error={mutation.error} onRetry={() => mutation.mutate(false)} className="py-8" />;
  if (mutation.data) return <div className="space-y-4">{children(mutation.data)}{again && <Button variant="ghost" size="sm" onClick={() => mutation.mutate(true)}>Regenerate</Button>}</div>;
  return <Button onClick={() => mutation.mutate(false)}><Icon />{label}</Button>;
}

function Workspace({ email }) {
  const summary = useMutation({ mutationFn: (force) => aiApi.summary(email._id, force) });
  const thread = useMutation({ mutationFn: (force) => aiApi.threadSummary(email._id, force) });
  const explain = useMutation({ mutationFn: () => aiApi.explain(email._id) });
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast.success('Copied'); } catch { toast.error('Copy is not available here'); } };

  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-5 border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{email.subject}</h2><CategoryBadge category={email.classification?.category} /></div>
          <p className="mt-1 text-sm text-muted-foreground">{senderName(email.from)} · {timeAgo(email.receivedAt)}</p>
        </div>
        <Tabs defaultValue="summary">
          <TabsList className="flex-wrap">
            <TabsTrigger value="summary"><BrainCircuit />Summary</TabsTrigger>
            <TabsTrigger value="actions"><ListChecks />Actions and deadlines</TabsTrigger>
            <TabsTrigger value="explain"><MessageSquareText />Explain</TabsTrigger>
            <TabsTrigger value="reply"><Reply />Reply</TabsTrigger>
          </TabsList>

          <TabsContent value="summary" className="space-y-6">
            <Run mutation={summary} label="Summarise this email" steps={['Reading the full message', 'Summarising']} again>{(d) => <SummaryView data={d} sections={['summary']} />}</Run>
            <div className="border-t border-border pt-5">
              <p className="mb-3 text-sm font-medium">Long thread?</p>
              <Run mutation={thread} label="Summarise the whole thread" icon={MessageSquareText} steps={['Loading the thread', 'Summarising the conversation']} again>{(d) => <div className="space-y-2"><p className="text-xs text-muted-foreground">{d.messageCount} messages</p><SummaryView data={d} sections={['summary', 'actions', 'deadlines', 'questions']} /></div>}</Run>
            </div>
          </TabsContent>

          <TabsContent value="actions">
            <Run mutation={summary} label="Extract actions and deadlines" icon={ListChecks} steps={['Reading the full message', 'Finding dates and requests']} again>{(d) => <SummaryView data={d} sections={['actions', 'deadlines', 'questions']} />}</Run>
          </TabsContent>

          <TabsContent value="explain">
            <Run mutation={explain} label="Explain this email in plain language" icon={MessageSquareText} steps={['Reading the email', 'Putting it simply']}>
              {(d) => <div className="space-y-3"><p className="whitespace-pre-wrap rounded-lg border border-border bg-background/30 p-4 text-[15px] leading-relaxed">{d.explanation}</p><Button variant="outline" size="sm" onClick={() => copy(d.explanation)}><Copy />Copy</Button></div>}
            </Run>
          </TabsContent>

          <TabsContent value="reply"><ReplyGenerator email={email} /></TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function Selected({ id }) {
  const { data, isLoading, isError, error, refetch } = useEmail(id);
  if (isLoading) return <ListSkeleton rows={4} />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  return <Workspace key={id} email={{ ...data.email, classification: data.classification }} />;
}

export default function Assistant() {
  const [sp, setSp] = useSearchParams();
  const selectedId = sp.get('emailId') || '';
  const [q, setQ] = useState('');
  const { data, isLoading, isError, error, refetch } = useEmails({ limit: 10, folder: 'all', search: q.trim() || undefined });
  const pick = (id) => setSp({ emailId: id }, { replace: true });

  return (
    <>
      <PageHeader title="AI Assistant" description="Pick an email, then summarise it, pull out deadlines and requests, get a plain-language explanation, or draft a reply." />
      <div className="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card className="self-start">
          <div className="relative border-b border-border p-3">
            <Search className="pointer-events-none absolute left-6 top-5.5 size-4 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an email" aria-label="Find an email" className="pl-9" />
          </div>
          <div className="max-h-[32rem] overflow-y-auto">
            {isLoading ? <ListSkeleton rows={5} /> : isError ? <ErrorState error={error} onRetry={refetch} className="py-8" />
              : data.items.length === 0 ? <EmptyState title="No emails found" description={q ? 'Try a different search.' : 'Sync your mailbox first.'} className="py-10" />
              : (
                <ul role="listbox" aria-label="Emails" className="divide-y divide-border">
                  {data.items.map((e) => (
                    <li key={e._id} role="presentation">
                      <button role="option" aria-selected={e._id === selectedId} onClick={() => pick(e._id)} className={cn('w-full px-4 py-3 text-left transition-colors hover:bg-accent/50', e._id === selectedId && 'bg-primary/10')}>
                        <span className="flex items-baseline justify-between gap-2"><span className="truncate text-sm font-medium">{senderName(e.from)}</span><span className="shrink-0 text-xs text-muted-foreground">{timeAgo(e.receivedAt)}</span></span>
                        <span className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{e.subject}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </Card>
        <div className="min-w-0">
          {selectedId ? <Selected id={selectedId} /> : <Card><EmptyState icon={Sparkles} title="Choose an email to work on" description="Select one from the list. The assistant reads it and helps with summaries, action items and replies." className="py-20" /></Card>}
        </div>
      </div>
    </>
  );
}
