// Shows the page only to admins: guests log in first, other users are sent to the home page with a short
// notice (FlashNotice) saying why.
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../hooks/useAuth.js';
import { SessionCheck } from './ProtectedRoute.jsx';

export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <SessionCheck />;
  if (!user)
    return <Navigate to="/login" replace state={{ from: location, reason: 'protected' }} />;
  if (user.role !== 'admin') {
    return <Navigate to="/" replace state={{ flash: 'Only admins can open that page.' }} />;
  }
  return children;
}
