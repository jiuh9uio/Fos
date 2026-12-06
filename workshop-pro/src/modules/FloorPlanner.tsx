import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { calibrate, cleanUnderlay, startUnderlay, underlayHeight, type Underlay } from '../calc/underlay';
import { addPhoto, listPhotos, removePhotosOf } from '../store/files';
import { Crosshair, Image as ImageIcon, Plus, Printer, Trash2 } from 'lucide-react';
import { isFree, planGeometry, PLAN_TEMPLATES, rectBounds, rectPts, supportPoints, type FloorPlan, type PlanGeometry, type PlanRect } from '../calc/floorplan';
import type { Pt } from '../calc/flooring';
import { planShape } from '../ui/Plan3D';
import { orientWalls, Room3D, type RoomWallCover } from '../ui/Room3D';
import { mergeWallLayouts, openingLabel, wallLayout, wallShopping, type OpeningKind, type WallLayoutResult, type WallOpening } from '../calc/wallLayout';
import { wallPieceFill, type WallState } from './WallPlanner';
import { layPattern, PATTERNS, type PatternId, type PatternResult } from '../calc/parquet';
import { FLOOR_SHOP_DEFAULTS, floorShopping, slabShopping, TILE_SHOP_DEFAULTS, tileShopping, type FloorShopOptions, type ShopItem, type TileShopOptions } from '../calc/shopping';
import { fmt, uid } from '../core/num';
import { fmtArea, fmtLength } from '../core/units';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, SaveBar, SelectField, Steps } from '../ui/components';
import { attempt, PlanFrame, ShopCard, Slider, TileQuickCalcLink } from './FloorShared';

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
  /** Lage des Plan-Fotos (das Bild selbst liegt im Foto-Speicher unter PHOTO_OWNER) */
  under?: Underlay;
  /** 3D-Raum: Wände mit dem Belag aus dem Wand-Planer zeigen; Nummer der Wand, die Türen und Fenster trägt (−1 = keine) */
  wallsOn?: boolean; doorWall?: number;
  /** Türen und Fenster je Wand (Schlüssel = Wandnummer ab 0, Maße wie im Wand-Planer: von links und vom Boden) */
  wallOpenings?: Record<string, WallOpening[]>;
}
const OPENING_KINDS: OpeningKind[] = ['tuer', 'fenster', 'sonstiges'];
function cleanWallOpenings(raw: unknown): Record<string, WallOpening[]> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, WallOpening[]> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(k) || !Array.isArray(v)) continue;
    out[k] = v.filter((o): o is WallOpening => !!o && typeof o === 'object' && OPENING_KINDS.includes((o as WallOpening).kind) && [(o as WallOpening).x, (o as WallOpening).y, (o as WallOpening).w, (o as WallOpening).h].every((n) => typeof n === 'number' && Number.isFinite(n))).map((o, i) => ({ ...o, id: typeof o.id === 'string' ? o.id : `o${i}` }));
  }
  return out;
}
/** Beispielmaße beim Hinzufügen – sofort durch das eigene Aufmaß ersetzen */
const NEW_HOLE: Record<'tuer' | 'fenster', { y: number; w: number; h: number }> = { tuer: { y: 0, w: 885, h: 2010 }, fenster: { y: 900, w: 1000, h: 1200 } };
export const PHOTO_OWNER = 'boden-plan-foto';
const DEFAULTS: PlannerState = {
  plan: PLAN_TEMPLATES[1].plan, gap: 5, covering: 'fliesen', pattern: 'parallel', length: 600, width: 600, joint: 3,
  direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10,
  floorShop: FLOOR_SHOP_DEFAULTS, tileShop: TILE_SHOP_DEFAULTS, slopePercent: 2, centerSupport: false, supportReserve: 5,
};
const DUMMY_ROOM = { length: 1, width: 1, cutLength: 0, cutWidth: 0 };
const clonePlan = (p: FloorPlan): FloorPlan => ({ rooms: p.rooms.map((r) => ({ ...r, id: uid('r'), pts: r.pts?.map((q) => ({ ...q })) })), cutouts: p.cutouts.map((r) => ({ ...r, id: uid('c'), pts: r.pts?.map((q) => ({ ...q })) })) });
const ptsStr = (p: Pt[]) => p.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ');

type Kind = 'rooms' | 'cutouts';
export interface PlanEdit {
  /** ganze Fläche verschieben (dx, dy gegenüber dem Beginn der Geste) */
  onShift: (kind: Kind, id: string, origin: PlanRect, dx: number, dy: number) => void;
  /** einzelnen Eckpunkt einer freien Form setzen */
  onVertex: (kind: Kind, id: string, index: number, x: number, y: number) => void;
}

