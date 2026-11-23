import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { dueList, today } from '../calc/maintenance';
import { openIssues, useAssetDb } from '../store/assets';
import { orderList, useStock } from '../store/stock';
import { openTasks, useRooms } from '../store/rooms';
import { search, searchIndex } from './searchIndex';
import { useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { Card, SECTION_CLASS } from '../ui/components';
import { CALC_MODULES, MODULES, SAVED_ROUTES, SECTIONS, STATUS_LABEL } from './registry';

export default function DashboardPage() {
  const projects = useProjects();
  const { favorites, activeProjectId } = useSettings();
  const active = projects.find((p) => p.id === activeProjectId);
  const favs = MODULES.filter((m) => favorites.includes(m.id));
  const [q, setQ] = useState('');
  const hits = search(q);
  const assets = useAssetDb().assets;
  const due = dueList(assets, today()).filter((d) => d.info.status === 'ueberfaellig' || d.info.status === 'faellig');
  const issues = assets.reduce((a, x) => a + openIssues(x).length, 0);
  const orders = orderList(useStock().articles);
  const soon = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const projectTasks = projects.flatMap((p) => (p.tasks ?? []).filter((t) => t.status !== 'erledigt' && t.due && t.due <= soon).map((t) => ({ p, t })));
  const timers = projects.filter((p) => p.timer);
  const roomsOpen = useRooms().filter((r) => openTasks(r).length > 0 || r.status === 'gesperrt');
  return (
    <>
      <div className="hero">
        <span className="hero-kicker">Werkstatt · Baustelle · Gebäude</span>
        <h1>Workshop <b>Pro</b></h1>
        <p>Rechnen, planen, nachschlagen und dokumentieren – für Werkstatt, Baustelle und Gebäude.</p>
        <div className="hero-chips">
          <span><b>{CALC_MODULES.filter((m) => m.status !== 'geplant').length}</b> Module</span>
          <span><b>{searchIndex().length}</b> Rechner & Einträge</span>
          <span><b>{projects.length}</b> {projects.length === 1 ? 'Projekt' : 'Projekte'}</span>
          <span>offline · lokal gespeichert</span>
        </div>
      </div>
      <Card>
        <label className="search big-search"><Search size={20} aria-hidden /><input type="search" value={q} placeholder={`Suchen in ${searchIndex().length} Rechnern, Materialien, Normen …`} aria-label="Globale Suche" onChange={(e) => setQ(e.target.value)} /></label>
        {q.trim().length > 1 && (
          hits.length === 0 ? <p className="muted">Nichts gefunden.</p> : (
            <ul className="search-results">{hits.map((h) => <li key={h.kind + h.path + h.title}><Link to={h.path}><strong>{h.title}</strong> <span className="tag">{h.kind}</span><br /><span className="muted small">{h.sub}</span></Link></li>)}</ul>
          )
        )}
      </Card>
      {(roomsOpen.length > 0 || due.length > 0 || issues > 0 || orders.length > 0 || projectTasks.length > 0 || timers.length > 0) && (
        <Card title="Zu erledigen">
          <ul className="plain-list">
            {roomsOpen.length > 0 && <li><Link to="/raeume"><strong>{roomsOpen.length} Raum/Räume mit offenen Aufgaben oder gesperrt</strong></Link><span className="muted small">{roomsOpen.slice(0, 3).map((r) => r.name).join(', ')}{roomsOpen.length > 3 ? ' …' : ''}</span></li>}
            {timers.map((p) => <li key={p.id}><Link to={`/projekte?id=${p.id}`}><strong>Stoppuhr läuft: {p.name}</strong></Link></li>)}
            {projectTasks.length > 0 && <li><Link to={`/projekte?id=${projectTasks[0].p.id}`}><strong>{projectTasks.length} Projektaufgabe(n) fällig in den nächsten 7 Tagen</strong></Link><span className="muted small">{projectTasks.slice(0, 2).map((x) => `${x.t.title} (${x.p.name})`).join(', ')}{projectTasks.length > 2 ? ' …' : ''}</span></li>}
            {due.length > 0 && <li><Link to="/inventar"><strong>{due.length} Wartung(en) fällig oder überfällig</strong></Link><span className="muted small">{due.slice(0, 2).map((d) => `${d.task.title} (${d.asset.code})`).join(', ')}{due.length > 2 ? ' …' : ''}</span></li>}
            {issues > 0 && <li><Link to="/inventar"><strong>{issues} offene(r) Mangel / Störung</strong></Link></li>}
            {orders.length > 0 && <li><Link to="/lager"><strong>{orders.length} Artikel unter Mindestbestand</strong></Link><span className="muted small">{orders.slice(0, 3).map((o) => o.article.name).join(', ')}{orders.length > 3 ? ' …' : ''}</span></li>}
          </ul>
        </Card>
      )}
      {favs.length > 0 && (
        <Card title="Favoriten">
          <div className="tiles">
            {favs.map((m) => <Link key={m.id} to={m.path} className="tile"><span className={`tile-icon sec-${SECTION_CLASS[m.section] ?? 'x'}`}><m.icon size={22} /></span><strong>{m.title}</strong></Link>)}
          </div>
        </Card>
      )}
      {SECTIONS.filter((sec) => sec !== 'Start' && sec !== 'System').map((sec) => (
        <Card key={sec} title={sec}>
          <div className="tiles">
            {CALC_MODULES.filter((m) => m.section === sec).map((m) => (
              <Link key={m.id} to={m.path} className={`tile ${m.status}`}>
                <span className={`tile-icon sec-${SECTION_CLASS[sec] ?? 'x'}`}><m.icon size={22} /></span>
                <strong>{m.title}</strong>
                <span className="muted small">{m.description}</span>
                {(m.status === 'teilweise' || m.status === 'geplant') && <span className={`tag ${m.status}`}>{STATUS_LABEL[m.status]}</span>}
              </Link>
            ))}
          </div>
        </Card>
      ))}
      <Card title="Aktives Projekt" actions={<Link className="btn small" to="/projekte">Projekte verwalten</Link>}>
        {active ? (
          <>
            <p><strong>{active.name}</strong> <span className="muted">· {active.items.length} gespeicherte Berechnung(en)</span></p>
            <ul className="plain-list">
              {active.items.slice(0, 5).map((i) => (
                <li key={i.id}><span>{i.title} <span className="muted">({SAVED_ROUTES[i.moduleId]?.label ?? i.moduleId})</span></span><span className="muted small">{new Date(i.savedAt).toLocaleDateString('de-DE')}</span></li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">Noch kein Projekt aktiv. Beim ersten Speichern einer Berechnung wird automatisch „Mein Projekt“ angelegt.</p>
        )}
      </Card>
      <p className="muted small">Alle Daten bleiben lokal auf diesem Gerät. Richtwerte sind als solche gekennzeichnet; Herstellerangaben und gültige Normen haben immer Vorrang.</p>
    </>
  );
}
