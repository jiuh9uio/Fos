import { BackupReminder } from '../ui/DesktopCards';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Plus, Search } from 'lucide-react';
import { addDays, dueList, today } from '../calc/maintenance';
import { allOpenIssues, useAssetDb } from '../store/assets';
import { orderList, useStock } from '../store/stock';
import { search } from './searchIndex';
import { useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { Card, SECTION_CLASS } from '../ui/components';
import { CALC_MODULES, MODULES, SECTIONS, STATUS_LABEL, TASKS } from './registry';
import { openDefects, useRooms } from '../store/rooms';
import { useDueMeters } from '../store/meters';
import { useOverdueLoans } from '../store/loans';
import { PlanToday } from './PlanToday';
import { TabletHome } from '../ui/TabletHome';
import { ProgressCard } from '../ui/ProgressWidgets';
import { usePlan } from '../store/plan';
import { nextTask, progress } from '../calc/project';
import { PROJECT_KINDS } from '../calc/projectWizard';
import { ProjectPic } from './projectPics';

export default function DashboardPage() {
  const projects = useProjects();
  const { favorites } = useSettings();
  const planCount = usePlan().length;
  const favs = MODULES.filter((m) => favorites.includes(m.id));
  const [q, setQ] = useState('');
  const hits = search(q);
  const assets = useAssetDb().assets;
  // auch Aufgaben, die noch nie erledigt wurden („offen“) – sonst erinnert eine neue Prüfaufgabe nie
  const due = dueList(assets, today()).filter((d) => d.info.status === 'ueberfaellig' || d.info.status === 'faellig' || d.info.status === 'offen');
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
  const [task, setTask] = useState<string | null>(null);
  const current = TASKS.find((t) => t.id === task);
  const panel = useRef<HTMLDivElement>(null);
  const pick = (id: string) => setTask((t) => (t === id ? null : id));
  useEffect(() => { if (task) panel.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); }, [task]);
  return (
    <>
      <BackupReminder />
      <TabletHome />
      <div className="start-head">
        <p className="start-date">{new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>Guten {new Date().getHours() < 11 ? 'Morgen' : new Date().getHours() < 18 ? 'Tag' : 'Abend'}</h1>
        <label className="search big-search start-search"><Search size={20} aria-hidden /><input type="search" value={q} placeholder="Suchen, z. B. Fliesen, Drehzahl, Heizkörper …" aria-label="Globale Suche" onChange={(e) => setQ(e.target.value)} /></label>
        {q.trim().length > 1 && (
          <Card>{hits.length === 0 ? <p className="muted">Nichts gefunden.</p> : (
            <ul className="search-results">{hits.map((h) => <li key={h.kind + h.path + h.title}><Link to={h.path}><strong>{h.title}</strong> <span className="tag">{h.kind}</span><br /><span className="muted small">{h.sub}</span></Link></li>)}</ul>
          )}</Card>
        )}
        <ProgressCard />
      </div>
      <RecentProjects />
      <section className="today-grid" aria-label="Heute">
        <PlanToday />
        {planCount === 0 && !(roomDefects.length > 0 || dueReadings.length > 0 || lateLoans.length > 0 || due.length > 0 || issues > 0 || orders.length > 0 || projectTasks.length > 0 || timers.length > 0) && (
          <p className="today-empty" data-today-empty><CheckCircle2 size={20} aria-hidden /> Heute steht nichts an – keine fälligen Aufgaben, Mängel oder Wartungen.</p>
        )}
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
            {due.length > 0 && <li><Link to="/inventar"><strong>{due.length} Wartung(en) fällig, überfällig oder noch nie erledigt</strong></Link><span className="muted small">{due.slice(0, 2).map((d) => `${d.task.title} (${d.asset.code})`).join(', ')}{due.length > 2 ? ' …' : ''}</span></li>}
            {orders.length > 0 && <li><Link to="/inventar?reiter=lager&tab=bestellen"><strong>{orders.length} Artikel unter Mindestbestand</strong></Link><span className="muted small">{orders.slice(0, 3).map((o) => o.article.name).join(', ')}{orders.length > 3 ? ' …' : ''}</span></li>}
          </ul>
        </Card>
      )}
      </section>
      <h2 className="start-h2">Was möchtest du machen?</h2>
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
      <p className="muted small">Alle Daten bleiben lokal auf diesem Gerät. Richtwerte sind als solche gekennzeichnet; Herstellerangaben und gültige Normen haben immer Vorrang.</p>
    </>
  );
}

/** Ganz oben: die laufenden Projekte mit Fortschritt und nächstem Schritt – ein Tipp führt direkt hinein. */
function RecentProjects() {
  const projects = useProjects();
  const open = projects.filter((p) => p.status !== 'abgeschlossen').sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')).slice(0, 4);
  return (
    <section className="recent-projects" aria-label="Aktuelle Projekte" data-recent-projects>
      <div className="rp-head">
        <h2 className="start-h2">Aktuelle Projekte</h2>
        {projects.length > 0 && <Link to="/projekte" className="small">Alle Projekte ({projects.length})</Link>}
      </div>
      <div className="rp-grid">
        {open.map((p) => {
          const tasks = p.tasks ?? [], pct = progress(tasks), nx = nextTask(tasks);
          return (
            <Link key={p.id} to={`/projekte?id=${p.id}`} className="rp-card" data-project={p.name}>
              <span className="rp-pic"><ProjectPic kind={p.kind} sub={p.sub} size={56} /></span>
              <span className="rp-body">
                <strong className="rp-name">{p.name}</strong>
                <span className="small muted">{p.kind ? PROJECT_KINDS.find((k) => k.id === p.kind)?.label : 'Projekt'}{tasks.length ? ` · ${Math.round(pct)} %` : ''}</span>
                {tasks.length > 0 && <span className="rp-bar"><i style={{ width: `${pct}%` }} /></span>}
                {nx && <span className="small rp-next">Als Nächstes: {nx.title}</span>}
              </span>
            </Link>
          );
        })}
        <Link to="/projekte?neu=1" className="rp-card rp-new" data-new-project>
          <span className="rp-plus"><Plus size={24} aria-hidden /></span>
          <span className="rp-body"><strong>Neues Projekt</strong><span className="small muted">Raum, Wand verkleiden, Möbel, Reparatur …</span></span>
        </Link>
      </div>
    </section>
  );
}

