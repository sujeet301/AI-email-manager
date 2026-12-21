import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, BrainCircuit, RefreshCw, Reply } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi, emailsApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AiLoader } from '@/components/common/AiLoader';
import { CategoryBadge, PriorityIndicator, SentimentBadge, UrgencyBadge } from '@/components/common/badges';
import { ErrorState } from '@/components/common/states';
import { SummaryView } from './SummaryView';
import { titleCase } from '@/lib/utils';

const ACTION_TEXT = { reply: 'Reply to this email', follow_up: 'Follow up later', read: 'Worth reading', archive: 'Safe to archive', ignore: 'Can be ignored', review: 'Needs your review' };

export function AiPanel({ email, classification, onReply }) {
  const qc = useQueryClient();
  const [summary, setSummary] = useState(null);
  const refresh = () => ['email', 'emails', 'analytics'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const classify = useMutation({ mutationFn: (force) => aiApi.classify(email._id, force), onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const summarize = useMutation({ mutationFn: (force) => aiApi.summary(email._id, force), onSuccess: setSummary });
  const archive = useMutation({ mutationFn: () => emailsApi.archive(email._id), onSuccess: () => { refresh(); toast.success('Archived'); }, onError: (e) => toast.error(e.message) });
  const c = classification;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2"><BrainCircuit className="size-4 text-primary" />AI insights</CardTitle>
        {c?.classifiedAt && <Button variant="ghost" size="sm" loading={classify.isPending} onClick={() => classify.mutate(true)} aria-label="Classify again"><RefreshCw />Redo</Button>}
      </CardHeader>
      <CardContent className="space-y-5">
        {!c?.classifiedAt ? (
          classify.isPending ? <AiLoader steps={['Reading the email', 'Judging priority']} className="py-6" /> : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">This email has not been classified yet.</p>
              <Button size="sm" onClick={() => classify.mutate(false)}>Classify now</Button>
              {classify.isError && <ErrorState error={classify.error} className="py-4" />}
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2"><CategoryBadge category={c.category} /><UrgencyBadge urgency={c.urgency} /><SentimentBadge sentiment={c.sentiment} /></div>
            <div className="flex items-center gap-3 text-sm"><span className="text-muted-foreground">Priority</span><PriorityIndicator value={c.priority} /></div>
            {c.summary && <p className="text-sm leading-relaxed text-foreground/90">{c.summary}</p>}
            {c.recommendedAction && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/40 p-3">
                <div className="min-w-0"><p className="text-xs text-muted-foreground">Recommended</p><p className="text-sm font-medium">{ACTION_TEXT[c.recommendedAction] || titleCase(c.recommendedAction)}</p></div>
                {c.recommendedAction === 'reply' && <Button size="sm" variant="outline" className="shrink-0" onClick={onReply}><Reply />Reply</Button>}
                {c.recommendedAction === 'archive' && !email.isArchived && <Button size="sm" variant="outline" className="shrink-0" loading={archive.isPending} onClick={() => archive.mutate()}><Archive />Archive</Button>}
              </div>
            )}
          </div>
        )}

        <div className="border-t border-border pt-4">
          {summarize.isPending ? <AiLoader steps={['Reading the full message', 'Pulling out dates and actions']} className="py-6" />
            : summary ? <div className="space-y-4"><SummaryView data={summary} /><Button variant="ghost" size="sm" onClick={() => summarize.mutate(true)}><RefreshCw />Regenerate</Button></div>
            : <Button variant="secondary" size="sm" onClick={() => summarize.mutate(false)}><BrainCircuit />Summarise and extract actions</Button>}
          {summarize.isError && <ErrorState error={summarize.error} onRetry={() => summarize.mutate(false)} className="py-6" />}
        </div>
      </CardContent>
    </Card>
  );
}
