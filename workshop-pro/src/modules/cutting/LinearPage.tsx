import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Archive, Plus, Printer, Trash2 } from 'lucide-react';
import { optimizeLinear, type Bar, type LinOptions, type LinPart, type LinStock } from '../../calc/cutting/linear';
import { fmt, uid } from '../../core/num';
import { fmtLength } from '../../core/units';
import { addRemnant, removeRemnant, useRemnants } from '../../store/projects';
import { useSettings } from '../../store/settings';
import { useModuleState } from '../../store/useModuleState';
import { Card, Errors, Notice, NumField, NumInput, SaveBar, Stat } from '../../ui/components';
import { partColor } from './SheetSvg';

export const LINEAR_MODULE = 'zuschnitt-leiste';

export interface LinearState { material: string; options: LinOptions; stocks: LinStock[]; parts: LinPart[] }

const DEFAULTS: LinearState = {
  material: 'Leiste Fichte 40 × 60',
  options: { kerf: 3, minRest: 300, trimStart: 0 },
  stocks: [{ id: 'l1', name: 'Stange', length: 3000, qty: null, price: null, remnant: false }],
  parts: [
    { id: 'a', name: 'Pfosten', length: 1200, qty: 4 },
    { id: 'b', name: 'Riegel', length: 850, qty: 6 },
    { id: 'c', name: 'Strebe', length: 420, qty: 8 },
  ],
};

function sanitize(raw: unknown, d: LinearState): LinearState {
  const r = raw as Partial<LinearState>;
  return {
    material: typeof r.material === 'string' ? r.material : d.material,
    options: { ...d.options, ...(r.options ?? {}) },
    stocks: Array.isArray(r.stocks) && r.stocks.length ? r.stocks.map((s) => ({ ...s, qty: s.qty ?? null })) : d.stocks,
    parts: Array.isArray(r.parts) ? r.parts : d.parts,
  };
}

