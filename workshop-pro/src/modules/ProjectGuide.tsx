import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Pencil, Trophy } from 'lucide-react';
import { attempt } from './FloorShared';
import { PlanSvg } from './FloorPlanner';
import { FigureStats, RoomSketch } from './ProjectWizard';
import { planGeometry } from '../calc/floorplan';
import type { ProjectTask } from '../calc/project';
import { ceilingNote, draftsFor, PROJECT_KINDS, roomFigures, type StepAction } from '../calc/projectWizard';
import { readDraft, updateProject, writeDraft, type Project } from '../store/projects';
import { updateSettings } from '../store/settings';
import { useRooms } from '../store/rooms';
import { Card, Notice } from '../ui/components';
import { reward } from '../ui/reward';
import './projectwizard.css';

/** Bereitet die Rechner mit den Projektdaten vor (Entwürfe schreiben) und liefert das Ziel. */
export function startStep(p: Project, t: ProjectTask): string | null {
  if (t.action && t.action !== 'skizze') for (const [moduleId, draft] of draftsFor(t.action as StepAction, p.room, (m) => readDraft(m, null))) writeDraft(moduleId, draft);
  updateSettings({ activeProjectId: p.id });
  return t.path ?? null;
}

/** Geführter Ablauf eines Projekts aus dem Konfigurator: nächster Schritt groß, jeder Schritt mit „Los“. */
export function ProjectGuide({ p }: { p: Project }) {
  const navigate = useNavigate();
  const rooms = useRooms();
  const [editing, setEditing] = useState(false);
  const tasks = p.tasks ?? [];
  const guided = tasks.filter((t) => t.hint !== undefined || t.path || t.action);
  const geo = useMemo(() => (p.room ? attempt(() => planGeometry(p.room!.plan, 0)) : null), [p.room]);
  const figs = useMemo(() => (p.room ? attempt(() => roomFigures(p.room!)) : null), [p.room]);
  if (!p.kind) return null;
  const next = guided.find((t) => t.status !== 'erledigt');
  const kind = PROJECT_KINDS.find((k) => k.id === p.kind);
  const hotel = rooms.find((r) => r.id === p.hotelRoomId);
  const setTask = (id: string, patch: Partial<ProjectTask>) => updateProject(p.id, { tasks: tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const toggle = (t: ProjectTask) => {
    const done = t.status !== 'erledigt';
    setTask(t.id, { status: done ? 'erledigt' : 'offen' });
    if (done) {
      const rest = guided.filter((x) => x.id !== t.id && x.status !== 'erledigt').length;
      reward(rest === 0 ? 'big' : 'done', rest === 0 ? 'Alle Schritte erledigt!' : `${t.title} – erledigt`);
    }
  };
  const go = (t: ProjectTask) => {
    const path = startStep(p, t);
    if (t.status === 'offen') setTask(t.id, { status: 'laeuft' });
    if (path) navigate(path);
  };
  const decke = guided.some((t) => t.action === 'abhaengen') && figs?.value ? ceilingNote(figs.value) : '';

  return (
    <>
      <Card title={`So geht es weiter${kind ? ` – ${kind.label}` : ''}`}>
        {next ? (
          <div className="pw-nav" style={{ justifyContent: 'flex-start', margin: '0 0 0.8rem' }}>
            <button className="btn primary big-btn" data-next={next.title} onClick={() => (next.path ? go(next) : toggle(next))}>
              {next.path ? <>Weiter: {next.title} <ArrowRight size={20} /></> : <><Check size={20} /> {next.title} – erledigt</>}
            </button>
          </div>
        ) : (
          <Notice kind="ok"><Trophy size={16} /> Alle Schritte erledigt. {p.status !== 'abgeschlossen' && <button className="btn small" onClick={() => { updateProject(p.id, { status: 'abgeschlossen' }); reward('big', 'Projekt abgeschlossen'); }}>Projekt abschließen</button>}</Notice>
        )}
        <ol className="guided">
          {guided.map((t, i) => (
            <li key={t.id} className={`${t.status === 'erledigt' ? 'done' : ''} ${next?.id === t.id ? 'next' : ''}`} data-guided={t.title}>
              <button type="button" className="g-n" aria-label={t.status === 'erledigt' ? `${t.title}: wieder öffnen` : `${t.title}: erledigt`} onClick={() => toggle(t)}>{t.status === 'erledigt' ? <Check size={18} /> : i + 1}</button>
              <div className="grow"><div className="g-title">{t.title}</div>{t.hint && <div className="small muted">{t.hint}</div>}</div>
              {t.path && <button type="button" className="btn small" onClick={() => go(t)}>Los <ArrowRight size={14} /></button>}
            </li>
          ))}
        </ol>
        <p className="muted small">„Los“ öffnet den passenden Rechner – {p.room ? 'mit den Maßen aus der Skizze schon eingetragen. ' : ''}Was du dort speicherst, landet in diesem Projekt.</p>
      </Card>
      {p.room && (
        <Card title="Der Raum" actions={<button className="btn small" onClick={() => setEditing((v) => !v)}><Pencil size={14} /> {editing ? 'Fertig' : 'Skizze ändern'}</button>}>
          {hotel && <p className="small">Raum im Haus: <Link to={`/raeume?id=${hotel.id}`}>{hotel.name}</Link></p>}
          {editing
            ? <RoomSketch plan={p.room.plan} onChange={(plan) => updateProject(p.id, { room: { ...p.room!, plan } })} />
            : geo?.value && <div className="guided-plan"><PlanSvg plan={p.room.plan} geo={geo.value} /></div>}
          {figs?.error ? <Notice kind="error">{figs.error}</Notice> : figs?.value && <FigureStats f={figs.value} />}
          {decke && <Notice kind="warn">{decke}</Notice>}
        </Card>
      )}
    </>
  );
}
