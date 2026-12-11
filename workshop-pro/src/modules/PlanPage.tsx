import { CalendarDays as TiCalendarDays, List as TiList, Plus as TiPlus, Sun as TiSun } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, History, MapPin, Pause, Pencil, Play, Plus, Printer, SkipForward, StickyNote, Trash2, Undo2 } from 'lucide-react';
import { addDays, daysBetween, describeRule, fmtDate, fmtDay, isDate, mondayOf, nextDue, normalizeRule, parts, relDay, RULE_KINDS, RULE_LABEL, todayStr, upcoming, weekday, WEEKDAY_LONG, WEEKDAY_SHORT, type RuleKind } from '../calc/recurrence';
import { GUIDES, GUIDE_TRADES } from '../data/guides';
import { PLAN_TEMPLATES, TEMPLATE_GROUPS, type PlanTemplate } from '../data/planTemplates';
import { addPlanTask, completePlanTask, planStore, dueToday, doneTodayCount, removePlanTask, setPlanPaused, skipPlanTask, tasksOnDay, undoPlanEntry, updatePlanTask, usePlan, type DueItem, type PlanTask } from '../store/plan';
import { addRoomTask, useRooms, type HotelRoom, type Priority } from '../store/rooms';
import { Card, Field, Notice, PageHeader, Stat, Tabs, type TabDef } from '../ui/components';
import { reward } from '../ui/reward';
import { DUE_LABEL, dueList, needsResult } from '../calc/maintenance';
import { addLog, useAssetDb } from '../store/assets';
import './plan.css';

export const PLAN_MODULE = 'plan';
type View = 'heute' | 'woche' | 'alle' | 'neu';
const VIEWS: TabDef<View>[] = [
  { id: 'heute', hint: 'Was heute dran ist', icon: TiSun, label: 'Heute' },
  { id: 'woche', hint: 'Die nächsten Tage', icon: TiCalendarDays, label: 'Woche' },
  { id: 'alle', hint: 'Alles auf einen Blick', icon: TiList, label: 'Alle Aufgaben' },
  { id: 'neu', hint: 'Etwas eintragen', icon: TiPlus, label: 'Neue Aufgabe' },
];

