import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Check, Minus, Pencil, Plus, Snowflake, Thermometer, TriangleAlert, X } from 'lucide-react';
import { ACTIONS, dayOf, fmtTemp, KIND_SHORT, limitText, LIMIT_NOTE, localStamp, parseTemp, quickTemps, rangePresets, startQuestion, verdict, VERDICT_TEXT, type CoolUnit, type UnitKind } from '../calc/coolLog';
import { addEntry, setStartPref, setUnitRange, startPref, useCool } from '../store/coolLog';
import '../modules/coollog.css';

const KINDS: UnitKind[] = ['kuehlschrank', 'tiefkuehl', 'kuehlzelle', 'theke', 'sonstiges'];
const off = (u: Pick<CoolUnit, 'max' | 'min'>, t: number) => { const v = verdict(u, t); return v === 'warm' || v === 'kalt'; };
const num = (t: number) => String(t).replace('.', ',');

/** Art und erlaubten Bereich wählen: Art antippen, Bereich antippen (oder selbst eintragen), übernehmen. */
function RangePick({ unit, onDone, onCancel }: { unit: CoolUnit; onDone: () => void; onCancel?: () => void }) {
  const [kind, setKind] = useState<UnitKind>(unit.kind);
  const [min, setMin] = useState(unit.min === null ? '' : num(unit.min));
  const [max, setMax] = useState(unit.max === null ? '' : num(unit.max));
  const [err, setErr] = useState('');
  const presets = rangePresets(kind);
  const apply = (mi: string, ma: string) => {
    const a = mi.trim() ? parseTemp(mi) : null, b = ma.trim() ? parseTemp(ma) : null;
    try {
      if ((mi.trim() && a === null) || (ma.trim() && b === null)) throw new Error('Bitte Zahlen eintragen, z. B. 0 und 7 oder −25 und −18.');
      setUnitRange(unit.id, kind, a, b); onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Fehler'); }
  };
  return (
    <div className="cs-range" data-cs-range={unit.id}>
      <p className="field-label">Was ist es?</p>
      <div className="cs-chips">{KINDS.map((k) => <button key={k} type="button" className={`choice-btn ${kind === k ? 'on' : ''}`} aria-pressed={kind === k} data-cs-kind={k} onClick={() => { setKind(k); setErr(''); }}>{k === 'tiefkuehl' ? <Snowflake size={16} aria-hidden /> : <Thermometer size={16} aria-hidden />} {KIND_SHORT[k]}</button>)}</div>
      <p className="field-label">Erlaubter Bereich – antippen:</p>
      {presets.length > 0 && <div className="cs-chips">{presets.map((p) => (
        <button key={p.label} type="button" className="choice-btn cs-preset" data-cs-preset={p.label} onClick={() => apply(p.min === null ? '' : num(p.min), p.max === null ? '' : num(p.max))}>
          <b>{p.label}</b>{p.note && <small className="muted">{p.note}</small>}
        </button>
      ))}</div>}
      <div className="cs-own">
        <span className="small muted">oder selbst:</span>
        <label>von <input type="text" inputMode="decimal" aria-label="Mindesttemperatur" placeholder="leer" value={min} onChange={(e) => { setMin(e.target.value); setErr(''); }} /></label>
        <label>bis <input type="text" inputMode="decimal" aria-label="Höchsttemperatur" placeholder={kind === 'tiefkuehl' ? '−18' : '7'} value={max} onChange={(e) => { setMax(e.target.value); setErr(''); }} /> °C</label>
        <button type="button" className="btn small" data-cs-own onClick={() => apply(min, max)}>Übernehmen</button>
        {onCancel && <button type="button" className="btn small ghost" onClick={onCancel}>Abbrechen</button>}
      </div>
      <p className="small muted">{LIMIT_NOTE}</p>
      {err && <p className="cool-warn small" role="alert">{err}</p>}
    </div>
  );
}

/** Eine Zeile je Gerät: erlaubter Bereich, Temperatur antippen, bestätigen. */
function UnitRow({ unit, slot, by, onSaved }: { unit: CoolUnit; slot: string; by: string; onSaved: (text: string) => void }) {
  const needs = unit.max === null && unit.min === null;
  const [edit, setEdit] = useState(needs);
  const [t, setT] = useState<number | null>(null);
  const [action, setAction] = useState('');
  const [err, setErr] = useState('');
  if (edit) return (
    <li className="cs-unit" data-cs-unit={unit.id}>
      <div className="cs-head"><strong>{unit.name}</strong><span className="small muted">{needs ? 'Bitte einmal festlegen' : `bisher: ${limitText(unit)}`}</span></div>
      <RangePick unit={unit} onDone={() => setEdit(false)} onCancel={needs ? undefined : () => setEdit(false)} />
    </li>
  );
  const bad = t !== null && off(unit, t);
  const save = () => {
    try {
      if (t === null) throw new Error('Bitte die Temperatur antippen.');
      if (bad && !action.trim()) throw new Error('Außerhalb des erlaubten Bereichs – bitte die Maßnahme antippen.');
      const e = addEntry({ unitId: unit.id, temp: t, by, action });
      onSaved(`${unit.name}: ${fmtTemp(e.temp)}`);
    } catch (x) { setErr(x instanceof Error ? x.message : 'Fehler'); }
  };
  return (
    <li className={`cs-unit ${bad ? 'bad' : ''}`} data-cs-unit={unit.id}>
      <div className="cs-head">
        {unit.kind === 'tiefkuehl' ? <Snowflake size={20} aria-hidden /> : <Thermometer size={20} aria-hidden />}
        <strong>{unit.name}</strong>
        <span className="small muted">{KIND_SHORT[unit.kind]} · {slot}</span>
        <span className="cs-limit">Erlaubt: <b data-cs-limit>{limitText(unit)}</b> <button type="button" className="btn small ghost" aria-label={`Bereich von ${unit.name} ändern`} data-cs-edit onClick={() => setEdit(true)}><Pencil size={14} /></button></span>
      </div>
      <div className="cs-chips cs-temps" role="group" aria-label={`Temperatur ${unit.name}`}>
        {quickTemps(unit).map((x) => <button key={x} type="button" className={`choice-btn cs-temp ${off(unit, x) ? 'out' : 'in'} ${t === x ? 'sel' : ''}`} aria-pressed={t === x} data-cs-temp={x} onClick={() => { setT(x); setErr(''); }}>{fmtTemp(x).replace(',0 °C', '')}</button>)}
        <span className="small muted cs-unit-c">°C</span>
      </div>
      {t !== null && (
        <div className="cs-pick">
          <button type="button" className="btn" aria-label="0,5 Grad weniger" onClick={() => setT(Math.round((t - 0.5) * 10) / 10)}><Minus size={18} /></button>
          <b className="cs-value" data-cs-value>{fmtTemp(t)}</b>
          <button type="button" className="btn" aria-label="0,5 Grad mehr" onClick={() => setT(Math.round((t + 0.5) * 10) / 10)}><Plus size={18} /></button>
          <span className={`cool-verdict ${verdict(unit, t)}`}>{bad ? <TriangleAlert size={16} /> : <Check size={16} />} {VERDICT_TEXT[verdict(unit, t)]}</span>
        </div>
      )}
      {bad && <div className="cs-chips" data-cs-actions>{ACTIONS.map((a) => <button key={a} type="button" className={`choice-btn ${action === a ? 'on' : ''}`} onClick={() => { setAction(a); setErr(''); }}>{a}</button>)}</div>}
      {err && <p className="cool-warn small" role="alert">{err}</p>}
      <button type="button" className="btn primary big-btn" disabled={t === null} data-cs-save={unit.id} onClick={save}><Check size={18} /> Bestätigen</button>
    </li>
  );
}

/**
 * Abfrage beim Start der App: Sind im Kühlprotokoll Messungen offen, erscheint dieses Fenster.
 * „Später“ schließt es bis zum nächsten Start, „Heute nicht mehr“ bis morgen; ganz abschalten im Kühlprotokoll.
 */
export function CoolStartDialog() {
  const db = useCool();
  const today = dayOf(localStamp());
  const [open, setOpen] = useState(() => { const p = startPref(); return !p.off && p.snooze !== today && startQuestion(db.units, db.entries).length > 0; });
  // Liste beim Öffnen festhalten, damit bestätigte Geräte mit Haken stehen bleiben statt zu verschwinden
  const [list] = useState(() => startQuestion(db.units, db.entries));
  const [done, setDone] = useState<Record<string, string>>({});
  const [by, setBy] = useState(db.lastBy);
  if (!open) return null;
  const units = list.map((q) => ({ ...q, unit: db.units.find((u) => u.id === q.unit.id) ?? q.unit }));
  const left = units.filter((q) => !done[q.unit.id]).length;
  return createPortal(
    <div className="cs-back no-print" role="dialog" aria-modal="true" aria-label="Kühlprotokoll" data-cool-start>
      <div className="cs-box">
        <header>
          <h2><Thermometer size={22} aria-hidden /> Kühlprotokoll – kurz messen</h2>
          <button type="button" className="btn icon" aria-label="Später" onClick={() => setOpen(false)}><X size={18} /></button>
        </header>
        <label className="cs-by">Dein Kürzel <input type="text" value={by} placeholder="z. B. MK" aria-label="Kürzel" onChange={(e) => setBy(e.target.value)} /></label>
        <ul className="cs-list">
          {units.map((q) => done[q.unit.id]
            ? <li key={q.unit.id} className="cs-unit ok" data-cs-done={q.unit.id}><Check size={18} aria-hidden /> <b>{done[q.unit.id]}</b> gespeichert</li>
            : <UnitRow key={q.unit.id} unit={q.unit} slot={q.slot} by={by} onSaved={(text) => setDone((d) => ({ ...d, [q.unit.id]: text }))} />)}
        </ul>
        <footer>
          {left === 0
            ? <button type="button" className="btn primary big-btn" data-cs-finish onClick={() => setOpen(false)}><Check size={18} /> Fertig – alles eingetragen</button>
            : <>
              <button type="button" className="btn" onClick={() => setOpen(false)}>Später</button>
              <button type="button" className="btn ghost" data-cs-snooze onClick={() => { setStartPref({ snooze: today }); setOpen(false); }}>Heute nicht mehr fragen</button>
            </>}
          <Link className="btn ghost" to="/kuehlprotokoll" onClick={() => setOpen(false)}>Zum Kühlprotokoll</Link>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
