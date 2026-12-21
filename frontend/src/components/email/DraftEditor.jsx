import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, RefreshCw, Save, Send, Trash2, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { AiLoader } from '@/components/common/AiLoader';
import { ConfirmDialog, SendConfirmDialog } from '@/components/common/dialogs';
import { StatusBadge } from '@/components/common/badges';

const TONES = [['professional', 'Professional'], ['friendly', 'Friendly'], ['formal', 'Formal']];

// Editable AI draft. Sending always goes through SendConfirmDialog; edits are saved before rewrite / send.
export function DraftEditor({ draft, to, onChange, onDeleted, onSent }) {
  const qc = useQueryClient();
  const [text, setText] = useState(draft.body);
  const [tone, setTone] = useState(draft.tone);
  const [length, setLength] = useState(draft.length);
  const [instr, setInstr] = useState('');
  const [rewriteOpen, setRewriteOpen] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => { setText(draft.body); setTone(draft.tone); setLength(draft.length); }, [draft._id, draft.version, draft.body, draft.tone, draft.length]);

  const readOnly = draft.status !== 'draft';
  const dirty = !readOnly && text !== draft.body;
  const refresh = () => ['drafts', 'analytics'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const fail = (e) => toast.error(e.message);
  const adopt = (res) => { onChange?.(res.draft); setText(res.draft.body); refresh(); };

  const save = useMutation({ mutationFn: () => aiApi.updateDraft(draft._id, { body: text }), onSuccess: (r) => { onChange?.(r.draft); refresh(); toast.success('Draft saved'); }, onError: fail });
  const regenerate = useMutation({ mutationFn: () => aiApi.regenerate(draft._id, { tone, length }), onSuccess: adopt, onError: fail });
  const rewrite = useMutation({
    mutationFn: async () => { if (dirty) await aiApi.updateDraft(draft._id, { body: text }); return aiApi.rewrite(draft._id, { tone, instructions: instr }); },
    onSuccess: (r) => { adopt(r); setRewriteOpen(false); setInstr(''); }, onError: fail,
  });
  const send = useMutation({
    mutationFn: async () => { if (dirty) await aiApi.updateDraft(draft._id, { body: text }); return aiApi.sendDraft(draft._id, true); },
    onSuccess: (r) => { setConfirmSend(false); onChange?.(r.draft); onSent?.(r.draft); ['emails', 'email'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); refresh(); toast.success('Email sent'); },
    onError: (e) => { setConfirmSend(false); fail(e); },
  });
  const remove = useMutation({ mutationFn: () => aiApi.deleteDraft(draft._id), onSuccess: () => { setConfirmDelete(false); refresh(); onDeleted?.(draft); toast.success('Draft deleted'); }, onError: fail });

  const thinking = regenerate.isPending || rewrite.isPending;
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success('Copied to clipboard'); } catch { toast.error('Copy is not available in this browser'); } };
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={draft.status} />
        <Badge>v{draft.version}</Badge>
        {draft.origin === 'automation' && <Badge tone="violet">Created by automation</Badge>}
        {dirty && <Badge tone="warning">Unsaved changes</Badge>}
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">{words} words</span>
      </div>

      {thinking ? <AiLoader steps={['Reading the original email', 'Rewriting your draft', 'Polishing the wording']} className="rounded-lg border border-border bg-background/30" /> : (
        <Textarea value={text} onChange={(e) => setText(e.target.value)} readOnly={readOnly} rows={10} aria-label="Reply text" className="min-h-[220px] text-[15px]" />
      )}

      {!readOnly && (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex gap-2">
            <NativeSelect value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tone" className="w-36">{TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect>
            <NativeSelect value={length} onChange={(e) => setLength(e.target.value)} aria-label="Length" className="w-32"><option value="short">Short</option><option value="detailed">Detailed</option></NativeSelect>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => regenerate.mutate()} disabled={thinking}><RefreshCw />Regenerate</Button>
            <Popover open={rewriteOpen} onOpenChange={setRewriteOpen}>
              <PopoverTrigger asChild><Button variant="outline" size="sm" disabled={thinking}><Wand2 />Rewrite</Button></PopoverTrigger>
              <PopoverContent align="start" className="w-80 space-y-3 p-4">
                <p className="text-sm font-medium">Rewrite this draft in a {tone} tone</p>
                <Input value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="Optional: make it shorter, add a deadline…" aria-label="Rewrite instructions" maxLength={500} />
                <Button size="sm" className="w-full" loading={rewrite.isPending} onClick={() => rewrite.mutate()}>Rewrite</Button>
              </PopoverContent>
            </Popover>
            <Button variant="outline" size="sm" onClick={copy}><Copy />Copy</Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {!readOnly && <Button variant="secondary" size="sm" disabled={!dirty || thinking} loading={save.isPending} onClick={() => save.mutate()}><Save />Save draft</Button>}
        {!readOnly && <Button size="sm" disabled={thinking || !text.trim()} onClick={() => setConfirmSend(true)}><Send />Send…</Button>}
        {readOnly && <Button variant="outline" size="sm" onClick={copy}><Copy />Copy</Button>}
        <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground hover:text-destructive" onClick={() => setConfirmDelete(true)} disabled={draft.status === 'sending'}><Trash2 />Delete</Button>
      </div>

      <SendConfirmDialog open={confirmSend} onOpenChange={setConfirmSend} to={to} subject={draft.subject} body={text} loading={send.isPending} onConfirm={() => send.mutate()} />
      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete this draft?" description="The draft is removed permanently. The original email is not affected." confirmLabel="Delete draft" destructive loading={remove.isPending} onConfirm={() => remove.mutate()} />
    </div>
  );
}
