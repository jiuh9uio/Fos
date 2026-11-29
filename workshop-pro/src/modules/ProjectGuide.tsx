import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, MapPin, Pencil, Trophy, X } from 'lucide-react';
import { attempt } from './FloorShared';
import { RoomTaskMap } from './RoomTaskMap';
import { FigureStats, RoomSketch } from './ProjectWizard';
import type { ProjectTask } from '../calc/project';
import { ceilingNote, draftsFor, PROJECT_KINDS, roomFigures, taskZone, type StepAction } from '../calc/projectWizard';
import { readDraft, replaceDraft, updateProject, type Project } from '../store/projects';
import { updateSettings } from '../store/settings';
import { useRooms } from '../store/rooms';
import { Card, Notice } from '../ui/components';
import { reward } from '../ui/reward';
import './projectwizard.css';
import { ProjectPic } from './projectPics';

/** Bereitet die Rechner mit den Projektdaten vor (Entwürfe schreiben) und liefert das Ziel. */
export function startStep(p: Project, t: ProjectTask): string | null {
  // erst das Projekt aktiv setzen – die Rechner-Stände gehören zu diesem Projekt
  updateSettings({ activeProjectId: p.id });
  if (t.action && t.action !== 'skizze') for (const [moduleId, draft] of draftsFor(t.action as StepAction, p.room, (m) => readDraft(m, null), p.zone)) replaceDraft(moduleId, draft, `Projekt „${p.name}“: ${t.title}`);
  return t.path ?? null;
}

/** Geführter Ablauf eines Projekts aus dem Konfigurator: nächster Schritt groß, jeder Schritt mit „Los“. */
export interface RoomSelection { sel: string | null; setSel: (id: string | null) => void; placing: boolean; setPlacing: (v: boolean) => void }

export function ProjectGuide({ p, room: rs }: { p: Project; room?: RoomSelection }) {
  const navigate = useNavigate();
  const rooms = useRooms();
  const [editing, setEditing] = useState(false);
  const [ownSel, setOwnSel] = useState<string | null>(null);
  const [ownPlacing, setOwnPlacing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sel = rs?.sel ?? ownSel, setSel = rs?.setSel ?? setOwnSel, placing = rs?.placing ?? ownPlacing, setPlacing = rs?.setPlacing ?? setOwnPlacing;
  const tasks = p.tasks ?? [];
  const guided = tasks.filter((t) => t.guided || t.hint !== undefined || t.path || t.action);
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
    let path: string | null;
    try { path = startStep(p, t); setErr(null); } catch (e) { setErr(e instanceof Error ? e.message : 'Der Rechner ließ sich nicht vorbereiten – bitte die Raumskizze prüfen.'); return; }
    if (t.status === 'offen') setTask(t.id, { status: 'laeuft' });
    if (path) navigate(path);
  };
  const decke = guided.some((t) => t.action === 'abhaengen') && figs?.value ? ceilingNote(figs.value) : '';

  return (
    <>
      <Card title={`So geht es weiter${kind ? ` – ${kind.label}` : ''}`}>
        <span className="pg-pic"><ProjectPic kind={p.kind} sub={p.sub} size={96} /></span>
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
          {guided.map((t) => (
            <li key={t.id} className={`${t.status === 'erledigt' ? 'done' : ''} ${next?.id === t.id ? 'next' : ''}`} data-guided={t.title}>
              <button type="button" className="g-n" aria-label={t.status === 'erledigt' ? `${t.title}: wieder öffnen` : `${t.title}: erledigt`} onClick={() => toggle(t)}>{t.status === 'erledigt' ? <Check size={18} /> : tasks.indexOf(t) + 1}</button>
              <div className={`grow ${p.room ? 'g-pick' : ''} ${sel === t.id ? 'picked' : ''}`} onClick={() => { if (p.room) setSel(sel === t.id ? null : t.id); }}><div className="g-title">{t.title}</div>{t.hint && <div className="small muted">{t.hint}</div>}</div>
              {t.path && <button type="button" className="btn small" onClick={() => go(t)}>Los <ArrowRight size={14} /></button>}
            </li>
          ))}
        </ol>
        {err && <Notice kind="error">{err}</Notice>}
        <p className="muted small">„Los“ öffnet den passenden Rechner – {p.room ? 'mit den Maßen aus der Skizze schon eingetragen. ' : ''}Was du dort speicherst, landet in diesem Projekt.</p>
      </Card>
      {p.room && (
        <Card title="Der Raum" actions={<button className="btn small" onClick={() => setEditing((v) => !v)}><Pencil size={14} /> {editing ? 'Fertig' : 'Skizze ändern'}</button>}>
          {hotel && <p className="small">Raum im Haus: <Link to={`/raeume?id=${hotel.id}`}>{hotel.name}</Link></p>}
          {editing
            ? <RoomSketch room={p.room} onChange={(room) => updateProject(p.id, { room })} />
            : (() => {
              const cur = tasks.find((t) => t.id === sel);
              return (
                <div id="raum-plan">
                  <RoomTaskMap plan={p.room.plan} height={p.room.height} heights={p.room.survey?.heights.length ? p.room.survey.heights : undefined} tasks={tasks} selected={sel} onSelect={setSel} placing={placing} onPlace={(x, y) => { if (cur) { setTask(cur.id, { mark: { x, y } }); reward('tick', 'Stelle markiert'); } setPlacing(false); }} />
                  <div className="rtm-chips" role="group" aria-label="Aufgabe im Raum zeigen">
                    {tasks.map((t, i) => <button key={t.id} type="button" className={`rtm-chip ${sel === t.id ? 'on' : ''} ${t.status}`} aria-pressed={sel === t.id} data-chip={t.title} onClick={() => { setPlacing(false); setSel(sel === t.id ? null : t.id); }}><span className="rtm-n">{i + 1}</span>{t.title}{(t.mark || taskZone(t.action)) && <MapPin size={13} />}</button>)}
                  </div>
                  {cur && !taskZone(cur.action) && (
                    <div className="variants">
                      <button type="button" className={`btn ${placing ? 'active' : 'primary'}`} onClick={() => setPlacing(!placing)}><MapPin size={16} /> {placing ? 'Abbrechen' : cur.mark ? 'Stelle neu setzen' : 'Stelle im Raum markieren'}</button>
                      {cur.mark && <button type="button" className="btn ghost" onClick={() => setTask(cur.id, { mark: null })}><X size={16} /> Markierung entfernen</button>}
                    </div>
                  )}
                </div>
              );
            })()}
          {figs?.error ? <Notice kind="error">{figs.error}</Notice> : figs?.value && <FigureStats f={figs.value} />}
          {decke && <Notice kind="warn">{decke}</Notice>}
        </Card>
      )}
    </>
  );
}
