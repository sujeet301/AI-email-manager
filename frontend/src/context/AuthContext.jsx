import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api';
import { refreshSession, tokenStore } from '@/lib/api';

const AuthCtx = createContext(null);

// StrictMode runs effects twice and refresh tokens rotate (reuse revokes all sessions),
// so the startup refresh is shared through one module-level promise.
let bootstrap = null;
export const resetBootstrap = () => { bootstrap = null; };
const boot = () => (bootstrap ||= refreshSession().then((d) => d.user).catch(() => null));

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [state, setState] = useState({ status: 'loading', user: null });

  useEffect(() => {
    let alive = true;
    boot().then((user) => { if (alive) setState(user ? { status: 'authenticated', user } : { status: 'anonymous', user: null }); });
    const expired = () => { tokenStore.set(null); qc.clear(); setState({ status: 'anonymous', user: null }); };
    window.addEventListener('auth:expired', expired);
    return () => { alive = false; window.removeEventListener('auth:expired', expired); };
  }, [qc]);

  const accept = useCallback((d) => {
    tokenStore.set(d.accessToken);
    bootstrap = Promise.resolve(d.user);
    setState({ status: 'authenticated', user: d.user });
    return d.user;
  }, []);
  const login = useCallback(async (body) => accept(await authApi.login(body)), [accept]);
  const register = useCallback(async (body) => accept(await authApi.register(body)), [accept]);
  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch { /* session may already be gone */ }
    tokenStore.set(null); bootstrap = null; qc.clear();
    setState({ status: 'anonymous', user: null });
  }, [qc]);
  const setUser = useCallback((user) => setState((s) => ({ ...s, user })), []);

  const value = useMemo(() => ({ ...state, login, register, logout, setUser }), [state, login, register, logout, setUser]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
};
