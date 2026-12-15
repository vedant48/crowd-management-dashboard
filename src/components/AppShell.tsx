import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { SiteProvider, useSites } from '../SiteContext';
import { RealtimeProvider, useRealtime } from '../RealtimeContext';
import AlertsPanel from './AlertsPanel';
import { IconBell, IconHome, IconLogout, IconMenu, IconPin, IconTable, KloudspotMark } from './Icons';
import { initials } from '../lib/format';

function Topbar({ navOpen, onOpenNav }: { navOpen: boolean; onOpenNav: () => void }) {
  const { sites, site, selectSite } = useSites();
  const { unread } = useRealtime();
  const { user } = useAuth();
  const [alertsOpen, setAlertsOpen] = useState(false);

  return (
    <header className="topbar">
      <button type="button" className="icon-btn nav-toggle" onClick={onOpenNav} aria-label="Open navigation" aria-controls="site-navigation" aria-expanded={navOpen}>
        <IconMenu size={18} />
      </button>
      <span className="topbar__title">Crowd Solutions</span>
      <span className="topbar__divider" />
      <div className="site-select">
        <IconPin />
        <select
          value={site?.siteId ?? ''}
          onChange={(event) => selectSite(event.target.value)}
          aria-label="Select site"
        >
          {sites.map((option) => (
            <option key={option.siteId} value={option.siteId}>
              {option.name}
            </option>
          ))}
        </select>
      </div>

      <div className="topbar__right">
        <div className="alerts-anchor">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setAlertsOpen((open) => !open)}
            aria-label="Alerts"
            aria-expanded={alertsOpen}
          >
            <IconBell />
            {unread > 0 && <span className="icon-btn__dot" />}
          </button>
          {alertsOpen && <AlertsPanel onClose={() => setAlertsOpen(false)} />}
        </div>
        <div className="avatar" title={user?.name ?? 'Signed in'}>{initials(user?.name ?? 'VK')}</div>
      </div>
    </header>
  );
}

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <aside id="site-navigation" className={`sidebar ${open ? 'is-open' : ''}`}>
      <div className="sidebar__brand">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <KloudspotMark size={26} />
          <span style={{ color: '#fff', fontWeight: 600, fontSize: 15, letterSpacing: '-0.2px' }}>kloudspot</span>
        </div>
        <button type="button" className="icon-btn drawer-close" aria-label="Close navigation" onClick={onClose}><span aria-hidden="true">×</span></button>
      </div>

      <nav className="sidebar__nav">
        <NavLink
          to="/"
          end
          onClick={onClose}
          className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
        >
          <IconHome />
          <span>Overview</span>
        </NavLink>
        <NavLink
          to="/entries"
          onClick={onClose}
          className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
        >
          <IconTable />
          <span>Crowd Entries</span>
        </NavLink>
      </nav>

      <div className="sidebar__foot">
        <button
          type="button"
          className="nav-item"
          onClick={() => {
            onClose();
            signOut();
            navigate('/login', { replace: true });
          }}
        >
          <IconLogout />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);
  return (
    <SiteProvider>
      <RealtimeProvider>
        <div className="shell">
          <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
          {navOpen && <div className="drawer-backdrop" onClick={() => setNavOpen(false)} />}
          <div className="main">
            <Topbar navOpen={navOpen} onOpenNav={() => setNavOpen(true)} />
            <main className="content">{children}</main>
          </div>
        </div>
      </RealtimeProvider>
    </SiteProvider>
  );
}
