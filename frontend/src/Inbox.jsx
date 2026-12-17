import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { http } from './api';
import { Err } from './main';

const idOf = (x) => x?._id || x?.id;
const who = (f) => typeof f === 'string' ? f : f?.name || f?.email || 'Unknown sender';

export default function Inbox() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(null);
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['emails', page, search], queryFn: () => search
    ? http.get('/emails/search', { params: { q: search } })
    : http.get('/emails', { params: { page, limit: 20 } }) });
  const sync = useMutation({ mutationFn: () => http.post('/emails/sync'), onSuccess: () => qc.invalidateQueries() });
  const emails = Array.isArray(list.data) ? list.data : list.data?.emails || list.data?.items || [];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={open ? 'hidden lg:block' : ''}>
        <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(e.target.q.value.trim()); }}>
          <input name="q" className="field" placeholder="Search mail" />
          <button type="button" className="btn" disabled={sync.isPending} onClick={() => sync.mutate()}>Sync</button>
        </form>
        <Err e={list.error || sync.error} />
        {list.isLoading && <div className="panel h-40 animate-pulse" />}
        {list.isSuccess && !emails.length && <p className="text-slate-400">No emails found.</p>}
        {emails.map((m) => (
          <button key={idOf(m)} onClick={() => setOpen(idOf(m))} className="panel mb-2 block w-full text-left">
            <div className={m.isRead ? 'text-slate-400' : 'font-semibold'}>{who(m.from)}</div>
            <div className="truncate">{m.subject || '(no subject)'}</div>
            <div className="truncate text-sm text-slate-500">{m.snippet}</div>
          </button>))}
        {!search && <div className="flex gap-2">
          <button className="ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="ghost" disabled={emails.length < 20} onClick={() => setPage(page + 1)}>Next</button>
        </div>}
      </section>
      {open && <Detail key={open} id={open} close={() => setOpen(null)} />}
    </div>
  );
}

function Detail({ id, close }) {
  const [draft, setDraft] = useState(null);
  const [text, setText] = useState('');
  const [tone, setTone] = useState('professional');
  const q = useQuery({ queryKey: ['email', id], queryFn: () => http.get(`/emails/${id}`) });
  const m = q.data?.email || q.data;
  const summary = useMutation({ mutationFn: () => http.post(`/ai/emails/${id}/summary`) });
  const reply = useMutation({
    mutationFn: () => http.post(`/ai/emails/${id}/reply`, { tone }),
    onSuccess: (d) => { const x = d.draft || d; setDraft(x); setText(x.body || x.content || ''); },
  });
  const save = () => http.patch(`/ai/drafts/${idOf(draft)}`, { body: text });
  const saving = useMutation({ mutationFn: save });
  const send = useMutation({
    mutationFn: async () => { await save(); return http.post(`/ai/drafts/${idOf(draft)}/send`, { confirm: true }); },
    onSuccess: () => setDraft(null),
  });
  const s = summary.data?.summary ?? summary.data;
  return (
    <article className="panel space-y-3 self-start">
      <button className="ghost" onClick={close}>Close</button>
      <Err e={q.error || summary.error || reply.error || saving.error || send.error} />
      <h2 className="text-xl font-semibold">{m?.subject}</h2>
      <p className="text-sm text-slate-400">{m && who(m.from)}</p>
      <p className="whitespace-pre-wrap break-words">{m?.bodyText || m?.body || m?.snippet}</p>
      <div className="flex flex-wrap gap-2">
        <button className="ghost" disabled={summary.isPending} onClick={() => summary.mutate()}>Summarize</button>
        <select className="field !w-auto" value={tone} onChange={(e) => setTone(e.target.value)}>
          <option>professional</option><option>friendly</option><option>formal</option></select>
        <button className="btn" disabled={reply.isPending} onClick={() => reply.mutate()}>
          {reply.isPending ? 'Writing…' : 'Generate reply'}</button>
      </div>
      {s && <pre className="whitespace-pre-wrap font-sans text-sm text-cyan-100">{typeof s === 'string' ? s : JSON.stringify(s, null, 2)}</pre>}
      {send.isSuccess && <p className="text-emerald-300">Reply sent.</p>}
      {draft && <>
        <textarea className="field" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex gap-2">
          <button className="ghost" onClick={() => saving.mutate()}>Save draft</button>
          <button className="ghost" onClick={() => navigator.clipboard.writeText(text)}>Copy</button>
          <button className="btn" disabled={send.isPending}
            onClick={() => window.confirm('Send this reply now?') && send.mutate()}>Send reply</button>
        </div>
      </>}
    </article>
  );
}
