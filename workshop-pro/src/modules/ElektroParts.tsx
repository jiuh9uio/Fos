import { ArrowLeft, RotateCcw } from 'lucide-react';
import { defaultsOf, DEVICES, partById, PARTS, type PartDef, type Values } from '../calc/partCheck';
import { overall } from '../calc/ioCheck';
import { useModuleState } from '../store/useModuleState';
import { Card, Field, Notice, NumInput } from '../ui/components';
import { Result } from './ElektroTest';

export const PARTS_MODULE = 'elektro-bauteil';
interface State { part: string; device: string; /** Platz in der Geräteliste – hält die Werte gleichartiger Bauteile getrennt */ slot: string; values: Record<string, Values> }
const DEFAULTS: State = { part: '', device: '', slot: '', values: {} };
const GROUPS = [...new Set(PARTS.map((p) => p.group))];
/** Leere Zahlenfelder werden als null gespeichert – wieder zu „nicht gemessen“ machen. */
const clean = (p: PartDef, raw: Values | undefined): Values => {
  const d = defaultsOf(p), out: Values = { ...d };
  for (const f of p.fields) { const v = raw?.[f.key]; if (f.kind === 'num') out[f.key] = typeof v === 'number' ? v : v === null ? NaN : d[f.key]; else if (typeof v === 'string') out[f.key] = v; }
  return out;
};

/** Bauteile mit dem Multimeter prüfen: Bauteil wählen, Typenschild- und Messwerte eintragen, i. O. / n. i. O. mit Hinweis auf die Ursache. */
export function ElektroParts() {
  const { state: s, patch } = useModuleState<State>(PARTS_MODULE, DEFAULTS, (raw, d) => { const r = (raw ?? {}) as Partial<State>; return { part: typeof r.part === 'string' ? r.part : d.part, device: typeof r.device === 'string' ? r.device : '', slot: typeof r.slot === 'string' ? r.slot : '', values: r.values && typeof r.values === 'object' ? r.values : {} }; });
  const p = s.part ? partById(s.part) : null;
  const dev = DEVICES.find((d) => d.id === s.device);
  const stateOf = (id: string, slot: string) => { const q = partById(id); return overall(q.check(clean(q, s.values[slot]))); };
  if (!p && dev) return (
    <div data-device-open={dev.id}>
      <p className="row-actions no-print"><button type="button" className="btn ghost" onClick={() => patch({ device: '', slot: '' })}><ArrowLeft size={16} /> Alle Geräte und Bauteile</button></p>
      <Card title={`${dev.title} – elektrische Bauteile`}>
        <p>{dev.hint} Bauteil antippen, messen, zurückkommen: Die Liste zeigt, was schon geprüft ist.</p>
        <ul className="plain-list device-parts">{dev.parts.map((x, k) => { const slot = `${dev.id}:${k}`, st = stateOf(x.part, slot); return (
          <li key={k}><button type="button" className="linklike grow" data-device-part={x.part} onClick={() => patch({ part: x.part, slot })}><strong>{x.role}</strong><span className="small muted">{partById(x.part).title}{x.symptom ? ` · typisch bei: ${x.symptom}` : ''}</span></button><span className={`mw-dot ${st}`}>{st === 'io' ? 'i. O.' : st === 'nio' ? 'n. i. O.' : 'offen'}</span></li>
        ); })}</ul>
        <Notice>{dev.notMeasurable}</Notice>
        <p className="small muted">Typischer Aufbau – nicht jedes Gerät hat alle Bauteile. Sollwerte, die sich nicht aus dem Typenschild rechnen lassen (Fühler, Spulen, Motoren), stehen in den Serviceunterlagen des Herstellers und werden dort eingetragen.</p>
      </Card>
    </div>
  );
  if (!p) return (
    <>
      <Notice kind="warn">Gerät immer zuerst ausstecken und gegen Wiedereinschalten sichern; Kondensatoren entladen. Gemessen wird am spannungsfreien, möglichst abgeklemmten Bauteil – sonst misst man die restliche Schaltung mit. Arbeiten an Geräten mit Netzspannung gehören in fachkundige Hände.</Notice>
      <Card title="Nach Gerät: alle elektrischen Bauteile der Reihe nach">
        <div className="part-grid">{DEVICES.map((d) => <button key={d.id} type="button" className="part-tile" data-device={d.id} onClick={() => patch({ device: d.id })}><strong>{d.title}</strong><div className="small muted">{d.parts.length} Prüfungen · {d.hint}</div></button>)}</div>
      </Card>
      <Card title="Welches Bauteil willst du prüfen?">
        {GROUPS.map((g) => (
          <div key={g}>
            <h3 className="sub-h">{g}</h3>
            <div className="part-grid">{PARTS.filter((x) => x.group === g).map((x) => <button key={x.id} type="button" className="part-tile" data-part={x.id} onClick={() => patch({ part: x.id, slot: '' })}><strong>{x.title}</strong></button>)}</div>
          </div>
        ))}
        <p className="small muted">Für jedes Bauteil: kurze Messanleitung, Sollwert (aus dem Typenschild gerechnet oder aus dem Datenblatt eingetragen) und Ergebnis mit Hinweis, woran es liegt. So lässt sich ein Fehler im Gerät Bauteil für Bauteil eingrenzen.</p>
      </Card>
    </>
  );
  const slot = dev && s.slot ? s.slot : p.id;
  const role = dev && s.slot ? dev.parts[Number(s.slot.split(':')[1])]?.role : '';
  const v = clean(p, s.values[slot]);
  const set = (k: string, val: number | string) => patch({ values: { ...s.values, [slot]: { ...v, [k]: val } } });
  const rows = p.check(v);
  return (
    <div data-part-open={p.id}>
      <p className="row-actions no-print"><button type="button" className="btn ghost" onClick={() => patch({ part: '' })}><ArrowLeft size={16} /> {dev ? `Zurück zu: ${dev.title}` : 'Anderes Bauteil'}</button><button type="button" className="btn small ghost" onClick={() => patch({ values: { ...s.values, [slot]: defaultsOf(p) } })}><RotateCcw size={15} /> Werte leeren</button></p>
      <Card title={role ? `${role} – ${p.title}` : p.title}>
        <Notice kind={/^LEBENSGEFAHR/.test(p.how) ? 'error' : /^(ACHTUNG|UNTER SPANNUNG)/.test(p.how) ? 'warn' : 'info'}>{p.how}</Notice>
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
