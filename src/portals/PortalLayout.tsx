// Sidebar + page frame shared by all three portals.
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { ROLE_LABEL } from '../auth/access';
import { usePortal } from '../auth/portal';
import { Avatar } from './Avatar';

export interface NavItem { to: string; label: ReactNode; end?: boolean }

export function PortalLayout({ nav, children, footer }: { nav: NavItem[]; children: ReactNode; footer: ReactNode }) {
  const { user, signOut } = usePortal();
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand-row">
          <div className="logo">Bloom<span>Path</span></div>
          {user && <span className="role-badge">{ROLE_LABEL[user.role]}</span>}
        </div>
        {user && (
          <div className="user-card">
            <Avatar seed={user.id} />
            <div>
              <div className="user-name">{user.name}</div>
              {user.title !== ROLE_LABEL[user.role] && <div className="user-title">{user.title}</div>}
            </div>
          </div>
        )}
        <nav className="nav stack-s" style={{ gap: 2 }} aria-label="Main">
          {nav.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>{n.label}</NavLink>)}
        </nav>
        <div className="sidebar-foot">
          <span className="sidebar-foot-text">Demo with fictional data.</span>
          <button onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main className="main">
        {children}
        <footer className="disclaimer">{footer}</footer>
      </main>
    </div>
  );
}
