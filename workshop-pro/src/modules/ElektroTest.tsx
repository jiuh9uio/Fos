import { CircleCheck, CircleHelp, CircleX, RotateCcw } from 'lucide-react';
import { checkDevice, checkInstall, DEVICE_DEFAULTS, INSTALL_DEFAULTS, overall, SIMPLE_DEFAULTS, type DeviceInput, type InstallInput, type IoRow, type IoVerdict, type SimpleInput } from '../calc/ioCheck';
import { ElektroSimple, SIMPLE_HEAD, type SimpleHead } from './ElektroSimple';
import { useModuleState } from '../store/useModuleState';
import { Card, Field, Notice, NumInput, SelectField, Tabs } from '../ui/components';

export const IO_MODULE = 'elektro-test';
interface State { mode: 'anlage' | 'geraet' | 'einfach'; install: InstallInput; device: DeviceInput; simple: SimpleInput; head: SimpleHead }
const DEFAULTS: State = { mode: 'anlage', install: INSTALL_DEFAULTS, device: DEVICE_DEFAULTS, simple: SIMPLE_DEFAULTS, head: SIMPLE_HEAD };
/** Leere Messfelder werden als null gespeichert – beim Laden wieder zu „nicht gemessen“ (NaN) machen. */
const fill = <T extends object>(d: T, raw: unknown): T => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...d } as Record<string, unknown>;
  for (const k of Object.keys(d)) {
    const dv = (d as Record<string, unknown>)[k], v = r[k];
    if (typeof dv === 'number') out[k] = typeof v === 'number' ? v : v === null && Number.isNaN(dv) ? NaN : dv;
    else if (v !== undefined && (typeof v === typeof dv || dv === null || v === null)) out[k] = v;
  }
  return out as T;
};

const TEXT: Record<IoVerdict, string> = { io: 'i. O.', nio: 'n. i. O.', offen: 'offen' };
export function Badge({ v, big }: { v: IoVerdict; big?: boolean }) {
  const Icon = v === 'io' ? CircleCheck : v === 'nio' ? CircleX : CircleHelp;
  return <span className={`io-badge ${v} ${big ? 'big' : ''}`} data-io={v}><Icon size={big ? 26 : 16} /> {TEXT[v]}</span>;
}

export function Result({ rows, what }: { rows: IoRow[]; what: string }) {
  const all = overall(rows);
  const open = rows.filter((r) => r.verdict === 'offen').length;
  return (
    <Card title="Ergebnis">
      <p className="io-total" data-io-total={all}><Badge v={all} big /> <span>{all === 'io' ? (open ? `Alle eingetragenen Werte liegen im Grenzwert – ${open} noch offen.` : `Alle Werte liegen im Grenzwert.`) : all === 'nio' ? `Mindestens ein Wert liegt außerhalb – ${what} so nicht in Betrieb nehmen.` : 'Noch keine Messwerte eingetragen.'}</span></p>
      <div className="table-wrap">
        <table className="list io-table">
          <thead><tr><th>Prüfung</th><th>Gemessen</th><th>Grenzwert</th><th>Ergebnis</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} data-io-row={r.key}>
                <td><strong>{r.label}</strong>{r.note && <div className="small muted">{r.note}</div>}<div className="small muted">Quelle: {r.source}</div></td>
                <td className="mono">{r.measured}</td>
                <td className="mono">{r.limit}</td>
                <td><Badge v={r.verdict} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const YesNo = ({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean | null) => void }) => (
  <Field label={label}>
    <select aria-label={label} value={value === null ? '' : value ? 'ja' : 'nein'} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value === 'ja')}>
      <option value="">– noch nicht geprüft –</option><option value="ja">in Ordnung</option><option value="nein">nicht in Ordnung</option>
    </select>
  </Field>
);
const M = ({ label, unit, value, onChange, help }: { label: string; unit: string; value: number; onChange: (v: number) => void; help?: string }) => (
  <Field label={label} help={help}><NumInput allowEmpty ariaLabel={label} unit={unit} value={value} placeholder="nicht gemessen" onChange={(v) => onChange(Number.isFinite(v) ? v : NaN)} /></Field>
);

