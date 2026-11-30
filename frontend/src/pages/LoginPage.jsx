import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Eye,
  EyeSlash,
  SignIn,
  UserCircle,
} from '@phosphor-icons/react';
import { AuthApi } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';

const ROLE_LABELS = {
  candidate: { title: 'Candidate', badge: 'badge-role-candidate' },
  employer: { title: 'Employer', badge: 'badge-role-employer' },
  administrator: { title: 'Administrator', badge: 'badge-role-admin' },
};

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    AuthApi.demoAccounts()
      .then(setDemoAccounts)
      .catch(() => setDemoAccounts([]));
  }, []);

  if (user) {
    return <Navigate to="/jobs" replace />;
  }

  async function submitLogin(nextEmail, nextPassword) {
    setBusy(true);
    setError('');
    try {
      const signedIn = await login(nextEmail, nextPassword);
      navigate(signedIn.role === 'employer' ? '/employer/postings' : '/jobs', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    submitLogin(email, password);
  }

  function handleQuickFill(account, autoSubmit = false) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
    if (autoSubmit) {
      submitLogin(account.email, account.password);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-shell">
        <section className="login-brand-pane" aria-label="Platform overview">
          <div>
            <div className="d-inline-flex align-items-center gap-2 mb-4">
              <span className="brand-mark bg-white text-primary" aria-hidden="true">
                <Briefcase size={20} weight="bold" />
              </span>
              <span className="font-heading fw-bold fs-5">TalentHub</span>
            </div>
            <h1 className="h2 fw-bold mb-3">Recruitment & Talent Operations Portal</h1>
            <p className="mb-4" style={{ opacity: 0.92 }}>
              Connected directly to MySQL 8.4 stored procedures, triggers, and analytical functions
              with role-based workspaces for every stakeholder.
            </p>

            <div className="role-feature-list">
              <div className="role-feature-item">
                <div className="role-feature-title">Candidate</div>
                <p className="role-feature-desc">
                  Browse & filter open positions (Section 3.2) and track personal application acceptance insights (Section 3.3).
                </p>
              </div>
              <div className="role-feature-item">
                <div className="role-feature-title">Employer</div>
                <p className="role-feature-desc">
                  Create, edit, open/close, and delete your company&apos;s job postings (Section 3.1), search jobs, and review hiring funnels & budgets.
                </p>
              </div>
              <div className="role-feature-item">
                <div className="role-feature-title">Administrator</div>
                <p className="role-feature-desc">
                  Search & moderate postings across all companies and monitor platform-wide recruitment analytics (Section 3.3).
                </p>
              </div>
            </div>
          </div>

          <div className="small" style={{ opacity: 0.8 }}>
            CO2013 Database Systems · MySQL 8.4 + FastAPI + React
          </div>
        </section>

        <section className="login-form-pane" aria-labelledby="signin-heading">
          <h2 id="signin-heading" className="h4 fw-bold mb-1">Sign in to your workspace</h2>
          <p className="text-secondary small mb-4">
            Authenticate with a seeded account from <code>user_account</code>.
          </p>

          {error && (
            <div className="alert alert-danger py-2 px-3 small" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="d-grid gap-3">
            <div>
              <label htmlFor="login-email" className="form-label">Email address</label>
              <input
                id="login-email"
                type="email"
                className="form-control"
                autoComplete="email"
                placeholder="name@company.example.test"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="form-label">Password</label>
              <div className="input-group">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={busy}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  disabled={busy}
                >
                  {showPassword ? <EyeSlash size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn-brand w-100 py-2" disabled={busy}>
              <SignIn size={18} weight="bold" aria-hidden="true" />
              <span>{busy ? 'Signing in…' : 'Sign in'}</span>
            </button>
          </form>

          {demoAccounts.length > 0 && (
            <div className="mt-4 pt-3 border-top">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="small fw-semibold text-secondary">Quick Demo Accounts (1-Click Sign-In)</span>
              </div>
              <div className="demo-accounts-grid">
                {demoAccounts.map((acc) => {
                  const meta = ROLE_LABELS[acc.role] || ROLE_LABELS.candidate;
                  return (
                    <button
                      key={acc.account_id}
                      type="button"
                      className="demo-account-btn"
                      disabled={busy}
                      onClick={() => handleQuickFill(acc, true)}
                    >
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <UserCircle size={20} className="text-secondary flex-shrink-0" aria-hidden="true" />
                        <div className="text-truncate">
                          <div className="fw-semibold small text-dark">{acc.full_name}</div>
                          <div className="text-secondary" style={{ fontSize: '0.74rem' }}>{acc.subtitle}</div>
                        </div>
                      </div>
                      <span className={`badge-pill ${meta.badge}`}>{meta.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
