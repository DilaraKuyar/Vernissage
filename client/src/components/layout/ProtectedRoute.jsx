// Shows the page only to logged-in users; others go to /login and come back here after logging in.
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../hooks/useAuth.js';
import Spinner from '../ui/Spinner.jsx';

export function SessionCheck() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner size="lg" label="Checking your session…" />
    </div>
  );
}

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <SessionCheck />;
  if (!user)
    return <Navigate to="/login" replace state={{ from: location, reason: 'protected' }} />;
  return children;
}
