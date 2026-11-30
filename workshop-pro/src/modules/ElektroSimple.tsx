import { Printer, RotateCcw, Zap, ZapOff } from 'lucide-react';
import { checkSimple, NOT_POSSIBLE, overall, type SimpleInput, type Yn } from '../calc/ioCheck';
import { fmtDate } from '../core/date';
import { Card, Field, Notice, NumInput } from '../ui/components';
import { Badge } from './ElektroTest';

export interface SimpleHead { object: string; circuit: string; date: string; inspector: string; tester: string; meter: string }
export const SIMPLE_HEAD: SimpleHead = { object: '', circuit: '', date: '', inspector: '', tester: '', meter: '' };
const UNIT: Record<string, string> = { rpe: 'Ω', uLN: 'V', uLPE: 'V', uLL: 'V' };
const YN = ['free', 'nPE', 'polarity', 'field', 'rcdButton', 'rcdLoad', 'funktion'];
const CLEAR: Partial<SimpleInput> = { free: '', rpe: NaN, uLN: NaN, uLPE: NaN, nPE: '', polarity: '', uLL: NaN, field: '', rcdButton: '', rcdLoad: '', uIdle: NaN, uLoad: NaN, funktion: '' };

/** Vereinfachtes Prüfprotokoll nur mit zweipoligem Spannungsprüfer und Multimeter – geführt, mit Prüfwerten, druckbar. */
export function ElektroSimple({ i, head, setI, setHead }: { i: SimpleInput; head: SimpleHead; setI: (p: Partial<SimpleInput>) => void; setHead: (p: Partial<SimpleHead>) => void }) {
  const steps = checkSimple(i);
  const rows = steps.flatMap((s) => s.rows);
  const all = overall(rows), open = rows.filter((r) => r.verdict === 'offen').length;
  const num = (label: string, unit: string, value: number, on: (v: number) => void, key?: string) => (
    <label className="field" key={key}><span className="field-label">{label}</span><NumInput allowEmpty unit={unit} placeholder="Messwert" ariaLabel={label} value={value} onChange={(x) => on(Number.isFinite(x) ? x : NaN)} /></label>
  );
  const txt = (label: string, k: keyof SimpleHead, ph?: string) => <Field label={label}><input type={k === 'date' ? 'date' : 'text'} aria-label={label} value={head[k]} placeholder={ph} onChange={(e) => setHead({ [k]: e.target.value } as Partial<SimpleHead>)} /></Field>;
  return (
    <div data-simple>
      <Notice kind="warn">Vereinfachte Prüfung für den Fall, dass kein Installationstester zur Hand ist. Sie umfasst alles, was mit zweipoligem Spannungsprüfer (z. B. Duspol) und Multimeter möglich ist – und ersetzt <strong>keine</strong> Prüfung nach DIN VDE 0100-600. Was fehlt, steht unten und im Ausdruck.</Notice>
      <Card title="Angaben" className="no-print" actions={<span className="row-actions"><button type="button" className="btn small ghost" onClick={() => setI(CLEAR)}><RotateCcw size={15} /> Werte leeren</button><button type="button" className="btn small" onClick={() => window.print()}><Printer size={15} /> Drucken / PDF</button></span>}>
        <div className="form-grid">
          {txt('Anlage / Objekt', 'object', 'z. B. Küche, Musterstraße 1')}
          {txt('Stromkreis', 'circuit', 'z. B. Steckdosen Küche, B16')}
          {txt('Datum', 'date')}
          {txt('Prüfer', 'inspector')}
          {txt('Spannungsprüfer', 'tester', 'Hersteller, Typ')}
          {txt('Multimeter', 'meter', 'Hersteller, Typ')}
        </div>
        <div className="form-grid">
          <label className="check"><input type="checkbox" checked={i.hasRcd} onChange={(e) => setI({ hasRcd: e.target.checked })} /> Stromkreis hat einen Fehlerstromschutzschalter (RCD)</label>
          <label className="check"><input type="checkbox" checked={i.threePhase} onChange={(e) => setI({ threePhase: e.target.checked })} /> Drehstrom (400 V)</label>
        </div>
      </Card>
      <table className="list print-only"><tbody>
        <tr><td>Anlage / Objekt</td><td>{head.object || '–'}</td><td>Datum</td><td>{head.date ? fmtDate(head.date) : '–'}</td></tr>
        <tr><td>Stromkreis</td><td>{head.circuit || '–'}</td><td>Prüfer</td><td>{head.inspector || '–'}</td></tr>
        <tr><td>Spannungsprüfer</td><td>{head.tester || '–'}</td><td>Multimeter</td><td>{head.meter || '–'}</td></tr>
      </tbody></table>
      <div className="guided-check no-print">
        <ol className="guided-steps">
          {steps.map((s, k) => (
            <li key={s.key} data-step={s.key}>
              <h4>{k + 1}. {s.title} <span className={`live-tag ${s.live ? 'on' : 'off'}`}>{s.live ? <><Zap size={13} /> unter Spannung</> : <><ZapOff size={13} /> spannungsfrei</>}</span>{s.tool !== '–' && <span className="tool-tag">{s.tool === 'beide' ? 'Spannungsprüfer + Multimeter' : s.tool}</span>}</h4>
              <p className="small">{s.how}</p>
              {s.rows.map((r) => (
                <div key={r.key} className="guided-row" data-check={r.key}>
                  {r.key === 'drop'
                    ? <span className="drop-pair">{num('Spannung ohne Last', 'V', i.uIdle, (v) => setI({ uIdle: v }), 'a')}{num('Spannung mit Last', 'V', i.uLoad, (v) => setI({ uLoad: v }), 'b')}</span>
                    : YN.includes(r.key)
                      ? <label className="field"><span className="field-label">{r.label}</span><select aria-label={r.label} value={i[r.key as keyof SimpleInput] as Yn} onChange={(e) => setI({ [r.key]: e.target.value as Yn } as Partial<SimpleInput>)}><option value="">– offen –</option><option value="io">in Ordnung</option><option value="nio">nicht in Ordnung</option></select></label>
                      : num(r.label, UNIT[r.key], i[r.key as keyof SimpleInput] as number, (v) => setI({ [r.key]: v } as Partial<SimpleInput>))}
                  <span className="small"><span className="muted">{r.key === 'drop' ? `Ergebnis ${r.measured} · ` : ''}Prüfwert</span><br /><strong className="mono">{r.limit}</strong></span>
                  <Badge v={r.verdict} />
                  {r.note && <span className="small muted guided-note">{r.note}</span>}
                </div>
              ))}
            </li>
          ))}
        </ol>
      </div>
      <Card title="Ergebnis der vereinfachten Prüfung">
        <p className="io-total" data-io-total={all}><Badge v={all} big /> <span>{all === 'nio' ? 'Mindestens ein Prüfschritt ist nicht in Ordnung – Stromkreis nicht in Betrieb nehmen, Ursache suchen.' : all === 'io' ? (open ? `Alle bisherigen Schritte in Ordnung – ${open} noch offen.` : 'Alle Schritte der vereinfachten Prüfung in Ordnung.') : 'Noch nichts eingetragen.'}</span></p>
        <div className="table-wrap"><table className="list io-table">
          <thead><tr><th>Prüfschritt</th><th>Gemessen / festgestellt</th><th>Prüfwert</th><th>Ergebnis</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key}><td><strong>{r.label}</strong></td><td className="mono">{r.measured}</td><td className="mono">{r.limit}</td><td><Badge v={r.verdict} /></td></tr>)}</tbody>
        </table></div>
        <h3 className="sub-h">Mit diesen Geräten nicht geprüft</h3>
        <ul data-not-possible>{NOT_POSSIBLE.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="small muted">Diese Messungen gehören zur vollständigen Prüfung und müssen mit einem Installationstester nachgeholt werden. Die Prüfwerte oben sind verbreitete Werte der Praxis (nicht am Normtext geprüft); der Schutzleiter-Wert mit dem Multimeter ist nur ein Anhaltspunkt.</p>
        <div className="signature print-only"><span>Ort, Datum</span><span>Unterschrift Prüfer</span></div>
      </Card>
    </div>
  );
}
