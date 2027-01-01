import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { PanelMeasureWizard } from './PanelMeasureWizard';
import { Archive, Check, ListChecks, Play, Plus, Printer, RotateCcw, Ruler, ShoppingCart, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { optimizePanels, type Cut, type SheetLayout, type Grain, type PanelOptions, type PartSpec, type StockSpec } from '../../calc/cutting/panel';
import { fmt, uid, money } from '../../core/num';
import { fmtArea, fmtLength, type LengthUnit } from '../../core/units';
import { cutShopItems } from '../../calc/cutting/shop';
import { putOnShoppingList } from '../../store/shopping';
import { addRemnant, removeRemnant, useRemnants } from '../../store/projects';
import { useSettings } from '../../store/settings';
import { useModuleState } from '../../store/useModuleState';
import { Card, Errors, Notice, NumField, NumInput, SaveBar, Stat } from '../../ui/components';
import { SAW_TYPES } from '../../calc/cutting/machines';
import { remnantFit } from '../../calc/cutting/measureWizard';
import { GK_FORMATS, gkCutLength, gkEdges, isGipskarton } from '../../calc/cutting/gipskarton';
import { MachinePark } from './MachinePark';
import { SawGuide } from './SawGuide';
import { partColor, SheetSvg } from './SheetSvg';
import { stepTitle } from '../../ui/CalcPicker';
import { Panel3D } from '../../ui/Scenes3D';

export const PANEL_MODULE = 'zuschnitt-platte';

export interface PanelState {
  material: string;
  thickness: number;
  options: PanelOptions;
  stocks: StockSpec[];
  parts: PartSpec[];
  /** Gipskarton: Längskanten ab Werk gefasst (HRAK/HRK) */
  gkGefasst: boolean;
}

export const PANEL_MATERIALS = ['Spanplatte', 'Spanplatte beschichtet', 'MDF', 'Multiplex', 'Sperrholz', 'OSB', 'Massivholzplatte', 'HPL-beschichtete Platte', 'Gipskartonplatte GKB', 'Gipskartonplatte imprägniert GKBI', 'Gipskartonplatte Feuerschutz GKF', 'Gipskartonplatte Feuerschutz imprägniert GKFI'];

export const PANEL_DEFAULTS: PanelState = {
  material: 'Spanplatte beschichtet',
  thickness: 19,
  options: { kerf: 3.2, trim: 10, minRemnantLength: 300, minRemnantWidth: 150 },
  stocks: [{ id: 'st1', name: 'Standardplatte', length: 2800, width: 2070, qty: null, price: null, remnant: false }],
  parts: [
    { id: 'p1', name: 'Seite', length: 1800, width: 560, qty: 2, grain: 'laengs' },
    { id: 'p2', name: 'Boden / Deckel', length: 762, width: 560, qty: 2, grain: 'laengs' },
    { id: 'p3', name: 'Fachboden', length: 760, width: 540, qty: 3, grain: 'laengs' },
    { id: 'p4', name: 'Sockelblende', length: 762, width: 100, qty: 1, grain: 'egal' },
  ],
  gkGefasst: true,
};

/** Eigener Stand für den Gipskarton-Zuschnitt (getrennt vom Holzplatten-Plan). Format: Knauf Bauplatte GKB 12,5, 2000 × 1250, HRAK. */
export const GK_MODULE = 'zuschnitt-gipskarton';
export const GK_DEFAULTS: PanelState = {
  material: 'Gipskartonplatte GKB',
  thickness: 12.5,
  options: { kerf: 0, trim: 0, minRemnantLength: 300, minRemnantWidth: 150 },
  stocks: [{ id: 'gk1', name: 'Zweimannplatte 2000 × 1250', length: 2000, width: 1250, qty: null, price: null, remnant: false }],
  parts: [
    { id: 'g1', name: 'Wandstück', length: 2000, width: 1250, qty: 2, grain: 'egal' },
    { id: 'g2', name: 'Wandstück neben Tür', length: 2000, width: 400, qty: 1, grain: 'egal' },
    { id: 'g3', name: 'Laibung', length: 2000, width: 120, qty: 2, grain: 'egal' },
  ],
  gkGefasst: true,
};

function sanitize(raw: unknown, d: PanelState): PanelState {
  const r = raw as Partial<PanelState>;
  return {
    material: typeof r.material === 'string' ? r.material : d.material,
    thickness: typeof r.thickness === 'number' ? r.thickness : d.thickness,
    options: { ...d.options, ...(r.options ?? {}) },
    stocks: Array.isArray(r.stocks) && r.stocks.length ? r.stocks.map((s) => ({ ...s, qty: s.qty ?? null })) : d.stocks,
    parts: Array.isArray(r.parts) ? r.parts : d.parts,
    gkGefasst: typeof r.gkGefasst === 'boolean' ? r.gkGefasst : d.gkGefasst,
  };
}

const GRAIN_OPTIONS: { value: Grain; label: string }[] = [
  { value: 'egal', label: 'frei drehbar' },
  { value: 'laengs', label: 'längs zur Platte' },
  { value: 'quer', label: 'quer zur Platte' },
];

const PROGRESS_KEY = 'wp.draft.zuschnitt-fortschritt';
function loadProgress(sig: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null') as { sig?: string; done?: string[] } | null;
    return new Set(raw && raw.sig === sig && Array.isArray(raw.done) ? raw.done : []);
  } catch {
    return new Set();
  }
}
function saveProgress(sig: string, done: Set<string>) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ sig, done: [...done] }));
  } catch { /* Speicher nicht verfügbar – Fortschritt gilt dann nur für diese Sitzung */ }
}

