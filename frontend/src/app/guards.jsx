import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { FullScreenLoader } from '@/components/common/FullScreenLoader';

export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function GuestOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <Outlet />;
}

// Google login ends here: the backend already set the refresh cookie, AuthProvider's startup refresh picks it up.
export function GoogleCallback() {
  const { status } = useAuth();
  if (status === 'loading') return <FullScreenLoader />;
  return <Navigate to={status === 'authenticated' ? '/' : '/login?error=google'} replace />;
}
