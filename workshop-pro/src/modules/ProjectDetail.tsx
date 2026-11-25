import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Play, Plus, Printer, Square, Trash2 } from 'lucide-react';
import { costing, type CostingInput } from '../calc/costing';
import { today } from '../calc/maintenance';
import { actuals, offerFromCosting, offerTotals, postCalculation, progress, timerHours, type Expense, type OfferLine, type ProjectTask, type TaskStatus, type TimeEntry } from '../calc/project';
import { CalcError, fmt, uid } from '../core/num';
import { PROJECT_STATUS, updateProject, type Offer, type Project, type ProjectStatus } from '../store/projects';
import { useSettings } from '../store/settings';
import { book, useStock } from '../store/stock';
import { Card, Field, Notice, NumInput, Stat, Tabs } from '../ui/components';
import { ProjectGuide } from './ProjectGuide';

const money = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const day = (iso: string) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('de-DE') : '–');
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

function Tasks({ p }: { p: Project }) {
  const tasks = p.tasks ?? [];
  const [title, setTitle] = useState('');
  const set = (next: ProjectTask[]) => updateProject(p.id, { tasks: next });
  const t = today();
  return (
    <Card title={`Aufgaben und Termine – ${fmt(progress(tasks), 0)} % erledigt`}>
      <form className="savebar" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; set([...tasks, { id: uid('auf'), title: title.trim(), status: 'offen', due: '', who: '' }]); setTitle(''); }}>
        <input type="text" value={title} placeholder="Neue Aufgabe, z. B. Aufmaß, Material bestellen, Montage" aria-label="Neue Aufgabe" onChange={(e) => setTitle(e.target.value)} />
        <button className="btn primary" type="submit"><Plus size={16} /> Aufgabe</button>
      </form>
      {tasks.length === 0 && <p className="muted">Noch keine Aufgaben.</p>}
      <ul className="plain-list">
        {tasks.map((task) => {
          const patch = (x: Partial<ProjectTask>) => set(tasks.map((y) => (y.id === task.id ? { ...y, ...x } : y)));
          const late = task.status !== 'erledigt' && task.due && task.due < t;
          return (
            <li key={task.id}>
              <button className={`btn icon ${task.status === 'erledigt' ? 'active' : ''}`} aria-label={task.status === 'erledigt' ? 'Als offen markieren' : 'Als erledigt markieren'} onClick={() => patch({ status: task.status === 'erledigt' ? 'offen' : 'erledigt' })}><Check size={18} /></button>
              <div className="grow">
                <input type="text" value={task.title} aria-label="Aufgabe" className={task.status === 'erledigt' ? 'done' : ''} onChange={(e) => patch({ title: e.target.value })} />
                <div className="row-actions small">
                  <select value={task.status} aria-label="Status" style={{ width: 'auto' }} onChange={(e) => patch({ status: e.target.value as TaskStatus })}>{(Object.keys(TASK_LABEL) as TaskStatus[]).map((s) => <option key={s} value={s}>{TASK_LABEL[s]}</option>)}</select>
                  <input type="date" value={task.due} aria-label="Termin" style={{ width: 'auto' }} onChange={(e) => patch({ due: e.target.value })} />
                  <input type="text" value={task.who} placeholder="Wer" aria-label="Zuständig" style={{ width: '8rem' }} onChange={(e) => patch({ who: e.target.value })} />
                  {late && <span className="badge bad">überfällig</span>}
                </div>
              </div>
              <button className="btn icon ghost" aria-label="Aufgabe löschen" onClick={() => set(tasks.filter((y) => y.id !== task.id))}><Trash2 size={16} /></button>
            </li>
          );
        })}
      </ul>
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
            <span className="muted small">läuft seit {new Date(p.timer.start).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}{p.timer.text ? ` · ${p.timer.text}` : ''}</span>
            <button className="btn primary" onClick={() => {
              const hours = timerHours(p.timer!.start, new Date());
              updateProject(p.id, { timer: null, times: hours > 0 ? [{ id: uid('zeit'), date: today(), hours, rate: f.rate, who: f.who, text: p.timer!.text }, ...times] : times });
            }}><Square size={16} /> Stoppen und buchen</button>
            <button className="btn ghost" onClick={() => updateProject(p.id, { timer: null })}>Verwerfen</button>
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
  const stockMaterial = moves.reduce((a, m) => a + -m.delta * (stock.articles.find((x) => x.id === m.articleId)?.price ?? 0), 0);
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
              <button className="btn" disabled={!take.articleId} onClick={() => { try { book(take.articleId, -take.qty, `Projekt ${p.name}`, p.id); setErr(null); } catch (e) { setErr(e instanceof Error ? e.message : 'Buchung fehlgeschlagen.'); } }}>Entnehmen</button>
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
  const validUntil = offer.date ? new Date(new Date(offer.date + 'T00:00:00').getTime() + offer.validDays * 86400000).toLocaleDateString('de-DE') : '';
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

export function ProjectDetail({ p, onBack }: { p: Project; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('aufgaben');
  const plan = projectPlan(p);
  const defaultRate = plan?.input.labor[0]?.price ?? 55;
  const open = (p.tasks ?? []).filter((t) => t.status !== 'erledigt').length;
  return (
    <>
      <p className="no-print"><button className="btn ghost" onClick={onBack}><ArrowLeft size={16} /> Alle Projekte</button></p>
      <Card className="no-print" title={<input className="title-input" type="text" value={p.name} aria-label="Projektname" onChange={(e) => updateProject(p.id, { name: e.target.value })} />}>
        <div className="form-grid">
          <Field label="Status"><select value={p.status ?? 'anfrage'} onChange={(e) => updateProject(p.id, { status: e.target.value as ProjectStatus })}>{(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((s) => <option key={s} value={s}>{PROJECT_STATUS[s]}</option>)}</select></Field>
          <Field label="Kunde"><input type="text" value={p.customer ?? ''} onChange={(e) => updateProject(p.id, { customer: e.target.value })} /></Field>
        </div>
        <Field label="Notizen"><textarea rows={2} value={p.notes} onChange={(e) => updateProject(p.id, { notes: e.target.value })} /></Field>
        <p className="muted small">{p.items.length} gespeicherte Berechnung(en){plan ? ` · Kalkulation „${plan.title}“: ${money(plan.result.net)} netto` : ' · noch keine Kalkulation gespeichert'}</p>
      </Card>
      <ProjectGuide p={p} />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ id: 'aufgaben', label: `Aufgaben (${open})` }, { id: 'zeiten', label: `Zeiten${p.timer ? ' ●' : ''}` }, { id: 'kosten', label: 'Kosten & Nachkalkulation' }, { id: 'angebot', label: 'Angebot' }]} />
      {tab === 'aufgaben' && <Tasks p={p} />}
      {tab === 'zeiten' && <Times p={p} defaultRate={defaultRate} />}
      {tab === 'kosten' && <Costs p={p} />}
      {tab === 'angebot' && <OfferTab p={p} />}
    </>
  );
}
