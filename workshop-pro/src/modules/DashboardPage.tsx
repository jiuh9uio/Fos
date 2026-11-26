import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, ChevronRight, Flame, Search, Trophy } from 'lucide-react';
import { addDays, dueList, today } from '../calc/maintenance';
import { allOpenIssues, useAssetDb } from '../store/assets';
import { orderList, useStock } from '../store/stock';
import { search } from './searchIndex';
import { useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { Card, SECTION_CLASS } from '../ui/components';
import { CALC_MODULES, MODULES, SAVED_ROUTES, SECTIONS, STATUS_LABEL, TASKS } from './registry';
import { erfolgeHeute, useErfolge } from '../ui/reward';
import { openDefects, useRooms } from '../store/rooms';
import { useDueMeters } from '../store/meters';
import { useOverdueLoans } from '../store/loans';
import { PlanToday } from './PlanToday';

export default function DashboardPage() {
  const projects = useProjects();
  const { favorites, activeProjectId } = useSettings();
  const active = projects.find((p) => p.id === activeProjectId);
  const favs = MODULES.filter((m) => favorites.includes(m.id));
  const [q, setQ] = useState('');
  const hits = search(q);
  const assets = useAssetDb().assets;
  const due = dueList(assets, today()).filter((d) => d.info.status === 'ueberfaellig' || d.info.status === 'faellig');
  const deviceIssues = allOpenIssues(assets);
  const issues = deviceIssues.length;
  const orders = orderList(useStock().articles);
  const soon = addDays(today(), 7); // lokaler Kalendertag, nicht UTC
  const projectTasks = projects.flatMap((p) => (p.tasks ?? []).filter((t) => t.status !== 'erledigt' && t.due && t.due <= soon).map((t) => ({ p, t })));
  const timers = projects.filter((p) => p.timer);
  const roomDefects = openDefects(useRooms());
  const dueReadings = useDueMeters();
  const lateLoans = useOverdueLoans();
  const urgent = roomDefects.filter((d) => d.task.priority === 'dringend').length;
  const heute = erfolgeHeute(useErfolge());
  const [task, setTask] = useState<string | null>(null);
  const current = TASKS.find((t) => t.id === task);
  const panel = useRef<HTMLDivElement>(null);
  const pick = (id: string) => setTask((t) => (t === id ? null : id));
  useEffect(() => { if (task) panel.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); }, [task]);
  return (
    <>
      <div className="start-head">
        <h1>Was möchtest du machen?</h1>
        <p className="muted">Tippe auf eine Aufgabe – oder suche einfach danach.</p>
        {(heute.today > 0 || heute.ticks > 0 || heute.streak > 1) && (
          <div className="erfolge" aria-label="Heute geschafft">
            {heute.today > 0 && <span className="erfolg"><Trophy size={18} aria-hidden /><b>{heute.today}</b> heute erledigt</span>}
            {heute.ticks > 0 && <span className="erfolg"><CheckCheck size={18} aria-hidden /><b>{heute.ticks}</b> abgehakt</span>}
            {heute.streak > 1 && <span className="erfolg hot"><Flame size={18} aria-hidden /><b>{heute.streak}</b> Tage in Folge</span>}
          </div>
        )}
      </div>
      <Card>
        <label className="search big-search"><Search size={20} aria-hidden /><input type="search" value={q} placeholder="Suchen, z. B. Fliesen, Drehzahl, Heizkörper …" aria-label="Globale Suche" onChange={(e) => setQ(e.target.value)} /></label>
        {q.trim().length > 1 && (
          hits.length === 0 ? <p className="muted">Nichts gefunden.</p> : (
            <ul className="search-results">{hits.map((h) => <li key={h.kind + h.path + h.title}><Link to={h.path}><strong>{h.title}</strong> <span className="tag">{h.kind}</span><br /><span className="muted small">{h.sub}</span></Link></li>)}</ul>
          )
        )}
      </Card>
      <div className="task-grid">
        {TASKS.map((t) => (
          <button key={t.id} type="button" className={`task tone-${t.tone} ${task === t.id ? 'on' : ''}`} aria-expanded={task === t.id} onClick={() => pick(t.id)}>
            <span className="task-icon"><t.icon size={30} aria-hidden /></span>
            <strong>{t.title}</strong>
            <span className="muted small">{t.hint}</span>
          </button>
        ))}
      </div>
      {current && (
        <div className="task-panel" ref={panel} key={current.id}>
          <h2>{current.title}</h2>
          <div className="choices">
            {current.goals.map((g) => {
              const m = MODULES.find((x) => x.id === g.module)!;
              return (
                <Link key={g.label} to={g.path ?? m.path} className="choice">
                  <span className="choice-icon"><m.icon size={22} aria-hidden /></span>
                  <span><strong>{g.label}</strong><span className="muted small">{g.text}</span></span>
                  <ChevronRight size={20} aria-hidden />
                </Link>
              );
            })}
          </div>
        </div>
      )}
      <PlanToday />
      {(roomDefects.length > 0 || dueReadings.length > 0 || lateLoans.length > 0 || due.length > 0 || issues > 0 || orders.length > 0 || projectTasks.length > 0 || timers.length > 0) && (
        <Card title="Zu erledigen">
          <ul className="plain-list">
            {roomDefects.length + issues > 0 && (() => {
              // Mängel in Räumen und Störungen an Geräten als eine Zeile – Details auf der Mängelliste
              const total = roomDefects.length + issues;
              const sample = [...roomDefects.map((d) => `${d.task.title} (${d.room.name})`), ...deviceIssues.map((i) => `Gerät: ${i.asset.name} – ${i.log.text}`)];
              return <li data-dash-defects><Link to="/raeume?ansicht=maengel"><strong>{total === 1 ? '1 offener Mangel' : `${total} offene Mängel`} ({roomDefects.length} in Räumen, {issues} an Geräten){urgent > 0 ? ` – ${urgent} dringend` : ''}</strong></Link><span className="muted small">{sample.slice(0, 2).join(', ')}{sample.length > 2 ? ' …' : ''}</span></li>;
            })()}
            {lateLoans.length > 0 && <li><Link to="/ausleihe?ansicht=jetzt"><strong>{lateLoans.length === 1 ? '1 Ausleihe überfällig' : `${lateLoans.length} Ausleihen überfällig`}</strong></Link><span className="muted small">{lateLoans.slice(0, 2).map((a) => `${a.item.name} bei ${a.loan.to}`).join(', ')}{lateLoans.length > 2 ? ' …' : ''}</span></li>}
            {dueReadings.length > 0 && <li><Link to="/zaehler?ansicht=runde"><strong>{dueReadings.length === 1 ? '1 Zähler zum Ablesen fällig' : `${dueReadings.length} Zähler zum Ablesen fällig`}</strong></Link><span className="muted small">{dueReadings.slice(0, 2).map((d) => d.meter.name).join(', ')}{dueReadings.length > 2 ? ' …' : ''}</span></li>}
            {timers.map((p) => <li key={p.id}><Link to={`/projekte?id=${p.id}`}><strong>Stoppuhr läuft: {p.name}</strong></Link></li>)}
            {projectTasks.length > 0 && <li><Link to={`/projekte?id=${projectTasks[0].p.id}`}><strong>{projectTasks.length} Projektaufgabe(n) fällig in den nächsten 7 Tagen</strong></Link><span className="muted small">{projectTasks.slice(0, 2).map((x) => `${x.t.title} (${x.p.name})`).join(', ')}{projectTasks.length > 2 ? ' …' : ''}</span></li>}
            {due.length > 0 && <li><Link to="/inventar"><strong>{due.length} Wartung(en) fällig oder überfällig</strong></Link><span className="muted small">{due.slice(0, 2).map((d) => `${d.task.title} (${d.asset.code})`).join(', ')}{due.length > 2 ? ' …' : ''}</span></li>}
            {orders.length > 0 && <li><Link to="/lager?tab=bestellen"><strong>{orders.length} Artikel unter Mindestbestand</strong></Link><span className="muted small">{orders.slice(0, 3).map((o) => o.article.name).join(', ')}{orders.length > 3 ? ' …' : ''}</span></li>}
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
      <details className="all-modules">
        <summary>Alle Funktionen anzeigen</summary>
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
      </details>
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
