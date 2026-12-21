import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = 'Confirm', destructive, loading, onConfirm, children }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
          <Button variant={destructive ? 'destructive' : 'default'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Every outgoing e-mail passes through this dialog: the user sees exactly what will be sent and must press the button.
export function SendConfirmDialog({ open, onOpenChange, to, subject, body, loading, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Send this email?</DialogTitle>
          <DialogDescription>It will be sent from your Gmail account right away. Nothing is sent automatically.</DialogDescription>
        </DialogHeader>
        <dl className="space-y-1.5 rounded-lg border border-border bg-background/40 p-3 text-sm">
          {to && <div className="flex gap-2"><dt className="w-14 shrink-0 text-muted-foreground">To</dt><dd className="min-w-0 break-words">{to}</dd></div>}
          {subject && <div className="flex gap-2"><dt className="w-14 shrink-0 text-muted-foreground">Subject</dt><dd className="min-w-0 break-words">{subject}</dd></div>}
        </dl>
        <pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-background/40 p-3 font-sans text-sm leading-relaxed">{body}</pre>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Keep editing</Button>
          <Button loading={loading} onClick={onConfirm}><Send />Send now</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
