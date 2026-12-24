import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { SLOT_LABELS, entryVerdict, fmtDay, fmtTemp, limitText, localStamp, monthSheet, parseTemp, verdict, type CoolUnit } from '../../calc/coolLog';
import { addBackfill, useCool } from '../../store/coolLog';
import { Card, Field, Notice, SelectField } from '../../ui/components';

/** Voreingestellte Uhrzeiten je Runde – nur Platzhalter, wenn der Papierbogen keine Uhrzeit hat; änderbar. */
const DEFAULT_TIMES: Record<1 | 2 | 3, string[]> = { 1: ['08:00'], 2: ['07:30', '17:30'], 3: ['07:30', '12:00', '17:30'] };
const shift = (ym: string, d: number) => { const [y, m] = ym.split('-').map(Number); const x = new Date(y, m - 1 + d, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };

/**
 * Nachtragen aus Papierbögen: Monatstabelle je Gerät, nur echte Werte eintragen (leer lassen, was nicht gemessen wurde).
 * Aus Excel/Tabellen lässt sich eine Spalte oder ein Block direkt einfügen. Nichts wird ergänzt oder erzeugt.
 */
export function BackfillSheet() {
  const db = useCool();
  const now = localStamp();
  const units = db.units;
  const [unitId, setUnitId] = useState(units.find((u) => u.active)?.id ?? units[0]?.id ?? '');
  const [month, setMonth] = useState(shift(now.slice(0, 7), -1));
  const [by, setBy] = useState(db.lastBy);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [times, setTimes] = useState<string[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const unit: CoolUnit | undefined = units.find((u) => u.id === unitId);
  const [y, m] = month.split('-').map(Number);
  const sheet = useMemo(() => (unit ? monthSheet(unit, db.entries, y, m) : null), [unit, db.entries, y, m]);
  if (!unit || !sheet) return <Notice>Zuerst ein Kühlgerät anlegen.</Notice>;
  const T = times ?? DEFAULT_TIMES[unit.checks];
  const key = (day: string, i: number) => `${day}|${i}`;
  const parsed = sheet.rows.flatMap((r) => sheet.labels.map((_, i) => ({ day: r.day, i, raw: (vals[key(r.day, i)] ?? '').trim(), has: !!r.slots[i] }))).filter((c) => c.raw && !c.has);
  const bad = parsed.filter((c) => parseTemp(c.raw) === null);
  const good = parsed.filter((c) => parseTemp(c.raw) !== null).map((c) => ({ ...c, temp: parseTemp(c.raw) as number, at: `${c.day}T${T[c.i]}` }));
  const future = good.filter((c) => c.at > now);
  const outside = good.filter((c) => { const v = verdict(unit, c.temp); return v === 'warm' || v === 'kalt'; });
  const paste = (day: string, i: number, text: string) => {
    const lines = text.replace(/\r/g, '').split('\n').filter((l, k, a) => l.trim() || k < a.length - 1);
    if (lines.length <= 1 && !lines[0]?.includes('\t')) return false;
    const days = sheet.rows.map((r) => r.day);
    const start = days.indexOf(day);
    const next = { ...vals };
    lines.forEach((line, dy) => line.split('\t').forEach((cell, dx) => { const d = days[start + dy]; if (d && i + dx < sheet.labels.length) next[key(d, i + dx)] = cell.trim(); }));
    setVals(next);
    return true;
  };
  const save = (andPrev: boolean) => {
    setMsg(null);
    try {
      if (bad.length) throw new Error(`${bad.length} Wert(e) nicht lesbar (z. B. ${bad[0].raw}). Bitte als Zahl eintragen, z. B. 4,5 oder −18.`);
      if (future.length) throw new Error('Ein Wert liegt in der Zukunft.');
      if (!good.length) throw new Error('Noch nichts eingetragen.');
      const r = addBackfill(unit.id, good.map((c) => ({ at: c.at, temp: c.temp })), by, `nachgetragen aus Papierbogen (Uhrzeit pauschal ${T.join('/')})`);
      setVals({});
      setMsg({ ok: true, text: `${r.saved} Messungen nachgetragen.` });
      if (andPrev) setMonth((x) => shift(x, -1));
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Speichern nicht möglich.' }); }
  };
  const monthName = new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  return (
    <>
      <Card title="Messungen nachtragen (aus deinen Papierbögen)">
        <Notice>Nur <b>echte, abgelesene</b> Werte eintragen. Was nicht gemessen wurde, bleibt leer – so bleibt das Protokoll glaubwürdig. Alle Werte hier gelten im Protokoll als „nachgetragen“. Aus Excel kannst du eine Spalte oder einen Block direkt in ein Feld einfügen.</Notice>
        <div className="form-grid">
          <SelectField<string> label="Gerät" value={unitId} onChange={(v) => { setUnitId(v); setVals({}); setTimes(null); }} options={units.map((u) => ({ value: u.id, label: u.name }))} />
          <Field label="Dein Kürzel"><input type="text" aria-label="Kürzel" value={by} placeholder="z. B. MK" onChange={(e) => setBy(e.target.value)} /></Field>
        </div>
        <p className="small muted">Grenzwert: <b>{limitText(unit)}</b>. Uhrzeiten (Platzhalter, wenn auf dem Bogen keine steht):
          {SLOT_LABELS[unit.checks].map((l, i) => <label key={l} className="check inline"> {l} <input type="time" aria-label={`Uhrzeit ${l}`} value={T[i]} onChange={(e) => setTimes(T.map((t, k) => (k === i ? e.target.value : t)))} /></label>)}</p>
      </Card>
      <Card title={monthName} actions={<span className="row-actions"><button type="button" className="btn small" data-bf-prev onClick={() => { setMonth(shift(month, -1)); setVals({}); }}><ChevronLeft size={14} /> Vormonat</button><button type="button" className="btn small" disabled={shift(month, 1) > now.slice(0, 7)} onClick={() => { setMonth(shift(month, 1)); setVals({}); }}>Folgemonat <ChevronRight size={14} /></button></span>}>
        <div className="table-wrap">
          <table className="list cool-table" data-bf-table>
            <thead><tr><th>Tag</th>{sheet.labels.map((l) => <th key={l}>{l}</th>)}</tr></thead>
            <tbody>
              {sheet.rows.map((r) => (
                <tr key={r.day}>
                  <td>{fmtDay(r.day).slice(0, 6)} {new Date(`${r.day}T12:00`).toLocaleDateString('de-DE', { weekday: 'short' })}</td>
                  {sheet.labels.map((l, i) => {
                    const e = r.slots[i];
                    if (e) return <td key={l}><b className={entryVerdict(unit, e) === 'ok' || entryVerdict(unit, e) === 'offen' ? '' : 'bad'}>{fmtTemp(e.temp)}</b> <span className="small muted">schon da</span></td>;
                    const future1 = `${r.day}T${T[i]}` > now;
                    return <td key={l}><input type="text" inputMode="decimal" className="bf-cell" disabled={future1} aria-label={`${fmtDay(r.day).slice(0, 6)} ${l}`} data-bf-cell value={vals[key(r.day, i)] ?? ''} placeholder="–" onChange={(ev) => setVals({ ...vals, [key(r.day, i)]: ev.target.value })} onPaste={(ev) => { if (paste(r.day, i, ev.clipboardData.getData('text'))) ev.preventDefault(); }} /></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small" data-bf-summary>{good.length} Werte bereit{outside.length ? ` · ${outside.length} davon außerhalb des Grenzwerts (bitte noch einmal mit dem Bogen vergleichen)` : ''}{bad.length ? ` · ${bad.length} nicht lesbar` : ''}.</p>
        {msg && <Notice kind={msg.ok ? 'ok' : 'error'}><span data-bf-msg>{msg.text}</span></Notice>}
        <div className="row-actions">
          <button type="button" className="btn primary" data-bf-save disabled={!good.length} onClick={() => save(false)}><Check size={16} /> {good.length} Werte eintragen</button>
          <button type="button" className="btn" data-bf-save-prev disabled={!good.length} onClick={() => save(true)}>Eintragen und zum Vormonat</button>
        </div>
        <p className="small muted">Bereits vorhandene Messungen bleiben unverändert und werden nie überschrieben; Tippfehler später mit Begründung streichen.</p>
      </Card>
    </>
  );
}
