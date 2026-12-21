import { Suspense, lazy } from 'react';
import { FullScreenLoader } from '@/components/common/FullScreenLoader';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { GoogleCallback, GuestOnly, RequireAuth } from '@/app/guards';

// Routes are code-split; each page loads on first visit.
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const Overview = lazy(() => import('@/pages/Overview'));
const Inbox = lazy(() => import('@/pages/Inbox'));
const SearchResults = lazy(() => import('@/pages/SearchResults'));
const EmailView = lazy(() => import('@/pages/EmailView'));
const Assistant = lazy(() => import('@/pages/Assistant'));
const Drafts = lazy(() => import('@/pages/Drafts'));
const Automations = lazy(() => import('@/pages/Automations'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const Settings = lazy(() => import('@/pages/Settings'));
const NotFound = lazy(() => import('@/pages/NotFound'));

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<SuspenseWrap><Login /></SuspenseWrap>} />
        <Route path="/register" element={<SuspenseWrap><Register /></SuspenseWrap>} />
      </Route>
      <Route path="/auth/callback" element={<GoogleCallback />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Overview />} />
          <Route path="inbox" element={<Inbox mode="inbox" />} />
          <Route path="important" element={<Inbox mode="important" />} />
          <Route path="urgent" element={<Inbox mode="urgent" />} />
          <Route path="search" element={<SearchResults />} />
          <Route path="mail/:id" element={<EmailView />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="drafts" element={<Drafts />} />
          <Route path="automations" element={<Automations />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}

function SuspenseWrap({ children }) { return <Suspense fallback={<FullScreenLoader />}>{children}</Suspense>; }
