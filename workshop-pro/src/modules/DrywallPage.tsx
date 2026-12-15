import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LineLaserBar } from '../ui/LineLaser';
import { MeasurePicker } from './MeasurePicker';
import { PositionList } from '../ui/PositionList';
import { ChevronRight, Plus, Printer, Trash2 } from 'lucide-react';
import { drywall, DRYWALL_DEFAULTS, type CeilingElement, type DryElement, type DrySettings, type ElementResult, type WallElement } from '../calc/drywall';
import { CalcError, fmt, uid } from '../core/num';
import { fmtArea } from '../core/units';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { ShopActions, ShopItems, useChecked } from '../ui/ShoppingList';
import { StepLabel } from '../ui/CalcPicker';
import { Ceiling3D, Wall3D } from '../ui/Dry3D';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps, Field, NumInput } from '../ui/components';

export const DRYWALL_MODULE = 'trockenbau';

interface DryState { elements: DryElement[]; settings: DrySettings; selected: string | null }

const newWall = (n: number): WallElement => ({ id: uid('tw'), kind: 'wand', name: `Wand ${n}`, length: 4000, height: 2500, sides: 2, layers: 1, doors: [], insulation: true });
const newCeiling = (n: number): CeilingElement => ({ id: uid('td'), kind: 'decke', name: `Decke ${n}`, length: 5000, width: 4000, layers: 1 });
const DEFAULTS: DryState = { elements: [{ ...newWall(1), id: 'tw1' }], settings: DRYWALL_DEFAULTS, selected: 'tw1' };

/** Ansicht der Wand mit Ständerachsen und Türöffnungen (Türen gleichmäßig verteilt gezeichnet – die Lage ist nicht erfasst). */
export function WallSvg({ e, r, boardWidth }: { e: WallElement; r: ElementResult; boardWidth: number }) {
  const m = Math.max(e.length, e.height) * 0.04;
  const sw = Math.max(e.length, e.height) / 500;
  const gap = e.doors.length ? (e.length - e.doors.reduce((a, d) => a + d.width, 0)) / (e.doors.length + 1) : 0;
  let x = 0;
  const doors = e.doors.map((d) => { x += gap; const o = { x, ...d }; x += d.width; return o; });
  return (
    <svg className="sheet-svg dry-svg" viewBox={`${-m} ${-m} ${e.length + 2 * m} ${e.height + 2 * m}`} role="img" aria-label={`Wandansicht mit ${r.studs} Ständern`}>
      <rect x={0} y={0} width={e.length} height={e.height} className="dry-board" strokeWidth={sw} />
      {Array.from({ length: Math.max(0, Math.ceil(e.length / boardWidth) - 1) }, (_, i) => <line key={`b${i}`} x1={(i + 1) * boardWidth} y1={0} x2={(i + 1) * boardWidth} y2={e.height} className="dry-joint" strokeWidth={sw} />)}
      {(r.studPositions ?? []).map((p, i) => <line key={i} data-stud x1={p} y1={0} x2={p} y2={e.height} className="dry-stud" strokeWidth={sw * 2.5} />)}
      <line x1={0} y1={0} x2={e.length} y2={0} className="dry-uw" strokeWidth={sw * 4} /><line x1={0} y1={e.height} x2={e.length} y2={e.height} className="dry-uw" strokeWidth={sw * 4} />
      {doors.map((d, i) => <rect key={i} data-door x={d.x} y={e.height - d.height} width={d.width} height={d.height} className="dry-door" strokeWidth={sw * 2.5} />)}
    </svg>
  );
}

