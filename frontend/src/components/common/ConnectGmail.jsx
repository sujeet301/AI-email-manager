import { useState } from 'react';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import { gmailApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useGmailStatus } from '@/hooks/queries';

export function ConnectGmailButton({ variant = 'default', children = 'Connect Gmail', size }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const { url } = await gmailApi.connect();
      window.location.assign(url);
    } catch (e) {
      setBusy(false);
      toast.error(e.status === 503 ? 'Google sign-in is not configured on the server yet (see the Gmail OAuth setup guide).' : e.message);
    }
  };
  return <Button variant={variant} size={size} loading={busy} onClick={go}><Mail />{children}</Button>;
}

// Rendered on pages that need mail: explains the state instead of showing an empty, broken-looking screen.
export function GmailBanner() {
  const { data, isLoading } = useGmailStatus();
  if (isLoading || data?.connected) return null;
  const revoked = data?.accounts?.some((a) => a.status !== 'active');
  return (
    <Card className="mb-6 flex flex-col gap-3 border-warning/30 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-medium">{revoked ? 'Gmail access was revoked' : 'Gmail is not connected'}</p>
        <p className="text-sm text-muted-foreground">{revoked ? 'Reconnect your account to resume syncing and sending.' : 'Connect your Gmail account to sync mail and let the AI work on it.'}</p>
      </div>
      <ConnectGmailButton>{revoked ? 'Reconnect Gmail' : 'Connect Gmail'}</ConnectGmailButton>
    </Card>
  );
}
