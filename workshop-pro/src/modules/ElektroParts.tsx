import { ArrowLeft, RotateCcw } from 'lucide-react';
import { defaultsOf, partById, PARTS, type PartDef, type Values } from '../calc/partCheck';
import { useModuleState } from '../store/useModuleState';
import { Card, Field, Notice, NumInput } from '../ui/components';
import { Result } from './ElektroTest';

export const PARTS_MODULE = 'elektro-bauteil';
interface State { part: string; values: Record<string, Values> }
const DEFAULTS: State = { part: '', values: {} };
const GROUPS = [...new Set(PARTS.map((p) => p.group))];
/** Leere Zahlenfelder werden als null gespeichert – wieder zu „nicht gemessen“ machen. */
const clean = (p: PartDef, raw: Values | undefined): Values => {
  const d = defaultsOf(p), out: Values = { ...d };
  for (const f of p.fields) { const v = raw?.[f.key]; if (f.kind === 'num') out[f.key] = typeof v === 'number' ? v : v === null ? NaN : d[f.key]; else if (typeof v === 'string') out[f.key] = v; }
  return out;
};

/** Bauteile mit dem Multimeter prüfen: Bauteil wählen, Typenschild- und Messwerte eintragen, i. O. / n. i. O. mit Hinweis auf die Ursache. */
export function ElektroParts() {
  const { state: s, patch } = useModuleState<State>(PARTS_MODULE, DEFAULTS, (raw, d) => { const r = (raw ?? {}) as Partial<State>; return { part: typeof r.part === 'string' ? r.part : d.part, values: r.values && typeof r.values === 'object' ? r.values : {} }; });
  const p = s.part ? partById(s.part) : null;
  if (!p) return (
    <>
      <Notice kind="warn">Gerät immer zuerst ausstecken und gegen Wiedereinschalten sichern; Kondensatoren entladen. Gemessen wird am spannungsfreien, möglichst abgeklemmten Bauteil – sonst misst man die restliche Schaltung mit. Arbeiten an Geräten mit Netzspannung gehören in fachkundige Hände.</Notice>
      <Card title="Welches Bauteil willst du prüfen?">
        {GROUPS.map((g) => (
          <div key={g}>
            <h3 className="sub-h">{g}</h3>
            <div className="part-grid">{PARTS.filter((x) => x.group === g).map((x) => <button key={x.id} type="button" className="part-tile" data-part={x.id} onClick={() => patch({ part: x.id })}><strong>{x.title}</strong></button>)}</div>
          </div>
        ))}
        <p className="small muted">Für jedes Bauteil: kurze Messanleitung, Sollwert (aus dem Typenschild gerechnet oder aus dem Datenblatt eingetragen) und Ergebnis mit Hinweis, woran es liegt. So lässt sich ein Fehler im Gerät Bauteil für Bauteil eingrenzen.</p>
      </Card>
    </>
  );
  const v = clean(p, s.values[p.id]);
  const set = (k: string, val: number | string) => patch({ values: { ...s.values, [p.id]: { ...v, [k]: val } } });
  const rows = p.check(v);
  return (
    <div data-part-open={p.id}>
      <p className="row-actions no-print"><button type="button" className="btn ghost" onClick={() => patch({ part: '' })}><ArrowLeft size={16} /> Anderes Bauteil</button><button type="button" className="btn small ghost" onClick={() => patch({ values: { ...s.values, [p.id]: defaultsOf(p) } })}><RotateCcw size={15} /> Werte leeren</button></p>
      <Card title={p.title}>
        <Notice kind={/^LEBENSGEFAHR/.test(p.how) ? 'error' : /^ACHTUNG/.test(p.how) ? 'warn' : 'info'}>{p.how}</Notice>
        <div className="form-grid">
          {p.fields.map((f) => (
            <Field key={f.key} label={f.label} help={f.help}>
              {f.kind === 'num' ? <NumInput allowEmpty ariaLabel={f.label} unit={f.unit} placeholder="–" value={typeof v[f.key] === 'number' ? (v[f.key] as number) : NaN} onChange={(x) => set(f.key, Number.isFinite(x) ? x : NaN)} />
                : f.kind === 'yn' ? <select aria-label={f.label} value={String(v[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)}><option value="">– nicht gemessen –</option><option value="ja">ja</option><option value="nein">nein</option></select>
                  : <select aria-label={f.label} value={String(v[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)}>{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
            </Field>
          ))}
        </div>
      </Card>
      <Result rows={rows} what="das Bauteil" />
      <p className="small muted">Ein Multimeter findet Unterbrechungen, Kurzschlüsse und grobe Abweichungen. Isolationsfehler, die erst unter Spannung oder Wärme auftreten, zeigt nur ein Isolationsmessgerät. Toleranzen sind Richtwerte der Praxis – maßgeblich ist das Datenblatt des Herstellers.</p>
    </div>
  );
}
