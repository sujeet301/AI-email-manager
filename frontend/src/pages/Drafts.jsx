import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Pencil, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { StatusBadge } from '@/components/common/badges';
import { ConfirmDialog } from '@/components/common/dialogs';
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/states';
import { Pagination } from '@/components/common/Pagination';
import { DraftEditor } from '@/components/email/DraftEditor';
import { useDrafts } from '@/hooks/queries';
import { senderName, timeAgo, titleCase } from '@/lib/utils';

const dayStart = (v) => (v ? new Date(`${v}T00:00:00`).toISOString() : undefined);
const dayEnd = (v) => (v ? new Date(`${v}T23:59:59.999`).toISOString() : undefined);

export default function Drafts() {
  const qc = useQueryClient();
  const [sp, setSp] = useSearchParams();
  const page = Number(sp.get('page')) || 1;
  const status = sp.get('status') || '';
  const from = sp.get('from') || '';
  const to = sp.get('to') || '';
  const emailId = sp.get('emailId') || '';
  const set = (patch) => setSp((prev) => {
    const n = new URLSearchParams(prev);
    Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    if (!('page' in patch)) n.delete('page');
    return n;
  }, { replace: true });

  const params = useMemo(() => ({ page, limit: 12, status: status || undefined, emailId: emailId || undefined, from: dayStart(from), to: dayEnd(to) }), [page, status, emailId, from, to]);
  const { data, isLoading, isError, error, refetch } = useDrafts(params);
  const [openId, setOpenId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const items = data?.items || [];
  const open = items.find((d) => d._id === openId);

  const remove = useMutation({
    mutationFn: (id) => aiApi.deleteDraft(id),
    onSuccess: () => { setDeleting(null); ['drafts', 'analytics'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success('Draft deleted'); },
    onError: (e) => { setDeleting(null); toast.error(e.message); },
  });
  const filtered = status || from || to || emailId;

  return (
    <>
      <PageHeader title="AI Drafts" description="Replies the AI wrote for you. Edit, regenerate or delete them. Nothing is sent until you confirm." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="space-y-1.5 sm:w-40"><Label htmlFor="d-status">Status</Label>
          <NativeSelect id="d-status" value={status} onChange={(e) => set({ status: e.target.value })}><option value="">All</option><option value="draft">Not sent</option><option value="sent">Sent</option></NativeSelect></div>
        <div className="space-y-1.5"><Label htmlFor="d-from">From</Label><Input id="d-from" type="date" value={from} max={to || undefined} onChange={(e) => set({ from: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="d-to">To</Label><Input id="d-to" type="date" value={to} min={from || undefined} onChange={(e) => set({ to: e.target.value })} /></div>
        {emailId && <Button variant="secondary" size="sm" onClick={() => set({ emailId: '' })}>One email only<X /></Button>}
        {filtered && <Button variant="ghost" size="sm" onClick={() => setSp({}, { replace: true })}>Clear filters</Button>}
      </div>

      <Card>
        {isLoading ? <ListSkeleton rows={5} /> : isError ? <ErrorState error={error} onRetry={refetch} />
          : items.length === 0 ? <EmptyState icon={FileText} title={filtered ? 'No drafts match' : 'No drafts yet'} description={filtered ? 'Try widening the filters.' : 'Open an email and choose “Generate reply”, or create an automation that drafts replies for you.'} />
          : (
            <ul className="divide-y divide-border">
              {items.map((d) => (
                <li key={d._id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setOpenId(d._id)}>
                    <span className="flex flex-wrap items-center gap-2"><span className="truncate font-medium">{d.subject || d.email?.subject || 'Reply'}</span><StatusBadge status={d.status} />{d.origin === 'automation' && <Badge tone="violet">Automation</Badge>}</span>
                    <span className="mt-0.5 block text-[13px] text-muted-foreground">To {senderName(d.email?.from)} · {titleCase(d.tone)} · v{d.version} · {timeAgo(d.updatedAt || d.createdAt)}</span>
                    <span className="mt-2 line-clamp-2 text-sm text-foreground/85">{d.body}</span>
                  </button>
                  <div className="flex gap-2 sm:flex-col">
                    <Button size="sm" variant="outline" onClick={() => setOpenId(d._id)}><Pencil />{d.status === 'draft' ? 'Edit and send' : 'View'}</Button>
                    <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" disabled={d.status === 'sending'} onClick={() => setDeleting(d)}><Trash2 />Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        <Pagination pagination={data?.pagination} onPage={(p) => set({ page: p > 1 ? String(p) : '' })} />
      </Card>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent size="lg">
          {open && (
            <>
              <DialogHeader><DialogTitle>{open.subject || 'Reply'}</DialogTitle><DialogDescription>Reply to {senderName(open.email?.from)} about “{open.email?.subject}”</DialogDescription></DialogHeader>
              <DraftEditor draft={open} to={`${senderName(open.email?.from)} <${open.email?.from?.email}>`} onDeleted={() => setOpenId(null)} />
            </>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this draft?" description="The draft is removed permanently. The original email is not affected." confirmLabel="Delete draft" destructive loading={remove.isPending} onConfirm={() => remove.mutate(deleting._id)} />
    </>
  );
}
