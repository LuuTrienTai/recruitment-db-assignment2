import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, ShieldWarning } from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center">
        <div className="text-secondary fw-semibold">Verifying session…</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="surface-card mx-auto" style={{ maxWidth: 560 }}>
        <div className="d-flex align-items-start gap-3">
          <span className="kpi-icon kpi-icon-amber" aria-hidden="true">
            <ShieldWarning size={22} weight="bold" />
          </span>
          <div>
            <h1 className="h5 mb-2">Access Restricted</h1>
            <p className="text-secondary mb-3">
              Your account role (<strong>{user.role}</strong>) does not have permission to open this workspace.
              {allowedRoles.includes('employer') && allowedRoles.length === 1
                ? ' Only verified Employers can create, update, or delete job postings under their company.'
                : ''}
            </p>
            <Link to="/jobs" className="btn-brand">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Return to Job Board</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
