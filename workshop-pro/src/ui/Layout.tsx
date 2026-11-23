import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { MODULES, SECTIONS } from '../modules/registry';
import { useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { UpdateBanner } from './DesktopUpdate';

export function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { activeProjectId } = useSettings();
  const active = useProjects().find((p) => p.id === activeProjectId);
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <div className="app">
      <header className="topbar no-print">
        <button className="btn icon ghost" aria-label={open ? 'Menü schließen' : 'Menü öffnen'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        <span className="brand">Workshop <b>Pro</b></span>
        {active && <span className="muted small ellipsis">{active.name}</span>}
      </header>
      <nav className={`sidebar no-print ${open ? 'open' : ''}`} aria-label="Hauptnavigation">
        <div className="brand desktop">Workshop <b>Pro</b></div>
        {SECTIONS.map((sec) => (
          <div key={sec} className="nav-section">
            {sec !== 'Start' && <div className="nav-heading">{sec}</div>}
            <ul>
              {MODULES.filter((m) => m.section === sec).map((m) => (
                <li key={m.id}>
                  <NavLink to={m.path} end={m.path === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
                    <m.icon size={18} aria-hidden />
                    <span>{m.title}</span>
                    {m.status === 'geplant' && <span className="dot" title="Geplant – noch nicht implementiert" aria-label="geplant" />}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {active && <div className="active-project"><span className="muted small">Aktives Projekt</span><span className="ellipsis">{active.name}</span></div>}
      </nav>
      {open && <div className="scrim no-print" onClick={() => setOpen(false)} />}
      <main>
        <UpdateBanner />
        <Suspense fallback={<p className="muted">Lädt …</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
