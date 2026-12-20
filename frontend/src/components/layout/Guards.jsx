import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth, homeFor } from '../../context/AuthContext';
import { Loader } from '../anim';

// Protected area for one role. Wrong role is sent to its own dashboard, never shown another role's pages.
export function RequireRole({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader full />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

// Used by /login: signed-in users go straight to their dashboard.
export function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader full />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return children;
}
