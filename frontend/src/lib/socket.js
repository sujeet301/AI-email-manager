import { io } from 'socket.io-client';
import { tokenStore } from './api';

// VITE_SOCKET_URL is only needed when the API is on another origin; in dev the Vite proxy handles /socket.io.
export function createSocket() {
  const url = import.meta.env.VITE_SOCKET_URL || undefined;
  return io(url, {
    // evaluated on every (re)connect so a refreshed access token is always used
    auth: (cb) => cb({ token: tokenStore.get() }),
    transports: ['websocket', 'polling'],
    reconnectionDelayMax: 10000,
  });
}
