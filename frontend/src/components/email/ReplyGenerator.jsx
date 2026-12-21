import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PenLine, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi, emailsApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { AiLoader } from '@/components/common/AiLoader';
import { ErrorState } from '@/components/common/states';
import { SendConfirmDialog } from '@/components/common/dialogs';
import { DraftEditor } from './DraftEditor';
import { useDrafts, useEmailMutation } from '@/hooks/queries';
import { senderName, timeAgo } from '@/lib/utils';

// Generate an AI reply draft for one email, edit it, and send it after confirmation. Also offers a manual reply.
export function ReplyGenerator({ email }) {
  const qc = useQueryClient();
  const { data: drafts } = useDrafts({ emailId: email._id, limit: 20 });
  const [opts, setOpts] = useState({ tone: '', length: 'short', includeThread: false, instructions: '' });
  const [active, setActive] = useState(null);
  const [created, setCreated] = useState(null);
  const [manual, setManual] = useState(false);
  const [body, setBody] = useState('');
  const [replyAll, setReplyAll] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const list = drafts?.items || [];
  const current = list.find((d) => d._id === active) || (created && created._id === active ? created : null) || list.find((d) => d.status === 'draft') || null;
  const to = `${senderName(email.replyTo?.email ? email.replyTo : email.from)} <${email.replyTo?.email || email.from?.email}>`;

  const generate = useMutation({
    mutationFn: () => aiApi.generateReply(email._id, opts),
    onSuccess: ({ draft }) => { setCreated(draft); setActive(draft._id); qc.invalidateQueries({ queryKey: ['drafts'] }); },
  });
  const reply = useEmailMutation(() => emailsApi.reply(email._id, { body, replyAll }, true), {
    onSuccess: () => { setConfirm(false); setBody(''); setManual(false); toast.success('Reply sent'); },
  });
  const set = (k) => (e) => setOpts((o) => ({ ...o, [k]: e.target.value }));

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="rg-tone">Tone</Label>
          <NativeSelect id="rg-tone" value={opts.tone} onChange={set('tone')}><option value="">Use my default</option><option value="professional">Professional</option><option value="friendly">Friendly</option><option value="formal">Formal</option></NativeSelect></div>
        <div className="space-y-1.5"><Label htmlFor="rg-length">Length</Label>
          <NativeSelect id="rg-length" value={opts.length} onChange={set('length')}><option value="short">Short (2–4 sentences)</option><option value="detailed">Detailed</option></NativeSelect></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="rg-instr">Anything the reply should say? <span className="text-muted-foreground">(optional)</span></Label>
          <Input id="rg-instr" value={opts.instructions} onChange={set('instructions')} maxLength={500} placeholder="e.g. Accept the meeting but propose Thursday" /></div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={opts.includeThread} onCheckedChange={(v) => setOpts((o) => ({ ...o, includeThread: v === true }))} />Use earlier messages in the thread as context</label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button loading={generate.isPending} onClick={() => generate.mutate()}><Sparkles />{current ? 'Generate another draft' : 'Generate reply'}</Button>
        <Button variant="outline" onClick={() => setManual((m) => !m)}><PenLine />Write my own</Button>
      </div>

      {generate.isPending && <AiLoader />}
      {generate.isError && <ErrorState error={generate.error} onRetry={() => generate.mutate()} className="py-8" />}

      {list.filter((d) => d.status === 'draft').length > 1 && (
        <div className="space-y-1.5"><Label htmlFor="rg-pick">Drafts for this email</Label>
          <NativeSelect id="rg-pick" value={current?._id || ''} onChange={(e) => setActive(e.target.value)}>
            {list.filter((d) => d.status === 'draft').map((d) => <option key={d._id} value={d._id}>{`v${d.version} · ${d.tone} · ${timeAgo(d.createdAt)}`}</option>)}
          </NativeSelect></div>
      )}
      {current && !generate.isPending && <div className="rounded-lg border border-border bg-background/30 p-4"><DraftEditor key={current._id} draft={current} to={to} onChange={(d) => { if (created?._id === d._id) setCreated(d); }} onDeleted={() => { setActive(null); setCreated(null); }} /></div>}

      {manual && (
        <div className="space-y-3 rounded-lg border border-border bg-background/30 p-4">
          <Label htmlFor="manual-body">Your reply</Label>
          <Textarea id="manual-body" value={body} onChange={(e) => setBody(e.target.value)} rows={7} placeholder="Write your reply…" />
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={replyAll} onCheckedChange={(v) => setReplyAll(v === true)} />Reply to all</label>
            <Button className="ml-auto" disabled={!body.trim()} onClick={() => setConfirm(true)}>Review and send…</Button>
          </div>
          <SendConfirmDialog open={confirm} onOpenChange={setConfirm} to={to} subject={/^re:/i.test(email.subject) ? email.subject : `Re: ${email.subject}`} body={body} loading={reply.isPending} onConfirm={() => reply.mutate()} />
        </div>
      )}
    </div>
  );
}
