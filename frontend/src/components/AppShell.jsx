import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ChartBar,
  ClipboardText,
  List,
  MagnifyingGlass,
  SignOut,
  X,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext.jsx';

function initials(user) {
  const f = user?.first_name?.[0] || '';
  const l = user?.last_name?.[0] || '';
  return (f + l).toUpperCase() || 'U';
}

function roleSummary(user) {
  if (user.role === 'employer') return `Employer · ${user.company_name}`;
  if (user.role === 'administrator') return `Admin · ${user.administrative_access_level}`;
  return 'Candidate';
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const analyticsLabel =
    user.role === 'candidate'
      ? 'My Insights'
      : user.role === 'employer'
        ? 'Hiring Analytics'
        : 'Platform Analytics';

  const navItems = [
    { to: '/jobs', label: 'Job Board', icon: MagnifyingGlass },
    ...(user.role === 'employer'
      ? [{ to: '/employer/postings', label: 'Manage Postings', icon: ClipboardText }]
      : []),
    { to: '/analytics', label: analyticsLabel, icon: ChartBar },
  ];

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="app-navbar">
        <div className="page-container app-navbar-inner">
          <NavLink className="brand-link" to="/jobs">
            <span className="brand-mark" aria-hidden="true">
              <Briefcase size={20} weight="bold" />
            </span>
            <span>TalentHub</span>
          </NavLink>

          <nav className="nav-links" aria-label="Primary navigation">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `nav-item-link${isActive ? ' active' : ''}`}
              >
                <Icon size={17} weight="bold" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="user-cluster">
            <div className="user-pill">
              <span className="user-avatar" aria-hidden="true">{initials(user)}</span>
              <div className="user-meta">
                <span className="user-name">{user.full_name}</span>
                <span className="user-role-text">{roleSummary(user)}</span>
              </div>
            </div>
            <button
              type="button"
              className="btn-ghost btn-sm-inline"
              onClick={handleLogout}
              aria-label="Sign out"
            >
              <SignOut size={16} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
          </button>
        </div>

        <div className={`mobile-drawer${menuOpen ? ' open' : ''}`}>
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `nav-item-link${isActive ? ' active' : ''}`}
            >
              <Icon size={17} weight="bold" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
          <div className="pt-2 mt-1 border-top d-flex align-items-center justify-content-between gap-2">
            <div className="user-meta">
              <span className="user-name">{user.full_name}</span>
              <span className="user-role-text">{roleSummary(user)}</span>
            </div>
            <button type="button" className="btn-ghost btn-sm-inline" onClick={handleLogout}>
              <SignOut size={16} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="page-container app-main">
        <Outlet />
      </main>
    </div>
  );
}