/** Zeichnung des Grundrisses mit Belag. Im Bearbeitungsmodus lassen sich Flächen und Eckpunkte mit dem Finger verschieben. */
export interface PlanPhoto { href: string; u: Underlay; tool: 'messen' | 'schieben' | null; marks: Pt[]; onPick: (p: Pt) => void; onMove: (x: number, y: number) => void }
export function PlanSvg({ plan, geo, result, supports, flat, edit, photo }: { plan: FloorPlan; geo: PlanGeometry; result?: PatternResult | null; supports?: Pt[]; flat?: boolean; edit?: PlanEdit; photo?: PlanPhoto }) {
  const { bbox } = geo;
  const photoDrag = useRef<{ sx: number; sy: number; ux: number; uy: number; k: number } | null>(null);
  const clipId = useId().replace(/:/g, '');
  const W = bbox.x1 - bbox.x0, H = bbox.y1 - bbox.y0, big = Math.max(W, H);
  const m = big * 0.11, fs = big * 0.03, sw = big / 260;
  const drag = useRef<{ kind: Kind; origin: PlanRect; vertex: number | null; sx: number; sy: number; k: number } | null>(null);
  const start = (kind: Kind, r: PlanRect, vertex: number | null) => (e: React.PointerEvent<SVGElement>) => {
    if (!edit) return;
    const ctm = (e.currentTarget as SVGGraphicsElement).ownerSVGElement?.getScreenCTM();
    if (!ctm || !ctm.a) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind, origin: { ...r, pts: r.pts?.map((q) => ({ ...q })) }, vertex, sx: e.clientX, sy: e.clientY, k: 1 / ctm.a };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !edit) return;
    const snap = (v: number) => Math.round(v / 50) * 50;
    const dx = (e.clientX - d.sx) * d.k, dy = (e.clientY - d.sy) * d.k;
    if (d.vertex === null) edit.onShift(d.kind, d.origin.id, d.origin, snap(dx), snap(dy));
    else {
      const p = d.origin.pts![d.vertex];
      edit.onVertex(d.kind, d.origin.id, d.vertex, snap(p.x + dx), snap(p.y + dy));
    }
  };
  const end = () => { drag.current = null; };
  const dx = bbox.x0 - m * 0.55, dy = bbox.y0 - m * 0.55, t = fs * 0.45;
  const label = (r: PlanRect, cls: string) => {
    const b = rectBounds(r), w = b.x1 - b.x0, h = b.y1 - b.y0;
    return w > fs * 5 && h > fs * 2.6 ? (
      <g key={`l${r.id}`} className={cls} pointerEvents="none">
        <text x={b.x0 + w / 2} y={b.y0 + h / 2 - fs * 0.15} fontSize={fs} textAnchor="middle" fontWeight="700">{r.name}</text>
        <text x={b.x0 + w / 2} y={b.y0 + h / 2 + fs * 0.95} fontSize={fs * 0.78} textAnchor="middle">{fmt(w / 1000, 2)} × {fmt(h / 1000, 2)} m</text>
      </g>
    ) : null;
  };
  const handles = (kind: Kind, r: PlanRect) => (isFree(r) && edit ? r.pts!.map((q, i) => <circle key={`${r.id}-${i}`} data-vertex={`${r.id}-${i}`} cx={q.x} cy={q.y} r={big / 55} className="plan-vertex" strokeWidth={sw} onPointerDown={start(kind, r, i)} />) : null);
  const bar = big > 6000 ? 2000 : big > 2500 ? 1000 : 250;
  // Sichtfenster: Grundriss, mit Foto auch das ganze Foto
  const ph = photo ? { x: photo.u.x, y: photo.u.y, w: photo.u.w, h: underlayHeight(photo.u) } : null;
  const vx0 = Math.min(bbox.x0 - m, ph ? ph.x - m * 0.3 : Infinity), vy0 = Math.min(bbox.y0 - m, ph ? ph.y - m * 0.3 : Infinity);
  const vx1 = Math.max(bbox.x0 - m + W + m * 1.4, ph ? ph.x + ph.w + m * 0.3 : -Infinity), vy1 = Math.max(bbox.y0 - m + H + m * 1.75, ph ? ph.y + ph.h + m * 0.3 : -Infinity);
  const toPlan = (e: React.PointerEvent<SVGElement>): { p: Pt; k: number } | null => {
    const ctm = ((e.currentTarget as SVGGraphicsElement).ownerSVGElement ?? (e.currentTarget as unknown as SVGSVGElement)).getScreenCTM?.();
    return ctm && ctm.a ? { p: { x: (e.clientX - ctm.e) / ctm.a, y: (e.clientY - ctm.f) / ctm.d }, k: 1 / ctm.a } : null;
  };
  const photoDown = (e: React.PointerEvent<SVGElement>) => {
    const q = toPlan(e);
    if (!q || !photo) return;
    if (photo.tool === 'messen') photo.onPick({ x: Math.round(q.p.x), y: Math.round(q.p.y) });
    else if (photo.tool === 'schieben') { e.currentTarget.setPointerCapture(e.pointerId); photoDrag.current = { sx: e.clientX, sy: e.clientY, ux: photo.u.x, uy: photo.u.y, k: q.k }; }
  };
  const photoMove = (e: React.PointerEvent) => { const d = photoDrag.current; if (d && photo) photo.onMove(Math.round(d.ux + (e.clientX - d.sx) * d.k), Math.round(d.uy + (e.clientY - d.sy) * d.k)); };
  return (
    <svg className={`sheet-svg tile-svg ${edit ? 'plan-edit' : ''}`} viewBox={`${vx0} ${vy0} ${vx1 - vx0} ${vy1 - vy0}`} role="img" aria-label={`Grundriss mit ${plan.rooms.length} Raumflächen und ${plan.cutouts.length} Aussparungen`} onPointerMove={(e) => { move(e); photoMove(e); }} onPointerUp={() => { end(); photoDrag.current = null; }} onPointerCancel={() => { end(); photoDrag.current = null; }}>
      {result && <defs><clipPath id={clipId}>{geo.parts.map((p, i) => <polygon key={i} points={ptsStr(p)} />)}</clipPath></defs>}
      {!result && geo.rawParts.map((p, i) => <polygon key={i} points={ptsStr(p)} className="plan-area" />)}
      {result && (
        <g clipPath={`url(#${clipId})`}>
          {result.pieces.map((p, i) => <polygon key={i} data-piece={p.kind} data-full={p.full ? '1' : '0'} points={ptsStr(p.outline)} className={`plan-piece ${p.full ? `full tone-${flat ? 0 : p.tone}` : 'cutp'}`} strokeWidth={big / 430} />)}
        </g>
      )}
      {photo && ph && <image data-plan-photo href={photo.href} x={ph.x} y={ph.y} width={ph.w} height={ph.h} preserveAspectRatio="none" opacity={photo.u.opacity} pointerEvents="none" />}
      {edit && plan.rooms.map((r) => <polygon key={r.id} data-room={r.id} points={ptsStr(rectPts(r))} className="plan-handle" strokeWidth={sw * 0.8} onPointerDown={start('rooms', r, null)} />)}
      {plan.cutouts.map((r) => <polygon key={r.id} data-cutout={r.id} points={ptsStr(rectPts(r))} className={`plan-cutout ${edit ? 'plan-handle' : ''}`} strokeWidth={sw * 0.8} strokeDasharray={`${sw * 4} ${sw * 3}`} onPointerDown={start('cutouts', r, null)} />)}
      {geo.outline.map((sg, i) => <line key={`o${i}`} x1={sg.x1} y1={sg.y1} x2={sg.x2} y2={sg.y2} className="tile-outline" strokeWidth={sw * 2} strokeLinecap="round" />)}
      {supports?.map((p, i) => <circle key={`s${i}`} data-support cx={p.x} cy={p.y} r={big / 190} className="plan-support" />)}
      {plan.rooms.filter((r) => !/durchgang/i.test(r.name)).map((r) => label(r, 'plan-label'))}
      {plan.cutouts.map((r) => label(r, 'plan-label cut'))}
      {plan.rooms.map((r) => handles('rooms', r))}
      {plan.cutouts.map((r) => handles('cutouts', r))}
      <g className="tile-dim" strokeWidth={sw * 0.5}>
        <line x1={bbox.x0} y1={dy} x2={bbox.x1} y2={dy} /><line x1={bbox.x0} y1={dy - t} x2={bbox.x0} y2={dy + t} /><line x1={bbox.x1} y1={dy - t} x2={bbox.x1} y2={dy + t} />
        <text x={(bbox.x0 + bbox.x1) / 2} y={dy - fs * 0.6} fontSize={fs} textAnchor="middle">{fmt(W / 1000, 2)} m</text>
        <line x1={dx} y1={bbox.y0} x2={dx} y2={bbox.y1} /><line x1={dx - t} y1={bbox.y0} x2={dx + t} y2={bbox.y0} /><line x1={dx - t} y1={bbox.y1} x2={dx + t} y2={bbox.y1} />
        <text x={dx - fs * 0.6} y={(bbox.y0 + bbox.y1) / 2} fontSize={fs} textAnchor="middle" transform={`rotate(-90 ${dx - fs * 0.6} ${(bbox.y0 + bbox.y1) / 2})`}>{fmt(H / 1000, 2)} m</text>
        <line x1={bbox.x0} y1={bbox.y1 + m * 0.4} x2={bbox.x0 + bar} y2={bbox.y1 + m * 0.4} strokeWidth={sw * 1.6} className="plan-scale" />
        <text x={bbox.x0 + bar + fs * 0.5} y={bbox.y1 + m * 0.4} fontSize={fs * 0.8} dominantBaseline="central">{fmt(bar / 1000, 2)} m</text>
      </g>
      {photo?.tool && <rect data-photo-tool={photo.tool} x={vx0} y={vy0} width={vx1 - vx0} height={vy1 - vy0} fill="transparent" style={{ cursor: photo.tool === 'messen' ? 'crosshair' : 'move', touchAction: 'none' }} onPointerDown={photoDown} />}
      {photo?.marks.map((q, i) => <g key={`mk${i}`} pointerEvents="none"><circle cx={q.x} cy={q.y} r={big / 60} className="plan-mark" strokeWidth={sw * 1.5} /><text x={q.x + big / 45} y={q.y - big / 60} fontSize={fs} fontWeight="700" className="plan-mark-t">{i + 1}</text></g>)}
      {photo && photo.marks.length === 2 && <line x1={photo.marks[0].x} y1={photo.marks[0].y} x2={photo.marks[1].x} y2={photo.marks[1].y} className="plan-mark-l" strokeWidth={sw * 1.5} pointerEvents="none" />}
    </svg>
  );
}