export function cutText(c: Cut, lu: LengthUnit): string {
  const horizontal = c.y1 === c.y2;
  return `${horizontal ? 'Längsschnitt' : 'Querschnitt'} bei ${horizontal ? 'y' : 'x'} = ${fmtLength(horizontal ? c.y1 : c.x1, lu)} (Fugenmitte), Schnittlänge ${fmtLength(Math.abs(c.x2 - c.x1) + Math.abs(c.y2 - c.y1), lu)}`;
}

/** Platte mit antippbaren Teilen, Sägefortschritt und Schnittfolge Schritt für Schritt. */
function SheetCard({ sh, si, sig, thickness, trim, kerf, partIndex, showCuts, selected, onSelect, done, toggleDone, factoryEdges = false, children }: {
  factoryEdges?: boolean;
  sh: SheetLayout; si: number; sig: string; thickness: number; trim: number; kerf: number; partIndex: (id: string) => number; showCuts: boolean;
  selected: string | null; onSelect: (l: string | null) => void; done: Set<string>; toggleDone: (l: string) => void; children?: React.ReactNode;
}) {
  const { lengthUnit: lu } = useSettings();
  const [guide, setGuide] = useState(false);
  const n = sh.cuts.length;
  const sel = sh.placements.find((p) => p.label === selected) ?? null;
  const doneHere = sh.placements.filter((p) => done.has(p.label)).length;
  return (
    <Card className="sheet-card" title={`Platte ${si + 1} – ${sh.stockName} (${fmtLength(sh.length, lu)} × ${fmtLength(sh.width, lu)})`} actions={<span className="badge no-print">{doneHere} / {sh.placements.length} gesägt</span>}>
      <SheetSvg sheet={sh} trim={trim} partIndex={partIndex} showCuts={showCuts} sheetNo={si + 1} selected={selected} onSelect={onSelect} done={done} factoryEdges={factoryEdges} />
      {sel && (
        <div className="part-info no-print" role="status">
          <span className="chip" style={{ background: partColor(partIndex(sel.partId)) }}>{sel.label}</span>
          <span className="grow"><strong>{sel.name}</strong><span className="muted small">{fmtLength(sel.w, lu, false)} × {fmtLength(sel.h, lu)} · Position x {fmtLength(sel.x, lu, false)} / y {fmtLength(sel.y, lu)}{sel.rotated ? ' · gedreht' : ''}</span></span>
          <button className={`btn small ${done.has(sel.label) ? 'active' : ''}`} onClick={() => toggleDone(sel.label)}><Check size={14} /> {done.has(sel.label) ? 'Gesägt' : 'Als gesägt markieren'}</button>
          <Link className="btn small" to={`/programme?neu=${encodeURIComponent(JSON.stringify({ name: `${sel.name} ${sel.label}`, length: sel.rotated ? sel.h : sel.w, width: sel.rotated ? sel.w : sel.h, thickness }))}`}><ListChecks size={14} /> Bohren / Fräsen planen</Link>
          <button className="btn icon ghost" aria-label="Auswahl aufheben" onClick={() => onSelect(null)}><X size={16} /></button>
        </div>
      )}
      {n > 0 && <div className="stepper no-print"><button className="btn primary" onClick={() => setGuide(true)}><Play size={16} /> Sägeführung starten ({n} Schnitte)</button></div>}
      {guide && <SawGuide sig={`${sig}|${si}`} thickness={thickness} sheet={sh} sheetNo={si + 1} kerf={kerf} trim={trim} partIndex={partIndex} done={done} markDone={toggleDone} onClose={() => setGuide(false)} />}
      <p className="muted small">Ausnutzung {fmt((sh.partsArea / (sh.length * sh.width)) * 100, 1)} % · {sh.placements.length} Teile · {n} Schnitte · Maße in mm, Länge × Breite wie gezeichnet. <span className="no-print">Teil antippen für Maße und Position.</span></p>
      <div className="table-wrap">
        <table className="list">
          <thead><tr><th>Nr.</th><th>Teil</th><th>Maß (x × y)</th><th>Position x / y</th><th>gedreht</th><th className="no-print">gesägt</th></tr></thead>
          <tbody>
            {sh.placements.map((p) => (
              <tr key={p.label} className={`pickable ${selected === p.label ? 'current' : ''} ${done.has(p.label) ? 'row-done' : ''}`} onClick={() => onSelect(selected === p.label ? null : p.label)}>
                <td><span className="chip" style={{ background: partColor(partIndex(p.partId)) }}>{p.label}</span></td>
                <td>{p.name}</td>
                <td>{fmtLength(p.w, lu, false)} × {fmtLength(p.h, lu)}</td>
                <td>{fmtLength(p.x, lu, false)} / {fmtLength(p.y, lu)}</td>
                <td>{p.rotated ? 'ja' : '–'}</td>
                <td className="no-print" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={done.has(p.label)} aria-label={`Teil ${p.label} gesägt`} onChange={() => toggleDone(p.label)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {children}
    </Card>
  );
}

function GkChip({ f, on, pick }: { f: (typeof GK_FORMATS)[number]; on: boolean; pick: (f: (typeof GK_FORMATS)[number]) => void }) {
  return (
    <button type="button" className={`thread-chip ${on ? 'on' : ''}`} aria-pressed={on} data-gk-format={f.id} onClick={() => pick(f)}>
      <strong>{fmt(f.length, 0)} × {fmt(f.width, 0)}</strong><span className="small">{String(f.thickness).replace('.', ',')} mm · {f.edge}{f.unverified ? ' · nur Händlerangabe' : ''}</span>
    </button>
  );
}

export function PanelPage({ moduleId = PANEL_MODULE, defaults = PANEL_DEFAULTS }: { moduleId?: string; defaults?: PanelState } = {}) {
  const { lengthUnit: lu } = useSettings();
  const { state, setState, patch } = useModuleState<PanelState>(moduleId, defaults, sanitize);
  const [variant, setVariant] = useState(0);
  const [showCuts, setShowCuts] = useState(false);
  const [shopMsg, setShopMsg] = useState('');
  const [measuring, setMeasuring] = useState(false);
  const [booked, setBooked] = useState<Set<string>>(new Set());
  const lager = useRemnants().filter((r) => r.kind === 'platte');

  const deferred = useDeferredValue(state);
  const solution = useMemo(() => {
    return optimizePanels(deferred.parts, deferred.stocks, deferred.options);
  }, [deferred]);
  useEffect(() => setBooked(new Set()), [solution]);
  const result = solution.variants[Math.min(variant, solution.variants.length - 1)] ?? null;
  // Auswahl und Sägefortschritt gelten für genau diesen Plan (Eingaben + Variante)
  const sig = useMemo(() => JSON.stringify([deferred.parts, deferred.stocks, deferred.options, variant]), [deferred, variant]);
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(() => loadProgress(sig));
  useEffect(() => {
    setSelected(null);
    setDone(loadProgress(sig));
  }, [sig]);
  const toggleDone = (label: string) => setDone((d) => {
    const n = new Set(d);
    if (!n.delete(label)) n.add(label);
    saveProgress(sig, n);
    return n;
  });
  const totalPlaced = result ? result.sheets.reduce((a, sh) => a + sh.placements.length, 0) : 0;
  const doneCount = result ? result.sheets.reduce((a, sh) => a + sh.placements.filter((p) => done.has(p.label)).length, 0) : 0;

  const setPart = (id: string, p: Partial<PartSpec>) => setState((s) => ({ ...s, parts: s.parts.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const setStock = (id: string, p: Partial<StockSpec>) => setState((s) => ({ ...s, stocks: s.stocks.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const setOpt = (p: Partial<PanelOptions>) => patch({ options: { ...state.options, ...p } });
  const gk = isGipskarton(state.material);
  const [gkNote, setGkNote] = useState(false);
  // Wechsel auf Gipskarton: Messerschnitt (keine Schnittfuge) und keine Randzugabe – sonst wäre die Werkskante weg
  const setMaterial = (m: string) => {
    if (isGipskarton(m) && !gk) { setGkNote(true); setState((s) => ({ ...s, material: m, thickness: 12.5, options: { ...s.options, kerf: 0, trim: 0 } })); }
    else patch({ material: m });
  };
  const useGkFormat = (f: (typeof GK_FORMATS)[number]) => setState((s) => ({
    ...s, thickness: f.thickness,
    stocks: [...s.stocks.filter((x) => x.remnant), { id: uid('st'), name: f.label, length: f.length, width: f.width, qty: null, price: null, remnant: false }],
  }));
  const partIndex = (id: string) => state.parts.findIndex((p) => p.id === id);

  return (
    <>
      <Card title={stepTitle(1, 'Material und Säge')} className="no-print">
        <div className="form-grid">
          <label className="field">
            <span className="field-label">Plattenwerkstoff</span>
            <input type="text" list="panel-materials" value={state.material} onChange={(e) => setMaterial(e.target.value)} />
            <datalist id="panel-materials">{PANEL_MATERIALS.map((m) => <option key={m} value={m} />)}</datalist>
          </label>
          <NumField label="Materialstärke" length value={state.thickness} onChange={(v) => patch({ thickness: v })} />
          <NumField label={gk ? 'Schnittfuge (Messer: 0)' : 'Schnittfuge (Sägeblatt)'} length value={state.options.kerf} onChange={(v) => setOpt({ kerf: v })} help="Schnittbreite des Sägeblatts" />
          <NumField label="Besäumzugabe je Kante" length value={state.options.trim} onChange={(v) => setOpt({ trim: v })} help="Randabstand rundum (Besäumschnitt / Sicherheitsabstand)" />
        </div>
        {gk && (
          <div data-gk>
            {gkNote && <Notice kind="ok"><span data-gk-note>Für Gipskarton eingestellt: Schnittfuge 0 und Randzugabe 0 mm (Platte wird mit dem Cuttermesser angeritzt und gebrochen, eine Randzugabe würde die fertige Werkskante abschneiden). Stärke 12,5 mm – bei Bedarf ändern.</span></Notice>}
            <div className="gk-formats">
              <h4>Einmannplatte <span className="muted small">– schmal, trägt eine Person</span></h4>
              <div className="thread-pick">{GK_FORMATS.filter((f) => f.kind === 'einmann').map((f) => <GkChip key={f.id} f={f} on={state.stocks.some((x) => !x.remnant && x.length === f.length && x.width === f.width)} pick={useGkFormat} />)}</div>
              <h4>Zweimannplatte <span className="muted small">– 1250 mm breit, zu zweit tragen</span></h4>
              <div className="thread-pick">{GK_FORMATS.filter((f) => f.kind === 'zweimann').map((f) => <GkChip key={f.id} f={f} on={state.stocks.some((x) => !x.remnant && x.length === f.length && x.width === f.width)} pick={useGkFormat} />)}</div>
            </div>
            <div className="thread-pick words" role="group" aria-label="Kanten der Platte">
              <button type="button" className={`thread-chip ${state.gkGefasst ? 'on' : ''}`} aria-pressed={state.gkGefasst} data-gk-gefasst onClick={() => patch({ gkGefasst: true })}><strong>Längskanten gefasst</strong><span className="small">ab Werk geformt (z. B. HRAK, HRK)</span></button>
              <button type="button" className={`thread-chip ${!state.gkGefasst ? 'on' : ''}`} aria-pressed={!state.gkGefasst} data-gk-ungefasst onClick={() => patch({ gkGefasst: false })}><strong>Ungefasst</strong><span className="small">alle Kanten scharfkantig</span></button>
            </div>
            {state.gkGefasst && state.options.trim > 0 && <Notice kind="warn">Randzugabe {fmt(state.options.trim, 1)} mm: Damit wird die gefasste Werkskante rundum abgeschnitten. Für Gipskarton meist 0 eintragen.</Notice>}
            <p className="small muted">{state.gkGefasst ? 'Die gefassten Längskanten sind im Plan grün. Teile, die an einer grünen Kante liegen, behalten dort die fertige Kante – alle anderen Kanten (Schnittkanten und kurze Plattenenden) vor dem Spachteln mit dem Kantenhobel anfasen.' : 'Alle Kanten der Teile vor dem Spachteln mit dem Kantenhobel anfasen.'} Fasenwinkel und -tiefe gibt F.O.S nicht vor – Herstellerangaben beachten.</p>
            <details className="advanced">
              <summary>Woher kommen die Formate?</summary>
              <p className="small">Übliche Formate laut Hersteller- und Händlerseiten (Stand Dezember 2026) – vor dem Kauf beim Händler prüfen, nicht jedes Format ist überall lieferbar. Andere Größen einfach bei Schritt 2 eintragen.</p>
              <ul className="plain-list small">{GK_FORMATS.map((f) => <li key={f.id}>{f.label} mm, {String(f.thickness).replace('.', ',')} mm, Längskanten {f.edge}: {f.source}{f.unverified && <span className="badge warn">nicht auf Herstellerseite gefunden</span>}</li>)}</ul>
            </details>
          </div>
        )}
        <details className="advanced">
          <summary>Erweiterte Einstellungen</summary>
          <div className="form-grid">
            <NumField label="Reststück verwertbar ab Länge" length value={state.options.minRemnantLength} onChange={(v) => setOpt({ minRemnantLength: v })} />
            <NumField label="Reststück verwertbar ab Breite" length value={state.options.minRemnantWidth} onChange={(v) => setOpt({ minRemnantWidth: v })} />
          </div>
        </details>
      </Card>

      <Card
        title={stepTitle(2, 'Welche Platten hast du?')}
        className="no-print"
        actions={<button className="btn" onClick={() => setState((s) => ({ ...s, stocks: [...s.stocks, { id: uid('st'), name: `Format ${s.stocks.length + 1}`, length: 2500, width: 1250, qty: null, price: null, remnant: false }] }))}><Plus size={16} /> Format</button>}
      >
        <div className="table-wrap">
          <table className="grid">
            <thead><tr><th>Bezeichnung</th><th>Länge</th><th>Breite</th><th title="leer = unbegrenzt">Anzahl</th><th>Preis netto/Stk.</th><th>Rest</th><th /></tr></thead>
            <tbody>
              {state.stocks.map((s) => (
                <tr key={s.id}>
                  <td><input type="text" value={s.name} aria-label="Bezeichnung Rohplatte" onChange={(e) => setStock(s.id, { name: e.target.value })} /></td>
                  <td><NumInput length value={s.length} ariaLabel="Länge Rohplatte" onChange={(v) => setStock(s.id, { length: v })} /></td>
                  <td><NumInput length value={s.width} ariaLabel="Breite Rohplatte" onChange={(v) => setStock(s.id, { width: v })} /></td>
                  <td><NumInput value={s.qty ?? NaN} allowEmpty placeholder="∞" ariaLabel="Anzahl Rohplatten" onChange={(v) => setStock(s.id, { qty: Number.isNaN(v) ? null : v })} /></td>
                  <td><NumInput value={s.price ?? NaN} allowEmpty placeholder="–" unit="€" ariaLabel="Preis je Platte" onChange={(v) => setStock(s.id, { price: Number.isNaN(v) ? null : v })} /></td>
                  <td className="center"><input type="checkbox" checked={!!s.remnant} aria-label="Reststück – zuerst verbrauchen" title="Reststück – wird zuerst verbraucht" onChange={(e) => setStock(s.id, { remnant: e.target.checked })} /></td>
                  <td><button className="btn icon ghost" aria-label="Rohplatte entfernen" disabled={state.stocks.length === 1} onClick={() => setState((st) => ({ ...st, stocks: st.stocks.filter((x) => x.id !== s.id) }))}><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">Anzahl leer = unbegrenzt verfügbar. Faser-/Dekorrichtung verläuft entlang der Plattenlänge. „Rest“ markiert Reststücke, die bevorzugt aufgebraucht werden.</p>
        {lager.length > 0 && (
          <details className="advanced">
            <summary>Reststücklager ({lager.length})</summary>
            <ul className="plain-list">
              {lager.map((r) => { const inUse = state.stocks.some((x) => x.remnant && x.name === r.name && x.length === r.length && x.width === r.width); const other = !!state.material && !!r.material && r.material.trim().toLowerCase() !== state.material.trim().toLowerCase(); return (
                <li key={r.id}>
                  <span>{r.name} – {fmtLength(r.length, lu)} × {fmtLength(r.width, lu)} <span className="muted">({r.material})</span>{other && <span className="badge warn">anderes Material</span>}{!other && (() => { const n = remnantFit(state.parts, r.length, r.width, state.options).placedCount; return <span className={`badge ${n ? 'good' : ''}`} data-lager-fit={n}>{n ? `passt: ${n} Teil${n === 1 ? '' : 'e'}` : 'passt nichts'}</span>; })()}{inUse && <span className="badge">im Plan</span>}</span>
                  <span className="row-actions">
                    {!inUse && <button className="btn small" onClick={() => setState((s) => ({ ...s, stocks: [...s.stocks, { id: uid('st'), name: r.name, length: r.length, width: r.width, qty: 1, price: null, remnant: true }] }))}>Verwenden</button>}
                    {inUse && <button className="btn small" title="Nach dem Sägen: Reststück ist verbraucht" onClick={() => removeRemnant(r.id)}>Gesägt – austragen</button>}
                    <button className="btn icon ghost" aria-label="Aus Lager löschen" onClick={() => removeRemnant(r.id)}><Trash2 size={16} /></button>
                  </span>
                </li>
              ); })}
            </ul>
          </details>
        )}
      </Card>

      <Card
        title={stepTitle(3, 'Welche Teile brauchst du?')}
        className="no-print"
        actions={
          <>
            <button className="btn ghost" title="Beispieldaten wiederherstellen" onClick={() => { if (confirm('Alle Eingaben dieses Rechners auf das Beispiel zurücksetzen?')) setState(defaults); }}><RotateCcw size={16} /></button>
            <button className="btn primary" onClick={() => setState((s) => ({ ...s, parts: [...s.parts, { id: uid('p'), name: `Teil ${s.parts.length + 1}`, length: 600, width: 400, qty: 1, grain: 'egal' }] }))}><Plus size={16} /> Werkstück</button>
          </>
        }
      >
        {measuring ? (
          <PanelMeasureWizard material={state.material} thickness={state.thickness} stocks={state.stocks} trim={state.options.trim} parts={state.parts} options={state.options}
            onAdd={(p) => setState((s) => ({ ...s, parts: [...s.parts, { id: uid('p'), ...p }] }))}
            onAddStock={(st) => setState((s) => ({ ...s, stocks: [...s.stocks, { id: uid('st'), ...st, qty: 1, price: null, remnant: true }] }))} onClose={() => setMeasuring(false)} />
        ) : (
          <div className="part-capture no-print"><button type="button" className="btn" data-measure-start onClick={() => setMeasuring(true)}><Ruler size={16} /> Mit Maßband messen</button><span className="small muted">Geführt: Platte prüfen (oder erst ausmessen), Maßband verbinden, Breite und Länge messen, Zweck wählen.</span></div>
        )}
        <div className="table-wrap">
          <table className="grid">
            <thead><tr><th>Nr.</th><th>Bezeichnung</th><th>Länge</th><th>Breite</th><th>Anzahl</th><th>Faser / Dekor</th><th /></tr></thead>
            <tbody>
              {state.parts.map((p, i) => (
                <tr key={p.id}>
                  <td><span className="chip" style={{ background: partColor(i) }}>{i + 1}</span></td>
                  <td><input type="text" value={p.name} aria-label="Bezeichnung Werkstück" onChange={(e) => setPart(p.id, { name: e.target.value })} /></td>
                  <td><NumInput length value={p.length} ariaLabel="Länge Werkstück" onChange={(v) => setPart(p.id, { length: v })} /></td>
                  <td><NumInput length value={p.width} ariaLabel="Breite Werkstück" onChange={(v) => setPart(p.id, { width: v })} /></td>
                  <td><NumInput value={p.qty} ariaLabel="Anzahl" onChange={(v) => setPart(p.id, { qty: v })} /></td>
                  <td>
                    <select value={p.grain} aria-label="Faserrichtung" onChange={(e) => setPart(p.id, { grain: e.target.value as Grain })}>
                      {GRAIN_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                    </select>
                  </td>
                  <td><button className="btn icon ghost" aria-label="Werkstück entfernen" onClick={() => setState((s) => ({ ...s, parts: s.parts.filter((x) => x.id !== p.id) }))}><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">„Längs“: Werkstücklänge parallel zur Plattenlänge (Faser läuft in Längsrichtung des Teils). „Frei drehbar“ nur bei richtungslosem Material.</p>
      </Card>

      <MachinePark types={SAW_TYPES} />

      <Errors errors={solution.errors} />

      {result && (
        <>
          <Card
            title={stepTitle(4, 'Ergebnis')}
            actions={
              <span className="no-print row-actions">
                <label className="check"><input type="checkbox" checked={showCuts} onChange={(e) => setShowCuts(e.target.checked)} /> Schnittfolge</label>
                <button className="btn" data-cut-shop onClick={() => { const items = cutShopItems(result.sheets.map((sh) => ({ stockId: sh.stockId, stockName: `${state.material} ${sh.stockName}`.trim(), price: sh.price, remnant: sh.remnant, detail: `${fmtLength(sh.length, lu)} × ${fmtLength(sh.width, lu)}, ${fmtLength(state.thickness, lu)} dick` })), 'Platten'); if (items.length === 0) { setShopMsg('Nichts zu kaufen – der Plan kommt mit deinen Reststücken aus.'); return; } putOnShoppingList('Zuschnitt Platten', 'zuschnitt:platten', items); setShopMsg(`${items.reduce((a, i) => a + i.qty, 0)} Platte(n) stehen jetzt auf dem Einkaufszettel.`); }}><ShoppingCart size={16} /> Auf den Einkaufszettel</button>
                <button className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>
              </span>
            }
          >
            {shopMsg && <Notice kind="ok"><span data-cut-shop-msg>{shopMsg}</span></Notice>}
            <p className="print-only"><strong>{state.material}</strong>, {fmtLength(state.thickness, lu)} · Schnittfuge {fmtLength(state.options.kerf, lu)} · Besäumung {fmtLength(state.options.trim, lu)}</p>
            {result.unplaced.length > 0 && (
              <Notice kind="error">
                Nicht alle Teile konnten platziert werden:
                <ul>{result.unplaced.map((u) => <li key={u.partId}>{u.qty} × {u.name} – {u.reason}</li>)}</ul>
              </Notice>
            )}
            {result.sheets[0] && <div className="d3-stage d3-narrow no-print"><Panel3D sheet={result.sheets[0]} kerf={deferred.options.kerf} /></div>}
            <div className="stats">
              <Stat primary label="Platten" value={result.stats.sheetCount} sub={solution.lowerBoundSheets !== null ? `Flächen-Untergrenze: ${solution.lowerBoundSheets}` : undefined} />
              <Stat primary label="Materialausnutzung" value={`${fmt(result.stats.utilization * 100, 1)} %`} sub={`${fmtArea(result.stats.partsArea, lu)} von ${fmtArea(result.stats.stockArea, lu)}`} />
              <Stat label="Verschnitt gesamt" value={fmtArea(result.stats.wasteArea, lu)} sub={`${fmt((1 - result.stats.utilization) * 100, 1)} %`} />
              <Stat label="davon verwertbare Reste" value={fmtArea(result.stats.remnantArea, lu)} sub={`Abfall inkl. Fugen: ${fmtArea(result.stats.scrapArea, lu)}`} />
              <Stat label="Schnittlänge" value={`${fmt(result.stats.totalCutLength / 1000, 2)} m`} sub="ohne Besäumschnitte" />
              {result.stats.totalCost !== null && <Stat label="Materialkosten netto" value={money(result.stats.totalCost)} sub={`Verschnittanteil: ${money(result.stats.wasteCost ?? 0)}`} />}
            </div>
            {solution.lowerBoundSheets !== null && result.stats.unplacedCount === 0 && result.stats.sheetCount > solution.lowerBoundSheets && (
              <Notice>
                Rein nach Fläche würden {solution.lowerBoundSheets} Platte(n) genügen. Wegen Teileformaten, Faserrichtung, Schnittfugen und der Beschränkung auf durchgehende Sägeschnitte sind praktisch {result.stats.sheetCount} nötig.
              </Notice>
            )}
            {solution.variants.length > 1 && (
              <div className="variants no-print">
                <span className="muted">Varianten vergleichen:</span>
                {solution.variants.map((v, i) => (
                  <button key={i} className={`btn small ${i === Math.min(variant, solution.variants.length - 1) ? 'active' : ''}`} onClick={() => setVariant(i)}>
                    {i + 1}: {v.stats.sheetCount} Pl. · {fmt(v.stats.utilization * 100, 1)} % · Reste {fmtArea(v.stats.remnantArea, lu)}
                  </button>
                ))}
              </div>
            )}
            {totalPlaced > 0 && (
              <div className="progress-row no-print">
                <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={totalPlaced} aria-valuenow={doneCount} aria-label="Sägefortschritt"><i style={{ width: `${(doneCount / totalPlaced) * 100}%` }} /></div>
                <span className="small"><strong>{doneCount}</strong> von {totalPlaced} Teilen gesägt</span>
                {doneCount > 0 && <button className="btn small" onClick={() => { const e = new Set<string>(); setDone(e); saveProgress(sig, e); }}>Zurücksetzen</button>}
              </div>
            )}
            <p className="muted small">Strategie: {result.strategy}. Heuristische Optimierung mit durchgehenden (Guillotine-)Schnitten – ein guter, nicht garantiert der mathematisch beste Plan. Maße vor dem Zuschnitt prüfen.</p>
          </Card>

          {gk && (
            <Card title="Kanten anfasen" className="gk-chamfer">
              <p><span data-gk-total>Selbst anzufasen: <strong>{fmt(gkCutLength(result.sheets, state.gkGefasst) / 1000, 2)} m</strong> Kante</span>{state.gkGefasst && <> · <span className="gk-key" aria-hidden />grün im Plan = ab Werk gefasst</>}</p>
              <div className="table-wrap">
                <table className="list">
                  <thead><tr><th>Nr.</th><th>Teil</th><th>ab Werk gefasst</th><th>selbst anfasen</th></tr></thead>
                  <tbody>{result.sheets.flatMap((sh) => gkEdges(sh, state.gkGefasst)).map((e) => (
                    <tr key={e.label} data-gk-row={e.label}><td>{e.label}</td><td>{e.name}</td><td>{e.factory ? `${e.factory} (${e.factorySides.join(' + ')})` : '–'}</td><td>{e.cut} Kanten · {fmt(e.cutLength / 1000, 2)} m</td></tr>
                  ))}</tbody>
                </table>
              </div>
              <p className="muted small">„oben/unten“ bezieht sich auf die Zeichnung. Kurze Plattenenden sind ab Werk scharfkantig und zählen als selbst anzufasen.</p>
            </Card>
          )}

          {result.sheets.map((sh, si) => (
            <SheetCard key={si} factoryEdges={gk && state.gkGefasst} sh={sh} si={si} sig={sig} thickness={deferred.thickness} trim={deferred.options.trim} kerf={deferred.options.kerf} partIndex={partIndex} showCuts={showCuts} selected={selected} onSelect={setSelected} done={done} toggleDone={toggleDone}>
              {sh.remnants.length > 0 && (
                <>
                  <h3>Verwertbare Reststücke</h3>
                  <ul className="plain-list">
                    {sh.remnants.map((r, ri) => {
                      const key = `${si}-${ri}`;
                      return (
                        <li key={key}>
                          <span>{fmtLength(Math.max(r.w, r.h), lu)} × {fmtLength(Math.min(r.w, r.h), lu)} <span className="muted">({fmtArea(r.w * r.h, lu)}{r.h > r.w && !gk ? ', Faser quer zur langen Seite' : ''})</span></span>
                          <button
                            className="btn small no-print"
                            disabled={booked.has(key)}
                            onClick={() => {
                              // Im Lager liegt die Faser immer entlang „Länge“ (= Plattenlängsrichtung x)
                              addRemnant({ kind: 'platte', name: `Rest ${state.material} ${fmt(state.thickness, 1)} mm`, length: r.w, width: r.h, material: `${state.material} ${fmt(state.thickness, 1)} mm` });
                              setBooked((b) => new Set(b).add(key));
                            }}
                          >
                            <Archive size={14} /> {booked.has(key) ? 'Im Lager' : 'Ins Reststücklager'}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              {showCuts && sh.cuts.length > 0 && (
                <>
                  <h3>Schnittfolge</h3>
                  <ol className="cut-list">
                    {sh.cuts.map((c) => <li key={c.seq}>{cutText(c, lu)}</li>)}
                  </ol>
                </>
              )}
            </SheetCard>
          ))}

          <Card title="Stückliste" className="print-only">
            <table className="list">
              <thead><tr><th>Nr.</th><th>Bezeichnung</th><th>Länge</th><th>Breite</th><th>Anzahl</th><th>Faser</th></tr></thead>
              <tbody>{state.parts.map((p, i) => <tr key={p.id}><td>{i + 1}</td><td>{p.name}</td><td>{fmtLength(p.length, lu)}</td><td>{fmtLength(p.width, lu)}</td><td>{p.qty}</td><td>{GRAIN_OPTIONS.find((g) => g.value === p.grain)?.label}</td></tr>)}</tbody>
            </table>
          </Card>

          <SaveBar moduleId={moduleId} defaultTitle={`${moduleId === GK_MODULE ? 'Gipskarton-Zuschnitt' : 'Plattenzuschnitt'} ${state.material}`} input={state} />
        </>
      )}
    </>
  );
}
