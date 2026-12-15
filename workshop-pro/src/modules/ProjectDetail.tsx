import { addDays } from '../calc/recurrence';
import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ListChecks, MapPin, Play, Plus, Printer, QrCode, Square, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { taskZone } from '../calc/projectWizard';
import { costing, type CostingInput } from '../calc/costing';
import { today } from '../calc/maintenance';
import { actuals, categoryOf, groupByCategory, offerFromCosting, offerTotals, OTHER_CATEGORY, postCalculation, progress, subProgress, TASK_CATEGORIES, timerHours, type Expense, type OfferLine, type ProjectTask, type SubTask, type TaskStatus, type TimeEntry } from '../calc/project';
import { CalcError, fmt, uid, money } from '../core/num';
import { PROJECT_STATUS, updateProject, type Offer, type Project, type ProjectStatus } from '../store/projects';
import { useSettings } from '../store/settings';
import { book, useStock } from '../store/stock';
import { Card, Field, Notice, NumInput, Stat, Tabs } from '../ui/components';
import { ProjectGuide, type RoomSelection } from './ProjectGuide';
import { ProjectShopCard } from './ShopLists';
import { ProjectFlow, useFlowData } from './ProjectFlow';
import { ProjectResult } from './ProjectResult';
import { extraSum, projectCost } from '../calc/projectFlow';
import { reward } from '../ui/reward';
/** Kalendertag (Ortszeit) eines Zeitstempels – Stoppuhr bucht auf den Tag, an dem sie gestartet wurde */
const dayOf = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? new Date().toLocaleDateString('sv') : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
import { fmtDate, fmtDateTime } from '../core/date';

const day = (iso: string) => (iso ? fmtDate(iso) : '–');
const TASK_LABEL: Record<TaskStatus, string> = { offen: 'offen', laeuft: 'in Arbeit', erledigt: 'erledigt' };
type Tab = 'aufgaben' | 'zeiten' | 'kosten' | 'angebot';

/** Jüngste im Projekt gespeicherte Kalkulation (Eingaben + neu berechnetes Ergebnis). */
export function projectPlan(p: Project): { input: CostingInput; result: ReturnType<typeof costing>; title: string } | null {
  const item = p.items.find((i) => i.moduleId === 'kalkulation');
  if (!item) return null;
  try {
    const input = item.input as CostingInput;
    return { input, result: costing(input), title: item.title };
  } catch {
    return null;
  }
}

type TaskView = 'bereich' | 'stand';
const STAND: { id: TaskStatus; label: string }[] = [{ id: 'laeuft', label: 'In Arbeit' }, { id: 'offen', label: 'Zu tun' }, { id: 'erledigt', label: 'Erledigt' }];

