import { drawer, hinges, holeRow, holeRowProgram, type DrawerInput, type HingeInput, type HoleRowInput } from '../calc/furniture';
import { PositionList, SizeList } from '../ui/PositionList';
import { CalcError, fmt } from '../core/num';
import { fmtLength } from '../core/units';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, SaveBar, Stat, Steps } from '../ui/components';
import { Drawer3D } from '../ui/Scenes3D';
import { Link } from 'react-router-dom';
import { useCalcParam } from '../ui/useCalcParam';
import { HOLZ_ASSIST_CALCS } from '../calc/holzAssist';

export const DETAIL_MODULE = 'moebelbau-detail';

interface DetailState { drawer: DrawerInput; holes: HoleRowInput; hinge: HingeInput }
const DEFAULTS: DetailState = {
  drawer: { openingWidth: 562, slideClearance: 12.7, depth: 500, height: 120, sideThickness: 15, bottomThickness: 6, grooveDepth: 6, bottomInset: 10, count: 3, frontHeightTotal: 716, frontGap: 3 },
  holes: { height: 720, start: 64, pitch: 32, minEnd: 64, depth: 560, frontDistance: 37, rearDistance: 43 },
  hinge: { doorHeight: 1896, edgeDistance: 100, count: 0, cupDiameter: 35, cupEdgeDistance: 5 },
};

function attempt<T>(fn: () => T): { value?: T; error?: string } {
  try {
    return { value: fn() };
  } catch (e) {
    if (e instanceof CalcError) return { error: e.message };
    throw e;
  }
}

function useDetails() {
  return useModuleState<DetailState>(DETAIL_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<DetailState>;
    return { drawer: { ...d.drawer, ...(r.drawer ?? {}) }, holes: { ...d.holes, ...(r.holes ?? {}) }, hinge: { ...d.hinge, ...(r.hinge ?? {}) } };
  });
}

