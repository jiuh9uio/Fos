import { AlignJustify as TiAlignJustify, BookOpen as TiBookOpen, Puzzle as TiPuzzle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { pinBoardSegments } from '../calc/template';
import { printPlan, TemplateSheet, type TemplateSpec } from './JointTemplate';
import { angleToRatio, dovetail, dovetailVariants, fingerJoint, ratioToAngle, type DovetailInput, type DovetailResult } from '../calc/dovetail';
import { CalcError, fmt } from '../core/num';
import { fmtLength } from '../core/units';
import { JOINTS, STRENGTH_NOTE, type Joint } from '../data/jointsData';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { JointDiagram } from '../ui/Diagrams';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps, Tabs } from '../ui/components';
import { stepTitle } from '../ui/CalcPicker';
import { useCalcParam } from '../ui/useCalcParam';
import { HOLZ_ASSIST_CALCS } from '../calc/holzAssist';
import { Dovetail3D, Finger3D } from '../ui/Scenes3D';

export const JOINT_MODULE = 'verbindungen';

interface JointState { tab: 'zinken' | 'finger' | 'katalog'; dt: DovetailInput & { length: number }; finger: { width: number; thickness: number; target: number; clearance: number } }
const DEFAULTS: JointState = {
  tab: 'zinken',
  dt: { width: 150, length: 400, pinBoardThickness: 18, tailBoardThickness: 18, tails: 3, ratio: 6, pinNarrow: 6, edgePinNarrow: 6, allowance: 0.5 },
  finger: { width: 120, thickness: 12, target: 10, clearance: 0.1 },
};

/** Maßstäbliche Ansicht des Schwalbenbretts (1 Einheit = 1 mm), direkt aus den berechneten Segmenten. */
export function DovetailSvg({ r, width, lu }: { r: DovetailResult; width: number; lu: 'mm' | 'cm' | 'm' | 'in' }) {
  const body = Math.max(r.depth * 1.2, width * 0.18);
  const pad = width * 0.06;
  const fs = width / 34;
  const H = r.depth + body;
  const tail = r.segments.find((s) => s.type === 'schwalbe')!;
  const pin = r.segments.find((s) => s.type === 'zinken');
  return (
    <svg className="joint-svg" viewBox={`${-pad} ${-pad - fs * 2.4} ${width + 2 * pad + fs * 7} ${H + 2 * pad + fs * 4.5}`} role="img" aria-label="Maßstäbliche Zeichnung der Schwalbenschwanzzinkung, Ansicht Schwalbenbrett">
      <rect x={0} y={r.depth} width={width} height={body} className="wood" />
      {r.segments.map((s, i) =>
        s.type === 'schwalbe' ? (
          <polygon key={i} data-tail points={`${s.x0End},0 ${s.x1End},0 ${s.x1Base},${r.depth} ${s.x0Base},${r.depth}`} className="wood" />
        ) : (
          <polygon key={i} points={`${s.x0End},0 ${s.x1End},0 ${s.x1Base},${r.depth} ${s.x0Base},${r.depth}`} className="waste" />
        ),
      )}
      <line x1={-pad / 2} y1={r.depth} x2={width + pad / 2} y2={r.depth} className="baseline" strokeDasharray={`${fs / 2} ${fs / 3}`} />
      {/* Maße */}
      <text x={(tail.x0End + tail.x1End) / 2} y={-fs * 0.6} fontSize={fs} textAnchor="middle" className="dim">{fmtLength(r.tailWide, lu, false)}</text>
      <text x={(tail.x0Base + tail.x1Base) / 2} y={r.depth - fs * 0.5} fontSize={fs} textAnchor="middle" className="dim">{fmtLength(r.tailNarrow, lu, false)}</text>
      {pin && <text x={(pin.x0End + pin.x1End) / 2} y={-fs * 0.6} fontSize={fs} textAnchor="middle" className="dim accent">{fmtLength(r.pinNarrow, lu, false)}</text>}
      {pin && <text x={(pin.x0Base + pin.x1Base) / 2} y={r.depth + fs * 1.3} fontSize={fs} textAnchor="middle" className="dim accent">{fmtLength(r.pinWide, lu, false)}</text>}
      <text x={r.segments[0].x1End / 2} y={-fs * 0.6} fontSize={fs} textAnchor="middle" className="dim accent">{fmtLength(r.edgePinNarrow, lu, false)}</text>
      <line x1={width + pad} y1={0} x2={width + pad} y2={r.depth} className="dimline" />
      <text x={width + pad + fs * 0.5} y={r.depth / 2} fontSize={fs} dominantBaseline="central" className="dim">{fmtLength(r.depth, lu, false)}</text>
      <line x1={0} y1={H + pad} x2={width} y2={H + pad} className="dimline" />
      <text x={width / 2} y={H + pad + fs * 1.3} fontSize={fs} textAnchor="middle" className="dim">Brettbreite {fmtLength(width, lu)}</text>
      <text x={width / 2} y={r.depth + body / 2} fontSize={fs} textAnchor="middle" dominantBaseline="central" className="dim muted-fill">Schwalbenbrett · Grundlinie gestrichelt · {fmt(r.angle, 1)}°</text>
    </svg>
  );
}