function TaskRow({ task, cats, patch, remove, room }: { task: ProjectTask; cats: string[]; patch: (x: Partial<ProjectTask>) => void; remove: () => void; room?: RoomSelection }) {
  const [open, setOpen] = useState(false);
  const [subTitle, setSubTitle] = useState('');
  const sub = task.sub ?? [];
  const sp = subProgress(task);
  const late = task.status !== 'erledigt' && task.due && task.due < today();
  const setSub = (next: SubTask[]) => {
    const all = next.length > 0 && next.every((x) => x.done);
    // alle Unteraufgaben erledigt → Aufgabe erledigt; eine wieder geöffnet → Aufgabe wieder in Arbeit
    const first = all && task.status !== 'erledigt' && !task.rewarded;
    patch({ sub: next, status: all ? 'erledigt' : task.status === 'erledigt' && next.length ? 'laeuft' : next.some((x) => x.done) && task.status === 'offen' ? 'laeuft' : task.status, ...(first ? { rewarded: true } : {}) });
    if (first) reward('done', `${task.title} – erledigt`);
  };
  return (
    <li className={`ptask ${task.status}`} data-task={task.title}>
      <button className={`btn icon ${task.status === 'erledigt' ? 'active' : ''}`} aria-label={task.status === 'erledigt' ? 'Als offen markieren' : 'Als erledigt markieren'} onClick={() => { const done = task.status !== 'erledigt', first = done && !task.rewarded; patch({ status: done ? 'erledigt' : 'offen', ...(first ? { rewarded: true } : {}) }); if (first) reward('done', `${task.title} – erledigt`); }}><Check size={18} /></button>
      <div className="grow">
        <input type="text" value={task.title} aria-label="Aufgabe" className={task.status === 'erledigt' ? 'done' : ''} onChange={(e) => patch({ title: e.target.value })} />
        <div className="row-actions small">
          <select value={categoryOf(task)} aria-label="Bereich" style={{ width: 'auto' }} onChange={(e) => patch({ category: e.target.value })}>{cats.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          <select value={task.status} aria-label="Status" style={{ width: 'auto' }} onChange={(e) => patch({ status: e.target.value as TaskStatus })}>{(Object.keys(TASK_LABEL) as TaskStatus[]).map((st) => <option key={st} value={st}>{TASK_LABEL[st]}</option>)}</select>
          <input type="date" value={task.due} aria-label="Termin" style={{ width: 'auto' }} onChange={(e) => patch({ due: e.target.value })} />
          <input type="text" value={task.who} placeholder="Wer" aria-label="Zuständig" style={{ width: '8rem' }} onChange={(e) => patch({ who: e.target.value })} />
          {room && <button type="button" className={`btn small ${room.sel === task.id ? 'active' : ''}`} aria-label={`${task.title} im Raum zeigen`} onClick={() => { room.setSel(task.id); room.setPlacing(!task.mark && !taskZone(task.action)); document.getElementById('raum-plan')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); }}><MapPin size={14} /> {task.mark || taskZone(task.action) ? 'Im Raum' : 'Im Raum markieren'}</button>}
          <button type="button" className={`btn small ${open ? 'active' : ''}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}><ListChecks size={14} /> {sp.total ? `${sp.done}/${sp.total}` : 'Unteraufgaben'}</button>
          {late && <span className="badge bad">überfällig</span>}
        </div>
        {task.hint && <p className="small muted ptask-hint">{task.hint}</p>}
        {sp.total > 0 && !open && <div className="ptask-bar" aria-hidden><span style={{ width: `${(sp.done / sp.total) * 100}%` }} /></div>}
        {open && (
          <div className="ptask-sub">
            <ul>
              {sub.map((x) => (
                <li key={x.id}>
                  <label className="check"><input type="checkbox" checked={x.done} aria-label={`${x.title} erledigt`} onChange={() => setSub(sub.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))} /> <span className={x.done ? 'done' : ''}>{x.title}</span></label>
                  <button type="button" className="btn icon ghost" aria-label={`Unteraufgabe ${x.title} löschen`} onClick={() => setSub(sub.filter((y) => y.id !== x.id))}><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
            <form className="savebar" onSubmit={(e) => { e.preventDefault(); if (!subTitle.trim()) return; setSub([...sub, { id: uid('ua'), title: subTitle.trim(), done: false }]); setSubTitle(''); }}>
              <input type="text" value={subTitle} placeholder="Unteraufgabe, z. B. Steckdosen abkleben" aria-label={`Unteraufgabe zu ${task.title}`} onChange={(e) => setSubTitle(e.target.value)} />
              <button className="btn" type="submit"><Plus size={16} /> Dazu</button>
            </form>
          </div>
        )}
      </div>
      <button className="btn icon ghost" aria-label="Aufgabe löschen" onClick={remove}><Trash2 size={16} /></button>
    </li>
  );
}

function Tasks({ p, room }: { p: Project; room?: RoomSelection }) {
  const tasks = p.tasks ?? [];
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<string>('Ausführung');
  const [custom, setCustom] = useState('');
  const [view, setView] = useState<TaskView>('bereich');
  const set = (next: ProjectTask[]) => updateProject(p.id, { tasks: next });
  const own = [...new Set(tasks.map(categoryOf).filter((c) => !(TASK_CATEGORIES as readonly string[]).includes(c) && c !== OTHER_CATEGORY))];
  const cats = [...TASK_CATEGORIES, ...own, OTHER_CATEGORY];
  const add = () => {
    const c = cat === '__neu' ? custom.trim() || OTHER_CATEGORY : cat;
    if (!title.trim()) return;
    set([...tasks, { id: uid('auf'), title: title.trim(), status: 'offen', due: '', who: '', category: c }]);
    setTitle(''); if (cat === '__neu') { setCat(c); setCustom(''); }
    reward('tick');
  };
  const row = (task: ProjectTask) => <TaskRow key={task.id} task={task} cats={cats} room={room} patch={(x) => set(tasks.map((y) => (y.id === task.id ? { ...y, ...x } : y)))} remove={() => set(tasks.filter((y) => y.id !== task.id))} />;
  const groups = view === 'bereich'
    ? groupByCategory(tasks).map((g) => ({ key: g.category, label: g.category, tasks: g.tasks }))
    : STAND.map((st) => ({ key: st.id, label: st.label, tasks: tasks.filter((t) => t.status === st.id) })).filter((g) => g.tasks.length);
  return (
    <Card title={`Aufgaben – ${fmt(progress(tasks), 0)} % erledigt`} actions={
      <div className="choice-row compact" role="group" aria-label="Ansicht">
        <button type="button" className={`choice-btn ${view === 'bereich' ? 'on' : ''}`} aria-pressed={view === 'bereich'} onClick={() => setView('bereich')}>Nach Bereich</button>
        <button type="button" className={`choice-btn ${view === 'stand' ? 'on' : ''}`} aria-pressed={view === 'stand'} onClick={() => setView('stand')}>Nach Stand</button>
      </div>
    }>
      <form className="savebar" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input type="text" value={title} placeholder="Neue Aufgabe, z. B. Aufmaß, Material bestellen, Montage" aria-label="Neue Aufgabe" onChange={(e) => setTitle(e.target.value)} />
        <button className="btn primary" type="submit"><Plus size={16} /> Aufgabe</button>
      </form>
      <div className="choice-row ptask-cats" role="group" aria-label="Bereich der neuen Aufgabe">
        {cats.map((c) => <button key={c} type="button" className={`choice-btn ${cat === c ? 'on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
        <button type="button" className={`choice-btn ${cat === '__neu' ? 'on' : ''}`} aria-pressed={cat === '__neu'} onClick={() => setCat('__neu')}><Plus size={14} /> Eigener Bereich</button>
      </div>
      {cat === '__neu' && <input type="text" value={custom} placeholder="Name des Bereichs, z. B. Elektro, Bad, Zimmer 104" aria-label="Eigener Bereich" onChange={(e) => setCustom(e.target.value)} />}
      {tasks.length === 0 && <p className="muted">Noch keine Aufgaben.</p>}
      {groups.map((g) => {
        const done = g.tasks.filter((t) => t.status === 'erledigt').length;
        return (
          <section key={g.key} className="ptask-group" data-group={g.label}>
            <h3 className="sub-h">{g.label} <span className="muted small">{done}/{g.tasks.length} erledigt</span></h3>
            <ul className="plain-list">{g.tasks.map(row)}</ul>
          </section>
        );
      })}
    </Card>
  );
}

function Times({ p, defaultRate }: { p: Project; defaultRate: number }) {
  const times = p.times ?? [];
  const [f, setF] = useState({ date: today(), hours: 1, rate: defaultRate, who: '', text: '' });
  const [, tick] = useState(0);
  useEffect(() => {
    if (!p.timer) return;
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, [p.timer]);
  const add = (e: Omit<TimeEntry, 'id'>) => updateProject(p.id, { times: [{ ...e, id: uid('zeit') }, ...times] });
  const running = p.timer ? timerHours(p.timer.start, new Date()) : 0;
  const total = actuals({ times, expenses: [], stockMaterial: 0 });
  return (
    <>
      <Card title="Stoppuhr">
        {p.timer ? (
          <div className="row-actions">
            <span className="diag-question">{fmt(Math.floor(running), 0)} h {fmt(Math.round((running % 1) * 60), 0)} min</span>
            <span className="muted small">läuft seit {fmtDateTime(p.timer.start)}{p.timer.text ? ` · ${p.timer.text}` : ''}</span>
            <button className="btn primary" onClick={() => {
              const hours = timerHours(p.timer!.start, new Date());
              updateProject(p.id, { timer: null, times: hours > 0 ? [{ id: uid('zeit'), date: dayOf(p.timer!.start), hours, rate: f.rate, who: f.who, text: p.timer!.text }, ...times] : times });
            }}><Square size={16} /> Stoppen und buchen</button>
            <button className="btn ghost" onClick={() => { if (confirm('Laufende Zeit verwerfen? Sie wird nicht gebucht.')) updateProject(p.id, { timer: null }); }}>Verwerfen</button>
          </div>
        ) : (
          <div className="savebar">
            <input type="text" value={f.text} placeholder="Tätigkeit (optional)" aria-label="Tätigkeit für die Stoppuhr" onChange={(e) => setF({ ...f, text: e.target.value })} />
            <button className="btn primary" onClick={() => updateProject(p.id, { timer: { start: new Date().toISOString(), text: f.text.trim() } })}><Play size={16} /> Starten</button>
          </div>
        )}
        <p className="muted small">Die Stoppuhr läuft weiter, auch wenn die App geschlossen wird; gebucht wird auf volle Minuten gerundet mit dem unten eingestellten Stundensatz.</p>
      </Card>
      <Card title={`Arbeitszeiten – ${fmt(total.hours, 2)} h · ${money(total.labor)}`}>
        <div className="form-grid">
          <Field label="Datum"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Stunden"><NumInput value={f.hours} unit="h" onChange={(v) => setF({ ...f, hours: v })} ariaLabel="Stunden" /></Field>
          <Field label="Stundensatz netto"><NumInput value={f.rate} unit="€" onChange={(v) => setF({ ...f, rate: v })} ariaLabel="Stundensatz" /></Field>
          <Field label="Wer"><input type="text" value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} /></Field>
          <Field label="Tätigkeit"><input type="text" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
        </div>
        <button className="btn" disabled={!(f.hours > 0) || !(f.rate >= 0) || !f.date} onClick={() => { add({ date: f.date, hours: f.hours, rate: f.rate, who: f.who.trim(), text: f.text.trim() }); setF({ ...f, text: '' }); }}><Plus size={16} /> Zeit buchen</button>
        {times.length > 0 && (
          <div className="table-wrap"><table className="list"><thead><tr><th>Datum</th><th>Stunden</th><th>Satz</th><th>Betrag</th><th>Tätigkeit</th><th /></tr></thead>
            <tbody>{times.map((z) => <tr key={z.id}><td>{day(z.date)}</td><td>{fmt(z.hours, 2)}</td><td>{money(z.rate)}</td><td>{money(z.hours * z.rate)}</td><td>{[z.text, z.who].filter(Boolean).join(' · ')}</td><td><button className="btn icon ghost" aria-label="Zeit löschen" onClick={() => updateProject(p.id, { times: times.filter((y) => y.id !== z.id) })}><Trash2 size={16} /></button></td></tr>)}</tbody></table></div>
        )}
      </Card>
    </>
  );
}

function Costs({ p }: { p: Project }) {
  const stock = useStock();
  const expenses = p.expenses ?? [];
  const [f, setF] = useState({ date: today(), text: '', amount: 0, material: true });
  const [take, setTake] = useState({ articleId: '', qty: 1 });
  const [err, setErr] = useState<string | null>(null);
  // Verknüpfung Lager → Projekt: Entnahmen mit Projektbezug zählen als Materialkosten
  const moves = stock.movements.filter((m) => m.ref === p.id && m.delta < 0);
  // Preis zum Buchungszeitpunkt; ältere Buchungen ohne gespeicherten Preis nehmen den aktuellen Artikelpreis
  const stockMaterial = moves.reduce((a, m) => a + -m.delta * ((m.price !== undefined ? m.price : stock.articles.find((x) => x.id === m.articleId)?.price) ?? 0), 0);
  const act = actuals({ times: p.times ?? [], expenses, stockMaterial });
  const plan = projectPlan(p);
  const offerNet = p.offer ? (() => { try { return offerTotals(p.offer!.lines, p.offer!.vatPercent).net; } catch { return 0; } })() : 0;
  const orderValue = p.orderValue ?? (offerNet || plan?.result.net || 0);
  const pc = postCalculation(plan, act, orderValue);
  const sign = (v: number) => `${v > 0 ? '+' : ''}${fmt(v, 2)}`;
  return (
    <>
      <Card title="Nachkalkulation (Soll-Ist-Vergleich)">
        {!plan && <Notice>Im Projekt ist noch keine Kalkulation gespeichert – es gibt deshalb kein Soll und es werden keine Gemeinkostenzuschläge angesetzt. Im Modul „Kalkulation“ rechnen und „Im Projekt speichern“ wählen.</Notice>}
        <div className="form-grid">
          <Field label="Auftragswert netto" help={p.orderValue == null ? 'Vorbelegt aus Angebot bzw. Kalkulation – hier den vereinbarten Preis eintragen' : undefined}><NumInput value={p.orderValue ?? NaN} allowEmpty placeholder={fmt(orderValue, 2)} unit="€" onChange={(v) => updateProject(p.id, { orderValue: Number.isNaN(v) ? null : v })} ariaLabel="Auftragswert netto" /></Field>
        </div>
        <div className="stats">
          <Stat primary label="Ergebnis Ist" value={money(pc.actualResult)} sub={`${fmt(pc.actualMarginPercent, 1)} % vom Auftragswert`} />
          <Stat label="Ergebnis Soll" value={plan ? money(pc.plannedResult) : '–'} />
          <Stat label="Selbstkosten Ist / Soll" value={money(pc.actualCost)} sub={plan ? `Soll ${money(pc.plannedCost)} (${sign(pc.costDiff)} €)` : 'ohne Zuschläge'} />
          <Stat label="Stunden Ist / Soll" value={fmt(pc.actualHours, 2)} sub={plan ? `Soll ${fmt(pc.plannedHours, 2)} (${sign(pc.hoursDiff)} h)` : undefined} />
          <Stat label="Material Ist" value={money(act.material)} sub={stockMaterial > 0 ? `davon ${money(stockMaterial)} aus dem Lager` : undefined} />
          <Stat label="Arbeit / Sonstiges Ist" value={money(act.labor)} sub={`Sonstiges ${money(act.other)}`} />
        </div>
        {pc.actualResult < 0 && orderValue > 0 && <Notice kind="warn">Die Ist-Kosten liegen über dem Auftragswert – der Auftrag ist nach heutigem Stand nicht kostendeckend.</Notice>}
        <p className="muted small">Ist-Selbstkosten = (Material × (1 + MGK) + Arbeit + Sonstiges) × (1 + Gemeinkosten), mit den Zuschlagssätzen der gespeicherten Kalkulation{plan ? ` „${plan.title}“` : ''}. Lagerentnahmen zählen mit dem aktuellen Einkaufspreis des Artikels.</p>
      </Card>
      <Card title="Ausgaben und Materialeinkauf">
        <div className="form-grid">
          <Field label="Datum"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Beschreibung"><input type="text" value={f.text} placeholder="z. B. Plattenzuschnitt Händler, Anfahrt, Entsorgung" onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
          <Field label="Betrag netto"><NumInput value={f.amount} unit="€" onChange={(v) => setF({ ...f, amount: v })} ariaLabel="Betrag netto" /></Field>
          <Field label="Art"><select value={f.material ? 'm' : 's'} onChange={(e) => setF({ ...f, material: e.target.value === 'm' })}><option value="m">Material</option><option value="s">Sonstige Kosten</option></select></Field>
        </div>
        <button className="btn" disabled={!(f.amount > 0) || !f.text.trim()} onClick={() => { const e: Expense = { id: uid('aus'), date: f.date, text: f.text.trim(), amount: f.amount, material: f.material }; updateProject(p.id, { expenses: [e, ...expenses] }); setF({ ...f, text: '', amount: 0 }); }}><Plus size={16} /> Ausgabe buchen</button>
        {stock.articles.length > 0 && (
          <>
            <h3>Material aus dem Lager entnehmen</h3>
            <div className="savebar">
              <select value={take.articleId} aria-label="Lagerartikel" onChange={(e) => setTake({ ...take, articleId: e.target.value })}><option value="">– Artikel wählen –</option>{stock.articles.map((a) => <option key={a.id} value={a.id}>{a.name} (Bestand {fmt(a.qty, 2)} {a.unit})</option>)}</select>
              <input className="copies" type="number" min={0} step="any" value={take.qty} aria-label="Entnahmemenge" onChange={(e) => setTake({ ...take, qty: Number(e.target.value) })} />
              <button className="btn" disabled={!take.articleId || !(take.qty > 0)} onClick={() => { try { book(take.articleId, -Math.abs(take.qty), `Projekt ${p.name}`, p.id); setErr(null); } catch (e) { setErr(e instanceof Error ? e.message : 'Buchung fehlgeschlagen.'); } }}>Entnehmen</button>
            </div>
            {err && <Notice kind="error">{err}</Notice>}
          </>
        )}
        {(expenses.length > 0 || moves.length > 0) && (
          <div className="table-wrap"><table className="list"><thead><tr><th>Datum</th><th>Beschreibung</th><th>Art</th><th>Betrag</th><th /></tr></thead>
            <tbody>
              {expenses.map((e) => <tr key={e.id}><td>{day(e.date)}</td><td>{e.text}</td><td>{e.material ? 'Material' : 'Sonstiges'}</td><td>{money(e.amount)}</td><td><button className="btn icon ghost" aria-label="Ausgabe löschen" onClick={() => updateProject(p.id, { expenses: expenses.filter((x) => x.id !== e.id) })}><Trash2 size={16} /></button></td></tr>)}
              {moves.map((m) => { const a = stock.articles.find((x) => x.id === m.articleId); return <tr key={m.id}><td>{day(m.date)}</td><td>{fmt(-m.delta, 2)} {a?.unit} {a?.name ?? 'gelöschter Artikel'}</td><td>Lager</td><td>{money(-m.delta * (a?.price ?? 0))}</td><td /></tr>; })}
            </tbody></table></div>
        )}
      </Card>
    </>
  );
}

function OfferTab({ p }: { p: Project }) {
  const { company } = useSettings();
  const plan = projectPlan(p);
  const offer: Offer = p.offer ?? { number: '', date: today(), validDays: 30, subject: p.name, intro: 'vielen Dank für Ihre Anfrage. Gerne biete ich Ihnen folgende Leistungen an:', closing: 'Ich freue mich auf Ihren Auftrag.', vatPercent: plan?.input.vatPercent ?? 19, lines: [] };
  const set = (x: Partial<Offer>) => updateProject(p.id, { offer: { ...offer, ...x } });
  const setLine = (id: string, x: Partial<OfferLine>) => set({ lines: offer.lines.map((l) => (l.id === id ? { ...l, ...x } : l)) });
  let totals: ReturnType<typeof offerTotals> | null = null;
  let error: string | null = null;
  try { totals = offerTotals(offer.lines, offer.vatPercent); } catch (e) { if (e instanceof CalcError) error = e.message; else throw e; }
  const validUntil = offer.date ? fmtDate(addDays(offer.date, offer.validDays)) : '';
  return (
    <>
      <Card title="Angebot bearbeiten" className="no-print">
        {!company.name && <Notice kind="warn">Für den Briefkopf fehlen die Firmenangaben – unter Einstellungen → „Firmenangaben für Angebote“ eintragen.</Notice>}
        <div className="form-grid">
          <Field label="Angebotsnummer"><input type="text" value={offer.number} placeholder="z. B. A-2026-014" onChange={(e) => set({ number: e.target.value })} /></Field>
          <Field label="Datum"><input type="date" value={offer.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label="Gültig (Tage)"><NumInput value={offer.validDays} onChange={(v) => set({ validDays: Number.isFinite(v) && v >= 0 ? Math.round(v) : 0 })} ariaLabel="Gültigkeit in Tagen" /></Field>
          <Field label="Umsatzsteuer"><NumInput value={offer.vatPercent} unit="%" onChange={(v) => set({ vatPercent: v })} ariaLabel="Umsatzsteuer" /></Field>
          <Field label="Kunde"><input type="text" value={p.customer ?? ''} onChange={(e) => updateProject(p.id, { customer: e.target.value })} /></Field>
          <Field label="Betreff"><input type="text" value={offer.subject} onChange={(e) => set({ subject: e.target.value })} /></Field>
        </div>
        <Field label="Anschrift des Kunden"><textarea rows={2} value={p.customerAddress ?? ''} onChange={(e) => updateProject(p.id, { customerAddress: e.target.value })} /></Field>
        <Field label="Einleitung"><textarea rows={2} value={offer.intro} onChange={(e) => set({ intro: e.target.value })} /></Field>
        <h3>Positionen</h3>
        <div className="row-actions">
          <button className="btn" onClick={() => set({ lines: [...offer.lines, { id: uid('pos'), text: '', qty: 1, unit: 'Stk.', price: 0 }] })}><Plus size={16} /> Position</button>
          {plan && <button className="btn" onClick={() => { if (offer.lines.length && !confirm('Vorhandene Positionen durch die Werte aus der Kalkulation ersetzen?')) return; set({ vatPercent: plan.input.vatPercent, lines: offerFromCosting(plan.result).map((l) => ({ id: uid('pos'), text: l.text, qty: 1, unit: 'psch.', price: l.amount })) }); }}>Aus Kalkulation „{plan.title}“ übernehmen</button>}
        </div>
        {offer.lines.length > 0 && (
          <div className="table-wrap"><table className="grid"><thead><tr><th>Leistung</th><th>Menge</th><th>Einheit</th><th>Einzelpreis netto</th><th>Gesamt</th><th /></tr></thead>
            <tbody>{offer.lines.map((l, i) => (
              <tr key={l.id}>
                <td><input type="text" value={l.text} aria-label="Leistung" onChange={(e) => setLine(l.id, { text: e.target.value })} /></td>
                <td><NumInput value={l.qty} onChange={(v) => setLine(l.id, { qty: v })} ariaLabel="Menge" /></td>
                <td><input type="text" value={l.unit} aria-label="Einheit" style={{ minWidth: '4rem' }} onChange={(e) => setLine(l.id, { unit: e.target.value })} /></td>
                <td><NumInput value={l.price} unit="€" onChange={(v) => setLine(l.id, { price: v })} ariaLabel="Einzelpreis" /></td>
                <td className="small">{totals ? money(totals.lines[i]) : '–'}</td>
                <td><button className="btn icon ghost" aria-label="Position entfernen" onClick={() => set({ lines: offer.lines.filter((x) => x.id !== l.id) })}><Trash2 size={16} /></button></td>
              </tr>
            ))}</tbody></table></div>
        )}
        <p className="muted small">„Aus Kalkulation übernehmen“ verteilt Gemeinkosten und Gewinn anteilig auf Material, Arbeit, Maschinen und Fremdleistungen – die Summe entspricht genau dem kalkulierten Nettopreis, die interne Aufschlüsselung bleibt unsichtbar.</p>
        <Field label="Schlusstext (Zahlungsbedingungen, Lieferzeit, Hinweise)"><textarea rows={2} value={offer.closing} onChange={(e) => set({ closing: e.target.value })} /></Field>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="row-actions">
          <button className="btn primary" disabled={!totals || offer.lines.length === 0} onClick={() => window.print()}><Printer size={16} /> Angebot drucken / als PDF speichern</button>
          {totals && offer.lines.length > 0 && <button className="btn" onClick={() => updateProject(p.id, { orderValue: totals!.net, status: 'angebot' })}>Nettosumme als Auftragswert übernehmen</button>}
        </div>
        <Notice>Die App erstellt das Dokument aus deinen Angaben und prüft nur die Rechnung. Inhalt, Pflichtangaben und steuerliche Behandlung (z. B. Kleinunternehmerregelung, Steuersatz) verantwortest du selbst – keine Rechts- oder Steuerberatung. Ein Angebot ist keine Rechnung.</Notice>
      </Card>
      {totals && (
        <section className="offer-doc" aria-label="Angebotsvorschau">
          <header>
            <div><strong>{company.name || 'Firmenname (Einstellungen)'}</strong><br /><span className="pre">{company.address}</span></div>
            <div className="right">{company.contact && <span className="pre">{company.contact}</span>}{company.taxId && <><br />{company.taxId}</>}</div>
          </header>
          <div className="offer-address"><strong>{p.customer}</strong><br /><span className="pre">{p.customerAddress}</span></div>
          <div className="offer-meta"><span>Angebot {offer.number}</span><span>Datum: {day(offer.date)}</span>{offer.validDays > 0 && <span>gültig bis {validUntil}</span>}</div>
          <h2>{offer.subject || 'Angebot'}</h2>
          {offer.intro && <p className="pre">Sehr geehrte Damen und Herren,{'\n\n'}{offer.intro}</p>}
          <table className="list">
            <thead><tr><th>Pos.</th><th>Leistung</th><th className="right">Menge</th><th className="right">Einzelpreis</th><th className="right">Gesamt</th></tr></thead>
            <tbody>{offer.lines.map((l, i) => <tr key={l.id}><td>{i + 1}</td><td>{l.text}</td><td className="right">{fmt(l.qty, 2)} {l.unit}</td><td className="right">{money(l.price)}</td><td className="right">{money(totals!.lines[i])}</td></tr>)}</tbody>
            <tfoot>
              <tr><td colSpan={4} className="right">Summe netto</td><td className="right">{money(totals.net)}</td></tr>
              <tr><td colSpan={4} className="right">Umsatzsteuer {fmt(offer.vatPercent, 1)} %</td><td className="right">{money(totals.vat)}</td></tr>
              <tr><td colSpan={4} className="right"><strong>Gesamtbetrag</strong></td><td className="right"><strong>{money(totals.gross)}</strong></td></tr>
            </tfoot>
          </table>
          {offer.closing && <p className="pre">{offer.closing}</p>}
          {company.footer && <footer className="pre">{company.footer}</footer>}
        </section>
      )}
    </>
  );
}

/** Projektkosten (Plan): Material laut Einkaufslisten nach Lagerabzug + geschätzte Arbeitszeit × Stundensatz. */
function PlannedCost({ p, defaultRate }: { p: Project; defaultRate: number }) {
  const d = useFlowData(p, defaultRate);
  const extras = p.extraCosts ?? [];
  const c = projectCost(d.plan.total, d.hours, d.rate, extraSum(extras));
  const setExtra = (id: string, patch: Partial<{ text: string; amount: number }>) => updateProject(p.id, { extraCosts: extras.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  return (
    <Card title="Projektkosten (Plan)" className="planned-cost">
      <div data-project-cost />
      <div className="form-grid">
        <Field label="Arbeitszeit geschätzt" help={p.estHours == null ? 'Leer = bisher erfasste Stunden' : undefined}><NumInput value={p.estHours ?? NaN} allowEmpty unit="h" placeholder={fmt(d.hours, 1)} ariaLabel="Arbeitszeit geschätzt" onChange={(v) => updateProject(p.id, { estHours: Number.isNaN(v) ? undefined : v })} /></Field>
        <Field label="Stundensatz"><NumInput value={p.hourRate ?? NaN} allowEmpty unit="€/h" placeholder={fmt(defaultRate, 2)} ariaLabel="Stundensatz" onChange={(v) => updateProject(p.id, { hourRate: Number.isNaN(v) ? undefined : v })} /></Field>
      </div>
      <div className="stats">
        <Stat primary label="Projektkosten" value={money(c.total)} />
        <Stat label="Material laut Einkauf" value={money(c.material)} sub={d.plan.savedByStock > 0 ? `${money(d.plan.savedByStock)} aus dem Lager gespart` : d.plan.missingPrices ? `${d.plan.missingPrices} Positionen ohne Preis` : undefined} />
        <Stat label="Arbeit" value={money(c.labor)} sub={`${fmt(d.hours, 1)} h × ${money(d.rate)}`} />
        {c.extra > 0 && <Stat label="Sonstiges" value={money(c.extra)} sub={`${extras.length} eigene ${extras.length === 1 ? 'Position' : 'Positionen'}`} />}
      </div>
      <h4>Sonstige Kosten</h4>
      {extras.length === 0 && <p className="small muted">Zum Beispiel Entsorgung, Container, Gerätemiete, Anfahrt.</p>}
      {extras.map((x) => (
        <div key={x.id} className="row-actions" data-extra-cost>
          <input type="text" value={x.text} placeholder="z. B. Entsorgung Bauschutt" aria-label="Bezeichnung" onChange={(e) => setExtra(x.id, { text: e.target.value })} />
          <NumInput value={x.amount} unit="€" ariaLabel="Betrag" onChange={(v) => setExtra(x.id, { amount: v })} />
          <button className="btn icon ghost" aria-label="Position entfernen" data-extra-del onClick={() => updateProject(p.id, { extraCosts: extras.filter((y) => y.id !== x.id) })}><Trash2 size={16} /></button>
        </div>
      ))}
      <button className="btn small" data-extra-add onClick={() => updateProject(p.id, { extraCosts: [...extras, { id: uid('kost'), text: '', amount: 0 }] })}><Plus size={15} /> Eigene Position</button>
      {d.plan.missingPrices > 0 && <p className="small muted">Preise trägst du im Einkaufszettel ein – sie werden gemerkt.</p>}
    </Card>
  );
}

export function ProjectDetail({ p, onBack }: { p: Project; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('aufgaben');
  const [sel, setSel] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const room: RoomSelection | undefined = p.room ? { sel, setSel, placing, setPlacing } : undefined;
  const plan = projectPlan(p);
  const defaultRate = plan?.input.labor[0]?.price ?? 55;
  const open = (p.tasks ?? []).filter((t) => t.status !== 'erledigt').length;
  // Geführte Projekte: „So geht es weiter“ ist die eine Schrittliste – der Ablauf-Überblick klappt darunter auf
  const guidedProject = !!p.kind && (p.tasks ?? []).some((t) => t.guided || t.path || t.action);
  const flow = <ProjectFlow p={p} defaultRate={defaultRate} onCosts={() => { setTab('kosten'); setTimeout(() => document.querySelector('[data-project-cost]')?.scrollIntoView?.({ behavior: 'smooth' }), 50); }} onTasks={() => { setTab('aufgaben'); setTimeout(() => document.querySelector('[role="tablist"]')?.scrollIntoView?.({ behavior: 'smooth' }), 50); }} />;
  return (
    <>
      <p className="no-print row-actions"><button className="btn ghost" onClick={onBack}><ArrowLeft size={16} /> Alle Projekte</button><Link className="btn small" data-project-qr to={`/drucken?vorlage=lib-projekt-e62x29&satz=${encodeURIComponent(p.id)}`}><QrCode size={15} /> QR-Etikett fürs Projekt</Link></p>
      <Card className="no-print" title={<input className="title-input" type="text" value={p.name} aria-label="Projektname" onChange={(e) => updateProject(p.id, { name: e.target.value })} />}>
        <details className="advanced" data-project-details>
        <summary>Status, Kunde, Notizen <span className="badge">{PROJECT_STATUS[p.status ?? 'anfrage']}</span></summary>
        <div className="form-grid">
          <Field label="Status"><select value={p.status ?? 'anfrage'} onChange={(e) => updateProject(p.id, { status: e.target.value as ProjectStatus })}>{(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((s) => <option key={s} value={s}>{PROJECT_STATUS[s]}</option>)}</select></Field>
          <Field label="Kunde"><input type="text" value={p.customer ?? ''} onChange={(e) => updateProject(p.id, { customer: e.target.value })} /></Field>
        </div>
        <Field label="Notizen"><textarea rows={2} value={p.notes} onChange={(e) => updateProject(p.id, { notes: e.target.value })} /></Field>
        <p className="muted small">{p.items.length} gespeicherte Berechnung(en){plan ? ` · Kalkulation „${plan.title}“: ${money(plan.result.net)} netto` : ' · noch keine Kalkulation gespeichert'}</p>
        </details>
      </Card>
      {guidedProject ? (
        <>
          <ProjectGuide p={p} room={room} />
          <ProjectResult p={p} />
          <ProjectShopCard projectId={p.id} projectName={p.name} />
          <details className="advanced flow-details" data-flow-details>
            <summary>Überblick: Stand der Arbeit, Einkauf und Kosten</summary>
            {flow}
          </details>
        </>
      ) : (
        <>
          {flow}
          <ProjectResult p={p} />
          <ProjectShopCard projectId={p.id} projectName={p.name} />
        </>
      )}
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ id: 'aufgaben', label: `Aufgaben (${open})` }, { id: 'zeiten', label: `Zeiten${p.timer ? ' ●' : ''}` }, { id: 'kosten', label: 'Kosten & Nachkalkulation' }, { id: 'angebot', label: 'Angebot' }]} />
      {tab === 'aufgaben' && <Tasks p={p} room={room} />}
      {tab === 'zeiten' && <Times p={p} defaultRate={defaultRate} />}
      {tab === 'kosten' && <><PlannedCost p={p} defaultRate={defaultRate} /><Costs p={p} /></>}
      {tab === 'angebot' && <OfferTab p={p} />}
    </>
  );
}
