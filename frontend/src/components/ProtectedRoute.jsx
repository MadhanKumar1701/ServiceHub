import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ role, children }) {
  const { isAuthenticated, user, booting } = useAuth();
  const location = useLocation();

  if (booting) {
    return (
      <div className="boot-screen">
        <div className="spinner" />
        <p>Loading your account…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && user.role !== role) {
    const target = user.role === 'WORKER' ? '/worker' : user.role === 'ADMIN' ? '/admin' : '/customer';
    return <Navigate to={target} replace />;
  }

  return children;
}