function RectRows({ list, kind, set, remove }: { list: PlanRect[]; kind: string; set: (id: string, p: Partial<PlanRect>) => void; remove: (id: string) => void }) {
  const toFree = (r: PlanRect) => set(r.id, { pts: rectPts(r).map((q) => ({ ...q })) });
  const toRect = (r: PlanRect) => { const b = rectBounds(r); set(r.id, { pts: undefined, x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }); };
  /** Neuer Eckpunkt in der Mitte der längsten Kante */
  const addCorner = (r: PlanRect) => {
    const p = r.pts!;
    let best = 0, len = -1;
    p.forEach((q, i) => { const n = p[(i + 1) % p.length]; const l = Math.hypot(n.x - q.x, n.y - q.y); if (l > len) { len = l; best = i; } });
    const q = p[best], n = p[(best + 1) % p.length];
    set(r.id, { pts: [...p.slice(0, best + 1), { x: Math.round((q.x + n.x) / 2), y: Math.round((q.y + n.y) / 2) }, ...p.slice(best + 1)] });
  };
  return (
    <div className="rect-list">
      {list.map((r) => (
        <div key={r.id} className="subform op-row" data-rect={r.id}>
          <div className="form-grid">
            <label className="field"><span className="field-label">{kind}</span><input type="text" value={r.name} aria-label={`Bezeichnung ${kind}`} onChange={(e) => set(r.id, { name: e.target.value })} /></label>
            {!isFree(r) && <>
              <NumField label="Länge" length value={r.w} onChange={(v) => set(r.id, { w: v })} />
              <NumField label="Breite" length value={r.h} onChange={(v) => set(r.id, { h: v })} />
            </>}
          </div>
          {!isFree(r) && (
            <details className="advanced">
              <summary>Lage genau eintragen (sonst einfach in der Zeichnung verschieben)</summary>
              <div className="form-grid">
                <NumField label="Position X" length value={r.x} onChange={(v) => set(r.id, { x: v })} />
                <NumField label="Position Y" length value={r.y} onChange={(v) => set(r.id, { y: v })} />
              </div>
            </details>
          )}
          {isFree(r) && (
            <details className="advanced" open>
              <summary>Eckpunkte ({r.pts!.length}) – in der Zeichnung verschiebbar</summary>
              <div className="pts-grid">
                {r.pts!.map((q, i) => (
                  <span key={i} className="door-row">
                    <NumField label={`Ecke ${i + 1}: X`} length value={q.x} onChange={(v) => set(r.id, { pts: r.pts!.map((o, k) => (k === i ? { ...o, x: v } : o)) })} />
                    <NumField label="Y" length value={q.y} onChange={(v) => set(r.id, { pts: r.pts!.map((o, k) => (k === i ? { ...o, y: v } : o)) })} />
                    <button className="btn icon ghost" aria-label={`Ecke ${i + 1} entfernen`} disabled={r.pts!.length <= 3} onClick={() => set(r.id, { pts: r.pts!.filter((_, k) => k !== i) })}><Trash2 size={16} /></button>
                  </span>
                ))}
              </div>
            </details>
          )}
          <div className="variants">
            {isFree(r) ? <>
              <button className="btn small" onClick={() => addCorner(r)}><Plus size={14} /> Ecke</button>
              <button className="btn small" onClick={() => toRect(r)}>Wieder Rechteck</button>
            </> : <button className="btn small" onClick={() => toFree(r)}>Schräge Wände (freie Form)</button>}
            <button className="btn small danger" onClick={() => remove(r.id)}><Trash2 size={14} /> Entfernen</button>
          </div>
        </div>
      ))}
    </div>
  );
}

