import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  PiggyBank,
  Receipt,
  Repeat,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { Button } from './Button';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { to: '/expenses', label: 'Expenses', shortLabel: 'Expenses', icon: Receipt },
  { to: '/recurring', label: 'Recurring', shortLabel: 'Recurring', icon: Repeat },
  { to: '/budget', label: 'Budget', shortLabel: 'Budget', icon: PiggyBank },
  { to: '/groups', label: 'Groups & Splits', shortLabel: 'Splits', icon: Users },
];

export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <aside className="sidebar" aria-label="Primary navigation">
        <div>
          <NavLink to="/dashboard" className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              <Wallet size={19} />
            </span>
            <div>
              <div className="brand-name">LedgerFlow</div>
              <div className="brand-sub">Personal Finance</div>
            </div>
          </NavLink>

          <nav className="sidebar-nav" aria-label="Main sections">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? 'active' : ''}`.trim()
                }
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          {user && (
            <div className="user-pill">
              <span className="user-pill-name">{user.name}</span>
              <span className="user-pill-email">{user.email}</span>
            </div>
          )}
          <Button variant="secondary" size="sm" onClick={() => logout()}>
            <LogOut size={16} aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        </div>
      </aside>

      <div className="main-column">
        <header className="mobile-header">
          <NavLink to="/dashboard" className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              <Wallet size={18} />
            </span>
            <div>
              <div className="brand-name">LedgerFlow</div>
              {user && <div className="brand-sub">{user.name}</div>}
            </div>
          </NavLink>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => logout()}
            aria-label="Sign out"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        </header>

        <main id="main-content" className="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ to, shortLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? 'active' : ''}`.trim()
            }
          >
            <Icon size={19} aria-hidden="true" />
            <span>{shortLabel}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
