import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, FolderKanban, Home, Menu, Moon, ScanLine, Search, Star, Sun, X } from 'lucide-react';
import { MODULES, SECTIONS } from '../modules/registry';
import { search } from '../modules/searchIndex';
import { useProjects } from '../store/projects';
import { applyTheme, updateSettings, useSettings } from '../store/settings';
import { logoUrl } from './looks';
import { SECTION_CLASS } from './components';
import { ShellUpdateBanner, UpdateBanner } from './DesktopUpdate';
import { NetAlertBanner } from './NetAlert';
import { RestartRunner } from './RestartTimer';
import { CoolStartDialog } from './CoolStartDialog';
import { RewardLayer } from './RewardLayer';
import { CatLayer, NightCat } from './CatLayer';
import { LevelChip } from './ProgressWidgets';
import { LaserControl, LaserOverlay } from './LaserControl';
import { ErrorBoundary } from './ErrorBoundary';
import { ScanDialog, useScannerWedge } from './ScanDialog';
import { StorageBanner } from './StorageBanner';

/** Schnellsuche (Strg/⌘ + K): durchsucht Module, Rechner und Nachschlagedaten und springt direkt hin. */
function CommandPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const hits = q.trim().length > 1
    ? search(q, 12).map((h) => ({ title: h.title, sub: h.sub, path: h.path, kind: h.kind as string }))
    : MODULES.filter((m) => m.status !== 'geplant' && m.id !== 'dashboard').slice(0, 8).map((m) => ({ title: m.title, sub: m.description, path: m.path, kind: 'Modul' }));
  useEffect(() => input.current?.focus(), []);
  useEffect(() => setSel(0), [q]);
  const go = (path: string) => {
    onClose();
    navigate(path);
  };
  return (
    <div className="palette-wrap no-print" role="dialog" aria-modal="true" aria-label="Schnellsuche" onClick={onClose}>
      <div className="palette" onClick={(e) => e.stopPropagation()}>
        <label className="palette-input">
          <Search size={20} aria-hidden />
          <input
            ref={input} type="search" value={q} placeholder="Rechner, Material, Norm, Muster …" aria-label="Schnellsuche"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((x) => Math.min(hits.length - 1, x + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((x) => Math.max(0, x - 1)); }
              else if (e.key === 'Enter' && hits[sel]) go(hits[sel].path);
            }}
          />
          <kbd>Esc</kbd>
        </label>
        {hits.length === 0 ? <p className="muted palette-empty">Nichts gefunden.</p> : (
          <ul className="palette-list" role="listbox">
            {hits.map((h, i) => (
              <li key={h.kind + h.path + h.title} role="option" aria-selected={i === sel}>
                <button type="button" className={i === sel ? 'active' : ''} onMouseEnter={() => setSel(i)} onClick={() => go(h.path)}>
                  <span><strong>{h.title}</strong><span className="muted small">{h.sub}</span></span>
                  <span className="tag">{h.kind}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function isDark(theme: string): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [scan, setScan] = useState<string | null>(null);
  const openScan = useCallback((code: string) => setScan(code), []);
  useScannerWedge(openScan);
  const location = useLocation();
  const { activeProjectId, theme, look } = useSettings();
  const active = useProjects().find((p) => p.id === activeProjectId);
  useEffect(() => {
    setOpen(false);
    setPalette(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    // Lichtpunkt, der dem Zeiger über Kacheln und Karten folgt (rein dekorativ)
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('.tile, .pattern-card, .hero') as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);
  const dark = isDark(theme);
  const toggleTheme = () => {
    const next = dark ? 'light' : 'dark';
    updateSettings({ theme: next });
    applyTheme(next);
  };
  const mod = MODULES.find((m) => m.path === location.pathname);
  const [openSecs, setOpenSecs] = useState<string[]>([]);
  return (
    <div className={`app sec-ctx-${SECTION_CLASS[mod?.section ?? 'Start'] ?? 'system'}`}>
      <div className="aurora no-print" aria-hidden><i /><i /><i /></div>
      {/* Farbverläufe und Schatten für die Rechnerskizzen (einmal je Seite, von allen Skizzen per url(#…) genutzt) */}
      <svg className="art-defs" aria-hidden focusable="false">
        <defs>
          <linearGradient id="caMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="g-metal-a" /><stop offset="0.5" className="g-metal-b" /><stop offset="1" className="g-metal-c" /></linearGradient>
          <linearGradient id="caSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" className="g-steel-a" /><stop offset="0.45" className="g-steel-b" /><stop offset="1" className="g-steel-c" /></linearGradient>
          <linearGradient id="caWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="g-wood-a" /><stop offset="1" className="g-wood-b" /></linearGradient>
          <linearGradient id="caAccent" x1="0" y1="0" x2="1" y2="1"><stop offset="0" className="g-acc-a" /><stop offset="1" className="g-acc-b" /></linearGradient>
          <radialGradient id="caHot"><stop offset="0" className="g-hot-a" /><stop offset="0.55" className="g-hot-b" /><stop offset="1" className="g-hot-c" /></radialGradient>
          {/* Licht-Schatten-Verlauf für Zylinder der räumlichen Skizzen (Achse y, x, z) */}
          {[['Y', 0, 0, 1, 0], ['X', 1, 0, 0, 1], ['Z', 0, 0, 1, 1]].map(([n, x1, y1, x2, y2]) => (
            <linearGradient key={n} id={`isoShade${n}`} x1={x1} y1={y1} x2={x2} y2={y2}>
              <stop offset="0" stopColor="#000" stopOpacity="0.18" /><stop offset="0.22" stopColor="#fff" stopOpacity="0.34" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="0.75" stopColor="#000" stopOpacity="0.1" /><stop offset="1" stopColor="#000" stopOpacity="0.38" />
            </linearGradient>
          ))}
          <linearGradient id="caFluid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="g-fluid-a" /><stop offset="1" className="g-fluid-b" /></linearGradient>
        </defs>
      </svg>
      <header className="topbar no-print">
        <button className="btn icon ghost" aria-label={open ? 'Menü schließen' : 'Menü öffnen'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        <span className="brand"><img className="brand-logo" src={logoUrl(look)} alt="" data-brand-logo={look} />Facility<b>OS</b></span>
        {active && <span className="muted small ellipsis">{active.name}</span>}
        <span className="topbar-space" />
        <LaserControl compact />
        <LevelChip compact />
        <button className="btn icon ghost" aria-label="Scannen" data-open-scan onClick={() => setScan('')}><ScanLine size={20} /></button>
        <button className="btn icon ghost" aria-label="Schnellsuche öffnen" onClick={() => setPalette(true)}><Search size={20} /></button>
      </header>
      <LaserOverlay />
      <nav className={`sidebar no-print ${open ? 'open' : ''}`} aria-label="Hauptnavigation">
        <div className="brand desktop"><img className="brand-logo" src={logoUrl(look)} alt="" data-brand-logo={look} />Facility<b>OS</b></div>
        <button type="button" className="quick-search" onClick={() => setPalette(true)}><Search size={16} aria-hidden /><span>Suchen</span><kbd>Strg K</kbd></button>
        <button type="button" className="quick-search" data-open-scan-side onClick={() => setScan('')}><ScanLine size={16} aria-hidden /><span>Scannen</span></button>
        {SECTIONS.map((sec) => {
          const mods = MODULES.filter((m) => m.section === sec);
          const flat = sec === 'Start';
          const isOpen = flat || openSecs.includes(sec) || mod?.section === sec;
          return (
            <div key={sec} className={`nav-section ${isOpen ? 'is-open' : ''}`}>
              {!flat && (
                <button type="button" className="nav-heading" aria-expanded={isOpen} onClick={() => setOpenSecs((o) => (o.includes(sec) ? o.filter((x) => x !== sec) : [...o, sec]))}>
                  <span>{sec}</span><ChevronDown size={16} aria-hidden />
                </button>
              )}
              <ul hidden={!isOpen}>
                {mods.map((m) => (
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
          );
        })}
        <div className="sidebar-foot">
          <LaserControl />
          <LevelChip />
          {active && <div className="active-project"><span className="muted small">Aktives Projekt</span><span className="ellipsis">{active.name}</span></div>}
          <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={dark ? 'Helles Design einschalten' : 'Dunkles Design einschalten'}>
            {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}<span>{dark ? 'Hell' : 'Dunkel'}</span>
          </button>
          <NightCat />
        </div>
      </nav>
      {open && <div className="scrim no-print" onClick={() => setOpen(false)} />}
      <main>
        <UpdateBanner />
        <ShellUpdateBanner />
        <NetAlertBanner />
        <RestartRunner />
        <CoolStartDialog />
        <StorageBanner />
        <Suspense fallback={<div className="skeleton" aria-label="Lädt" />}>
          <div key={location.pathname} className="page">
            <ErrorBoundary><Outlet /></ErrorBoundary>
          </div>
        </Suspense>
      </main>
      <nav className="dock no-print" aria-label="Schnellzugriff">
        <NavLink to="/" end><Home size={20} aria-hidden /><span>Start</span></NavLink>
        <NavLink to="/favoriten"><Star size={20} aria-hidden /><span>Favoriten</span></NavLink>
        <button type="button" className="dock-main" aria-label="Schnellsuche öffnen" onClick={() => setPalette(true)}><Search size={22} aria-hidden /></button>
        <NavLink to="/projekte"><FolderKanban size={20} aria-hidden /><span>Projekte</span></NavLink>
        <button type="button" onClick={() => setOpen(true)}><Menu size={20} aria-hidden /><span>Menü</span></button>
      </nav>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      {scan !== null && <ScanDialog key={scan} initial={scan} onClose={() => setScan(null)} />}
      <RewardLayer />
      <CatLayer />
    </div>
  );
}
