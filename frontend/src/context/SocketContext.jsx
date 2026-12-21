import { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import { createSocket } from '@/lib/socket';
import { refreshSession } from '@/lib/api';

const SocketCtx = createContext({ connected: false });
export const useSocketStatus = () => useContext(SocketCtx);

// Maps backend realtime events to cache invalidation; notification:new doubles as the toast source.
export function SocketProvider({ children }) {
  const { status } = useAuth();
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (status !== 'authenticated') return undefined;
    const s = createSocket();
    const inv = (...keys) => keys.forEach((queryKey) => qc.invalidateQueries({ queryKey }));
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', (err) => {
      // expired access token: the server rejects the handshake and Socket.IO will not retry on its own
      if (err.message === 'unauthorized') refreshSession().then(() => s.connect()).catch(() => {});
    });
    s.on('email:new', () => inv(['emails'], ['analytics']));
    s.on('email:classified', (p) => inv(['emails'], ['email', p.emailId], ['analytics']));
    s.on('email:awaiting-reply', () => inv(['emails'], ['analytics']));
    s.on('draft:ready', () => inv(['drafts'], ['analytics']));
    s.on('automation:executed', (p) => {
      inv(['automation-logs'], ['automations'], ['analytics'], ['emails']);
      if (p.status === 'failed') toast.error(`Automation "${p.ruleName}" failed`);
    });
    s.on('notification:new', (n) => {
      inv(['notifications']);
      toast(n.title, { description: n.message });
    });
    return () => { s.close(); setConnected(false); };
  }, [status, qc]);

  return <SocketCtx.Provider value={{ connected }}>{children}</SocketCtx.Provider>;
}