export function DrawerTab() {
  const { lengthUnit: lu } = useSettings();
  const { state, patch } = useDetails();
  const d = state.drawer;
  const set = (p: Partial<DrawerInput>) => patch({ drawer: { ...d, ...p } });
  const { value: r, error } = attempt(() => drawer(d));
  return (
    <>
      <Card title="Schubkasten (Holzzarge mit seitlicher Führung)">
        <div className="form-grid">
          <NumField label="Lichte Korpusbreite" length value={d.openingWidth} onChange={(v) => set({ openingWidth: v })} help="Innenmaß zwischen den Seiten" />
          <NumField label="Einbauluft je Seite" length value={d.slideClearance} onChange={(v) => set({ slideClearance: v })} help="laut Führungshersteller; Kugelauszüge häufig 12,7 mm" />
          <NumField label="Schubkastenlänge" length value={d.depth} onChange={(v) => set({ depth: v })} help="= Nennlänge der Führung" />
          <NumField label="Zargenhöhe" length value={d.height} onChange={(v) => set({ height: v })} />
          <NumField label="Zargenstärke" length value={d.sideThickness} onChange={(v) => set({ sideThickness: v })} />
          <NumField label="Bodenstärke" length value={d.bottomThickness} onChange={(v) => set({ bottomThickness: v })} />
          <NumField label="Nuttiefe Boden" length value={d.grooveDepth} onChange={(v) => set({ grooveDepth: v })} help="0 = Boden stumpf eingesetzt" />
          <NumField label="Bodennut ab Unterkante" length value={d.bottomInset} onChange={(v) => set({ bottomInset: v })} />
        </div>
        <h3>Frontteilung</h3>
        <div className="form-grid">
          <NumField label="Anzahl Schubkästen übereinander" value={d.count} onChange={(v) => set({ count: v })} />
          <NumField label="Fronthöhe gesamt" length value={d.frontHeightTotal} onChange={(v) => set({ frontHeightTotal: v })} />
          <NumField label="Fuge zwischen den Blenden" length value={d.frontGap} onChange={(v) => set({ frontGap: v })} />
        </div>
        <SizeList id="blenden" item="Blende" count={Number.isInteger(d.count) && d.count > 0 && d.count <= 20 ? d.count : 0} values={d.frontHeights} result={r?.frontHeights ?? []} onChange={(v) => set({ frontHeights: v })} />
        <p className="small muted">Blende 1 ist die unterste. So werden z. B. unten hohe und oben flache Schubkästen möglich.</p>
        {error && <Errors errors={[error]} />}
        {r && (
          <>
            <div className="d3-stage d3-narrow no-print"><Drawer3D i={d} r={r} /></div>
            <div className="stats">
              <Stat primary label="Schubkasten außen (B × L)" value={`${fmtLength(r.outerWidth, lu, false)} × ${fmtLength(d.depth, lu)}`} />
              <Stat primary label="Blendenhöhe" value={fmtLength(r.frontHeight, lu)} sub={r.frontHeights.some((x) => Math.abs(x - r.frontHeights[0]) > 0.05) ? `abgestuft: ${r.frontHeights.map((x) => fmt(x, 1)).join(' / ')}` : `${d.count} gleich hohe Blenden`} />
              <Stat label="Nutzmaß innen (B × L × H)" value={`${fmtLength(r.innerWidth, lu, false)} × ${fmtLength(r.innerDepth, lu, false)} × ${fmtLength(r.innerHeight, lu)}`} />
            </div>
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>Teil</th><th>Stk.</th><th>Länge × Breite</th><th>Stärke</th><th>Hinweis</th></tr></thead>
                <tbody>
                  {r.parts.map((p) => (
                    <tr key={p.name}><td><strong>{p.name}</strong></td><td>{p.qty}</td><td>{p.length > 0 ? `${fmtLength(p.length, lu, false)} × ${fmtLength(p.width, lu)}` : `Höhe ${fmtLength(p.width, lu)}`}</td><td>{p.thickness > 0 ? fmtLength(p.thickness, lu) : '–'}</td><td className="muted small">{p.note}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <Notice>Einbauluft, Mindest-Zargenhöhe und Bodenüberstand unterscheiden sich je Führungssystem deutlich (Kugelauszug, Rollenauszug, Unterflurführung). Unterflurführungen und Systemzargen haben eigene Maßketten des Herstellers und sind hier nicht abgebildet.</Notice>
            <Steps steps={r.steps} formula={['Außenbreite = lichte Breite − 2 · Einbauluft', 'Vorder-/Hinterstück = Außenbreite − 2 · Zargenstärke', 'Blendenhöhe = (Fronthöhe − (n − 1) · Fuge) / n']} />
          </>
        )}
      </Card>
      <SaveBar moduleId={DETAIL_MODULE} defaultTitle={`Schubkasten ${fmt(d.openingWidth, 0)} × ${fmt(d.depth, 0)}`} input={state} />
    </>
  );
}

export function FittingsTab() {
  const { lengthUnit: lu } = useSettings();
  const { state, patch } = useDetails();
  const h = state.holes, g = state.hinge;
  const setH = (p: Partial<HoleRowInput>) => patch({ holes: { ...h, ...p } });
  const setG = (p: Partial<HingeInput>) => patch({ hinge: { ...g, ...p } });
  // Link aus Suche oder Assistent: …&rechner=lochreihe|scharniere&werte={…} übernimmt die Werte
  useCalcParam(HOLZ_ASSIST_CALCS.filter((c) => c.def.id === 'lochreihe' || c.def.id === 'scharniere').map((c) => c.def), (id, values) => { if (values) patch(id === 'lochreihe' ? { holes: { ...h, ...values } } : { hinge: { ...g, ...values } }); });
  const hr = attempt(() => holeRow(h));
  const hi = attempt(() => hinges(g));
  return (
    <>
      <Card title="Lochreihe im Raster">
        <div className="form-grid">
          <NumField label="Seitenhöhe" length value={h.height} onChange={(v) => setH({ height: v })} />
          <NumField label="Erstes Loch ab Unterkante" length value={h.start} onChange={(v) => setH({ start: v })} />
          <NumField label="Rastermaß" length value={h.pitch} onChange={(v) => setH({ pitch: v })} />
          <NumField label="Mindestabstand letztes Loch zur Oberkante" length value={h.minEnd} onChange={(v) => setH({ minEnd: v })} />
          <NumField label="Seitentiefe" length value={h.depth} onChange={(v) => setH({ depth: v })} />
          <NumField label="Vordere Reihe ab Vorderkante" length value={h.frontDistance} onChange={(v) => setH({ frontDistance: v })} />
          <NumField label="Hintere Reihe ab Hinterkante" length value={h.rearDistance} onChange={(v) => setH({ rearDistance: v })} />
        </div>
        {hr.error && <Errors errors={[hr.error]} />}
        {hr.value && (
          <>
            <svg className="joint-svg drill-svg" viewBox={`${-h.height * 0.02} ${-h.depth * 0.05} ${h.height * 1.04} ${h.depth * 1.1}`} role="img" aria-label={`Bohrbild Lochreihe: ${hr.value.count} Bohrungen je Reihe`}>
              <rect x={0} y={0} width={h.height} height={h.depth} className="wood" />
              {hr.value.positions.map((p) => [h.frontDistance, hr.value!.rearFromFront].map((y) => <circle key={`${p}-${y}`} data-hole cx={p} cy={y} r={Math.max(2.5, h.height / 220)} />))}
            </svg>
            <p className="muted small">Seite liegend dargestellt: links = Unterkante, obere Kante der Zeichnung = Vorderkante.</p>
            <div className="stats">
              <Stat primary label="Bohrungen je Reihe" value={hr.value.count} sub={`${hr.value.count * 2} je Seite bei zwei Reihen`} />
              <Stat label="Letztes Loch" value={fmtLength(hr.value.last, lu)} sub={`Rest bis Oberkante ${fmtLength(hr.value.rest, lu)}`} />
              <Stat label="Reihenabstand" value={fmtLength(hr.value.rowSpacing, lu)} sub={`hintere Reihe ${fmtLength(hr.value.rearFromFront, lu)} ab Vorderkante`} />
            </div>
            {hr.value.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <Notice>Vorgaben entsprechen der verbreiteten Konvention „System 32“ (Raster 32 mm, Bohrung Ø 5 mm, vordere Reihe 37 mm ab Vorderkante). Das ist eine Branchenkonvention, keine hier geprüfte Norm – Maße mit den verwendeten Beschlägen abgleichen. Linke und rechte Seite spiegelbildlich bohren.</Notice>
            <p className="no-print"><Link className="btn" data-holes-program to={`/programme?neu=${encodeURIComponent(JSON.stringify(holeRowProgram(h, hr.value)))}`}>Als Werkstückprogramm übernehmen</Link></p>
            <details className="steps"><summary>Alle Bohrpositionen ab Unterkante</summary><p className="mono">{hr.value.positions.map((p) => fmt(p, 1)).join(' · ')}</p></details>
          </>
        )}
      </Card>
      <Card title="Topfscharniere">
        <div className="form-grid">
          <NumField label="Türhöhe" length value={g.doorHeight} onChange={(v) => setG({ doorHeight: v })} />
          <NumField label="Anzahl Scharniere" value={g.count} onChange={(v) => setG({ count: v })} help="0 = Vorschlag nach Türhöhe" />
          <NumField label="Abstand äußere Scharniere zur Türkante" length value={g.edgeDistance} onChange={(v) => setG({ edgeDistance: v })} help="Mitte Topf; Fachböden freihalten" />
          <NumField label="Topfdurchmesser" length value={g.cupDiameter} onChange={(v) => setG({ cupDiameter: v })} help="Standardtopf 35 mm" />
          <NumField label="Topfabstand zur Türkante" length value={g.cupEdgeDistance} onChange={(v) => setG({ cupEdgeDistance: v })} help="laut Scharnierdatenblatt, meist 3–6 mm" />
        </div>
        <PositionList id="scharniere" item="Scharnier" where="Topfmitte ab Türunterkante" note="So weichst du Fachböden oder Schubkästen aus." auto={hi.value && !hi.value.manual ? hi.value.positions : []} values={g.positions} lo={0} hi={g.doorHeight} onChange={(v) => setG({ positions: v })} />
        {hi.error && <Errors errors={[hi.error]} />}
        {hi.value && (
          <>
            <div className="stats">
              <Stat primary label="Scharniere" value={hi.value.count} sub={hi.value.manual ? 'einzeln gesetzt' : g.count === 0 ? 'Vorschlag nach Türhöhe' : `Vorschlag wäre ${hi.value.suggested}`} />
              <Stat primary label="Topfmitte ab Türkante" value={fmtLength(hi.value.cupCenter, lu)} sub="Topfabstand + halber Topfdurchmesser" />
              <Stat label={hi.value.manual ? 'Kleinster Abstand zwischen Scharnieren' : 'Abstand zwischen den Scharnieren'} value={fmtLength(hi.value.spacing, lu)} />
            </div>
            <p><strong>Bohrpositionen ab Türunterkante:</strong> <span className="mono">{hi.value.positions.map((p) => fmt(p, 1)).join(' · ')} mm</span></p>
            {hi.value.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <Notice>Die vorgeschlagene Anzahl (bis 900 mm: 2 · bis 1600 mm: 3 · bis 2000 mm: 4 · darüber: 5) ist ein Orientierungswert nach verbreiteten Herstellertabellen für Türen bis etwa 600 mm Breite und nicht verifiziert. Maßgeblich sind Türgewicht und die Tabelle des Scharnierherstellers; Topftiefe, Aufschlag und Montageplatte ebenfalls dem Datenblatt entnehmen.</Notice>
          </>
        )}
      </Card>
      <SaveBar moduleId={DETAIL_MODULE} defaultTitle="Lochreihe und Scharniere" input={{ ...state, teil: 'beschlaege' }} />
    </>
  );
}