/** Maßstäbliche Stangendarstellung direkt aus den berechneten Schnittpositionen. */
export function BarSvg({ bar, partIndex }: { bar: Bar; partIndex: (id: string) => number }) {
  const L = bar.length;
  const H = L / 22;
  const fs = H * 0.42;
  const end = bar.cuts.length ? bar.cuts[bar.cuts.length - 1].start + bar.cuts[bar.cuts.length - 1].length : 0;
  return (
    <svg className="bar-svg" viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Stange ${fmt(L, 0)} mm mit ${bar.cuts.length} Teilen`}>
      <rect className="sheet-bg" x={0} y={0} width={L} height={H} strokeWidth={L / 1200} />
      {bar.cuts.map((c) => (
        <g key={c.label}>
          <rect data-part={c.label} x={c.start} y={0} width={c.length} height={H} fill={partColor(partIndex(c.partId))} className="part" strokeWidth={L / 1500} />
          {c.length > fs * 3 && (
            <text x={c.start + c.length / 2} y={H / 2} fontSize={fs} className="part-label" textAnchor="middle" dominantBaseline="central">
              <tspan fontWeight="700">{c.label}</tspan>{c.length > fs * 9 && <tspan> · {fmt(c.length, 1)}</tspan>}
            </text>
          )}
        </g>
      ))}
      {bar.rest > fs * 5 && (
        <text x={end + (L - end) / 2} y={H / 2} fontSize={fs * 0.9} className="remnant-label" textAnchor="middle" dominantBaseline="central">
          {bar.restUsable ? 'Rest' : 'Abfall'} {fmt(bar.rest, 1)}
        </text>
      )}
    </svg>
  );
}

export function LinearPage() {
  const { lengthUnit: lu } = useSettings();
  const { state, setState, patch } = useModuleState<LinearState>(LINEAR_MODULE, DEFAULTS, sanitize);
  const [variant, setVariant] = useState(0);
  const [booked, setBooked] = useState<Set<number>>(new Set());
  const lager = useRemnants().filter((r) => r.kind === 'leiste');
  const deferred = useDeferredValue(state);
  const solution = useMemo(() => {
    return optimizeLinear(deferred.parts, deferred.stocks, deferred.options);
  }, [deferred]);
  useEffect(() => setBooked(new Set()), [solution]);
  const result = solution.variants[Math.min(variant, solution.variants.length - 1)] ?? null;

  const setPart = (id: string, p: Partial<LinPart>) => setState((s) => ({ ...s, parts: s.parts.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const setStock = (id: string, p: Partial<LinStock>) => setState((s) => ({ ...s, stocks: s.stocks.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const setOpt = (p: Partial<LinOptions>) => patch({ options: { ...state.options, ...p } });
  const partIndex = (id: string) => state.parts.findIndex((p) => p.id === id);
  const money = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

  return (
    <>
      <Card title="Material und Säge" className="no-print">
        <div className="form-grid">
          <label className="field"><span className="field-label">Material / Querschnitt</span><input type="text" value={state.material} onChange={(e) => patch({ material: e.target.value })} /></label>
          <NumField label="Schnittfuge" length value={state.options.kerf} onChange={(v) => setOpt({ kerf: v })} />
          <NumField label="Mindestrestlänge" length value={state.options.minRest} onChange={(v) => setOpt({ minRest: v })} help="Reste ab dieser Länge gelten als wiederverwendbar" />
          <NumField label="Anschnitt am Stangenanfang" length value={state.options.trimStart} onChange={(v) => setOpt({ trimStart: v })} help="Sauberschnitt inkl. Fuge; 0 = keiner" />
        </div>
      </Card>

      <Card title="Ausgangslängen" className="no-print" actions={<button className="btn" onClick={() => setState((s) => ({ ...s, stocks: [...s.stocks, { id: uid('l'), name: `Länge ${s.stocks.length + 1}`, length: 5000, qty: null, price: null, remnant: false }] }))}><Plus size={16} /> Länge</button>}>
        <div className="table-wrap">
          <table className="grid">
            <thead><tr><th>Bezeichnung</th><th>Länge</th><th title="leer = unbegrenzt">Anzahl</th><th>Preis netto/Stk.</th><th>Rest</th><th /></tr></thead>
            <tbody>
              {state.stocks.map((s) => (
                <tr key={s.id}>
                  <td><input type="text" value={s.name} aria-label="Bezeichnung Ausgangslänge" onChange={(e) => setStock(s.id, { name: e.target.value })} /></td>
                  <td><NumInput length value={s.length} ariaLabel="Ausgangslänge" onChange={(v) => setStock(s.id, { length: v })} /></td>
                  <td><NumInput value={s.qty ?? NaN} allowEmpty placeholder="∞" ariaLabel="Anzahl Stangen" onChange={(v) => setStock(s.id, { qty: Number.isNaN(v) ? null : v })} /></td>
                  <td><NumInput value={s.price ?? NaN} allowEmpty placeholder="–" unit="€" ariaLabel="Preis je Stange" onChange={(v) => setStock(s.id, { price: Number.isNaN(v) ? null : v })} /></td>
                  <td className="center"><input type="checkbox" checked={!!s.remnant} aria-label="Reststück – zuerst verbrauchen" onChange={(e) => setStock(s.id, { remnant: e.target.checked })} /></td>
                  <td><button className="btn icon ghost" aria-label="Ausgangslänge entfernen" disabled={state.stocks.length === 1} onClick={() => setState((st) => ({ ...st, stocks: st.stocks.filter((x) => x.id !== s.id) }))}><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {lager.length > 0 && (
          <details className="advanced">
            <summary>Reststücklager ({lager.length})</summary>
            <ul className="plain-list">
              {lager.map((r) => (
                <li key={r.id}>
                  <span>{fmtLength(r.length, lu)} <span className="muted">({r.material})</span></span>
                  <span className="row-actions">
                    <button className="btn small" onClick={() => setState((s) => ({ ...s, stocks: [...s.stocks, { id: uid('l'), name: r.name, length: r.length, qty: 1, price: null, remnant: true }] }))}>Verwenden</button>
                    <button className="btn icon ghost" aria-label="Aus Lager löschen" onClick={() => removeRemnant(r.id)}><Trash2 size={16} /></button>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>

      <Card title="Werkstücke" className="no-print" actions={<button className="btn primary" onClick={() => setState((s) => ({ ...s, parts: [...s.parts, { id: uid('p'), name: `Teil ${s.parts.length + 1}`, length: 500, qty: 1 }] }))}><Plus size={16} /> Werkstück</button>}>
        <div className="table-wrap">
          <table className="grid">
            <thead><tr><th>Nr.</th><th>Bezeichnung</th><th>Länge</th><th>Anzahl</th><th /></tr></thead>
            <tbody>
              {state.parts.map((p, i) => (
                <tr key={p.id}>
                  <td><span className="chip" style={{ background: partColor(i) }}>{i + 1}</span></td>
                  <td><input type="text" value={p.name} aria-label="Bezeichnung Werkstück" onChange={(e) => setPart(p.id, { name: e.target.value })} /></td>
                  <td><NumInput length value={p.length} ariaLabel="Länge Werkstück" onChange={(v) => setPart(p.id, { length: v })} /></td>
                  <td><NumInput value={p.qty} ariaLabel="Anzahl" onChange={(v) => setPart(p.id, { qty: v })} /></td>
                  <td><button className="btn icon ghost" aria-label="Werkstück entfernen" onClick={() => setState((s) => ({ ...s, parts: s.parts.filter((x) => x.id !== p.id) }))}><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Errors errors={solution.errors} />

      {result && (
        <>
          <Card title="Ergebnis" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
            <p className="print-only"><strong>{state.material}</strong> · Schnittfuge {fmtLength(state.options.kerf, lu)}</p>
            {result.unplaced.length > 0 && (
              <Notice kind="error">Nicht alle Teile konnten zugeschnitten werden:<ul>{result.unplaced.map((u) => <li key={u.partId}>{u.qty} × {u.name} – {u.reason}</li>)}</ul></Notice>
            )}
            <div className="stats">
              <Stat primary label="Stangen" value={result.stats.barCount} sub={`${fmt(result.stats.stockLength / 1000, 2)} m Material`} />
              <Stat primary label="Ausnutzung" value={`${fmt(result.stats.utilization * 100, 1)} %`} sub={`${fmt(result.stats.partsLength / 1000, 2)} m Teile`} />
              <Stat label="Verwertbare Reste" value={fmtLength(result.stats.usableRest, lu)} />
              <Stat label="Abfall inkl. Fugen" value={fmtLength(result.stats.scrap, lu)} sub={`${fmt(result.stats.stockLength ? (result.stats.scrap / result.stats.stockLength) * 100 : 0, 1)} %`} />
              {result.stats.totalCost !== null && <Stat label="Materialkosten netto" value={money(result.stats.totalCost)} />}
            </div>
            {solution.variants.length > 1 && (
              <div className="variants no-print">
                <span className="muted">Verfahren vergleichen:</span>
                {solution.variants.map((v, i) => (
                  <button key={i} className={`btn small ${i === Math.min(variant, solution.variants.length - 1) ? 'active' : ''}`} onClick={() => setVariant(i)}>
                    {i + 1}: {v.stats.barCount} Stg. · {fmt(v.stats.utilization * 100, 1)} %
                  </button>
                ))}
              </div>
            )}
            <p className="muted small">Verfahren: {result.method}. Heuristik – ein guter, nicht garantiert optimaler Plan.</p>
          </Card>

          <Card title="Zuschnittplan">
            <ol className="bar-list">
              {result.bars.map((b, bi) => (
                <li key={bi}>
                  <div className="bar-head">
                    <strong>Stange {bi + 1}</strong> – {b.stockName} {fmtLength(b.length, lu)}
                    <span className="muted"> · {b.cuts.map((c) => fmtLength(c.length, lu, false)).join(' + ')} · Rest {fmtLength(b.rest, lu)}{b.rest > 0 && !b.restUsable ? ' (Abfall)' : ''}</span>
                    {b.restUsable && (
                      <button className="btn small no-print" disabled={booked.has(bi)} onClick={() => { addRemnant({ kind: 'leiste', name: `Rest ${state.material}`, length: b.rest, width: 0, material: state.material }); setBooked((s) => new Set(s).add(bi)); }}>
                        <Archive size={14} /> {booked.has(bi) ? 'Im Lager' : 'Ins Reststücklager'}
                      </button>
                    )}
                  </div>
                  <BarSvg bar={b} partIndex={partIndex} />
                </li>
              ))}
            </ol>
          </Card>
          <SaveBar moduleId={LINEAR_MODULE} defaultTitle={`Leistenzuschnitt ${state.material}`} input={state} />
        </>
      )}
    </>
  );
}