/** Deckenspiegel: Grundprofile (kräftig, längs), Tragprofile (dünn, quer), Abhänger als Punkte. */
export function CeilingSvg({ e, r, s }: { e: CeilingElement; r: ElementResult; s: DrySettings }) {
  const m = Math.max(e.length, e.width) * 0.04;
  const sw = Math.max(e.length, e.width) / 500;
  const mains = r.mainCount ?? 0, carriers = r.carrierCount ?? 0;
  const hangPerMain = mains ? (r.hangers ?? 0) / mains : 0;
  const ys = Array.from({ length: mains }, (_, i) => (mains > 1 ? (i * e.width) / (mains - 1) : e.width / 2));
  const xs = Array.from({ length: carriers }, (_, i) => (carriers > 1 ? (i * e.length) / (carriers - 1) : e.length / 2));
  void s;
  return (
    <svg className="sheet-svg dry-svg" viewBox={`${-m} ${-m} ${e.length + 2 * m} ${e.width + 2 * m}`} role="img" aria-label={`Deckenspiegel mit ${mains} Grund- und ${carriers} Tragprofilen`}>
      <rect x={0} y={0} width={e.length} height={e.width} className="dry-board" strokeWidth={sw} />
      {xs.map((x, i) => <line key={`c${i}`} data-carrier x1={x} y1={0} x2={x} y2={e.width} className="dry-stud" strokeWidth={sw * 1.5} />)}
      {ys.map((y, i) => <line key={`m${i}`} data-main x1={0} y1={y} x2={e.length} y2={y} className="dry-uw" strokeWidth={sw * 3.5} />)}
      {ys.flatMap((y, i) => Array.from({ length: hangPerMain }, (_, k) => <circle key={`h${i}-${k}`} data-hanger cx={hangPerMain > 1 ? (k * e.length) / (hangPerMain - 1) : e.length / 2} cy={y} r={sw * 5} className="dry-hanger" />))}
    </svg>
  );
}

const KINDS = [
  { id: 'wand', title: 'Trennwand (Ständerwand)', text: 'Neue Wand im Raum, auf beiden Seiten mit Platten.' },
  { id: 'vorsatz', title: 'Vorsatzschale', text: 'Vor eine vorhandene Wand gestellt, nur vorn Platten.' },
  { id: 'decke', title: 'Abgehängte Decke', text: 'Decke aus Profilen und Platten unter der Rohdecke.' },
] as const;

const CHECK_KEY = 'wp.draft.trockenbau-haken';

