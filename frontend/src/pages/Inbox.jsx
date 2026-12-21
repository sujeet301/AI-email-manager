import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Filter, MailX, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi, emailsApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/states';
import { GmailBanner } from '@/components/common/ConnectGmail';
import { Pagination } from '@/components/common/Pagination';
import { EmailList } from '@/components/email/EmailList';
import { BulkBar } from '@/components/email/BulkBar';
import { useEmailMutation, useEmails, useGmailStatus } from '@/hooks/queries';
import { CATEGORIES } from '@/lib/constants';

const COPY = {
  inbox: ['Inbox', 'Your synced mail with AI category and priority.'],
  important: ['Important', 'Emails the AI or your rules flagged as important.'],
  urgent: ['Urgent', 'Time-sensitive mail that needs attention first.'],
};

export default function Inbox({ mode = 'inbox' }) {
  const [sp, setSp] = useSearchParams();
  const qc = useQueryClient();
  const { data: gmail } = useGmailStatus();

  const page = Number(sp.get('page')) || 1;
  const folder = mode === 'inbox' ? sp.get('folder') || 'inbox' : 'inbox';
  const unread = sp.get('unread') === '1';
  const awaiting = sp.get('awaiting') === '1';
  const category = mode === 'inbox' ? sp.get('category') || '' : '';
  const sort = sp.get('sort') || (mode === 'inbox' ? 'newest' : 'priority');
  const search = sp.get('q') || '';

  const update = (patch) => setSp((prev) => {
    const n = new URLSearchParams(prev);
    Object.entries(patch).forEach(([k, v]) => { if (v === '' || v === false || v == null) n.delete(k); else n.set(k, v === true ? '1' : String(v)); });
    if (!('page' in patch)) n.delete('page');
    return n;
  }, { replace: true });

  const [qInput, setQInput] = useState(search);
  useEffect(() => { setQInput(search); }, [search]);
  useEffect(() => {
    if (qInput === search) return undefined;
    const t = setTimeout(() => update({ q: qInput.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qInput]);

  const params = useMemo(() => ({
    page, limit: 20, folder, sort, unread: unread || undefined, category: category || undefined, search: search || undefined,
    important: mode === 'important' || undefined, urgent: mode === 'urgent' || undefined, awaitingReply: awaiting || undefined,
  }), [page, folder, sort, unread, category, search, mode, awaiting]);
  const { data, isLoading, isError, error, refetch, isFetching } = useEmails(params);

  const [selected, setSelected] = useState(new Set());
  const signature = JSON.stringify(params);
  useEffect(() => { setSelected(new Set()); }, [signature]);
  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const items = data?.items || [];
  const allSelected = items.length > 0 && items.every((e) => selected.has(e._id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(items.map((e) => e._id)));

  const bulk = useEmailMutation(({ action }) => emailsApi.bulk([...selected], action), {
    onSuccess: (_r, { action }) => { toast.success(`${selected.size} ${selected.size === 1 ? 'email' : 'emails'} updated`); setSelected(new Set()); void action; },
  });
  const sync = useMutation({
    mutationFn: () => emailsApi.sync({}),
    onSuccess: (r) => { ['emails', 'analytics'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(r.fetched ? `${r.fetched} new ${r.fetched === 1 ? 'email' : 'emails'}` : r.updated ? `${r.updated} changes synced` : 'Mailbox is up to date'); },
    onError: (e) => toast.error(e.status === 409 ? 'Gmail is not connected. Connect it in Settings.' : e.message),
  });
  const classify = useMutation({
    mutationFn: () => aiApi.classifyPending(100),
    onSuccess: (r) => { toast.success(r.queued ? `Classifying ${r.queued} emails in the background` : 'Everything is already classified'); setTimeout(() => qc.invalidateQueries({ queryKey: ['emails'] }), 4000); },
    onError: (e) => toast.error(e.message),
  });

  const filtersActive = unread || awaiting || category || search;
  const clear = () => { setQInput(''); setSp({}, { replace: true }); };
  const [title, description] = COPY[mode];

  return (
    <>
      <PageHeader title={title} description={description} actions={<>
        <Button variant="outline" loading={classify.isPending} onClick={() => classify.mutate()}><Sparkles />Classify pending</Button>
        <Button loading={sync.isPending} onClick={() => sync.mutate()}><RefreshCw />Sync</Button>
      </>} />
      <GmailBanner />

      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center">
        {mode === 'inbox' && (
          <Tabs value={folder} onValueChange={(v) => update({ folder: v === 'inbox' ? '' : v })}>
            <TabsList><TabsTrigger value="inbox">Inbox</TabsTrigger><TabsTrigger value="archived">Archived</TabsTrigger><TabsTrigger value="all">All</TabsTrigger></TabsList>
          </Tabs>
        )}
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Filter by sender, subject or text" className="pl-9" aria-label="Filter emails" />
        </div>
        <div className="flex items-center gap-2 lg:ml-auto">
          <Popover>
            <PopoverTrigger asChild><Button variant="outline"><Filter />Filters{(unread || awaiting || category) && <span className="size-1.5 rounded-full bg-primary" />}</Button></PopoverTrigger>
            <PopoverContent className="w-72 space-y-4 p-4" align="end">
              <div className="flex items-center justify-between"><Label htmlFor="f-unread">Unread only</Label><Switch id="f-unread" checked={unread} onCheckedChange={(v) => update({ unread: v })} /></div>
              <div className="flex items-center justify-between"><Label htmlFor="f-wait">Awaiting my reply</Label><Switch id="f-wait" checked={awaiting} onCheckedChange={(v) => update({ awaiting: v })} /></div>
              {mode === 'inbox' && (
                <div className="space-y-1.5"><Label htmlFor="f-cat">Category</Label>
                  <NativeSelect id="f-cat" value={category} onChange={(e) => update({ category: e.target.value })}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</NativeSelect></div>
              )}
            </PopoverContent>
          </Popover>
          <NativeSelect value={sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort" className="w-36">
            <option value="newest">Newest</option><option value="oldest">Oldest</option><option value="priority">Priority</option>
          </NativeSelect>
        </div>
      </div>
      {filtersActive && <button onClick={clear} className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><X className="size-3" />Clear filters</button>}

      <BulkBar count={selected.size} archived={folder === 'archived'} pending={bulk.isPending} onAction={(action) => bulk.mutate({ action })} onClear={() => setSelected(new Set())} />

      <Card className={isFetching && !isLoading ? 'opacity-80 transition-opacity' : 'transition-opacity'}>
        {items.length > 0 && (
          <div className="flex items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4">
            <Checkbox checked={allSelected ? true : selected.size ? 'indeterminate' : false} onCheckedChange={toggleAll} aria-label="Select all on this page" />
            <span className="text-xs text-muted-foreground">{data?.pagination.total.toLocaleString()} {data?.pagination.total === 1 ? 'email' : 'emails'}</span>
          </div>
        )}
        {isLoading ? <ListSkeleton rows={8} />
          : isError ? <ErrorState error={error} onRetry={refetch} />
          : items.length ? <EmailList items={items} selectable selected={selected} onToggle={toggle} motionKey={signature} />
          : filtersActive ? <EmptyState icon={Search} title="No emails match" description="Try removing a filter or searching for something else." action={<Button variant="outline" onClick={clear}>Clear filters</Button>} />
          : !gmail?.connected ? <EmptyState icon={MailX} title="No mail here yet" description="Connect Gmail in Settings, then sync to bring your messages in." action={<Button asChild><Link to="/settings">Go to Settings</Link></Button>} />
          : <EmptyState title={mode === 'inbox' ? 'Nothing here yet' : `No ${mode} emails`} description={mode === 'inbox' ? 'Sync to fetch your latest mail.' : 'The AI has not flagged anything yet. Classify your pending mail to find out.'}
              action={mode === 'inbox' ? <Button loading={sync.isPending} onClick={() => sync.mutate()}><RefreshCw />Sync now</Button> : <Button loading={classify.isPending} onClick={() => classify.mutate()}><Sparkles />Classify pending</Button>} />}
        <Pagination pagination={data?.pagination} onPage={(p) => update({ page: p })} />
      </Card>
    </>
  );
}