const roomName = (rooms: HotelRoom[], id?: string) => (id ? rooms.find((r) => r.id === id)?.name : undefined);
const guideOf = (id?: string) => (id ? GUIDES.find((g) => g.id === id) : undefined);
const dur = (m?: number) => (m ? (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`) : '');

/** Hausmeister-Plan: wiederkehrende Aufgaben, heute abhaken, Woche planen und drucken. */
export default function PlanPage() {
  const [params, setParams] = useSearchParams();
  const tasks = usePlan();
  const today = todayStr();
  const fromUrl = params.get('ansicht') as View | null;
  const [view, setViewState] = useState<View>(() => (fromUrl && VIEWS.some((v) => v.id === fromUrl) ? fromUrl : tasks.length ? 'heute' : 'neu'));
  const [editing, setEditing] = useState<PlanTask | null>(null);
  const setView = (v: View) => {
    setViewState(v);
    if (v !== 'neu') setEditing(null);
    const p = new URLSearchParams(params); p.set('ansicht', v); setParams(p, { replace: true });
  };

  return (
    <>
      <PageHeader moduleId={PLAN_MODULE} title="Hausmeister-Plan" subtitle="Alles, was heute dran ist: wiederkehrende Aufgaben und fällige Wartungen an Geräten – abhaken, fertig." />
      <Tabs menu="Was möchtest du machen?" tone="betrieb" value={view} onChange={setView} tabs={VIEWS.map((v) => (v.id === 'neu' && editing ? { ...v, label: 'Aufgabe bearbeiten' } : v))} />
      {view === 'heute' && <TodayView tasks={tasks} today={today} onNew={() => setView('neu')} />}
      {view === 'woche' && <WeekView tasks={tasks} today={today} />}
      {view === 'alle' && <AllView tasks={tasks} today={today} onEdit={(t) => { setEditing(t); setViewState('neu'); }} onNew={() => setView('neu')} />}
      {view === 'neu' && <PlanEditor key={editing?.id ?? 'neu'} editing={editing} today={today} onSaved={(due) => { setEditing(null); setView(due <= today ? 'heute' : 'alle'); }} onCancel={editing ? () => { setEditing(null); setView('alle'); } : undefined} />}
    </>
  );
}

// ───────────────────────── Heute ─────────────────────────

/**
 * Fällige Wartungen und Prüfungen der Geräte und Anlagen (aus „Werkstatt & Lager“) – damit alles, was heute
 * zu tun ist, an einer Stelle steht. Eingetragen wird beim Gerät; hier wird nur angezeigt und verlinkt.
 */
function MaintenanceDue({ today }: { today: string }) {
  const db = useAssetDb();
  const rows = dueList(db.assets, today).filter((r) => r.info.status === 'ueberfaellig' || r.info.status === 'faellig' || r.info.status === 'offen'); // wie auf der Startseite: auch noch nie Erledigtes
  if (rows.length === 0) return null;
  return (
    <Card title={`Wartung und Prüfung an Geräten (${rows.length})`}>
      <ul className="plain-list" data-plan-maintenance>
        {rows.map(({ asset, task, info }) => (
          <li key={task.id}>
            <Link className="linklike grow" to={`/inventar?id=${encodeURIComponent(asset.id)}`}><strong>{task.title}</strong> – {asset.code} {asset.name}<br /><span className="small muted">fällig {fmtDay(info.nextDue ?? today)}</span></Link>
            <span className={`badge ${info.status === 'ueberfaellig' ? 'bad' : ''}`}>{DUE_LABEL[info.status]}</span>
            {needsResult(asset.kind, task.title)
              ? <Link className="btn small no-print" data-plan-mresult to={`/inventar?id=${encodeURIComponent(asset.id)}`}>Ergebnis eintragen</Link>
              : <button className="btn small no-print" data-plan-mdone onClick={() => { addLog(asset.id, { date: today, type: 'wartung', text: `${task.title} – erledigt (im Hausmeister-Plan abgehakt)`, measurements: '', cost: 0, by: '', taskId: task.id }); reward('tick', `Erledigt: ${task.title}`); }}><Check size={14} /> Erledigt</button>}
          </li>
        ))}
      </ul>
      <p className="small muted">Einfache Wartung hakst du hier mit „Erledigt“ ab. Prüfungen brauchen ein Ergebnis (bestanden oder nicht) – das trägst du beim Gerät ein.</p>
    </Card>
  );
}

interface JustDone { id: string; title: string; kind: 'done' | 'skip'; next: string }

function TodayView({ tasks, today, onNew }: { tasks: PlanTask[]; today: string; onNew: () => void }) {
  const rooms = useRooms();
  const due = dueToday(tasks, today);
  const [just, setJust] = useState<JustDone[]>([]);
  const overdue = due.filter((d) => d.overdue > 0).length;
  const minutes = due.reduce((a, d) => a + (d.task.minutes ?? 0), 0);
  const tomorrow = tasksOnDay(tasks, addDays(today, 1), today).filter((x) => x.status === 'offen');
  const week = Array.from({ length: 5 }, (_, i) => addDays(today, i + 2)).map((d) => ({ d, items: tasksOnDay(tasks, d, today).filter((x) => x.status === 'offen') })).filter((x) => x.items.length > 0);

  if (tasks.length === 0) {
    return (
      <>
        <Card>
          <p>Noch keine Aufgaben im Plan. Am schnellsten geht es mit einer Vorlage – z. B. „Müll rausstellen“ oder „Heizungsdruck ablesen“.</p>
          <button className="btn primary big-btn" onClick={onNew}><Plus size={22} /> Erste Aufgabe anlegen</button>
        </Card>
        <MaintenanceDue today={today} />
      </>
    );
  }

  const finish = (item: DueItem, kind: 'done' | 'skip', note?: string) => {
    const t = kind === 'done' ? completePlanTask(item.task.id, note, today) : skipPlanTask(item.task.id, today);
    if (!t) return;
    const left = due.length - 1;
    setJust((j) => [{ id: t.id, title: t.title, kind, next: nextDue(t) }, ...j.filter((x) => x.id !== t.id)]);
    if (kind === 'skip') reward('tick', `Übersprungen: ${t.title}`);
    else if (left === 0) reward('big', 'Alles für heute geschafft!');
    else reward('done', `Erledigt: ${t.title}`);
  };
  const undo = (id: string) => { undoPlanEntry(id); setJust((j) => j.filter((x) => x.id !== id)); };

  return (
    <>
      <div className="stats">
        <Stat primary label="Heute dran" value={due.length} sub={minutes ? `ca. ${dur(minutes)}` : undefined} />
        <Stat label="Davon überfällig" value={overdue} />
        <Stat label="Heute erledigt" value={doneTodayCount(tasks, today)} />
      </div>
      <Card title={`Heute, ${fmtDay(today)}`}>
        {due.length === 0 ? (
          <Notice kind="ok">Für heute ist alles erledigt. Gut gemacht!</Notice>
        ) : (
          <ul className="plan-list">
            {due.map((item) => <DueRow key={item.task.id} item={item} rooms={rooms} onFinish={finish} />)}
          </ul>
        )}
        {just.length > 0 && (
          <>
            <h3 className="sub-h">Geschafft</h3>
            <ul className="plan-list">
              {just.map((j) => (
                <li key={j.id} className={`plan-item is-done ${j.kind}`} data-plan-done={j.title}>
                  <span className="plan-check on" aria-hidden><Check size={26} /></span>
                  <span className="plan-body">
                    <strong>{j.title}</strong>
                    <span className="muted small">{j.kind === 'skip' ? 'Übersprungen' : 'Erledigt'} · Nächstes Mal: <b data-plan-next>{relDay(j.next, today)}</b>{relDay(j.next, today) !== fmtDay(j.next) ? ` (${fmtDay(j.next)})` : ''}</span>
                  </span>
                  <button className="btn small ghost" onClick={() => undo(j.id)}><Undo2 size={14} /> Rückgängig</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <MaintenanceDue today={today} />
      <div className="plan-preview">
        <Card title="Morgen">
          {tomorrow.length === 0 ? <p className="muted">Nichts geplant.</p> : <ul className="plan-mini">{tomorrow.map((x) => <li key={x.task.id}>{x.task.title}{roomName(rooms, x.task.roomId) && <span className="muted small"> · {roomName(rooms, x.task.roomId)}</span>}</li>)}</ul>}
        </Card>
        <Card title="Diese Woche">
          {week.length === 0 ? <p className="muted">In den nächsten Tagen nichts weiter geplant.</p> : (
            <ul className="plan-mini">
              {week.map((w) => <li key={w.d}><b>{fmtDay(w.d)}</b> <span>{w.items.map((x) => x.task.title).join(', ')}</span></li>)}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function DueRow({ item, rooms, onFinish }: { item: DueItem; rooms: HotelRoom[]; onFinish: (item: DueItem, kind: 'done' | 'skip', note?: string) => void }) {
  const { task } = item;
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [defect, setDefect] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const room = roomName(rooms, task.roomId);
  const guide = guideOf(task.guideId);
  const done = () => {
    if (leaving) return;
    setLeaving(true);
    onFinish(item, 'done', note);
  };
  return (
    <li className={`plan-item ${item.overdue ? 'overdue' : ''} ${leaving ? 'leaving' : ''}`} data-plan-task={task.title}>
      <button type="button" className="plan-check" aria-label={`${task.title} erledigt`} onClick={done}><Check size={26} /></button>
      <span className="plan-body">
        <strong>{task.title}</strong>
        <span className="plan-meta muted small">
          {item.overdue > 0 && <span className="badge bad">{item.overdue === 1 ? 'seit gestern überfällig' : `seit ${item.overdue} Tagen überfällig`}</span>}
          {room && <span><MapPin size={13} aria-hidden /> {room}</span>}
          {task.minutes && <span><Clock size={13} aria-hidden /> {dur(task.minutes)}</span>}
          <span>{describeRule(task.rule, task.start)}</span>
        </span>
        {task.note && <span className="small plan-note">{task.note}</span>}
        <span className="plan-actions">
          {guide && <Link className="btn small" to={`/anleitungen?id=${guide.id}`}><BookOpen size={14} /> Anleitung</Link>}
          <button type="button" className={`btn small ${noteOpen ? 'active' : ''}`} aria-pressed={noteOpen} onClick={() => setNoteOpen((v) => !v)}><StickyNote size={14} /> Notiz</button>
          <button type="button" className={`btn small ${defect ? 'active' : ''}`} aria-pressed={defect} onClick={() => setDefect((v) => !v)}><AlertTriangle size={14} /> Mangel gefunden</button>
          <button type="button" className="btn small ghost" onClick={() => onFinish(item, 'skip')}><SkipForward size={14} /> Heute überspringen</button>
        </span>
        {noteOpen && (
          <span className="plan-inline">
            <input type="text" value={note} placeholder="z. B. Druck im markierten Bereich, alles in Ordnung" aria-label={`Notiz zu ${task.title}`} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') done(); }} />
            <button type="button" className="btn primary" onClick={done}><Check size={16} /> Mit Notiz erledigt</button>
          </span>
        )}
        {defect && <DefectForm task={task} rooms={rooms} onDone={() => setDefect(false)} />}
      </span>
    </li>
  );
}

/** „Mangel gefunden“: legt beim Raum eine offene Aufgabe an (Räume & Mängel). */
function DefectForm({ task, rooms, onDone }: { task: PlanTask; rooms: HotelRoom[]; onDone: () => void }) {
  const linked = rooms.find((r) => r.id === task.roomId);
  const [roomId, setRoomId] = useState(linked?.id ?? '');
  const [text, setText] = useState('');
  const [prio, setPrio] = useState<Priority>('normal');
  if (rooms.length === 0) {
    return <span className="plan-inline"><span className="small">Mängel werden bei einem Raum notiert. Es sind noch keine Räume angelegt. <Link to="/raeume">Räume anlegen</Link></span></span>;
  }
  const target = rooms.find((r) => r.id === roomId);
  const save = () => {
    if (!target || !text.trim()) return;
    addRoomTask(target.id, text.trim(), prio);
    reward('tick', `Mangel notiert: ${target.name}`);
    onDone();
  };
  return (
    <form className="plan-defect" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {linked ? <span className="small">Wird notiert bei <b>{linked.name}</b> (Räume &amp; Mängel).</span> : (
        <Field label="In welchem Raum?">
          <select value={roomId} onChange={(e) => setRoomId(e.target.value)} aria-label="Raum für den Mangel">
            <option value="">Bitte wählen …</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}{r.area ? ` (${r.area})` : ''}</option>)}
          </select>
        </Field>
      )}
      <input type="text" value={text} placeholder="Was ist los? z. B. Lampe im Flur defekt" aria-label="Mangel beschreiben" onChange={(e) => setText(e.target.value)} />
      <div className="choice-row" role="group" aria-label="Dringlichkeit">
        <button type="button" className={`choice-btn ${prio === 'normal' ? 'on' : ''}`} aria-pressed={prio === 'normal'} onClick={() => setPrio('normal')}>Normal</button>
        <button type="button" className={`choice-btn urgent ${prio === 'dringend' ? 'on' : ''}`} aria-pressed={prio === 'dringend'} onClick={() => setPrio('dringend')}>Dringend</button>
      </div>
      <button className="btn primary" type="submit" disabled={!target || !text.trim()}><Plus size={16} /> Mangel notieren</button>
    </form>
  );
}

// ───────────────────────── Woche ─────────────────────────

const STATUS_TEXT = { erledigt: 'erledigt', uebersprungen: 'übersprungen', ueberfaellig: 'überfällig', offen: '' } as const;

function WeekView({ tasks, today }: { tasks: PlanTask[]; today: string }) {
  const rooms = useRooms();
  const [monday, setMonday] = useState(() => mondayOf(today));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const kw = isoWeek(monday);
  return (
    <Card className="plan-week-card" title={<span>Woche {kw} <span className="muted small">· {fmtDate(days[0])} – {fmtDate(days[6])}</span></span>} actions={
      <span className="no-print plan-week-nav">
        <button className="btn small" aria-label="Vorige Woche" onClick={() => setMonday((m) => addDays(m, -7))}><ChevronLeft size={16} /></button>
        {monday !== mondayOf(today) && <button className="btn small" onClick={() => setMonday(mondayOf(today))}>Diese Woche</button>}
        <button className="btn small" aria-label="Nächste Woche" onClick={() => setMonday((m) => addDays(m, 7))}><ChevronRight size={16} /></button>
        <button className="btn small" onClick={() => window.print()}><Printer size={16} /> Drucken</button>
      </span>
    }>
      <p className="print-only plan-print-head">Hausmeister-Plan · Woche {kw} · {fmtDate(days[0])} – {fmtDate(days[6])}</p>
      {tasks.length === 0 && <p className="muted">Noch keine Aufgaben im Plan.</p>}
      <div className="plan-week">
        {days.map((d) => {
          const items = tasksOnDay(tasks, d, today);
          return (
            <section key={d} className={`plan-day ${d === today ? 'today' : ''}`} aria-label={`${WEEKDAY_LONG[weekday(d) - 1]}, ${fmtDate(d)}`}>
              <h3><span>{WEEKDAY_SHORT[weekday(d) - 1]}</span> {String(parts(d).d).padStart(2, '0')}.{String(parts(d).m).padStart(2, '0')}.{d === today && <span className="badge good">heute</span>}</h3>
              {items.length === 0 ? <p className="muted small plan-empty">–</p> : (
                <ul>
                  {items.map((x) => (
                    <li key={x.task.id} className={`plan-chip ${x.status}`}>
                      <span className="plan-box" aria-hidden>{x.status === 'erledigt' ? '✓' : ''}</span>
                      <span>
                        {x.task.title}
                        {roomName(rooms, x.task.roomId) && <span className="muted small"> · {roomName(rooms, x.task.roomId)}</span>}
                        {x.status !== 'offen' && <span className="small plan-chip-state"> {STATUS_TEXT[x.status]}{x.entry && x.entry.date !== d ? ` am ${fmtDay(x.entry.date)}` : ''}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </Card>
  );
}

/** Kalenderwoche nach ISO 8601 (die Woche mit dem 4. Januar ist KW 1). */
function isoWeek(s: string): number {
  const thursday = addDays(s, 4 - weekday(s));
  return daysBetween(mondayOf(`${parts(thursday).y}-01-04`), mondayOf(thursday)) / 7 + 1;
}

// ───────────────────────── Alle Aufgaben ─────────────────────────

function AllView({ tasks, today, onEdit, onNew }: { tasks: PlanTask[]; today: string; onEdit: (t: PlanTask) => void; onNew: () => void }) {
  const rooms = useRooms();
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const sorted = useMemo(() => [...tasks].sort((a, b) => Number(a.paused) - Number(b.paused) || nextDue(a).localeCompare(nextDue(b)) || a.title.localeCompare(b.title, 'de')), [tasks]);
  if (tasks.length === 0) return <Card><p className="muted">Noch keine Aufgaben.</p><button className="btn primary" onClick={onNew}><Plus size={16} /> Neue Aufgabe</button></Card>;
  return (
    <Card title={`${tasks.length} Aufgabe${tasks.length === 1 ? '' : 'n'}`} actions={<button className="btn small primary" onClick={onNew}><Plus size={16} /> Neue Aufgabe</button>}>
      <ul className="plan-all">
        {sorted.map((t) => {
          const due = nextDue(t), room = roomName(rooms, t.roomId), guide = guideOf(t.guideId);
          return (
            <li key={t.id} className={t.paused ? 'paused' : ''} data-plan-row={t.title}>
              <div className="plan-all-head">
                <span className="plan-body">
                  <strong>{t.title}</strong>{t.paused && <span className="badge warn">pausiert</span>}
                  <span className="plan-meta muted small">
                    <span><CalendarDays size={13} aria-hidden /> {describeRule(t.rule, t.start)}</span>
                    {!t.paused && <span className={due < today ? 'plan-late' : ''}>Nächstes Mal: {relDay(due, today)}{relDay(due, today) !== fmtDay(due) ? ` (${fmtDay(due)})` : ''}</span>}
                    {room && <span><MapPin size={13} aria-hidden /> {room}</span>}
                    {t.minutes && <span><Clock size={13} aria-hidden /> {dur(t.minutes)}</span>}
                    {guide && <Link to={`/anleitungen?id=${guide.id}`}><BookOpen size={13} aria-hidden /> {guide.title}</Link>}
                  </span>
                  {t.note && <span className="small plan-note">{t.note}</span>}
                </span>
              </div>
              <div className="plan-actions">
                <button className="btn small" onClick={() => onEdit(t)}><Pencil size={14} /> Bearbeiten</button>
                <button className="btn small" onClick={() => { setPlanPaused(t.id, !t.paused, today); reward('tick', t.paused ? `Fortgesetzt: ${t.title}` : `Pausiert: ${t.title}`); }}>{t.paused ? <><Play size={14} /> Fortsetzen</> : <><Pause size={14} /> Pausieren</>}</button>
                <button className={`btn small ${open === t.id ? 'active' : ''}`} aria-expanded={open === t.id} onClick={() => setOpen((o) => (o === t.id ? null : t.id))}><History size={14} /> Verlauf ({t.history.length})</button>
                {confirm === t.id ? (
                  <>
                    <button className="btn small danger" onClick={() => { removePlanTask(t.id); setConfirm(null); }}><Trash2 size={14} /> Wirklich löschen</button>
                    <button className="btn small ghost" onClick={() => setConfirm(null)}>Abbrechen</button>
                  </>
                ) : <button className="btn small ghost" onClick={() => setConfirm(t.id)}><Trash2 size={14} /> Löschen</button>}
              </div>
              {open === t.id && (
                t.history.length === 0 ? <p className="muted small">Noch nie erledigt.</p> : (
                  <ol className="plan-history">
                    {[...t.history].reverse().map((e, i) => (
                      <li key={e.id}>
                        <span className={e.kind === 'done' ? 'ok-mark' : 'muted'}>{e.kind === 'done' ? '✓ erledigt' : '↷ übersprungen'}</span>
                        <span>{fmtDay(e.date)} {parts(e.date).y}{e.due !== e.date ? <span className="muted small"> (fällig war {fmtDay(e.due)})</span> : null}</span>
                        {e.note && <span className="small">„{e.note}“</span>}
                        {i === 0 && <button className="btn small ghost" onClick={() => undoPlanEntry(t.id)}><Undo2 size={14} /> Rückgängig</button>}
                      </li>
                    ))}
                  </ol>
                )
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// ───────────────────────── Anlegen / Bearbeiten ─────────────────────────

interface Draft { title: string; kind: RuleKind; interval: number; weekdays: number[]; day: number; start: string; roomId: string; guideId: string; note: string; minutes: string; templateId?: string }

const blankDraft = (today: string): Draft => ({ title: '', kind: 'weekly', interval: 2, weekdays: [weekday(today)], day: parts(today).d, start: today, roomId: '', guideId: '', note: '', minutes: '' });
const fromTask = (t: PlanTask): Draft => ({ title: t.title, kind: t.rule.kind, interval: t.rule.interval, weekdays: t.rule.weekdays, day: t.rule.day, start: t.start, roomId: t.roomId ?? '', guideId: t.guideId ?? '', note: t.note, minutes: t.minutes ? String(t.minutes) : '', templateId: t.templateId });
const fromTemplate = (tp: PlanTemplate, today: string): Draft => ({
  ...blankDraft(today), title: tp.title, kind: tp.kind, interval: tp.interval ?? (tp.kind === 'everyNWeeks' || tp.kind === 'everyNMonths' ? 2 : 1),
  weekdays: tp.weekdays ?? [weekday(today)], day: tp.day ?? parts(today).d, guideId: tp.guide ?? '', note: tp.note, minutes: String(tp.minutes), templateId: tp.id,
});
const N_WEEKS = [2, 3, 4, 6, 8];
const N_MONTHS = [2, 3, 4, 6];
const MINUTES = [5, 10, 15, 30, 60];

function PlanEditor({ editing, today, onSaved, onCancel }: { editing: PlanTask | null; today: string; onSaved: (due: string) => void; onCancel?: () => void }) {
  const rooms = useRooms();
  const [d, setD] = useState<Draft>(() => (editing ? fromTask(editing) : blankDraft(today)));
  const [picked, setPicked] = useState<boolean>(!!editing);
  const [error, setError] = useState('');
  const set = (p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setError(''); };
  const tpl = d.templateId ? PLAN_TEMPLATES.find((t) => t.id === d.templateId) : undefined;
  const startOk = isDate(d.start);
  const r = normalizeRule({ kind: d.kind, interval: d.interval, weekdays: d.weekdays, day: d.day }, startOk ? d.start : today);
  const preview = startOk ? upcoming(r, d.start, d.start < today ? today : d.start, 4) : [];
  const minutes = Number(d.minutes.replace(',', '.'));

  const save = () => {
    try {
      const input = { title: d.title, rule: r, start: d.start, roomId: d.roomId, guideId: d.guideId, note: d.note, minutes: Number.isFinite(minutes) ? minutes : undefined, templateId: d.templateId };
      if (editing) {
        updatePlanTask(editing.id, input, today);
        reward('done', `Gespeichert: ${d.title.trim()}`);
        onSaved(nextDue(planStore.get().find((t) => t.id === editing.id) ?? { ...editing, rule: r, start: d.start }));
      } else {
        const t = addPlanTask(input, today);
        reward('done', `Im Plan: ${t.title}`);
        onSaved(nextDue(t));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const toggleWd = (w: number) => set({ weekdays: d.weekdays.includes(w) ? d.weekdays.filter((x) => x !== w) : [...d.weekdays, w].sort((a, b) => a - b) });

  if (!picked) {
    return (
      <>
        <Card title="Womit anfangen?">
          <p className="muted">Eine Vorlage antippen – Titel, Wiederholung und Hinweis sind dann schon ausgefüllt und lassen sich anpassen.</p>
          <button className="btn big-btn" onClick={() => { setD(blankDraft(today)); setPicked(true); }}><Plus size={22} /> Eigene Aufgabe ohne Vorlage</button>
        </Card>
        {TEMPLATE_GROUPS.map((g) => (
          <Card key={g} title={g}>
            <div className="plan-templates">
              {PLAN_TEMPLATES.filter((t) => t.group === g).map((t) => {
                const tr = normalizeRule({ kind: t.kind, interval: t.interval, weekdays: t.weekdays, day: t.day }, today);
                return (
                  <button key={t.id} type="button" className="plan-template" data-template={t.id} onClick={() => { setD(fromTemplate(t, today)); setPicked(true); }}>
                    <strong>{t.title}</strong>
                    <span className="muted small">Vorschlag: {describeRule(tr, today)} · ca. {dur(t.minutes)}</span>
                  </button>
                );
              })}
            </div>
          </Card>
        ))}
        <p className="muted small">Die Wiederholungen der Vorlagen sind nur Vorschläge zum Einstieg, keine vorgeschriebenen Intervalle. Gesetzliche oder vertragliche Prüfungen (z. B. Brandschutz, Trinkwasser) legt der Betreiber mit den Fachfirmen fest.</p>
      </>
    );
  }

  return (
    <Card title={editing ? `„${editing.title}“ bearbeiten` : 'Neue Aufgabe'} actions={!editing ? <button className="btn small ghost" onClick={() => setPicked(false)}><ChevronLeft size={16} /> Vorlagen</button> : undefined}>
      {tpl && <Notice kind="warn"><b>Vorschlag – an eigene Vorgaben/Herstellerangaben anpassen.</b> Die Wiederholung ist kein vorgeschriebenes Intervall.</Notice>}
      <Field label="Was ist zu tun?">
        <input type="text" value={d.title} placeholder="z. B. Müll rausstellen" aria-label="Titel" onChange={(e) => set({ title: e.target.value })} />
      </Field>

      <div className="field">
        <span className="field-label">Wie oft?</span>
        <div className="choice-row" role="group" aria-label="Wiederholung">
          {RULE_KINDS.map((k) => <button key={k} type="button" className={`choice-btn ${d.kind === k ? 'on' : ''}`} aria-pressed={d.kind === k} onClick={() => set({ kind: k, interval: k === 'everyNWeeks' || k === 'everyNMonths' ? Math.max(2, d.interval) : d.interval, weekdays: k === 'weekly' ? d.weekdays.slice(0, 1) : d.weekdays })}>{RULE_LABEL[k]}</button>)}
        </div>
      </div>

      {(d.kind === 'weekdays' || d.kind === 'weekly' || d.kind === 'everyNWeeks') && (
        <div className="field">
          <span className="field-label">{d.kind === 'weekdays' ? 'An welchen Tagen? (mehrere möglich)' : 'An welchem Tag?'}</span>
          <div className="choice-row plan-weekdays" role="group" aria-label="Wochentage">
            {WEEKDAY_SHORT.map((w, i) => {
              const on = d.weekdays.includes(i + 1);
              return <button key={w} type="button" className={`choice-btn ${on ? 'on' : ''}`} aria-pressed={on} title={WEEKDAY_LONG[i]} onClick={() => (d.kind === 'weekdays' ? toggleWd(i + 1) : set({ weekdays: [i + 1] }))}>{w}</button>;
            })}
          </div>
          {d.kind === 'weekdays' && d.weekdays.length === 0 && <span className="field-help">Mindestens einen Tag wählen – sonst gilt der Wochentag des Startdatums.</span>}
        </div>
      )}

      {(d.kind === 'everyNWeeks' || d.kind === 'everyNMonths') && (
        <div className="field">
          <span className="field-label">{d.kind === 'everyNWeeks' ? 'Alle wie viele Wochen?' : 'Alle wie viele Monate?'}</span>
          <div className="choice-row" role="group" aria-label="Abstand">
            {(d.kind === 'everyNWeeks' ? N_WEEKS : N_MONTHS).map((n) => <button key={n} type="button" className={`choice-btn ${d.interval === n ? 'on' : ''}`} aria-pressed={d.interval === n} onClick={() => set({ interval: n })}>alle {n}</button>)}
            <input className="plan-num" type="number" min={1} max={99} value={d.interval} aria-label="Abstand als Zahl" onChange={(e) => set({ interval: Math.max(1, Math.min(99, Math.round(Number(e.target.value) || 1))) })} />
          </div>
        </div>
      )}

      {(d.kind === 'monthly' || d.kind === 'everyNMonths') && (
        <div className="field">
          <span className="field-label">Am wievielten Tag im Monat?</span>
          <div className="plan-days" role="group" aria-label="Tag im Monat">
            {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => <button key={n} type="button" className={`choice-btn ${d.day === n ? 'on' : ''}`} aria-pressed={d.day === n} onClick={() => set({ day: n })}>{n}</button>)}
          </div>
          {d.day > 28 && <span className="field-help">Hat ein Monat keinen {d.day}., ist die Aufgabe am letzten Tag des Monats dran (z. B. 28. bzw. 29. Februar).</span>}
        </div>
      )}

      <div className="field">
        <span className="field-label">Ab wann?</span>
        <div className="choice-row" role="group" aria-label="Startdatum">
          <button type="button" className={`choice-btn ${d.start === today ? 'on' : ''}`} aria-pressed={d.start === today} onClick={() => set({ start: today })}>Heute</button>
          <button type="button" className={`choice-btn ${d.start === addDays(today, 1) ? 'on' : ''}`} aria-pressed={d.start === addDays(today, 1)} onClick={() => set({ start: addDays(today, 1) })}>Morgen</button>
          <button type="button" className={`choice-btn ${d.start === addDays(mondayOf(today), 7) ? 'on' : ''}`} aria-pressed={d.start === addDays(mondayOf(today), 7)} onClick={() => set({ start: addDays(mondayOf(today), 7) })}>Nächsten Montag</button>
          <input type="date" className="plan-date" value={d.start} aria-label="Startdatum wählen" onChange={(e) => set({ start: e.target.value })} />
        </div>
        {d.kind === 'yearly' && startOk && <span className="field-help">Jährlich am Tag des Startdatums. {parts(d.start).m === 2 && parts(d.start).d === 29 ? 'Ohne Schaltjahr am 28. Februar.' : ''}</span>}
      </div>

      {startOk && <p className="plan-rule-preview"><CalendarDays size={18} aria-hidden /> <span><b>{describeRule(r, d.start)}</b><br /><span className="muted small">Nächste Termine: {preview.map(fmtDay).join(' · ')}</span></span></p>}

      <div className="field">
        <span className="field-label">Wie lange dauert es ungefähr?</span>
        <div className="choice-row" role="group" aria-label="Dauer">
          {MINUTES.map((m) => <button key={m} type="button" className={`choice-btn ${d.minutes === String(m) ? 'on' : ''}`} aria-pressed={d.minutes === String(m)} onClick={() => set({ minutes: String(m) })}>{dur(m)}</button>)}
          <span className="num plan-min"><input type="text" inputMode="numeric" value={d.minutes} placeholder="Minuten" aria-label="Dauer in Minuten" onChange={(e) => set({ minutes: e.target.value.replace(/[^\d]/g, '') })} /><span className="suffix">min</span></span>
        </div>
      </div>

      <div className="field">
        <span className="field-label">Wo? (optional)</span>
        {rooms.length === 0 ? <span className="field-help">Noch keine Räume angelegt – <Link to="/raeume">Räume & Mängel</Link>. Ohne Raum geht es auch.</span> : rooms.length <= 12 ? (
          <div className="choice-row" role="group" aria-label="Raum">
            <button type="button" className={`choice-btn ${!d.roomId ? 'on' : ''}`} aria-pressed={!d.roomId} onClick={() => set({ roomId: '' })}>Kein Raum</button>
            {rooms.map((x) => <button key={x.id} type="button" className={`choice-btn ${d.roomId === x.id ? 'on' : ''}`} aria-pressed={d.roomId === x.id} onClick={() => set({ roomId: x.id })}>{x.name}</button>)}
          </div>
        ) : (
          <select value={d.roomId} aria-label="Raum" onChange={(e) => set({ roomId: e.target.value })}>
            <option value="">Kein Raum</option>
            {rooms.map((x) => <option key={x.id} value={x.id}>{x.name}{x.area ? ` (${x.area})` : ''}</option>)}
          </select>
        )}
      </div>

      <Field label="Passende Arbeitsanleitung (optional)">
        <select value={d.guideId} aria-label="Arbeitsanleitung" onChange={(e) => set({ guideId: e.target.value })}>
          <option value="">Keine</option>
          {GUIDE_TRADES.map((tr) => <optgroup key={tr} label={tr}>{GUIDES.filter((g) => g.trade === tr).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</optgroup>)}
        </select>
      </Field>

      <Field label="Notiz (optional)">
        <textarea rows={3} value={d.note} placeholder="Worauf achten? Wo liegt der Schlüssel?" aria-label="Notiz" onChange={(e) => set({ note: e.target.value })} />
      </Field>

      {error && <Notice kind="error">{error}</Notice>}
      <div className="variants">
        <button className="btn primary big-btn" onClick={save} disabled={!d.title.trim() || !startOk}><Check size={22} /> {editing ? 'Änderungen speichern' : 'Aufgabe speichern'}</button>
        {onCancel && <button className="btn" onClick={onCancel}>Abbrechen</button>}
      </div>
    </Card>
  );
}