export default function DrywallPage() {
  const { lengthUnit: lu } = useSettings();
  const { state: s, setState, patch } = useModuleState<DryState>(DRYWALL_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<DryState>;
    return { elements: Array.isArray(r.elements) ? r.elements : d.elements, settings: { ...d.settings, ...(r.settings ?? {}) }, selected: typeof r.selected === 'string' ? r.selected : null };
  });
  const [checked, toggle, clearChecked] = useChecked(CHECK_KEY);
  let res: ReturnType<typeof drywall> | null = null, error = '';
  try {
    res = drywall(s.elements, s.settings);
  } catch (e) {
    if (e instanceof CalcError) error = e.message;
    else throw e;
  }
  const setEl = (id: string, p: Partial<WallElement> | Partial<CeilingElement>) => setState((st) => ({ ...st, elements: st.elements.map((e) => (e.id === id ? ({ ...e, ...p } as DryElement) : e)) }));
  const setS = (p: Partial<DrySettings>) => patch({ settings: { ...s.settings, ...p } });
  const sel = s.elements.find((e) => e.id === s.selected) ?? s.elements[0] ?? null;
  const selRes = sel && res ? res.elements.find((r) => r.id === sel.id) : undefined;
  const title = `Trockenbau: ${s.elements.map((e) => e.name).join(', ')}`;
  const open = res ? res.items.filter((i) => !checked.has(i.key)).length : 0;
  const untouched = JSON.stringify(s.elements) === JSON.stringify(DEFAULTS.elements);
  const [choosing, setChoosing] = useState(untouched);
  const addKind = (kind: 'wand' | 'vorsatz' | 'decke') => {
    setState((st) => {
      const base = untouched ? [] : st.elements;
      const e: DryElement = kind === 'decke' ? newCeiling(base.filter((x) => x.kind === 'decke').length + 1) : { ...newWall(base.filter((x) => x.kind === 'wand').length + 1), sides: kind === 'vorsatz' ? 1 : 2, ...(kind === 'vorsatz' ? { name: `Vorsatzschale ${base.filter((x) => x.kind === 'wand').length + 1}` } : {}) };
      return { ...st, elements: [...base, e], selected: e.id };
    });
    setChoosing(false);
  };
  const hasWall = s.elements.some((e) => e.kind === 'wand'), hasCeiling = s.elements.some((e) => e.kind === 'decke');

  return (
    <>
      <PageHeader moduleId={DRYWALL_MODULE} title="Trockenbau" subtitle="Wände und Decken eingeben, Einkaufsliste mit Platten, Profilen, Schrauben, Dübeln und Spachtel erhalten" />
      <LineLaserBar hint="Profile an Boden, Wand und Decke in einer Flucht anzeichnen" />
      <MeasurePicker options={[{ targetId: 'trennwand', kinds: ['wand'], label: 'Als Wand übernehmen' }, { targetId: 'abhaengen', kinds: ['boden', 'raum'], label: 'Als Decke übernehmen' }]} />

      <Card className="no-print">
        {choosing ? (
          <div className="wizard-step calc-picker">
            <StepLabel n={1}>Was baust du?</StepLabel>
            <div className="calc-group"><div className="pick-grid">
              {KINDS.map((k) => (
                <button key={k.id} type="button" aria-label={k.title} className="pick pick-big" onClick={() => addKind(k.id)}>
                  <span className="pick-thumb" aria-hidden>{k.id === 'decke' ? <Ceiling3D thumb e={newCeiling(1)} s={s.settings} /> : <Wall3D thumb e={{ ...newWall(1), sides: k.id === 'vorsatz' ? 1 : 2 }} boardWidth={s.settings.boardWidth} spacing={s.settings.studSpacing} />}</span>
                  <span className="pick-text"><strong>{k.title}</strong><span className="muted small">{k.text}</span></span>
                  <ChevronRight size={18} aria-hidden />
                </button>
              ))}
            </div></div>
            {!untouched && <button className="btn small" onClick={() => setChoosing(false)}>Abbrechen</button>}
          </div>
        ) : (
          <div className="wizard-step picked">
            <StepLabel n={1} done>Du baust:</StepLabel>
            <div className="el-chips">
              {s.elements.map((e) => (
                <span key={e.id} className={`el-chip ${sel?.id === e.id ? 'on' : ''}`}>
                  <button type="button" onClick={() => patch({ selected: e.id })}>{e.name}</button>
                  <button type="button" className="x" aria-label={`${e.name} entfernen`} onClick={() => setState((st) => ({ ...st, elements: st.elements.filter((x) => x.id !== e.id) }))}><Trash2 size={14} /></button>
                </span>
              ))}
              <button className="btn small" onClick={() => setChoosing(true)}><Plus size={15} /> Weiteres Bauteil</button>
            </div>
          </div>
        )}
      </Card>

      {!choosing && sel && (
        <Card className="no-print">
          <StepLabel n={2}>Maße eintragen: {sel.name}</StepLabel>
          <div className="calc-top d3-top">
            <div className="d3-stage">{sel.kind === 'wand' ? <Wall3D e={sel} studs={selRes?.studPositions} boardWidth={s.settings.boardWidth} spacing={s.settings.studSpacing} /> : <Ceiling3D e={sel} r={selRes} s={s.settings} />}</div>
            <div>
              <div className="form-grid">
                <label className="field"><span className="field-label">Bezeichnung</span><input type="text" value={sel.name} onChange={(ev) => setEl(sel.id, { name: ev.target.value })} /></label>
                {sel.kind === 'wand' ? (
                  <>
                    <NumField label="Wandlänge" length value={sel.length} onChange={(v) => setEl(sel.id, { length: v })} />
                    <NumField label="Wandhöhe" length value={sel.height} onChange={(v) => setEl(sel.id, { height: v })} />
                    <SelectField label="Aufbau" value={String(sel.sides)} onChange={(v) => setEl(sel.id, { sides: v === '1' ? 1 : 2 })} options={[{ value: '2', label: 'Ständerwand, beidseitig beplankt' }, { value: '1', label: 'Vorsatzschale, einseitig beplankt' }]} />
                    <SelectField label="Beplankung je Seite" value={String(sel.layers)} onChange={(v) => setEl(sel.id, { layers: v === '2' ? 2 : 1 })} options={[{ value: '1', label: 'einlagig' }, { value: '2', label: 'zweilagig' }]} />
                    <label className="check"><input type="checkbox" checked={sel.insulation} onChange={(ev) => setEl(sel.id, { insulation: ev.target.checked })} /> Hohlraum dämmen</label>
                  </>
                ) : (
                  <>
                    <NumField label="Raumlänge" length value={sel.length} onChange={(v) => setEl(sel.id, { length: v })} />
                    <NumField label="Raumbreite" length value={sel.width} onChange={(v) => setEl(sel.id, { width: v })} />
                    <SelectField label="Beplankung" value={String(sel.layers)} onChange={(v) => setEl(sel.id, { layers: v === '2' ? 2 : 1 })} options={[{ value: '1', label: 'einlagig' }, { value: '2', label: 'zweilagig' }]} />
                  </>
                )}
              </div>
              {sel.kind === 'wand' && (
                <>
                  <div className="form-grid">
                    <Field label="Ständerabstand nur für diese Wand" help={`leer = gemeinsamer Wert (${fmt(s.settings.studSpacing, 0)} mm)`}><NumInput length allowEmpty ariaLabel="Ständerabstand dieser Wand" value={sel.studSpacing ?? NaN} placeholder={fmt(s.settings.studSpacing, 0)} onChange={(v) => setEl(sel.id, { studSpacing: Number.isFinite(v) && v > 0 ? v : undefined })} /></Field>
                  </div>
                  <PositionList id="staender" item="Ständer" where="Abstand der Ständerachse vom Wandanfang" note="Anfangs- und Endständer bleiben immer." auto={(selRes?.studPositions ?? []).slice(1, -1)} values={sel.studs} lo={0} hi={sel.length} onChange={(v) => setEl(sel.id, { studs: v })} />
                </>
              )}
              {sel.kind === 'wand' && (
                <div className="variants">
                  {sel.doors.map((d, di) => (
                    <span key={di} className="door-row">
                      <NumField label={`Tür ${di + 1} Breite`} length value={d.width} onChange={(v) => setEl(sel.id, { doors: sel.doors.map((x, k) => (k === di ? { ...x, width: v } : x)) })} />
                      <NumField label="Höhe" length value={d.height} onChange={(v) => setEl(sel.id, { doors: sel.doors.map((x, k) => (k === di ? { ...x, height: v } : x)) })} />
                      <button className="btn icon ghost" aria-label={`Tür ${di + 1} entfernen`} onClick={() => setEl(sel.id, { doors: sel.doors.filter((_, k) => k !== di) })}><Trash2 size={16} /></button>
                    </span>
                  ))}
                  <button className="btn small" onClick={() => setEl(sel.id, { doors: [...sel.doors, { width: 885, height: 2010 }] })}><Plus size={14} /> Türöffnung</button>
                </div>
              )}
            </div>
          </div>
          <p className="muted small">Räumliche Skizze zur Orientierung: vorn aufgeschnitten, Wanddicke überhöht gezeichnet{sel.kind === 'wand' ? ', Türen gleichmäßig verteilt' : ''}.</p>
        </Card>
      )}

      {!choosing && <Card className="no-print">
        <StepLabel n={3}>Platten wählen</StepLabel>
        <div className="form-grid">
          <NumField label="Plattenlänge" length value={s.settings.boardLength} onChange={(v) => setS({ boardLength: v })} />
          <NumField label="Plattenbreite" length value={s.settings.boardWidth} onChange={(v) => setS({ boardWidth: v })} />
          <NumField label="Plattendicke" length value={s.settings.boardThickness} onChange={(v) => setS({ boardThickness: v })} />
          <NumField label="Verschnittzuschlag Platten" unit="%" value={s.settings.wastePercent} onChange={(v) => setS({ wastePercent: v })} />
        </div>
        <p className="small"><Link to="/zuschnitt?art=gipskarton" data-gk-zuschnitt>Platten genau zuschneiden planen</Link> <span className="muted">– Teile auf Einmann- oder Zweimannplatten verteilen, gefasste Kanten sehen.</span></p>
        <p className="small">Rohr oder Schacht verkleiden? <Link to="/verkofferung" data-to-boxing>Zur Verkofferung</Link></p>
        <details className="advanced">
          <summary>Abstände und Profillängen (Vorgaben prüfen und anpassen)</summary>
          {hasWall && <>
            <h4>Wand</h4>
            <div className="form-grid">
              <NumField label="Achsabstand Ständer" length value={s.settings.studSpacing} onChange={(v) => setS({ studSpacing: v })} help="höchstens 625 mm bei 12,5-mm-Platten" />
              <NumField label="Schraubenabstand" length value={s.settings.screwWall} onChange={(v) => setS({ screwWall: v })} help="höchstens 250 mm, sichtbare Lage" />
              <NumField label="Schraubenabstand untere Lage" length value={s.settings.screwWallFirstLayer} onChange={(v) => setS({ screwWallFirstLayer: v })} help="bei zwei Lagen, höchstens 750 mm" />
              <NumField label="Dübelabstand Anschlussprofile" length value={s.settings.anchorSpacing} onChange={(v) => setS({ anchorSpacing: v })} help="üblich bis 1000 mm, laut System" />
              <NumField label="Länge CW-Profil" length value={s.settings.cwLength} onChange={(v) => setS({ cwLength: v })} help="Handelslänge, mindestens Wandhöhe" />
              <NumField label="Länge UW-Profil" length value={s.settings.uwLength} onChange={(v) => setS({ uwLength: v })} />
            </div>
          </>}
          {hasCeiling && <>
            <h4>Decke</h4>
            <div className="form-grid">
              <NumField label="Achsabstand Tragprofile" length value={s.settings.carrierSpacing} onChange={(v) => setS({ carrierSpacing: v })} help="höchstens 500 mm bei 12,5-mm-Platten" />
              <NumField label="Achsabstand Grundprofile" length value={s.settings.mainSpacing} onChange={(v) => setS({ mainSpacing: v })} help="laut Systemtabelle, lastabhängig" />
              <NumField label="Abstand der Abhänger" length value={s.settings.hangerSpacing} onChange={(v) => setS({ hangerSpacing: v })} help="laut Systemtabelle, lastabhängig" />
              <NumField label="Schraubenabstand" length value={s.settings.screwCeiling} onChange={(v) => setS({ screwCeiling: v })} help="üblich 170 mm, laut System" />
              <NumField label="Dübelabstand UD-Profil" length value={s.settings.udAnchorSpacing} onChange={(v) => setS({ udAnchorSpacing: v })} help="laut System" />
              <NumField label="Befestiger je Abhänger" value={s.settings.anchorsPerHanger} onChange={(v) => setS({ anchorsPerHanger: v })} />
              <NumField label="Länge CD-Profil" length value={s.settings.cdLength} onChange={(v) => setS({ cdLength: v })} />
              <NumField label="Länge UD-Profil" length value={s.settings.udLength} onChange={(v) => setS({ udLength: v })} />
            </div>
          </>}
          <h4>Verspachtelung</h4>
          <div className="form-grid"><NumField label="Spachtelverbrauch je Meter Fuge" unit="kg/m" value={s.settings.fillerPerMeter} onChange={(v) => setS({ fillerPerMeter: v })} help="laut Gebinde des Spachtels" /></div>
          <button className="btn small" onClick={() => patch({ settings: DRYWALL_DEFAULTS })}>Vorgaben wiederherstellen</button>
        </details>
      </Card>}

      {error && <Errors errors={[error]} />}

      {!choosing && res && (
        <>
          <Card title={<StepLabel n={4}>Einkaufsliste</StepLabel>} className="shop-card" actions={<span className="no-print row-actions">
            <button className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>
            <ShopActions title={title} source="Trockenbau" items={res.items} />
          </span>}>
            <p className="print-only"><strong>{title}</strong></p>
            <p className="muted small no-print">{open === 0 ? 'Alles im Wagen.' : `${open} von ${res.items.length} Positionen offen`} – im Baumarkt antippen zum Abhaken.{checked.size > 0 && <> <button className="btn small" onClick={clearChecked}>Haken entfernen</button></>}</p>
            <ShopItems items={res.items} checked={checked} onToggle={toggle} />
            {res.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
            <Notice>
              Mengenermittlung für Standardaufbauten. Belegt sind Ständerachsabstand ≤ 625 mm, Tragprofilabstand ≤ 500 mm (12,5-mm-Platten) und Schraubenabstand an Wänden ≤ 250 mm; die übrigen Abstände (Decke, Abhänger, Dübel) sind übliche Vorgaben und je nach System verschieden – vor dem Bauen mit der Verarbeitungsrichtlinie des Herstellers abgleichen.
              Brand-, Schall- und Feuchteschutz nur nach geprüftem Systemaufbau; Feuchträume brauchen imprägnierte Platten. Nicht enthalten: Eckschutzschienen, Revisionsklappen, Tiefengrund, Flächenspachtel, Türzargen.
            </Notice>
          </Card>
          <SaveBar moduleId={DRYWALL_MODULE} defaultTitle={title} input={s} />
        </>
      )}
      {!choosing && res && sel && selRes && (
        <Card title={`Ansicht mit Raster: ${sel.name}`} className="no-print">
          {sel.kind === 'wand' ? <WallSvg e={sel} r={selRes} boardWidth={s.settings.boardWidth} /> : <CeilingSvg e={sel} r={selRes} s={s.settings} />}
          <p className="muted small">{sel.kind === 'wand' ? 'Ansicht: senkrechte Linien = Ständerachsen, gestrichelt = Plattenstöße, kräftig oben/unten = UW-Profil. Türen sind gleichmäßig verteilt gezeichnet – die genaue Lage ist nicht erfasst.' : 'Deckenspiegel: kräftige Linien = Grundprofile, dünne = Tragprofile, Punkte = Abhänger.'}</p>
          <div className="stats">
            <Stat primary label="Fläche je Lage" value={fmtArea(selRes.area * 1e6, lu)} />
            {sel.kind === 'wand' ? <Stat label="Ständer im Raster" value={selRes.studs ?? 0} sub={sel.studs?.length ? 'einzeln gesetzt' : `Achsabstand ${fmt(sel.studSpacing || s.settings.studSpacing, 0)} mm`} /> : <>
              <Stat label="Grund- / Tragprofile" value={`${selRes.mainCount} / ${selRes.carrierCount}`} />
              <Stat label="Abhänger" value={selRes.hangers ?? 0} />
            </>}
          </div>
          <Steps steps={selRes.steps} formula={sel.kind === 'wand' ? ['Ständer = Anfang + Raster + Ende', 'Schrauben = Schraubreihen · (aufrunden(Höhe / Abstand) + 1)', 'Platten = aufrunden(Fläche · (1 + Zuschlag) / Plattenfläche)'] : ['Grundprofile = aufrunden(Breite / Abstand) + 1', 'Tragprofile = aufrunden(Länge / Abstand) + 1', 'Abhänger = Grundprofile · (aufrunden(Länge / Abstand) + 1)']} />
        </Card>
      )}

    </>
  );
}