export function ElektroTest() {
  const { state: s, patch } = useModuleState<State>(IO_MODULE, DEFAULTS, (raw, d) => {
    const r = (raw ?? {}) as Partial<State>;
    return { mode: r.mode === 'geraet' || r.mode === 'einfach' ? r.mode : 'anlage', install: fill(d.install, r.install), device: fill(d.device, r.device), simple: fill(d.simple, r.simple), head: fill(d.head, r.head) };
  });
  const i = s.install, d = s.device;
  const setI = (p: Partial<InstallInput>) => patch({ install: { ...i, ...p } });
  const setD = (p: Partial<DeviceInput>) => patch({ device: { ...d, ...p } });
  return (
    <>
      {s.mode !== 'einfach' && <Notice kind="warn">Messen an elektrischen Anlagen und Geräten ist Sache einer Elektrofachkraft mit geeignetem, geprüftem Messgerät. Dieser Schnelltest vergleicht nur eingetippte Messwerte mit verbreiteten Grenzwerten der Prüfpraxis (nicht am Normtext geprüft) – die Beurteilung trifft die prüfende Person. Für ein Protokoll zum Drucken: „Messprotokoll“.</Notice>}
      <Tabs value={s.mode} onChange={(mode) => patch({ mode })} tabs={[{ id: 'anlage', label: 'Installation / Stromkreis' }, { id: 'geraet', label: 'Gerät' }, { id: 'einfach', label: 'Nur Multimeter + Spannungsprüfer' }]} />
      {s.mode === 'einfach' ? <ElektroSimple i={s.simple} head={s.head} setI={(x) => patch({ simple: { ...s.simple, ...x } })} setHead={(x) => patch({ head: { ...s.head, ...x } })} /> : s.mode === 'anlage' ? (
        <>
          <Card title="Stromkreis" actions={<button type="button" className="btn small ghost" onClick={() => setI({ rpe: NaN, riso: NaN, zs: NaN, rcdTime: NaN, rcdCurrent: NaN, touch: NaN, ra: NaN, voltage: NaN, drop: NaN })}><RotateCcw size={15} /> Messwerte leeren</button>}>
            <div className="form-grid">
              <SelectField label="Art des Stromkreises" value={i.circuit} onChange={(v) => setI({ circuit: v })} options={[{ value: 'normal', label: 'Normaler Stromkreis (230/400 V)' }, { value: 'selv', label: 'Kleinspannung (SELV/PELV)' }]} />
              <SelectField label="Sicherung – Charakteristik" value={i.characteristic} onChange={(v) => setI({ characteristic: v })} options={[{ value: 'B', label: 'B (Haushalt üblich)' }, { value: 'C', label: 'C' }, { value: 'D', label: 'D' }]} />
              <SelectField label="Sicherung – Nennstrom" value={i.rated} onChange={(v) => setI({ rated: Number(v) })} options={[6, 10, 13, 16, 20, 25, 32, 40, 50, 63].map((a) => ({ value: a, label: `${a} A` }))} />
              <SelectField label="Fehlerstromschutzschalter (RCD)" value={i.rcdRated} onChange={(v) => setI({ rcdRated: Number(v) })} options={[{ value: 0, label: 'kein RCD' }, { value: 10, label: '10 mA' }, { value: 30, label: '30 mA (üblich)' }, { value: 100, label: '100 mA' }, { value: 300, label: '300 mA' }]} />
            </div>
            <h3 className="sub-h">Messwerte eintragen</h3>
            <p className="small muted">Nur eintragen, was gemessen wurde – leere Felder bleiben „offen“.</p>
            <div className="form-grid">
              <M label="Schutzleiter-Widerstand" unit="Ω" value={i.rpe} onChange={(v) => setI({ rpe: v })} />
              <M label="Isolationswiderstand" unit="MΩ" value={i.riso} onChange={(v) => setI({ riso: v })} help="zeigt das Messgerät „> 200“, einfach 200 eintragen" />
              <M label="Schleifenimpedanz Zs" unit="Ω" value={i.zs} onChange={(v) => setI({ zs: v })} />
              <M label="Netzspannung" unit="V" value={i.voltage} onChange={(v) => setI({ voltage: v })} />
              <M label="Spannungsfall" unit="%" value={i.drop} onChange={(v) => setI({ drop: v })} />
              {i.rcdRated > 0 && <>
                <M label="RCD-Auslösezeit" unit="ms" value={i.rcdTime} onChange={(v) => setI({ rcdTime: v })} />
                <M label="RCD-Auslösestrom" unit="mA" value={i.rcdCurrent} onChange={(v) => setI({ rcdCurrent: v })} />
                <M label="Berührungsspannung" unit="V" value={i.touch} onChange={(v) => setI({ touch: v })} />
                <M label="Erdungswiderstand (nur TT)" unit="Ω" value={i.ra} onChange={(v) => setI({ ra: v })} />
              </>}
            </div>
            <details className="advanced">
              <summary>Grenzwerte anpassen</summary>
              <div className="form-grid">
                <Field label="Spannung gegen Erde U0"><NumInput ariaLabel="U0" unit="V" value={i.u0} onChange={(v) => setI({ u0: v })} /></Field>
                <Field label="Faktor für gemessene Zs" help="2/3 ≈ 0,667 berücksichtigt Leitererwärmung und Messabweichung"><NumInput ariaLabel="Faktor Zs" value={Math.round(i.zsFactor * 1000) / 1000} onChange={(v) => setI({ zsFactor: v })} /></Field>
                <Field label="Spannungsfall höchstens"><NumInput ariaLabel="Spannungsfall höchstens" unit="%" value={i.dropMax} onChange={(v) => setI({ dropMax: v })} /></Field>
              </div>
            </details>
          </Card>
          <Result rows={checkInstall(i)} what="den Stromkreis" />
        </>
      ) : (
        <>
          <Card title="Gerät" actions={<button type="button" className="btn small ghost" onClick={() => setD({ visual: null, rpe: NaN, riso: NaN, ipe: NaN, itouch: NaN, funktion: null })}><RotateCcw size={15} /> Messwerte leeren</button>}>
            <div className="form-grid">
              <SelectField label="Schutzklasse" value={d.protection} onChange={(v) => setD({ protection: Number(v) as 1 | 2 | 3 })} options={[{ value: 1, label: 'I – mit Schutzleiter (Schukostecker)' }, { value: 2, label: 'II – schutzisoliert (Doppelquadrat)' }, { value: 3, label: 'III – Kleinspannung' }]} />
              {d.protection === 1 && <Field label="Länge der Anschlussleitung"><NumInput ariaLabel="Länge der Anschlussleitung" unit="m" value={d.cable} onChange={(v) => setD({ cable: v })} /></Field>}
              {d.protection === 1 && <label className="check"><input type="checkbox" checked={d.heating} onChange={(e) => setD({ heating: e.target.checked })} /> Gerät mit Heizelementen (Wasserkocher, Heizlüfter, Herd …)</label>}
              {d.protection === 1 && d.heating && <M label="Leistung" unit="kW" value={d.power} onChange={(v) => setD({ power: v })} help="nur über 3,5 kW von Belang" />}
            </div>
            <h3 className="sub-h">Prüfschritte</h3>
            <div className="form-grid">
              <YesNo label="Sichtprüfung" value={d.visual} onChange={(v) => setD({ visual: v })} />
              {d.protection === 1 && <M label="Schutzleiterwiderstand" unit="Ω" value={d.rpe} onChange={(v) => setD({ rpe: v })} />}
              <M label="Isolationswiderstand" unit="MΩ" value={d.riso} onChange={(v) => setD({ riso: v })} />
              {d.protection === 1 && <M label="Schutzleiterstrom" unit="mA" value={d.ipe} onChange={(v) => setD({ ipe: v })} />}
              {d.protection !== 3 && <M label="Berührungsstrom" unit="mA" value={d.itouch} onChange={(v) => setD({ itouch: v })} />}
              <YesNo label="Funktionsprüfung" value={d.funktion} onChange={(v) => setD({ funktion: v })} />
            </div>
          </Card>
          <Result rows={checkDevice(d)} what="das Gerät" />
        </>
      )}
    </>
  );
}