const StepHead = ({ n, title, text }: { n: string; title: string; text: string }) => (
  <div className="step-head"><span>{n}</span><div><h2>{title}</h2><p className="muted">{text}</p></div></div>
);

/** Farben der Belagstücke in 3D (Stücke im Wechsel, Zuschnitte etwas dunkler) */
const PIECE_TONES: Record<Covering, [string, string, string]> = {
  fliesen: ['#dcd8d0', '#d2cdc4', '#c3bdb2'], parkett: ['#c8955c', '#d4a46c', '#a97a45'], dielen: ['#c9a06a', '#d6b07c', '#ad8550'], platten: ['#bdb8af', '#c9c4bb', '#a9a49b'],
};

export function FloorPlanner({ initialPattern, wall }: { initialPattern?: string | null; /** Einstellungen aus „Wand: Fliesen & Paneele“ für die Wände im 3D-Raum */ wall?: WallState }) {
  const { lengthUnit: lu } = useSettings();
  const { state: s, setState, patch } = useModuleState<PlannerState>(PLANNER_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<PlannerState>;
    const plan = r.plan && Array.isArray(r.plan.rooms) && Array.isArray(r.plan.cutouts) ? r.plan : d.plan;
    return { ...d, ...r, under: cleanUnderlay(r.under), wallOpenings: cleanWallOpenings(r.wallOpenings), plan, floorShop: { ...d.floorShop, ...(r.floorShop ?? {}) }, tileShop: { ...d.tileShop, ...(r.tileShop ?? {}) } };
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
  const edit: PlanEdit = {
    onShift: (kind, id, o, dx, dy) => setRect(kind)(id, o.pts ? { pts: o.pts.map((q) => ({ x: q.x + dx, y: q.y + dy })) } : { x: o.x + dx, y: o.y + dy }),
    onVertex: (kind, id, index, x, y) => setState((st) => ({ ...st, plan: { ...st.plan, [kind]: st.plan[kind].map((r) => (r.id === id && r.pts ? { ...r, pts: r.pts.map((q, k) => (k === index ? { x, y } : q)) } : r)) } })),
  };
  const addRect = (kind: 'rooms' | 'cutouts', name: string, w: number, h: number) => setState((st) => {
    const bounds = st.plan.rooms.map(rectBounds);
    const right = Math.max(0, ...bounds.map((b) => b.x1));
    const first = bounds[0];
    const r: PlanRect = kind === 'rooms' ? { id: uid('r'), name, x: right, y: first?.y0 ?? 0, w, h } : { id: uid('c'), name, x: first?.x0 ?? 0, y: first?.y0 ?? 0, w, h };
    return { ...st, plan: { ...st.plan, [kind]: [...st.plan[kind], r] } };
  });

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [show3, setShow3] = useState(false); // 3D-Raum erst rechnen, wenn er aufgeklappt ist
  const goStep = (n: 1 | 2 | 3) => { setStep(n); window.scrollTo?.(0, 0); };
  const geoRaw = useMemo(() => attempt(() => planGeometry(s.plan, 0)), [s.plan]);
  // Plan-Foto als Zeichenvorlage
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [tool, setTool] = useState<'messen' | 'schieben' | null>(null);
  const [marks, setMarks] = useState<Pt[]>([]);
  const [realLen, setRealLen] = useState(0);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let url: string | null = null, off = false;
    listPhotos(PHOTO_OWNER).then((l) => { if (off || !l[0]) return; url = URL.createObjectURL(l[0].blob); setPhotoUrl(url); }).catch(() => { /* kein Foto-Speicher: dann ohne Vorlage */ });
    return () => { off = true; if (url) URL.revokeObjectURL(url); };
  }, []);
  const choosePhoto = async (file: File) => {
    setPhotoMsg(null);
    try {
      await removePhotosOf(PHOTO_OWNER);
      const saved = await addPhoto(PHOTO_OWNER, file);
      const url = URL.createObjectURL(saved.blob);
      const ratio = await new Promise<number>((res) => { const im = new Image(); im.onload = () => res(im.naturalHeight / im.naturalWidth); im.onerror = () => res(0.75); im.src = url; });
      setPhotoUrl(url); setMarks([]); setTool('messen');
      patch({ under: startUnderlay(geoRaw.value?.bbox ?? { x0: 0, y0: 0, x1: 4000, y1: 3000 }, ratio) });
    } catch (e) { setPhotoMsg(`Das Foto konnte nicht übernommen werden: ${(e as Error).message}`); }
  };
  const dropPhoto = async () => { await removePhotosOf(PHOTO_OWNER).catch(() => undefined); setPhotoUrl(null); setTool(null); setMarks([]); patch({ under: undefined }); };
  const applyScale = () => {
    if (!s.under || marks.length < 2) return;
    try { patch({ under: calibrate(s.under, marks[0], marks[1], realLen) }); setMarks([]); setTool('schieben'); setPhotoMsg('Maßstab übernommen. Jetzt das Foto zurechtrücken und die Räume darüberlegen.'); } catch (e) { setPhotoMsg((e as Error).message); }
  };
  const photo: PlanPhoto | undefined = photoUrl && s.under ? { href: photoUrl, u: s.under, tool, marks, onPick: (q) => setMarks((m) => (m.length >= 2 ? [q] : [...m, q])), onMove: (x, y) => patch({ under: { ...s.under!, x, y } }) } : undefined;
  const geo = useMemo(() => attempt(() => planGeometry(s.plan, s.gap)), [s.plan, s.gap]);
  const jointed = s.covering === 'fliesen' || s.covering === 'platten';
  const lay = useMemo(() => (geo.value ? attempt(() => layPattern({ pattern: s.pattern, room: DUMMY_ROOM, gap: 0, ...(geo.value!.mode === 'box' ? { boxes: geo.value!.boxes } : { parts: geo.value!.parts }), plankLength: s.length + (jointed ? s.joint : 0), plankWidth: s.width + (jointed ? s.joint : 0), direction: s.direction, diagonal: s.diagonal, offsetX: s.offsetX, offsetY: s.offsetY, wastePercent: s.wastePercent })) : { value: undefined, error: undefined }), [geo.value, s.pattern, s.length, s.width, s.joint, jointed, s.direction, s.diagonal, s.offsetX, s.offsetY, s.wastePercent]);
  const r = lay.value;
  // Ganzer Raum in 3D: Grundriss als Körper, Wände auf Wunsch mit dem Belag aus dem Wand-Planer
  const shape3 = useMemo(() => planShape(s.plan, wall?.height && wall.height > 0 ? wall.height : 2500), [s.plan, wall?.height]);
  const walls3 = useMemo(() => (shape3 ? orientWalls(shape3) : []), [shape3]);
  const wallsOn = !!wall && s.wallsOn !== false && s.covering !== 'platten';
  const doorWall = typeof s.doorWall === 'number' && s.doorWall < walls3.length ? s.doorWall : -1;
  // Öffnungen je Wand; ältere Stände kannten nur „die eine Wand mit den Öffnungen aus dem Wand-Planer“
  const holes3 = useMemo<WallOpening[][]>(() => walls3.map((w, i) => (s.wallOpenings ? s.wallOpenings[i] ?? [] : i === doorWall && wall ? wall.openings.filter((o) => o.x + o.w <= w.length) : [])), [walls3, s.wallOpenings, doorWall, wall]);
  const lays3 = useMemo<{ lay?: WallLayoutResult; error?: string }[]>(() => {
    if (!wall || !wallsOn || !(show3 || step === 3)) return [];
    return walls3.map((w, i) => { const a = attempt(() => wallLayout({ ...wall, width: w.length, height: shape3!.height, openings: holes3[i] })); return { lay: a.value, error: a.error }; });
  }, [wall, wallsOn, walls3, holes3, shape3, show3, step]);
  const covers3 = useMemo<(RoomWallCover | undefined)[]>(() => lays3.map(({ lay }, i) => (lay && wall
    ? { pieces: lay.plan.pieces.flatMap((p) => p.polys.map((poly) => ({ pts: poly, fill: wallPieceFill(wall, p) }))), holes: holes3[i].map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h, kind: o.kind })) }
    : undefined)), [lays3, holes3, wall]);
  // Material für alle Wände: je Wand gelegt und zusammengezählt; gemeinsame Raumecken zählen als eine Fuge
  const wallsShop = useMemo(() => {
    const ok = lays3.flatMap((l) => (l.lay ? [l.lay] : []));
    if (!wall || !ok.length || !shape3) return null;
    const near = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y) < 0.5;
    const corners = walls3.reduce((n, w, i) => n + (lays3[i]?.lay && walls3.some((v, j) => j !== i && lays3[j]?.lay && near(w.b, v.a)) ? 1 : 0), 0);
    const total = attempt(() => mergeWallLayouts(ok, corners, shape3.height));
    const items = total.value ? attempt(() => wallShopping(total.value!, wall, wall.material, wall.tileShop, wall.perPack)) : { value: undefined, error: total.error };
    return { total: total.value, items: items.value ?? null, error: items.error };
  }, [lays3, walls3, wall, shape3]);
  const setHoles = (i: number, list: WallOpening[]) => patch({ wallOpenings: { ...Object.fromEntries(holes3.map((h, k) => [String(k), h])), [String(i)]: list } });
  const addHole = (i: number, kind: 'tuer' | 'fenster') => { const n = NEW_HOLE[kind]; setHoles(i, [...holes3[i], { id: uid('o'), kind, x: Math.max(0, Math.round((walls3[i].length - n.w) / 2)), ...n }]); };
  const floor3 = useMemo(() => (r ? r.pieces.flatMap((p) => p.polys.map((poly) => ({ pts: poly, fill: PIECE_TONES[s.covering][p.full ? p.tone : 2] }))) : []), [r, s.covering]);
  const supports = useMemo(() => (r && geo.value && s.covering === 'platten' ? supportPoints(r.pieces, geo.value.parts, s.centerSupport, geo.value.outline.flatMap((o) => [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }]), s.gap * 1.5 + 1) : undefined), [r, geo.value, s.covering, s.centerSupport]);
  const need = r ? r.kinds.reduce((a, k) => a + k.need, 0) : 0;
  // Muster nebeneinander: jedes Muster mit denselben Maßen gelegt, Raster mittig (nur gerechnet, solange Schritt 2 offen ist)
  const compare = useMemo(() => {
    const g = geo.value;
    if (step !== 2 || !g) return [];
    const diags = s.covering === 'parkett' ? [s.diagonal] : [false, true];
    return PATTERN_CHOICE[s.covering].flatMap((pc) => diags.map((d) => {
      const res = attempt(() => layPattern({ pattern: pc.value, room: DUMMY_ROOM, gap: 0, ...(g.mode === 'box' ? { boxes: g.boxes } : { parts: g.parts }), plankLength: s.length + (jointed ? s.joint : 0), plankWidth: s.width + (jointed ? s.joint : 0), direction: s.direction, diagonal: d, offsetX: 0, offsetY: 0, wastePercent: s.wastePercent })).value;
      return res ? [{ pattern: pc.value, diagonal: d, label: pc.label.replace(/ \(.*\)$/, '') + (d && diags.length > 1 ? ', diagonal' : ''), result: res, need: res.kinds.reduce((a, x) => a + x.need, 0) }] : [];
    })).flat();
  }, [step, geo.value, s.covering, s.length, s.width, s.joint, jointed, s.direction, s.diagonal, s.wastePercent]);
  const leastNeed = compare.length > 1 && new Set(compare.map((c) => c.need)).size > 1 ? Math.min(...compare.map((c) => c.need)) : null;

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
      <ol className="wiz-bar no-print" data-floor-steps>
        {([[1, 'Raum'], [2, 'Muster'], [3, 'Material']] as const).map(([n, label]) => (
          <li key={n}><button type="button" className={step === n ? 'on' : n < step ? 'done' : ''} aria-current={step === n ? 'step' : undefined} data-floor-step={n} onClick={() => goStep(n)}><span>{n}</span>{label}</button></li>
        ))}
      </ol>
      <div className={step === 1 ? "area-on" : "area-off"} data-floor-pane="1">
      <Card className="step-card">
        <StepHead n="01" title="Grundriss anlegen" text="Trage ein, wie groß der Raum ist. In der Zeichnung kannst du ihn mit dem Finger verschieben." />
        <div className="variants no-print">
          <span className="muted small">Vorlage:</span>
          {PLAN_TEMPLATES.map((t) => <button key={t.key} className="btn small" onClick={() => patch({ plan: clonePlan(t.plan), offsetX: 0, offsetY: 0 })}>{t.name}</button>)}
        </div>
        <section className="photo-guide no-print" data-plan-photo-guide>
          <input ref={photoInput} type="file" accept="image/*" hidden data-plan-photo-input onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void choosePhoto(f); }} />
          {!photo ? (
            <p className="row-actions"><button type="button" className="btn" onClick={() => photoInput.current?.click()}><ImageIcon size={16} aria-hidden /> Foto vom Plan hinterlegen</button><span className="muted small">Hast du einen Grundriss auf Papier? Fotografieren, hier hinterlegen und die Räume einfach darüberzeichnen.</span></p>
          ) : (
            <>
              <h3 className="sub-h">Foto als Vorlage</h3>
              <ol className="photo-steps">
                <li className={tool === 'messen' ? 'on' : ''}>
                  <strong>Größe festlegen</strong>
                  <span className="muted small">Tippe im Bild zwei Punkte an, deren Abstand du kennst – zum Beispiel beide Enden einer Wand.</span>
                  <span className="row-actions">
                    <button type="button" className={`btn small ${tool === 'messen' ? 'active' : ''}`} data-photo-measure onClick={() => { setTool(tool === 'messen' ? null : 'messen'); setMarks([]); }}>Zwei Punkte antippen</button>
                    {tool === 'messen' && <span className="small" data-photo-marks>{marks.length} von 2 Punkten gesetzt</span>}
                  </span>
                  {tool === 'messen' && marks.length === 2 && <span className="row-actions"><NumField label="So lang ist die Strecke in echt" length value={realLen} onChange={setRealLen} /><button type="button" className="btn primary" data-photo-scale disabled={!(realLen > 0)} onClick={applyScale}>Übernehmen</button></span>}
                </li>
                <li className={tool === 'schieben' ? 'on' : ''}>
                  <strong>Foto zurechtrücken</strong>
                  <span className="row-actions">
                    <button type="button" className={`btn small ${tool === 'schieben' ? 'active' : ''}`} data-photo-move onClick={() => { setTool(tool === 'schieben' ? null : 'schieben'); setMarks([]); }}>Foto verschieben</button>
                    <Slider label="Deckkraft" unit="%" value={Math.round(s.under!.opacity * 100)} min={15} max={100} onChange={(v) => patch({ under: { ...s.under!, opacity: v / 100 } })} />
                  </span>
                </li>
                <li className={tool === null ? 'on' : ''}>
                  <strong>Räume darüberlegen</strong>
                  <span className="muted small">Räume in der Zeichnung an die richtige Stelle ziehen und unten Länge und Breite eintragen.</span>
                  {tool !== null && <span className="row-actions"><button type="button" className="btn small primary" data-photo-done onClick={() => { setTool(null); setMarks([]); }}>Fertig – Räume bearbeiten</button></span>}
                </li>
              </ol>
              <p className="row-actions"><button type="button" className="btn small" onClick={() => photoInput.current?.click()}>Anderes Foto</button><button type="button" className="btn small danger" data-photo-drop onClick={() => void dropPhoto()}>Foto entfernen</button></p>
            </>
          )}
          {photoMsg && <Notice>{photoMsg}</Notice>}
        </section>
        {geoRaw.error && <Errors errors={[geoRaw.error]} />}
        {geoRaw.value && (
          <div className="plan-frame no-print">
            <PlanSvg plan={s.plan} geo={geoRaw.value} edit={tool ? undefined : edit} photo={photo} />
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
          <RectRows list={s.plan.rooms} kind="Raum" set={setRect('rooms')} remove={removeRect('rooms')} />
          {s.plan.cutouts.length > 0 && <RectRows list={s.plan.cutouts} kind="Aussparung" set={setRect('cutouts')} remove={removeRect('cutouts')} />}
          <details className="advanced"><summary>Tipps: mehrere Räume, Türen, schräge Wände</summary><p className="muted small">Räume, die sich berühren oder überlappen, bilden eine gemeinsame Fläche. Für eine Türöffnung zwischen zwei Räumen einen „Durchgang“ in Wandstärke dazwischen setzen – dann läuft das Verlegeraster durch. Für schräge Wände eine Fläche auf „freie Form“ stellen und die Eckpunkte in der Zeichnung verschieben oder als Maße eintragen. Rundungen lassen sich mit mehreren Ecken annähern.</p></details>
        </div>
      </Card>

        <div className="wiz-nav no-print"><span /><button type="button" className="btn primary big" data-floor-next onClick={() => goStep(2)}>Weiter: Muster wählen</button></div>
      </div>
      <div className={step === 2 ? "area-on" : "area-off"} data-floor-pane="2">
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
        {compare.length > 1 && geo.value && (
          <section className="cmp no-print" data-pattern-compare>
            <h3 className="sub-h">Muster vergleichen – antippen zum Übernehmen</h3>
            <div className="cmp-grid">
              {compare.map((c) => {
                const on = c.pattern === s.pattern && c.diagonal === s.diagonal;
                return (
                  <button key={`${c.pattern}-${c.diagonal}`} type="button" className={`cmp-tile ${on ? 'on' : ''}`} aria-pressed={on} data-compare={`${c.pattern}${c.diagonal ? '-diagonal' : ''}`} onClick={() => patch({ pattern: c.pattern, diagonal: c.diagonal, offsetX: 0, offsetY: 0 })}>
                    <span className="cmp-pic"><PlanSvg plan={s.plan} geo={geo.value!} result={c.result} flat={jointed} /></span>
                    <strong>{c.label}</strong>
                    <span className="muted small"><b data-compare-need>{c.need}</b> {plural} · {c.result.cut} Zuschnitte</span>
                    {leastNeed !== null && c.need === leastNeed && <span className="badge good">am wenigsten Material</span>}
                  </button>
                );
              })}
            </div>
            <p className="muted small">Jedes Muster ist mit denselben Maßen und mittigem Raster gerechnet, Stückzahl inklusive {fmt(s.wastePercent, 1)} % Reserve.</p>
          </section>
        )}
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
            <details className="no-print fp-3d" data-floor3d onToggle={(e) => setShow3((e.currentTarget as HTMLDetailsElement).open)}>
              <summary><strong>Ganzer Raum in 3D</strong> <span className="muted small">– Boden und Wände, wie es fertig aussieht</span></summary>
              {wall && s.covering !== 'platten' && (
                <div className="r3-opts" data-room3d-opts>
                  <label className="check"><input type="checkbox" data-room3d-walls checked={wallsOn} onChange={(e) => patch({ wallsOn: e.target.checked })} /> Wände mit belegen</label>
                </div>
              )}
              {show3 && shape3 && <Room3D shape={shape3} covers={covers3} floorPieces={floor3} grout={wallsOn && wall?.material === 'fliesen' ? wall.groutColor : undefined} label="Ganzer Raum in 3D" />}
{wallsOn && <p className="muted small">Die Wände zeigen Muster, Format und Farbe aus „Wand: Fliesen &amp; Paneele“ (Raumhöhe {fmtLength(shape3?.height ?? 0, lu)}). Die Mengen für alle Wände stehen in Schritt 3.</p>}
              {wallsOn && show3 && (
                <div className="r3-holes" data-room3d-holes>
                  <h4>Türen und Fenster je Wand</h4>
                  <p className="muted small">Die Wandnummern stehen am Modell. Gemessen wird von der <strong>linken Wandecke</strong> (von innen gesehen) und vom <strong>Fußboden</strong>. Änderst du später den Grundriss, bitte die Öffnungen prüfen.</p>
                  {walls3.map((w, i) => (
                    <div key={i} className="r3-wallrow" data-room3d-wallrow={i}>
                      <div className="r3-wallhead">
                        <strong>Wand {i + 1}</strong> <span className="muted small">{fmtLength(w.length, lu)} lang</span>
                        <button type="button" className="btn small" data-room3d-add="tuer" onClick={() => addHole(i, 'tuer')}><Plus size={14} /> Tür</button>
                        <button type="button" className="btn small" data-room3d-add="fenster" onClick={() => addHole(i, 'fenster')}><Plus size={14} /> Fenster</button>
                      </div>
                      {holes3[i].map((o, k) => {
                        const upd = (p: Partial<WallOpening>) => setHoles(i, holes3[i].map((x) => (x.id === o.id ? { ...x, ...p } : x)));
                        return (
                          <div key={o.id} className="form-grid r3-hole-row">
                            <NumField label={`${openingLabel(o.kind)} ${k + 1}: Abstand von links`} length value={o.x} onChange={(v) => upd({ x: v })} />
                            <NumField label="Breite" length value={o.w} onChange={(v) => upd({ w: v })} />
                            <NumField label="Höhe" length value={o.h} onChange={(v) => upd({ h: v })} />
                            {o.kind !== 'tuer' && <NumField label="Unterkante über Boden" length value={o.y} onChange={(v) => upd({ y: v })} />}
                            <button type="button" className="btn ghost small" aria-label={`${openingLabel(o.kind)} ${k + 1} an Wand ${i + 1} entfernen`} onClick={() => setHoles(i, holes3[i].filter((x) => x.id !== o.id))}><Trash2 size={14} /> Entfernen</button>
                          </div>
                        );
                      })}
                      {lays3[i]?.error && <Errors errors={[`Wand ${i + 1}: ${lays3[i].error}`]} />}
                    </div>
                  ))}
                </div>
              )}
            </details>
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

        <div className="wiz-nav no-print"><button type="button" className="btn big" onClick={() => goStep(1)}>Zurück</button><button type="button" className="btn primary big" data-floor-next onClick={() => goStep(3)}>Weiter: Material</button></div>
      </div>
      <div className={step === 3 ? "area-on" : "area-off"} data-floor-pane="3">
      {r && (
        <ShopCard title={title} source={s.covering === 'platten' ? 'Terrasse' : s.covering === 'fliesen' ? 'Fliesen' : 'Boden'} items={shop.value ?? null} error={shop.error}>
          <StepHead n="03" title="Materialbedarf mitnehmen" text="Stückzahlen prüfen, Zubehör ergänzen und die Liste kopieren, teilen oder auf den Einkaufszettel legen." />
          {s.covering === 'fliesen' && (
            <details className="advanced no-print"><summary>Feinheiten einstellen (Paketgröße, Verbrauch, Sockel)</summary><div className="form-grid">
              <NumField label="Stück je Paket" value={s.tileShop.perPack} onChange={(v) => patch({ tileShop: { ...s.tileShop, perPack: v } })} help="0 = Einzelstücke" />
              <NumField label="Kleberverbrauch" unit="kg/m²" value={s.tileShop.adhesivePerM2} onChange={(v) => patch({ tileShop: { ...s.tileShop, adhesivePerM2: v } })} help="laut Datenblatt" />
              <NumField label="Zuschlag Kleber" unit="%" value={s.tileShop.adhesiveWastePercent} onChange={(v) => patch({ tileShop: { ...s.tileShop, adhesiveWastePercent: v } })} help="0 = Verbrauch laut Datenblatt" />
              <NumField label="Fugentiefe" length value={s.tileShop.jointDepth} onChange={(v) => patch({ tileShop: { ...s.tileShop, jointDepth: v } })} help="etwa Fliesendicke" />
              <NumField label="Dichte Fugenmörtel" unit="kg/dm³" value={s.tileShop.groutDensity} onChange={(v) => patch({ tileShop: { ...s.tileShop, groutDensity: v } })} help="laut Datenblatt" />
              <NumField label="Zuschlag Fugenmörtel" unit="%" value={s.tileShop.groutWastePercent} onChange={(v) => patch({ tileShop: { ...s.tileShop, groutWastePercent: v } })} help="0 = Verbrauch laut Datenblatt" />
              <NumField label="Türbreiten zusammen" length value={s.tileShop.doorWidth} onChange={(v) => patch({ tileShop: { ...s.tileShop, doorWidth: v } })} />
              <NumField label="Länge Sockelfliese" length value={s.tileShop.skirtingTileLength} onChange={(v) => patch({ tileShop: { ...s.tileShop, skirtingTileLength: v } })} help="0 = kein Sockel" />
            </div></details>
          )}
          {s.covering === 'fliesen' && <TileQuickCalcLink />}
          {(s.covering === 'parkett' || s.covering === 'dielen') && (
            <details className="advanced no-print"><summary>Feinheiten einstellen (Paketgröße, Verbrauch, Sockel)</summary><div className="form-grid">
              <NumField label="Stück je Paket" value={s.floorShop.perPack} onChange={(v) => patch({ floorShop: { ...s.floorShop, perPack: v } })} help="0 = Einzelstücke" />
              <NumField label="Türbreiten zusammen" length value={s.floorShop.doorWidth} onChange={(v) => patch({ floorShop: { ...s.floorShop, doorWidth: v } })} help="dort keine Sockelleiste" />
              <NumField label="Länge Sockelleiste" length value={s.floorShop.skirtingLength} onChange={(v) => patch({ floorShop: { ...s.floorShop, skirtingLength: v } })} />
              <label className="check"><input type="checkbox" checked={s.floorShop.underlay} onChange={(e) => patch({ floorShop: { ...s.floorShop, underlay: e.target.checked } })} /> schwimmend verlegt (Dämmunterlage)</label>
            </div></details>
          )}
          <p className="muted small no-print">Sockel und Randfugen rechnen mit dem Umfang der Bodenfläche einschließlich der Ränder von Aussparungen und Durchgängen – bei Bedarf über „Türbreiten zusammen“ korrigieren.</p>
        </ShopCard>
      )}
      {wallsOn && step === 3 && wallsShop && (
        <ShopCard title="Wände des Raums" source="boden-raumwaende" items={wallsShop.items} error={wallsShop.error}>
          <div data-room-walls-shop>
            <h3 className="start-h2">Wände des Raums</h3>
            <p className="muted small">Alle Wände des Grundrisses mit dem Belag aus „Wand: Fliesen &amp; Paneele“ – jede Wand für sich gelegt und zusammengezählt, Türen und Fenster abgezogen. Raumhöhe {fmtLength(shape3?.height ?? 0, lu)}.</p>
            <div className="table-wrap"><table className="list"><thead><tr><th>Wand</th><th>Länge</th><th>Belagsfläche</th><th>Stück inkl. Reserve</th></tr></thead><tbody>
              {walls3.map((w, i) => { const l = lays3[i]?.lay; return <tr key={i} data-room-wall-row={i}><td>Wand {i + 1}</td><td>{fmtLength(w.length, lu)}</td><td>{l ? fmtArea(l.netArea, lu) : '–'}</td><td>{l ? l.plan.kinds.reduce((a, k) => a + k.need, 0) : (lays3[i]?.error ?? '–')}</td></tr>; })}
              {wallsShop.total && <tr><td><strong>Zusammen</strong></td><td></td><td><strong>{fmtArea(wallsShop.total.netArea, lu)}</strong></td><td><strong data-room-walls-need>{wallsShop.total.plan.kinds.reduce((a, k) => a + k.need, 0)}</strong></td></tr>}
            </tbody></table></div>
            <p className="muted small">Paketgröße und Verbrauchswerte kommen aus dem Wand-Planer. Reststücke einer Wand werden nicht an einer anderen weiterverwendet – das ist eher zu viel als zu wenig.</p>
          </div>
        </ShopCard>
      )}
      {!r && <Notice kind="warn">Noch kein Ergebnis – bitte zuerst Raum und Muster eintragen.</Notice>}
      {r && <SaveBar moduleId={PLANNER_MODULE} defaultTitle={title} input={s} />}
        <div className="wiz-nav no-print"><button type="button" className="btn big" onClick={() => goStep(2)}>Zurück</button></div>
      </div>
    </>
  );
}
