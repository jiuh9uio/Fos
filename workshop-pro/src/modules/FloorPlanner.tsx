import { useMemo, useRef, useState } from 'react';
import { Crosshair, Plus, Printer, Trash2 } from 'lucide-react';
import { planGeometry, PLAN_TEMPLATES, supportPoints, type FloorPlan, type PlanGeometry, type PlanRect } from '../calc/floorplan';
import type { Pt } from '../calc/flooring';
import { layPattern, PATTERNS, type PatternId, type PatternResult } from '../calc/parquet';
import { FLOOR_SHOP_DEFAULTS, floorShopping, slabShopping, TILE_SHOP_DEFAULTS, tileShopping, type FloorShopOptions, type ShopItem, type TileShopOptions } from '../calc/shopping';
import { fmt, uid } from '../core/num';
import { fmtArea, fmtLength } from '../core/units';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, NumInput, SaveBar, SelectField, Steps } from '../ui/components';
import { attempt, PlanFrame, ShopCard, Slider } from './FloorShared';

export const PLANNER_MODULE = 'boden-planer';
type Covering = 'fliesen' | 'parkett' | 'dielen' | 'platten';
const COVER_LABEL: Record<Covering, string> = { fliesen: 'Fliesen', parkett: 'Parkett', dielen: 'Laminat, Vinyl, Dielen', platten: 'Terrassenplatten auf Stelzlagern' };
const COVER_PIECE: Record<Covering, [string, string]> = { fliesen: ['Fliesen', 'Fliese'], parkett: ['Stäbe', 'Stab'], dielen: ['Dielen', 'Diele'], platten: ['Platten', 'Platte'] };
const BOND = [{ value: 'parallel', label: 'Kreuzfuge (ohne Versatz)' }, { value: 'englisch', label: 'Halbverband' }, { value: 'drittel', label: 'Drittelverband' }] as const;
const PATTERN_CHOICE: Record<Covering, { value: PatternId; label: string }[]> = {
  fliesen: [...BOND], platten: [BOND[0], BOND[1]],
  dielen: [{ value: 'drittel', label: 'Regelmäßiger Verband, Drittelversatz' }, { value: 'englisch', label: 'Regelmäßiger Verband, halber Versatz' }, { value: 'parallel', label: 'Ohne Versatz' }],
  parkett: PATTERNS.map((p) => ({ value: p.id, label: p.name })),
};
/** Übliche Ausgangsformate je Belag als Startwert der Eingabe (Länge, Breite, Fuge) */
const COVER_FORMAT: Record<Covering, { length: number; width: number; joint: number; pattern: PatternId; gap: number }> = {
  fliesen: { length: 600, width: 600, joint: 3, pattern: 'parallel', gap: 5 }, parkett: { length: 500, width: 100, joint: 0, pattern: 'fischgraet1', gap: 10 },
  dielen: { length: 1285, width: 192, joint: 0, pattern: 'drittel', gap: 10 }, platten: { length: 600, width: 600, joint: 4, pattern: 'parallel', gap: 0 },
};

interface PlannerState {
  plan: FloorPlan; gap: number; covering: Covering; pattern: PatternId;
  length: number; width: number; joint: number;
  direction: 'laenge' | 'breite'; diagonal: boolean; offsetX: number; offsetY: number; wastePercent: number;
  floorShop: FloorShopOptions; tileShop: TileShopOptions;
  slopePercent: number; centerSupport: boolean; supportReserve: number;
}
const DEFAULTS: PlannerState = {
  plan: PLAN_TEMPLATES[1].plan, gap: 5, covering: 'fliesen', pattern: 'parallel', length: 600, width: 600, joint: 3,
  direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10,
  floorShop: FLOOR_SHOP_DEFAULTS, tileShop: TILE_SHOP_DEFAULTS, slopePercent: 2, centerSupport: false, supportReserve: 5,
};
const DUMMY_ROOM = { length: 1, width: 1, cutLength: 0, cutWidth: 0 };
const clonePlan = (p: FloorPlan): FloorPlan => ({ rooms: p.rooms.map((r) => ({ ...r, id: uid('r') })), cutouts: p.cutouts.map((r) => ({ ...r, id: uid('c') })) });