/** Die beiden Schablonen einer Schwalbenschwanzzinkung: Fläche des Schwalbenbretts und Hirnholz des Zinkenbretts. */
export function dovetailTemplates(i: DovetailInput, r: DovetailResult): TemplateSpec[] {
  const sub = `Brettbreite ${fmt(i.width, 1)} mm · ${i.tails} Schwalben · Verhältnis 1 : ${fmt(i.ratio, 2)} (${fmt(r.angle, 1)}°)`;
  return [
    { title: 'Schwalbenbrett – Riss auf der Brettfläche', subtitle: `${sub} · Zinkentiefe ${fmt(r.depth, 1)} mm`, width: i.width, depth: r.depth, segments: r.segments, endLabel: 'Brettende (Stirnkante)', baseLabel: 'Grundlinie' },
    { title: 'Zinkenbrett – Riss auf dem Hirnholz', subtitle: `${sub} · Brettdicke ${fmt(i.pinBoardThickness, 1)} mm`, width: i.width, depth: i.pinBoardThickness, segments: pinBoardSegments(r, i.pinBoardThickness), endLabel: 'Außenfläche des Zinkenbretts', baseLabel: 'Innenfläche' },
  ];
}

function DovetailCalc({ state, onChange }: { state: JointState['dt']; onChange: (p: Partial<JointState['dt']>) => void }) {
  const { lengthUnit: lu } = useSettings();
  let result: DovetailResult | null = null;
  let error: string | null = null;
  try {
    result = dovetail(state);
  } catch (e) {
    if (e instanceof CalcError) error = e.message;
    else throw e;
  }
  const variants = useMemo(() => dovetailVariants(state, 2), [state]);
  const angle = Number.isFinite(state.ratio) && state.ratio > 0 ? ratioToAngle(state.ratio) : NaN;
  return (
    <>
      <Card title={stepTitle(1, 'Maße der Schwalbenschwanzzinkung')}>
        <div className="form-grid">
          <NumField label="Werkstückbreite B" length value={state.width} onChange={(v) => onChange({ width: v })} />
          <NumField label="Werkstücklänge" length value={state.length} onChange={(v) => onChange({ length: v })} help="Fertigmaß außen" />
          <NumField label="Holzstärke Zinkenbrett" length value={state.pinBoardThickness} onChange={(v) => onChange({ pinBoardThickness: v })} help="bestimmt die Zinkentiefe" />
          <NumField label="Holzstärke Schwalbenbrett" length value={state.tailBoardThickness} onChange={(v) => onChange({ tailBoardThickness: v })} />
          <NumField label="Anzahl Schwalben" value={state.tails} onChange={(v) => onChange({ tails: v })} />
          <SelectField
            label="Zinkenverhältnis"
            value={[5, 6, 7, 8].includes(state.ratio) ? String(state.ratio) : 'frei'}
            onChange={(v) => { if (v !== 'frei') onChange({ ratio: Number(v) }); }}
            options={[{ value: '6', label: '1 : 6 (Weichholz)' }, { value: '8', label: '1 : 8 (Hartholz)' }, { value: '7', label: '1 : 7' }, { value: '5', label: '1 : 5' }, ...([5, 6, 7, 8].includes(state.ratio) ? [] : [{ value: 'frei', label: 'eigener Winkel (Feld rechts)' }])]}
          />
          <NumField label="Zinkenwinkel" unit="°" value={Number.isFinite(angle) ? Math.round(angle * 100) / 100 : NaN} onChange={(v) => { try { onChange({ ratio: angleToRatio(v) }); } catch { onChange({ ratio: NaN }); } }} />
          <NumField label="Zinkenbreite (schmal)" length value={state.pinNarrow} onChange={(v) => onChange({ pinNarrow: v })} />
          <NumField label="Randzinken (schmal)" length value={state.edgePinNarrow} onChange={(v) => onChange({ edgePinNarrow: v })} />
          <NumField label="Passungszugabe (Überstand)" length value={state.allowance} onChange={(v) => onChange({ allowance: v })} help="Zinken stehen über und werden bündig verputzt" />
        </div>
        {error && <Errors errors={[error]} />}
        {result && (
          <>
            <div className="d3-stage d3-narrow no-print"><Dovetail3D i={state} r={result} /></div>
            <DovetailSvg r={result} width={state.width} lu={lu} />
            <div className="stats">
              <Stat primary label="Schwalbe breit (Stirn)" value={fmtLength(result.tailWide, lu)} />
              <Stat primary label="Schwalbe schmal (Grund)" value={fmtLength(result.tailNarrow, lu)} />
              <Stat label="Zinken schmal / breit" value={`${fmtLength(result.pinNarrow, lu, false)} / ${fmtLength(result.pinWide, lu)}`} />
              <Stat label="Randzinken schmal / breit" value={`${fmtLength(result.edgePinNarrow, lu, false)} / ${fmtLength(result.edgePinWide, lu)}`} />
              <Stat label="Grundlinie auf dem Schwalbenbrett" value={fmtLength(result.depth, lu)} sub={`= Stärke Zinkenbrett + Überstand · Versatz je Flanke ${fmtLength(result.slopeOffset, lu)}`} />
              {Number.isFinite(state.tailBoardThickness) && state.tailBoardThickness > 0 && <Stat label="Grundlinie auf dem Zinkenbrett" value={fmtLength(state.tailBoardThickness + state.allowance, lu)} sub="= Stärke Schwalbenbrett + Überstand" />}
              <Stat label="Winkel / Teilung" value={`${fmt(result.angle, 2)}°`} sub={`Teilung ${fmtLength(result.pitch, lu)}`} />
              <Stat label="Zuschnittlänge je Brett" value={fmtLength(state.length + 2 * state.allowance, lu)} sub="Fertigmaß + Überstand an beiden Enden" />
            </div>
            {result.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <div className="row-actions no-print">
              <button className="btn primary" onClick={printPlan}><Printer size={16} /> Anreißschablone 1:1 drucken</button>
              <span className="muted small">Zwei Schablonen in Originalgröße (Schwalbenbrett und Zinkenbrett) mit Kontrollmaß; breite Bretter werden auf mehrere A4-Seiten aufgeteilt.</span>
            </div>
            <TemplateSheet specs={dovetailTemplates(state, result)} />
            <Steps
              formula={['t = Dicke Zinkenbrett + Überstand', 's = t / v   (Verhältnis 1 : v, α = arctan(1 / v))', 'S = (B − 2e − (n − 1) · p) / n', 'Schwalbe schmal = S − 2s', 'Zinken breit = p + 2s', 'Randzinken breit = e + s']}
              steps={[
                `t = ${fmt(state.pinBoardThickness, 2)} + ${fmt(state.allowance, 2)} = ${fmt(result.depth, 2)} mm`,
                `s = ${fmt(result.depth, 2)} / ${fmt(state.ratio, 2)} = ${fmt(result.slopeOffset, 3)} mm; α = ${fmt(result.angle, 2)}°`,
                `S = (${fmt(state.width, 2)} − 2 · ${fmt(state.edgePinNarrow, 2)} − ${state.tails - 1} · ${fmt(state.pinNarrow, 2)}) / ${state.tails} = ${fmt(result.tailWide, 3)} mm`,
                `Schwalbe schmal = ${fmt(result.tailWide, 3)} − 2 · ${fmt(result.slopeOffset, 3)} = ${fmt(result.tailNarrow, 3)} mm`,
              ]}
            />
            <h3>Anreißmaße ab linker Brettkante (an der Stirn / an der Grundlinie)</h3>
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>Element</th><th>Stirn von–bis</th><th>Grundlinie von–bis</th></tr></thead>
                <tbody>
                  {result.segments.map((s, i) => (
                    <tr key={i}>
                      <td>{s.type === 'schwalbe' ? 'Schwalbe' : s.type === 'zinken' ? 'Zinken (Abfall)' : 'Randzinken (Abfall)'}</td>
                      <td>{fmt(s.x0End, 2)} – {fmt(s.x1End, 2)}</td>
                      <td>{fmt(s.x0Base, 2)} – {fmt(s.x1Base, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
      <Card title="Zinkenaufteilungen vergleichen">
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Schwalben</th><th>Schwalbe breit</th><th>Schwalbe schmal</th><th>Teilung</th><th /></tr></thead>
            <tbody>
              {variants.map((v) => (
                <tr key={v.tails} className={v.tails === state.tails ? 'current' : ''}>
                  <td>{v.tails}</td>
                  {v.result ? <><td>{fmtLength(v.result.tailWide, lu)}</td><td>{fmtLength(v.result.tailNarrow, lu)}</td><td>{fmtLength(v.result.pitch, lu)}</td></> : <td colSpan={3} className="muted">geometrisch nicht möglich</td>}
                  <td>{v.result && v.tails !== state.tails && <button className="btn small" onClick={() => onChange({ tails: v.tails })}>Übernehmen</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function FingerCalc({ state, onChange }: { state: JointState['finger']; onChange: (p: Partial<JointState['finger']>) => void }) {
  const { lengthUnit: lu } = useSettings();
  let r: ReturnType<typeof fingerJoint> | null = null;
  let error: string | null = null;
  try {
    r = fingerJoint(state.width, state.thickness, state.target, state.clearance);
  } catch (e) {
    if (e instanceof CalcError) error = e.message;
    else throw e;
  }
  return (
    <Card title={stepTitle(1, 'Maße der Fingerzinken')}>
      <div className="form-grid">
        <NumField label="Werkstückbreite" length value={state.width} onChange={(v) => onChange({ width: v })} />
        <NumField label="Holzstärke" length value={state.thickness} onChange={(v) => onChange({ thickness: v })} />
        <NumField label="Gewünschte Fingerbreite" length value={state.target} onChange={(v) => onChange({ target: v })} />
        <NumField label="Passungszugabe (Fugenluft)" length value={state.clearance} onChange={(v) => onChange({ clearance: v })} help="Lücken werden um diesen Wert breiter gefräst" />
      </div>
      {error && <Errors errors={[error]} />}
      {r && (
        <>
          <div className="d3-stage d3-narrow no-print"><Finger3D width={state.width} thickness={state.thickness} r={r} /></div>
          <svg className="joint-svg" viewBox={`${-state.width * 0.03} ${-state.width * 0.03} ${state.width * 1.06} ${r.depth * 2.2 + state.width * 0.06}`} role="img" aria-label="Maßstäbliche Zeichnung der Fingerzinken">
            <rect x={0} y={r.depth} width={state.width} height={r.depth * 1.2} className="wood" />
            {Array.from({ length: r.count }, (_, i) => (
              <rect key={i} data-finger={i % 2 === 0 ? 'a' : 'b'} x={i * r.fingerWidth} y={0} width={r.fingerWidth} height={r.depth} className={i % 2 === 0 ? 'wood' : 'waste'} />
            ))}
          </svg>
          <div className="stats">
            <Stat primary label="Teilung (Raster)" value={fmtLength(r.fingerWidth, lu)} sub={`${r.count} Teilungen über die Breite`} />
            <Stat primary label="Lückenbreite (Schnitt)" value={fmtLength(r.cutWidth, lu)} sub="Teilung + Passungszugabe, mittig auf der Teilung" />
            <Stat label="Finger zwischen zwei Lücken" value={fmtLength(r.fingerNet, lu)} sub={`Teilung − Passungszugabe; Randfinger ${fmtLength(r.edgeFinger, lu)}`} />
            <Stat label="Finger Brett A / Brett B" value={`${r.fingersBoardA} / ${r.fingersBoardB}`} sub="Brett A beginnt und endet mit Finger" />
            <Stat label="Fingertiefe" value={fmtLength(r.depth, lu)} sub="= Holzstärke des Gegenstücks" />
          </div>
          <div className="row-actions no-print">
            <button className="btn primary" onClick={printPlan}><Printer size={16} /> Anreißschablone 1:1 drucken</button>
          </div>
          <TemplateSheet specs={[{ title: 'Fingerzinken – Brett A (beginnt mit Finger)', subtitle: `Brettbreite ${fmt(state.width, 1)} mm · ${r.count} Teilungen zu ${fmt(r.fingerWidth, 2)} mm`, width: state.width, depth: r.depth, segments: Array.from({ length: r.count }, (_, k) => ({ type: k % 2 === 0 ? 'schwalbe' as const : 'zinken' as const, x0End: k * r!.fingerWidth, x1End: (k + 1) * r!.fingerWidth, x0Base: k * r!.fingerWidth, x1Base: (k + 1) * r!.fingerWidth })), endLabel: 'Brettende', baseLabel: 'Grundlinie (Fingertiefe)' }]} />
          <Steps formula={['Teilungen N = nächste ungerade Zahl zu B / Wunschbreite', 'Fingerbreite = B / N']} steps={[`B / Wunschbreite = ${fmt(state.width / state.target, 2)} → N = ${r.count}`, `Fingerbreite = ${fmt(state.width, 2)} / ${r.count} = ${fmt(r.fingerWidth, 3)} mm`]} />
        </>
      )}
    </Card>
  );
}

function JointCard({ j }: { j: Joint }) {
  const list = (title: string, items: string[]) => (
    <div><h4>{title}</h4><ul>{items.map((x) => <li key={x}>{x}</li>)}</ul></div>
  );
  return (
    <details className="joint">
      <summary><strong>{j.name}</strong><span className="tag">{j.group}</span>{j.calculator && <span className="tag accent">Rechner</span>}</summary>
      <div className="joint-intro"><JointDiagram id={j.id} /><p>{j.description}</p></div>
      <div className="joint-grid">
        {list('Einsatzgebiete', j.uses)}
        {list('Vorteile', j.pros)}
        {list('Nachteile', j.cons)}
        {list('Werkzeuge', j.tools)}
        {list('Hinweise zur Herstellung', j.tips)}
        {list('Typische Fehler', j.errors)}
        {j.rules && list('Faustregeln (Werkstattempfehlung)', j.rules)}
        <div><h4>So hält die Verbindung (Prinzip, keine Lastangabe)</h4><p>{j.strength}</p></div>
      </div>
      <p className="muted small">Schemaskizze, nicht maßstäblich.{j.calculator ? ' Maßrechner mit 1:1-Schablone im Reiter oben.' : ' Ein Maßrechner für diese Verbindung ist noch nicht vorhanden.'}</p>
    </details>
  );
}

export default function JointsPage() {
  const { state, patch } = useModuleState<JointState>(JOINT_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<JointState>;
    return { tab: r.tab ?? d.tab, dt: { ...d.dt, ...(r.dt ?? {}) }, finger: { ...d.finger, ...(r.finger ?? {}) } };
  });
  // Link aus Suche oder Assistent: …?rechner=fingerzinken&werte={…} öffnet den Fingerzinken-Rechner mit diesen Werten
  useCalcParam(HOLZ_ASSIST_CALCS.filter((c) => c.def.id === 'fingerzinken').map((c) => c.def), (_id, values) => patch({ tab: 'finger', ...(values ? { finger: { ...state.finger, ...values } } : {}) }));
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const filtered = JOINTS.filter((j) => !needle || [j.name, j.group, j.description, ...j.uses, ...j.tools].join(' ').toLowerCase().includes(needle));
  return (
    <>
      <PageHeader moduleId={JOINT_MODULE} title="Holzverbindungen" subtitle="Zinkenrechner mit maßstäblicher Zeichnung und Verbindungskatalog" />
      <Tabs menu="Welche Verbindung?" tone="holz" value={state.tab} onChange={(tab) => patch({ tab })} tabs={[{ id: 'zinken', hint: 'Die klassische Eckverbindung', icon: TiPuzzle, label: 'Schwalbenschwanz' }, { id: 'finger', hint: 'Gerade Zinken', icon: TiAlignJustify, label: 'Fingerzinken' }, { id: 'katalog', hint: 'Alle Verbindungen ansehen', icon: TiBookOpen, label: `Katalog (${JOINTS.length})` }]} />
      {state.tab === 'zinken' && <DovetailCalc state={state.dt} onChange={(p) => patch({ dt: { ...state.dt, ...p } })} />}
      {state.tab === 'finger' && <FingerCalc state={state.finger} onChange={(p) => patch({ finger: { ...state.finger, ...p } })} />}
      {state.tab === 'katalog' && (
        <Card>
          <label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Verbindung, Einsatzgebiet oder Werkzeug suchen …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Verbindungen durchsuchen" /></label>
          <Notice>{STRENGTH_NOTE}</Notice>
          {filtered.map((j) => <JointCard key={j.id} j={j} />)}
          {filtered.length === 0 && <p className="muted">Keine Verbindung gefunden.</p>}
        </Card>
      )}
      {state.tab !== 'katalog' && <SaveBar moduleId={JOINT_MODULE} defaultTitle={state.tab === 'zinken' ? `Zinkung ${fmt(state.dt.width, 0)} mm, ${state.dt.tails} Schwalben` : `Fingerzinken ${fmt(state.finger.width, 0)} mm`} input={state} />}
    </>
  );
}
