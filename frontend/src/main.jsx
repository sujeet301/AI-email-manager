import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useMutation } from '@tanstack/react-query';
import { MotionConfig, motion } from 'framer-motion';
import { http, refresh, setToken } from './api';
import Inbox from './Inbox';
import './index.css';

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30000 } } });
export const Err = ({ e }) => e ? <p role="alert" className="text-sm text-rose-300">{e.message}</p> : null;

function Login() {
  const [isNew, setNew] = useState(false);
  const nav = useNavigate();
  const auth = useMutation({
    mutationFn: (body) => http.post(`/auth/${isNew ? 'register' : 'login'}`, body),
    onSuccess: (d) => { setToken(d.accessToken); qc.clear(); nav('/'); },
  });
  return (
    <form className="panel mx-auto mt-24 flex w-[min(92vw,22rem)] flex-col gap-3"
      onSubmit={(e) => { e.preventDefault(); auth.mutate(Object.fromEntries(new FormData(e.target))); }}>
      <h1 className="text-2xl font-semibold">{isNew ? 'Create account' : 'Sign in'}</h1>
      {isNew && <input className="field" name="name" placeholder="Name" required />}
      <input className="field" name="email" type="email" placeholder="Email" required />
      <input className="field" name="password" type="password" placeholder="Password" minLength={8} required />
      <Err e={auth.error} />
      <button className="btn" disabled={auth.isPending}>{isNew ? 'Create account' : 'Sign in'}</button>
      <a className="ghost text-center" href="/api/auth/google">Continue with Google</a>
      <button type="button" className="text-sm text-cyan-300" onClick={() => setNew(!isNew)}>
        {isNew ? 'I already have an account' : 'Create an account'}</button>
    </form>
  );
}

function Shell() {
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  useEffect(() => { refresh().then(() => setReady(true), () => nav('/login')); }, [nav]);
  const gmail = useQuery({ queryKey: ['gmail'], queryFn: () => http.get('/gmail/status'), enabled: ready });
  const connect = useMutation({
    mutationFn: () => http.get('/gmail/connect'),
    onSuccess: (d) => window.location.assign(d.url || d.authUrl),
  });
  if (!ready) return <p className="p-6">Loading…</p>;
  const connected = gmail.data?.connected ?? gmail.data?.accounts?.length > 0;
  const logout = () => http.post('/auth/logout').finally(() => { setToken(null); qc.clear(); nav('/login'); });
  return (
    <div className="min-h-screen md:flex">
      <nav className="flex flex-wrap items-center gap-2 border-blue-400/15 p-4 md:w-52 md:flex-col md:items-stretch md:border-r">
        <b className="text-lg text-cyan-300">Relay Mail</b>
        {[['/', 'Overview'], ['/inbox', 'Inbox']].map(([to, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) =>
            `rounded-lg px-3 py-2 ${isActive ? 'bg-blue-600/25 text-white' : 'text-slate-400'}`}>{label}</NavLink>))}
        {gmail.isSuccess && (connected ? <span className="text-sm text-emerald-300">Gmail connected</span>
          : <button className="btn" onClick={() => connect.mutate()}>Connect Gmail</button>)}
        <Err e={gmail.error || connect.error} />
        <button className="ghost md:mt-auto" onClick={logout}>Sign out</button>
      </nav>
      <motion.main initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-w-0 flex-1 p-4 md:p-6"><Outlet /></motion.main>
    </div>
  );
}

function Overview() {
  const q = useQuery({ queryKey: ['overview'], queryFn: () => http.get('/analytics/overview') });
  // Shows whatever numeric fields the API returns.
  const stats = Object.entries(q.data || {}).filter(([, v]) => typeof v === 'number');
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Overview</h1>
      {q.isLoading && <div className="panel h-24 animate-pulse" />}
      <Err e={q.error} />
      {q.error && <button className="ghost" onClick={() => q.refetch()}>Try again</button>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([k, v]) => (<div key={k} className="panel">
          <div className="text-3xl font-semibold">{v}</div>
          <div className="text-sm capitalize text-slate-400">{k.replace(/([A-Z])/g, ' $1')}</div></div>))}
      </div>
      {q.isSuccess && !stats.length && <p className="text-slate-400">No statistics yet. Sync your inbox to get started.</p>}
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={qc}><MotionConfig reducedMotion="user"><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/auth/callback" element={<Navigate to="/" replace />} />
    <Route element={<Shell />}><Route index element={<Overview />} /><Route path="inbox" element={<Inbox />} /></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter></MotionConfig></QueryClientProvider>
);