/** Zeichnung des Grundrisses mit Belag. Im Bearbeitungsmodus lassen sich Räume und Aussparungen mit dem Finger verschieben. */
export function PlanSvg({ plan, geo, result, supports, flat, onMove }: { plan: FloorPlan; geo: PlanGeometry; result?: PatternResult | null; supports?: Pt[]; flat?: boolean; onMove?: (kind: 'rooms' | 'cutouts', id: string, x: number, y: number) => void }) {
  const { bbox } = geo;
  const W = bbox.x1 - bbox.x0, H = bbox.y1 - bbox.y0, big = Math.max(W, H);
  const m = big * 0.11, fs = big * 0.03, sw = big / 260;
  const drag = useRef<{ kind: 'rooms' | 'cutouts'; id: string; sx: number; sy: number; ox: number; oy: number; k: number } | null>(null);
  const start = (kind: 'rooms' | 'cutouts', r: PlanRect) => (e: React.PointerEvent<SVGRectElement>) => {
    if (!onMove) return;
    const ctm = e.currentTarget.ownerSVGElement?.getScreenCTM();
    if (!ctm || !ctm.a) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind, id: r.id, sx: e.clientX, sy: e.clientY, ox: r.x, oy: r.y, k: 1 / ctm.a };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !onMove) return;
    const snap = (v: number) => Math.round(v / 50) * 50;
    onMove(d.kind, d.id, snap(d.ox + (e.clientX - d.sx) * d.k), snap(d.oy + (e.clientY - d.sy) * d.k));
  };
  const end = () => { drag.current = null; };
  const dx = bbox.x0 - m * 0.55, dy = bbox.y0 - m * 0.55, t = fs * 0.45;
  const label = (r: PlanRect, cls: string) => (r.w > fs * 5 && r.h > fs * 2.6 ? (
    <g key={`l${r.id}`} className={cls} pointerEvents="none">
      <text x={r.x + r.w / 2} y={r.y + r.h / 2 - fs * 0.15} fontSize={fs} textAnchor="middle" fontWeight="700">{r.name}</text>
      <text x={r.x + r.w / 2} y={r.y + r.h / 2 + fs * 0.95} fontSize={fs * 0.78} textAnchor="middle">{fmt(r.w / 1000, 2)} × {fmt(r.h / 1000, 2)} m</text>
    </g>
  ) : null);
  const bar = big > 6000 ? 2000 : big > 2500 ? 1000 : 250;
  return (
    <svg className={`sheet-svg tile-svg ${onMove ? 'plan-edit' : ''}`} viewBox={`${bbox.x0 - m} ${bbox.y0 - m} ${W + m * 1.4} ${H + m * 1.75}`} role="img" aria-label={`Grundriss mit ${plan.rooms.length} Raumflächen und ${plan.cutouts.length} Aussparungen`} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      {!result && geo.rawBoxes.map((b, i) => <rect key={i} x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} className="plan-area" />)}
      {result?.pieces.map((p, i) => p.polys.map((poly, j) => (
        <polygon key={`${i}-${j}`} data-piece={p.kind} data-full={p.full ? '1' : '0'} points={poly.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')} className={`plan-piece ${p.full ? `full tone-${flat ? 0 : p.tone}` : 'cutp'}`} strokeWidth={big / 430} />
      )))}
      {onMove && plan.rooms.map((r) => <rect key={r.id} data-room={r.id} x={r.x} y={r.y} width={r.w} height={r.h} className="plan-handle" strokeWidth={sw * 0.8} onPointerDown={start('rooms', r)} />)}
      {plan.cutouts.map((r) => <rect key={r.id} data-cutout={r.id} x={r.x} y={r.y} width={r.w} height={r.h} className={`plan-cutout ${onMove ? 'plan-handle' : ''}`} strokeWidth={sw * 0.8} strokeDasharray={`${sw * 4} ${sw * 3}`} onPointerDown={start('cutouts', r)} />)}
      {geo.outline.map((s, i) => <line key={`o${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} className="tile-outline" strokeWidth={sw * 2} strokeLinecap="square" />)}
      {supports?.map((p, i) => <circle key={`s${i}`} data-support cx={p.x} cy={p.y} r={big / 190} className="plan-support" />)}
      {plan.rooms.filter((r) => !/durchgang/i.test(r.name)).map((r) => label(r, 'plan-label'))}
      {plan.cutouts.map((r) => label(r, 'plan-label cut'))}
      <g className="tile-dim" strokeWidth={sw * 0.5}>
        <line x1={bbox.x0} y1={dy} x2={bbox.x1} y2={dy} /><line x1={bbox.x0} y1={dy - t} x2={bbox.x0} y2={dy + t} /><line x1={bbox.x1} y1={dy - t} x2={bbox.x1} y2={dy + t} />
        <text x={(bbox.x0 + bbox.x1) / 2} y={dy - fs * 0.6} fontSize={fs} textAnchor="middle">{fmt(W / 1000, 2)} m</text>
        <line x1={dx} y1={bbox.y0} x2={dx} y2={bbox.y1} /><line x1={dx - t} y1={bbox.y0} x2={dx + t} y2={bbox.y0} /><line x1={dx - t} y1={bbox.y1} x2={dx + t} y2={bbox.y1} />
        <text x={dx - fs * 0.6} y={(bbox.y0 + bbox.y1) / 2} fontSize={fs} textAnchor="middle" transform={`rotate(-90 ${dx - fs * 0.6} ${(bbox.y0 + bbox.y1) / 2})`}>{fmt(H / 1000, 2)} m</text>
        <line x1={bbox.x0} y1={bbox.y1 + m * 0.4} x2={bbox.x0 + bar} y2={bbox.y1 + m * 0.4} strokeWidth={sw * 1.6} className="plan-scale" />
        <text x={bbox.x0 + bar + fs * 0.5} y={bbox.y1 + m * 0.4} fontSize={fs * 0.8} dominantBaseline="central">{fmt(bar / 1000, 2)} m</text>
      </g>
    </svg>
  );
}

function RectRows({ list, kind, set, remove, lu }: { list: PlanRect[]; kind: string; set: (id: string, p: Partial<PlanRect>) => void; remove: (id: string) => void; lu: string }) {
  void lu;
  return (
    <div className="table-wrap">
      <table className="grid">
        <thead><tr><th>{kind}</th><th>Länge</th><th>Breite</th><th title="Abstand der linken Kante vom Nullpunkt">Position X</th><th title="Abstand der oberen Kante vom Nullpunkt">Position Y</th><th /></tr></thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id}>
              <td><input type="text" value={r.name} aria-label={`Bezeichnung ${kind}`} onChange={(e) => set(r.id, { name: e.target.value })} /></td>
              <td><NumInput length value={r.w} ariaLabel={`${r.name} Länge`} onChange={(v) => set(r.id, { w: v })} /></td>
              <td><NumInput length value={r.h} ariaLabel={`${r.name} Breite`} onChange={(v) => set(r.id, { h: v })} /></td>
              <td><NumInput length value={r.x} ariaLabel={`${r.name} Position X`} onChange={(v) => set(r.id, { x: v })} /></td>
              <td><NumInput length value={r.y} ariaLabel={`${r.name} Position Y`} onChange={(v) => set(r.id, { y: v })} /></td>
              <td><button className="btn icon ghost" aria-label={`${r.name} entfernen`} onClick={() => remove(r.id)}><Trash2 size={16} /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const StepHead = ({ n, title, text }: { n: string; title: string; text: string }) => (
  <div className="step-head"><span>{n}</span><div><h2>{title}</h2><p className="muted">{text}</p></div></div>
);

export function FloorPlanner({ initialPattern }: { initialPattern?: string | null }) {
  const { lengthUnit: lu } = useSettings();
  const { state: s, setState, patch } = useModuleState<PlannerState>(PLANNER_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<PlannerState>;
    const plan = r.plan && Array.isArray(r.plan.rooms) && Array.isArray(r.plan.cutouts) ? r.plan : d.plan;
    return { ...d, ...r, plan, floorShop: { ...d.floorShop, ...(r.floorShop ?? {}) }, tileShop: { ...d.tileShop, ...(r.tileShop ?? {}) } };
  });
  // Einstieg über die Suche (z. B. „Doppelfischgrät“ oder „Fliesen“)
  const [applied, setApplied] = useState<string | null>(null);
  if (initialPattern && initialPattern !== applied) {
    setApplied(initialPattern);
    if (initialPattern === 'fliesen') patch({ covering: 'fliesen', ...pick('fliesen') });
    else if (PATTERNS.some((p) => p.id === initialPattern)) patch({ covering: 'parkett', ...pick('parkett'), pattern: initialPattern as PatternId });
  }
  function pick(c: Covering) {
    const f = COVER_FORMAT[c];
    return { length: f.length, width: f.width, joint: f.joint, pattern: f.pattern, gap: f.gap, offsetX: 0, offsetY: 0 };
  }
  const setRect = (kind: 'rooms' | 'cutouts') => (id: string, p: Partial<PlanRect>) => setState((st) => ({ ...st, plan: { ...st.plan, [kind]: st.plan[kind].map((r) => (r.id === id ? { ...r, ...p } : r)) } }));
  const removeRect = (kind: 'rooms' | 'cutouts') => (id: string) => setState((st) => ({ ...st, plan: { ...st.plan, [kind]: st.plan[kind].filter((r) => r.id !== id) } }));
  const addRect = (kind: 'rooms' | 'cutouts', name: string, w: number, h: number) => setState((st) => {
    const right = Math.max(0, ...st.plan.rooms.map((r) => r.x + r.w));
    const first = st.plan.rooms[0];
    const r: PlanRect = kind === 'rooms' ? { id: uid('r'), name, x: right, y: first?.y ?? 0, w, h } : { id: uid('c'), name, x: first?.x ?? 0, y: first?.y ?? 0, w, h };
    return { ...st, plan: { ...st.plan, [kind]: [...st.plan[kind], r] } };
  });

  const geoRaw = useMemo(() => attempt(() => planGeometry(s.plan, 0)), [s.plan]);
  const geo = useMemo(() => attempt(() => planGeometry(s.plan, s.gap)), [s.plan, s.gap]);
  const jointed = s.covering === 'fliesen' || s.covering === 'platten';
  const lay = useMemo(() => (geo.value ? attempt(() => layPattern({ pattern: s.pattern, room: DUMMY_ROOM, gap: 0, boxes: geo.value!.boxes, plankLength: s.length + (jointed ? s.joint : 0), plankWidth: s.width + (jointed ? s.joint : 0), direction: s.direction, diagonal: s.diagonal, offsetX: s.offsetX, offsetY: s.offsetY, wastePercent: s.wastePercent })) : { value: undefined, error: undefined }), [geo.value, s.pattern, s.length, s.width, s.joint, jointed, s.direction, s.diagonal, s.offsetX, s.offsetY, s.wastePercent]);
  const r = lay.value;
  const supports = useMemo(() => (r && geo.value && s.covering === 'platten' ? supportPoints(r.pieces, geo.value.boxes, s.centerSupport) : undefined), [r, geo.value, s.covering, s.centerSupport]);
  const need = r ? r.kinds.reduce((a, k) => a + k.need, 0) : 0;
  const [plural, singular] = COVER_PIECE[s.covering];
  const title = `${COVER_LABEL[s.covering].split(' ')[0]} ${s.plan.rooms.filter((x) => !/durchgang/i.test(x.name)).map((x) => x.name).join(', ')}`;

  const shop = useMemo((): { value?: ShopItem[]; error?: string } => {
    if (!r || !geoRaw.value || !geo.value) return {};
    const per = { perimeter: geoRaw.value.perimeter };
    return attempt(() => {
      if (s.covering === 'fliesen') return tileShopping(need, r.netArea, per, { ...s.tileShop, tileLength: s.length, tileWidth: s.width, jointWidth: s.joint });
      if (s.covering === 'platten') return slabShopping(need, { length: s.length, width: s.width }, supports?.length ?? 0, s.supportReserve, geoRaw.value!.perimeter);
      return floorShopping(r.kinds.map((k) => ({ label: k.label === 'Stab' ? singular : k.label, length: k.length, width: k.width, need: k.need })), r.netArea, per, s.floorShop);
    });
  }, [r, geoRaw.value, geo.value, s.covering, s.tileShop, s.floorShop, s.length, s.width, s.joint, s.supportReserve, need, supports, singular]);

  const span = Math.max(50, Math.round(s.length / 5) * 5);
  const slopeRun = geoRaw.value ? Math.max(geoRaw.value.bbox.x1 - geoRaw.value.bbox.x0, geoRaw.value.bbox.y1 - geoRaw.value.bbox.y0) : 0;

  return (
    <>
      <Card className="step-card">
        <StepHead n="01" title="Grundriss anlegen" text="Räume mit ihren Maßen eintragen, Nischen und Aussparungen abziehen. Räume und Aussparungen lassen sich in der Zeichnung mit dem Finger verschieben." />
        <div className="variants no-print">
          <span className="muted small">Vorlage:</span>
          {PLAN_TEMPLATES.map((t) => <button key={t.key} className="btn small" onClick={() => patch({ plan: clonePlan(t.plan), offsetX: 0, offsetY: 0 })}>{t.name}</button>)}
        </div>
        {geoRaw.error && <Errors errors={[geoRaw.error]} />}
        {geoRaw.value && (
          <div className="plan-frame no-print">
            <PlanSvg plan={s.plan} geo={geoRaw.value} onMove={(kind, id, x, y) => setRect(kind)(id, { x, y })} />
            <div className="plan-summary">
              <div><span>Bodenfläche</span><b data-area>{fmtArea(geoRaw.value.area, lu)}</b></div>
              <div><span>Umfang</span><b>{fmt(geoRaw.value.perimeter / 1000, 2)} m</b></div>
            </div>
          </div>
        )}
        <div className="variants no-print">
          <button className="btn small" onClick={() => addRect('rooms', `Raum ${s.plan.rooms.length + 1}`, 3000, 3000)}><Plus size={14} /> Raum</button>
          <button className="btn small" onClick={() => addRect('rooms', 'Durchgang', 120, 900)}><Plus size={14} /> Durchgang</button>
          <button className="btn small" onClick={() => addRect('cutouts', `Aussparung ${s.plan.cutouts.length + 1}`, 1000, 600)}><Plus size={14} /> Aussparung</button>
        </div>
        <div className="no-print">
          <RectRows list={s.plan.rooms} kind="Raum" set={setRect('rooms')} remove={removeRect('rooms')} lu={lu} />
          {s.plan.cutouts.length > 0 && <RectRows list={s.plan.cutouts} kind="Aussparung" set={setRect('cutouts')} remove={removeRect('cutouts')} lu={lu} />}
          <p className="muted small">Räume, die sich berühren oder überlappen, bilden eine gemeinsame Fläche. Für eine Türöffnung zwischen zwei Räumen einen „Durchgang“ in Wandstärke dazwischen setzen – dann läuft das Verlegeraster durch. Schräge Wände und runde Formen sind nicht abbildbar.</p>
        </div>
      </Card>

      <Card className="step-card">
        <StepHead n="02" title="Verlegung ausprobieren" text="Belag und Format wählen, Muster und Richtung vergleichen und das Raster verschieben, bis die Randzuschnitte passen." />
        <div className="variants no-print" role="radiogroup" aria-label="Belag">
          {(Object.keys(COVER_LABEL) as Covering[]).map((c) => <button key={c} role="radio" aria-checked={s.covering === c} className={`btn ${s.covering === c ? 'active' : ''}`} onClick={() => patch({ covering: c, ...pick(c) })}>{COVER_LABEL[c]}</button>)}
        </div>
        <div className="form-grid no-print">
          <SelectField label={s.covering === 'parkett' ? 'Verlegemuster' : 'Verband'} value={s.pattern} onChange={(v) => patch({ pattern: v, offsetX: 0, offsetY: 0 })} options={PATTERN_CHOICE[s.covering]} />
          <NumField label={`${singular}: Länge`} length value={s.length} onChange={(v) => patch({ length: v })} />
          <NumField label={`${singular}: Breite`} length value={s.width} onChange={(v) => patch({ width: v })} />
          {jointed && <NumField label="Fugenbreite" length value={s.joint} onChange={(v) => patch({ joint: v })} help="laut Hersteller bzw. Fugenkreuz des Stelzlagers" />}
          <SelectField label="Richtung" value={s.direction} onChange={(v) => patch({ direction: v })} options={[{ value: 'laenge', label: 'längs (waagerecht in der Zeichnung)' }, { value: 'breite', label: 'quer (senkrecht in der Zeichnung)' }]} />
          <SelectField label="Verlegung" value={s.diagonal ? 'diagonal' : 'gerade'} onChange={(v) => patch({ diagonal: v === 'diagonal' })} options={[{ value: 'gerade', label: 'gerade' }, { value: 'diagonal', label: 'diagonal (45°)' }]} />
          <NumField label={s.covering === 'platten' ? 'Abstand zu Wand / Rand' : 'Rand-/Dehnfuge'} length value={s.gap} onChange={(v) => patch({ gap: v })} help="laut Hersteller" />
          <NumField label="Reserve / Verschnitt" unit="%" value={s.wastePercent} onChange={(v) => patch({ wastePercent: v })} help="Erfahrungswert, diagonal und Fischgrät höher" />
        </div>
        {(geo.error && !geoRaw.error) && <Errors errors={[geo.error]} />}
        {lay.error && <Errors errors={[lay.error]} />}
        {r && geo.value && (
          <>
            <PlanFrame full={`Ganze ${plural}`} cutLabel="Zuschnitte" size={`${fmt(s.length / 10, 1)} × ${fmt(s.width / 10, 1)} cm${jointed ? ` · Fuge ${fmt(s.joint, 1)} mm` : ''}`} slidersOpen={s.offsetX !== 0 || s.offsetY !== 0}
              sliders={<>
                <div className="slider-row">
                  <Slider label="Raster verschieben →" value={s.offsetX} min={-span} max={span} onChange={(v) => patch({ offsetX: v })} />
                  <Slider label="Raster verschieben ↓" value={s.offsetY} min={-span} max={span} onChange={(v) => patch({ offsetY: v })} />
                  <button className="btn" disabled={s.offsetX === 0 && s.offsetY === 0} onClick={() => patch({ offsetX: 0, offsetY: 0 })}><Crosshair size={16} /> Zentrieren</button>
                </div>
                <p className="muted small">Das Raster liegt zunächst mittig auf dem Grundriss. Verschieben, bis an den Rändern keine schmalen Streifen bleiben – die Stückzahlen rechnen mit.</p>
              </>}
              summary={[
                { label: 'Ganze / zugeschnitten', value: <span data-count>{r.full} <small>/ {r.cut}</small></span> },
                { label: `${plural} inkl. ${fmt(s.wastePercent, 1)} % Reserve`, value: <span data-need>{need}</span> },
                ...(supports ? [{ label: 'Auflagepunkte (Stelzlager)', value: <span data-supports>{supports.length}</span> }] : [{ label: 'Verlegefläche', value: fmtArea(r.netArea, lu) }]),
              ]}>
              <PlanSvg plan={s.plan} geo={geo.value} result={r} supports={supports} flat={jointed} />
            </PlanFrame>
            {s.covering === 'platten' && (
              <>
                <div className="form-grid no-print">
                  <NumField label="Gefälle" unit="%" value={s.slopePercent} onChange={(v) => patch({ slopePercent: v })} help="vom Haus weg; Vorgabe laut Planung" />
                  <NumField label="Reserve Stelzlager" unit="%" value={s.supportReserve} onChange={(v) => patch({ supportReserve: v })} />
                  <label className="check"><input type="checkbox" checked={s.centerSupport} onChange={(e) => patch({ centerSupport: e.target.checked })} /> zusätzliches Lager in Plattenmitte</label>
                </div>
                <Notice>
                  Punkte = Auflagepunkte: jede Plattenecke und jedes Ende eines Zuschnitts am Rand. Bei {fmt(s.slopePercent, 1)} % Gefälle über {fmtLength(slopeRun, lu)} ergibt sich ein Höhenunterschied von <strong>{fmtLength((slopeRun * s.slopePercent) / 100, lu)}</strong> – der Verstellbereich der Stelzlager muss das abdecken.
                  Ob ein Lager in Plattenmitte nötig ist, gibt der Plattenhersteller nach Format und Dicke vor. Tragfähigkeit des Untergrunds und der Lager sind nicht geprüft.
                </Notice>
              </>
            )}
            {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <p className="no-print"><button className="btn" onClick={() => window.print()}><Printer size={16} /> Plan drucken / PDF</button></p>
            <Steps steps={[`Bodenfläche = ${fmt((geoRaw.value?.area ?? 0) / 1e6, 3)} m², nach Abzug der Randfuge ${fmt(r.netArea / 1e6, 3)} m²`, ...r.steps.slice(1)]} formula={['Verlegefläche = Räume vereinigt − Aussparungen − Randfuge', 'Rastermaß = Format + Fugenbreite', 'Bedarf = aufrunden((ganze + zugeschnittene) · (1 + Reserve))']} />
          </>
        )}
      </Card>

      {r && (
        <ShopCard title={title} source={s.covering === 'platten' ? 'Terrasse' : s.covering === 'fliesen' ? 'Fliesen' : 'Boden'} items={shop.value ?? null} error={shop.error}>
          <StepHead n="03" title="Materialbedarf mitnehmen" text="Stückzahlen prüfen, Zubehör ergänzen und die Liste kopieren, teilen oder auf den Einkaufszettel legen." />
          {s.covering === 'fliesen' && (
            <div className="form-grid no-print">
              <NumField label="Stück je Paket" value={s.tileShop.perPack} onChange={(v) => patch({ tileShop: { ...s.tileShop, perPack: v } })} help="0 = Einzelstücke" />
              <NumField label="Kleberverbrauch" unit="kg/m²" value={s.tileShop.adhesivePerM2} onChange={(v) => patch({ tileShop: { ...s.tileShop, adhesivePerM2: v } })} help="laut Datenblatt" />
              <NumField label="Fugentiefe" length value={s.tileShop.jointDepth} onChange={(v) => patch({ tileShop: { ...s.tileShop, jointDepth: v } })} help="etwa Fliesendicke" />
              <NumField label="Dichte Fugenmörtel" unit="kg/dm³" value={s.tileShop.groutDensity} onChange={(v) => patch({ tileShop: { ...s.tileShop, groutDensity: v } })} help="laut Datenblatt" />
              <NumField label="Türbreiten zusammen" length value={s.tileShop.doorWidth} onChange={(v) => patch({ tileShop: { ...s.tileShop, doorWidth: v } })} />
              <NumField label="Länge Sockelfliese" length value={s.tileShop.skirtingTileLength} onChange={(v) => patch({ tileShop: { ...s.tileShop, skirtingTileLength: v } })} help="0 = kein Sockel" />
            </div>
          )}
          {(s.covering === 'parkett' || s.covering === 'dielen') && (
            <div className="form-grid no-print">
              <NumField label="Stück je Paket" value={s.floorShop.perPack} onChange={(v) => patch({ floorShop: { ...s.floorShop, perPack: v } })} help="0 = Einzelstücke" />
              <NumField label="Türbreiten zusammen" length value={s.floorShop.doorWidth} onChange={(v) => patch({ floorShop: { ...s.floorShop, doorWidth: v } })} help="dort keine Sockelleiste" />
              <NumField label="Länge Sockelleiste" length value={s.floorShop.skirtingLength} onChange={(v) => patch({ floorShop: { ...s.floorShop, skirtingLength: v } })} />
              <label className="check"><input type="checkbox" checked={s.floorShop.underlay} onChange={(e) => patch({ floorShop: { ...s.floorShop, underlay: e.target.checked } })} /> schwimmend verlegt (Dämmunterlage)</label>
            </div>
          )}
          <p className="muted small no-print">Sockel und Randfugen rechnen mit dem Umfang der Bodenfläche einschließlich der Ränder von Aussparungen und Durchgängen – bei Bedarf über „Türbreiten zusammen“ korrigieren.</p>
        </ShopCard>
      )}
      {r && <SaveBar moduleId={PLANNER_MODULE} defaultTitle={title} input={s} />}
    </>
  );
}
