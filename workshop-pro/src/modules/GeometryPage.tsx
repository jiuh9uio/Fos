import { useState } from 'react';
import { GEOMETRY_CALCS } from '../calc/geometry';
import { fmt } from '../core/num';
import { convert, QUANTITY_LABEL, UNITS, type Quantity } from '../core/units';
import { useModuleState } from '../store/useModuleState';
import { Card, Field, NumInput, PageHeader, SaveBar, Stat } from '../ui/components';
import { CalcRunner } from '../ui/CalcRunner';
import { useCalcParam } from '../ui/useCalcParam';

export const GEO_MODULE = 'geometrie';
interface GeoState { calcId: string; values: Record<string, Record<string, number>> }
const DEFAULTS: GeoState = { calcId: 'rechteck', values: {} };
const GROUPS = [...new Set(GEOMETRY_CALCS.map((c) => c.group))];

function UnitConverter() {
  const [q, setQ] = useState<Quantity>('length');
  const [from, setFrom] = useState('mm');
  const [to, setTo] = useState('in');
  const [value, setValue] = useState(100);
  const units = UNITS[q];
  const result = Number.isFinite(value) ? convert(value, q, from, to) : NaN;
  return (
    <Card title="Einheitenumrechnung">
      <div className="form-grid">
        <Field label="Größe">
          <select value={q} onChange={(e) => { const nq = e.target.value as Quantity; setQ(nq); setFrom(UNITS[nq][0].id); setTo(UNITS[nq][1].id); }}>
            {(Object.keys(UNITS) as Quantity[]).map((k) => <option key={k} value={k}>{QUANTITY_LABEL[k]}</option>)}
          </select>
        </Field>
        <Field label="Wert"><NumInput value={value} onChange={setValue} ariaLabel="Wert" /></Field>
        <Field label="von"><select value={from} onChange={(e) => setFrom(e.target.value)}>{units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select></Field>
        <Field label="nach"><select value={to} onChange={(e) => setTo(e.target.value)}>{units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select></Field>
      </div>
      <div className="stats">
        <Stat primary label="Ergebnis" value={Number.isFinite(result) ? `${fmt(result, 6)} ${units.find((u) => u.id === to)?.label}` : '–'} />
      </div>
      <p className="muted small">Exakte Definitionen: 1 in = 25,4 mm · 1 ft = 304,8 mm · 1 lb = 0,45359237 kg · 100 gon = 90°.</p>
    </Card>
  );
}

export default function GeometryPage() {
  const { state, patch } = useModuleState<GeoState>(GEO_MODULE, DEFAULTS);
  useCalcParam(GEOMETRY_CALCS, (calcId) => patch({ calcId }));
  const def = GEOMETRY_CALCS.find((c) => c.id === state.calcId) ?? GEOMETRY_CALCS[0];
  return (
    <>
      <PageHeader moduleId={GEO_MODULE} title="Geometrie & Mathematik" subtitle="Flächen, Körper, Winkel, Gehrungen, Gewicht und Einheiten" />
      <Card>
        <div className="calc-picker no-print">
          {GROUPS.map((g) => (
            <div key={g} className="calc-group">
              <span className="muted small">{g}</span>
              <div>
                {GEOMETRY_CALCS.filter((c) => c.group === g).map((c) => (
                  <button key={c.id} className={`btn small ${c.id === def.id ? 'active' : ''}`} onClick={() => patch({ calcId: c.id })}>{c.title}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card title={def.title}>
        <CalcRunner key={def.id} def={def} values={state.values[def.id]} onChange={(v) => patch({ values: { ...state.values, [def.id]: v } })} />
      </Card>
      <SaveBar moduleId={GEO_MODULE} defaultTitle={def.title} input={{ calcId: def.id, values: { [def.id]: state.values[def.id] ?? {} } }} />
      <UnitConverter />
    </>
  );
}
