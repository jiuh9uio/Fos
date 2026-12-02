/**
 * Unterkonstruktion & Wandverkleidung: Wände vermessen → Paneele → Latten → Befestigung → Ergebnis
 * (Zuschnittliste, Einkauf in Standardlängen, Dübel, Skizze, 3D-Skizze, Einkaufszettel).
 * Eine oder mehrere Wände; Paneele, Latten und Befestigung gelten für alle Wände gemeinsam.
 * Die Rechnung steckt vollständig in calc/battens.ts.
 */
import { useId, useMemo, useState } from 'react';
import { LineLaserBar } from '../ui/LineLaser';
import { MeasurePicker } from './MeasurePicker';
import { Link } from 'react-router-dom';
import { Copy, Minus, Plus, Ruler, ShoppingCart, Trash2 } from 'lucide-react';
import { BATTEN_MATERIALS, materialOf, type BattenMaterial } from '../calc/battens';
import { areaWeight, battenWeight, COVERINGS, fixingCheck } from '../calc/surfaceWeight';
import { GuidedMeasure } from './GuidedMeasure';
import { DOOR_PLAN, WALL_PLAN, WINDOW_PLAN } from '../calc/guidedMeasure';
import {
  anchorAdvice, cutList, cutListByWall, JOIN_LABEL, JOINS, layoutWalls, OPENING_LABEL, panelCountWalls, purchaseBattens, ROLE_LABEL, screwLength,
  validateWalls, wallName, withReserve,
  type BattenCommon, type BattenLayout, type Opening, type OpeningKind, type PanelDir, type Wall, type WallJoin,
} from '../calc/battens';
import type { ShopItem } from '../calc/shopping';
import { CalcError, fmt, isNum, uid } from '../core/num';
import { fmtLength } from '../core/units';
import { WALLS, type WallId } from '../data/fischerAnchors';
import { putOnShoppingList } from '../store/shopping';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Field, Notice, NumInput, PageHeader, SaveBar, Stat, Steps } from '../ui/components';
import { stepTitle } from '../ui/CalcPicker';
import { reward } from '../ui/reward';
import { Batten3D } from './Batten3D';
import './battens.css';

export const BATTEN_MODULE = 'unterkonstruktion';

/**
 * Entwurf, den z. B. der Projekt-Assistent vorab unter dem Modul `unterkonstruktion` ablegen kann.
 * Alle Felder sind optional; fehlende Werte nimmt die Seite aus ihren Standardwerten. Maße in mm,
 * x = Abstand der linken Öffnungskante vom linken Rand, y = Abstand der Unterkante vom Boden (Brüstungshöhe).
 * `width`, `height`, `openings` füllen Wand 1 (auch wenn schon mehrere Wände gespeichert sind);
 * `walls` legt mehrere Wände an.
 */
export interface BattenDraft {
  width?: number;
  height?: number;
  openings?: DraftOpening[];
  walls?: { name?: string; width: number; height: number; openings?: DraftOpening[]; join?: WallJoin }[];
}
type DraftOpening = { kind?: OpeningKind; width: number; height: number; x: number; y: number };

type SectionId = string;
/** Querschnitte je Material plus „eigenes Maß“ (Alu/WPC: Maß vom Systemhersteller eintragen) */
const sectionsOf = (m: BattenMaterial) => [...materialOf(m).sections, { id: 'eigen', label: materialOf(m).sections.length ? 'Eigenes Maß' : 'Maß vom Hersteller', t: NaN, b: NaN }];

export interface BattenState {
  /** mindestens eine Wand; walls[k].join = Anschluss an Wand k − 1 */
  walls: Wall[];
  panelDir: PanelDir; coverWidth: number; panelLength: number; perPack: number; panelWaste: number;
  material: BattenMaterial; section: SectionId; customT: number; customB: number;
  /** feste Anzahl Befestigungen je Stück (0 = nach Abstand) */ fixCount: number;
  /** Schraube: Durchmesser, eigene Länge (0 = automatisch) */ screwD: number; screwLen: number;
  /** Verkleidung für das Gewicht (leer = eigener Wert), Dicke; zulässige Last je Befestigung laut Datenblatt (kN, 0 = nicht eingetragen) */ coverId: string; coverThick: number; allowKN: number;
  spacing: number; endGap: number; minPiece: number; counter: boolean; counterSpacing: number;
  wall: WallId; fixSpacing: number; fixEnd: number; panelWeight: number; anchorDepth: number; reserve: number;
  stocks: number[]; kerf: number;
}

export const BATTEN_DEFAULTS: BattenState = {
  walls: [{ id: 'wand-1', name: 'Wand 1', width: 3000, height: 2500, openings: [{ id: 'op-1', kind: 'tuer', width: 1000, height: 2100, x: 1000, y: 0 }] }],
  panelDir: 'senkrecht', coverWidth: 125, panelLength: 2600, perPack: 0, panelWaste: 10,
  material: 'holz', section: 'd24x48', customT: 30, customB: 50, fixCount: 0, screwD: 6, screwLen: 0, coverId: '', coverThick: 12.5, allowKN: 0,
  spacing: 500, endGap: 0, minPiece: 100, counter: false, counterSpacing: 600,
  wall: 'vollstein', fixSpacing: 600, fixEnd: 100, panelWeight: 8, anchorDepth: 50, reserve: 10,
  stocks: [2500, 3000, 4000], kerf: 3,
};

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const KINDS: OpeningKind[] = ['tuer', 'fenster', 'sonstiges'];

const isObj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object';
const sanitizeOpenings = (raw: unknown[]): Opening[] => raw.filter(isObj).map((o, k) => ({
  id: typeof o.id === 'string' ? o.id : `op-${k + 1}`,
  kind: KINDS.includes(o.kind as OpeningKind) ? (o.kind as OpeningKind) : 'sonstiges',
  width: num(o.width, NaN), height: num(o.height, NaN), x: num(o.x, 0), y: num(o.y, 0),
}));
const copyWall = (w: Wall): Wall => ({ ...w, openings: w.openings.map((o) => ({ ...o })) });

/**
 * Nimmt gespeicherte Stände und Teil-Entwürfe an, Rest aus den Standardwerten.
 * Alte Stände / Entwürfe mit { width, height, openings } auf oberster Ebene werden zu Wand 1
 * (liegen zusätzlich `walls` vor, überschreiben sie Wand 1 – so trägt der Projekt-Assistent Maße nach).
 */
export function sanitizeBattens(raw: unknown, d: BattenState): BattenState {
  const r = (raw ?? {}) as Partial<Record<keyof BattenState | 'width' | 'height' | 'openings', unknown>>;
  const d0 = d.walls[0];
  const seen = new Set<string>();
  let walls: Wall[] = Array.isArray(r.walls) ? r.walls.filter(isObj).map((o, k) => {
    let id = typeof o.id === 'string' && o.id ? o.id : `wand-${k + 1}`;
    if (seen.has(id)) id = uid('wand');
    seen.add(id);
    const w: Wall = {
      id, name: typeof o.name === 'string' ? o.name : `Wand ${k + 1}`,
      width: num(o.width, d0.width), height: num(o.height, d0.height),
      openings: Array.isArray(o.openings) ? sanitizeOpenings(o.openings) : [],
      ...(typeof o.spacing === 'number' && o.spacing > 0 ? { spacing: o.spacing } : {}),
      ...(Array.isArray(o.positions) ? { positions: (o.positions as unknown[]).filter((x): x is number => typeof x === 'number' && Number.isFinite(x)) } : {}),
    };
    if (k > 0) w.join = JOINS.includes(o.join as WallJoin) ? (o.join as WallJoin) : 'innen';
    return w;
  }) : [];
  if (!walls.length) walls = d.walls.map(copyWall);
  const w0 = walls[0];
  if (r.width !== undefined) w0.width = num(r.width, w0.width);
  if (r.height !== undefined) w0.height = num(r.height, w0.height);
  if (Array.isArray(r.openings)) w0.openings = sanitizeOpenings(r.openings);
  const stocks = Array.isArray(r.stocks) ? r.stocks.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0) : d.stocks;
  return {
    walls,
    panelDir: r.panelDir === 'waagerecht' ? 'waagerecht' : r.panelDir === 'senkrecht' ? 'senkrecht' : d.panelDir,
    coverWidth: num(r.coverWidth, d.coverWidth), panelLength: num(r.panelLength, d.panelLength), perPack: num(r.perPack, d.perPack), panelWaste: num(r.panelWaste, d.panelWaste),
    material: BATTEN_MATERIALS.some((m) => m.id === r.material) ? (r.material as BattenMaterial) : 'holz',
    section: sectionsOf(BATTEN_MATERIALS.some((m) => m.id === r.material) ? (r.material as BattenMaterial) : 'holz').some((s) => s.id === r.section) ? (r.section as SectionId) : sectionsOf(BATTEN_MATERIALS.some((m) => m.id === r.material) ? (r.material as BattenMaterial) : 'holz')[0].id,
    fixCount: num(r.fixCount, 0), screwD: num(r.screwD, d.screwD), screwLen: num(r.screwLen, 0),
    coverId: typeof r.coverId === 'string' && COVERINGS.some((c) => c.id === r.coverId) ? r.coverId : '', coverThick: num(r.coverThick, d.coverThick), allowKN: num(r.allowKN, 0),
    customT: num(r.customT, d.customT), customB: num(r.customB, d.customB),
    spacing: num(r.spacing, d.spacing), endGap: num(r.endGap, d.endGap), minPiece: num(r.minPiece, d.minPiece),
    counter: typeof r.counter === 'boolean' ? r.counter : d.counter, counterSpacing: num(r.counterSpacing, d.counterSpacing),
    wall: WALLS.some((w) => w.id === r.wall) ? (r.wall as WallId) : d.wall,
    fixSpacing: num(r.fixSpacing, d.fixSpacing), fixEnd: num(r.fixEnd, d.fixEnd), panelWeight: num(r.panelWeight, d.panelWeight),
    anchorDepth: num(r.anchorDepth, d.anchorDepth), reserve: num(r.reserve, d.reserve),
    stocks: stocks.length ? stocks : d.stocks, kerf: num(r.kerf, d.kerf),
  };
}

function attempt<T>(fn: () => T): { value?: T; error?: string } {
  try { return { value: fn() }; } catch (e) { if (e instanceof CalcError) return { error: e.message }; throw e; }
}

/* ---------- Skizze ---------- */
export function BattenSketch({ width: W, height: H, openings, layout, big }: { width: number; height: number; openings: Opening[]; layout?: BattenLayout | null; big?: boolean }) {
  const id = useId().replace(/:/g, '');
  if (!(W > 0) || !(H > 0)) return null;
  const m = Math.max(W, H);
  const fs = m / (big ? 42 : 30);
  const pad = fs * 4.2;
  const sy = (y: number) => H - y;
  const sw = m / 600;
  const top = layout?.layers.find((l) => l.id === 'trag');
  const spacingDims = top && top.positions.length > 1 && top.positions.length <= 16 ? top.positions : [];
  const horiz = top?.axis === 'x';
  const ok = (o: Opening) => [o.width, o.height, o.x, o.y].every(isNum) && o.width > 0 && o.height > 0;
  return (
    <svg className={`bt-sketch ${big ? 'big' : ''}`} data-sketch={big ? 'result' : 'survey'} viewBox={`${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`} role="img" aria-label={`Skizze der Fläche ${fmt(W, 0)} × ${fmt(H, 0)} mm${layout ? ' mit Lattung' : ''}`}>
      <defs>
        <pattern id={`${id}h`} width={fs} height={fs} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2={fs} className="bt-hatch" strokeWidth={sw} /></pattern>
        <marker id={`${id}a`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" className="bt-arrow" /></marker>
      </defs>
      <rect x={0} y={0} width={W} height={H} className="bt-wall" strokeWidth={sw * 2} />
      {openings.filter(ok).map((o, k) => (
        <g key={o.id}>
          <rect x={o.x} y={sy(o.y + o.height)} width={o.width} height={o.height} fill={`url(#${id}h)`} className="bt-open" strokeWidth={sw * 1.5} />
          <text x={o.x + o.width / 2} y={sy(o.y + o.height / 2)} className="bt-lbl" fontSize={fs} textAnchor="middle">{OPENING_LABEL[o.kind]} {k + 1}</text>
          {!layout && <text x={o.x + o.width / 2} y={sy(o.y + o.height / 2) + fs * 1.3} className="bt-lbl sub" fontSize={fs * 0.8} textAnchor="middle">{fmt(o.width, 0)} × {fmt(o.height, 0)}</text>}
          {!layout && o.y > 0 && <g className="bt-dim"><line x1={o.x + o.width / 2} y1={sy(0)} x2={o.x + o.width / 2} y2={sy(o.y)} strokeWidth={sw} markerStart={`url(#${id}a)`} markerEnd={`url(#${id}a)`} /><text x={o.x + o.width / 2 + fs * 0.4} y={sy(o.y / 2)} fontSize={fs * 0.8}>{fmt(o.y, 0)}</text></g>}
          {!layout && o.x > 0 && <g className="bt-dim"><line x1={0} y1={sy(o.y + o.height) - fs * 0.6} x2={o.x} y2={sy(o.y + o.height) - fs * 0.6} strokeWidth={sw} markerStart={`url(#${id}a)`} markerEnd={`url(#${id}a)`} /><text x={o.x / 2} y={sy(o.y + o.height) - fs * 1} fontSize={fs * 0.8} textAnchor="middle">{fmt(o.x, 0)}</text></g>}
        </g>
      ))}
      {layout?.layers.map((l) => l.pieces.map((p) => (
        <rect key={p.id} data-piece={p.layer} x={p.x0} y={sy(p.y1)} width={p.x1 - p.x0} height={p.y1 - p.y0} className={`bt-piece ${p.layer} ${p.role}`} strokeWidth={sw} />
      )))}
      {layout?.layers.map((l) => l.pieces.map((p) => p.fixings.map((f, k) => (
        <circle key={`${p.id}-${k}`} cx={f.x} cy={sy(f.y)} r={Math.max(m / 220, 7)} className={layout.layers.length > 1 && l.id === 'trag' ? 'bt-screw' : 'bt-fix'} strokeWidth={sw * 0.8} />
      ))))}
      {/* Gesamtmaße */}
      <g className="bt-dim main">
        <line x1={0} y1={H + pad * 0.45} x2={W} y2={H + pad * 0.45} strokeWidth={sw * 1.2} markerStart={`url(#${id}a)`} markerEnd={`url(#${id}a)`} />
        <text x={W / 2} y={H + pad * 0.45 + fs * 1.2} fontSize={fs} textAnchor="middle">{fmt(W, 0)} mm</text>
        <line x1={-pad * 0.45} y1={0} x2={-pad * 0.45} y2={H} strokeWidth={sw * 1.2} markerStart={`url(#${id}a)`} markerEnd={`url(#${id}a)`} />
        <text x={-pad * 0.45 - fs * 0.4} y={H / 2} fontSize={fs} textAnchor="middle" transform={`rotate(-90 ${-pad * 0.45 - fs * 0.4} ${H / 2})`}>{fmt(H, 0)} mm</text>
      </g>
      {/* Lattenabstände (Achsmaße) */}
      {spacingDims.length > 1 && (
        <g className="bt-dim">
          {spacingDims.slice(1).map((p, k) => {
            const a = spacingDims[k], d = p - a, c = (a + p) / 2;
            return horiz ? (
              <g key={k}><line x1={W + pad * 0.3} y1={sy(a)} x2={W + pad * 0.3} y2={sy(p)} strokeWidth={sw} /><line x1={W + pad * 0.2} y1={sy(a)} x2={W + pad * 0.4} y2={sy(a)} strokeWidth={sw} /><line x1={W + pad * 0.2} y1={sy(p)} x2={W + pad * 0.4} y2={sy(p)} strokeWidth={sw} />{d > fs * 1.6 && <text x={W + pad * 0.45} y={sy(c) + fs * 0.3} fontSize={fs * 0.75}>{fmt(d, 0)}</text>}</g>
            ) : (
              <g key={k}><line x1={a} y1={-pad * 0.3} x2={p} y2={-pad * 0.3} strokeWidth={sw} /><line x1={a} y1={-pad * 0.4} x2={a} y2={-pad * 0.2} strokeWidth={sw} /><line x1={p} y1={-pad * 0.4} x2={p} y2={-pad * 0.2} strokeWidth={sw} />{d > fs * 2.4 && <text x={c} y={-pad * 0.45} fontSize={fs * 0.75} textAnchor="middle">{fmt(d, 0)}</text>}</g>
            );
          })}
        </g>
      )}
    </svg>
  );
}

function Legend({ counter }: { counter: boolean }) {
  return (
    <ul className="bt-legend small" aria-label="Legende">
      <li><span className="sw trag" /> Traglatte</li>
      <li><span className="sw wechsel" /> Wechsel / Latte an Öffnung</li>
      {counter && <li><span className="sw konter" /> Konterlatte (auf der Wand)</li>}
      <li><span className="sw open" /> Öffnung (bleibt frei)</li>
      <li><span className="dot fix" /> {counter ? 'Dübel in der Wand (Konterlatte)' : 'Befestigung in der Wand'}</li>
      {counter && <li><span className="dot screw" /> Schraube Traglatte → Konterlatte</li>}
    </ul>
  );
}

/* ---------- Wände: Anschluss-Symbole (Grundriss von oben, Raumseite getönt) ---------- */
function JoinIcon({ join }: { join: WallJoin }) {
  const shape = {
    innen: { room: 'M3 9H15V23H3Z', old: 'M3 9H15', nw: 'M15 9V23' },
    aussen: { room: 'M3 15H15V3H24V23H3Z', old: 'M3 15H15', nw: 'M15 15V3' },
    gerade: { room: 'M2 11H24V22H2Z', old: 'M2 11H13', nw: 'M13 11H24' },
    getrennt: { room: 'M2 11H24V22H2Z', old: 'M2 11H10', nw: 'M15 11H24' },
  }[join];
  return (
    <svg className="bt-join-ico" viewBox="0 0 26 26" aria-hidden="true">
      <path d={shape.room} className="room" />
      <path d={shape.old} className="old" strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d={shape.nw} className="new" strokeWidth={3} strokeLinecap="round" fill="none" />
    </svg>
  );
}
const JOIN_HELP: Record<WallJoin, string> = {
  innen: 'Die Wände stoßen im Raum zusammen – wie zwei Wände eines Zimmers.',
  aussen: 'Um eine vorspringende Ecke herum (z. B. Pfeiler, Kaminvorsprung).',
  gerade: 'Die Wand geht in gleicher Richtung weiter, z. B. nach einem Versatz in den Maßen.',
  getrennt: 'Eine eigene Wand an anderer Stelle – wird gleich mitgerechnet.',
};

const nextWallName = (walls: Wall[]) => {
  let n = walls.length + 1;
  const used = new Set(walls.map((w) => w.name.trim()));
  while (used.has(`Wand ${n}`)) n++;
  return `Wand ${n}`;
};

/* ---------- Seite ---------- */
export default function BattenPage() {
  const { lengthUnit: lu } = useSettings();
  const { state: s, patch } = useModuleState<BattenState>(BATTEN_MODULE, BATTEN_DEFAULTS, sanitizeBattens);
  const [shopped, setShopped] = useState<string | null>(null);
  const [guide, setGuide] = useState<null | 'wand' | 'tuer' | 'fenster'>(null);
  const [selId, setSelId] = useState<string>(() => s.walls[0]?.id ?? '');
  const mat = materialOf(s.material);
  const sec = sectionsOf(s.material).find((x) => x.id === s.section) ?? sectionsOf(s.material)[0];
  const t = sec.id === 'eigen' ? s.customT : sec.t;
  const b = sec.id === 'eigen' ? s.customB : sec.b;
  const stocks = s.stocks.filter((x) => isNum(x) && x > 0);
  const maxStock = stocks.length ? Math.max(...stocks) : NaN;
  const walls = s.walls;
  const multi = walls.length > 1;
  const selIdx = Math.max(0, walls.findIndex((w) => w.id === selId));
  const cur = walls[selIdx];

  const common: BattenCommon = {
    panelDir: s.panelDir, battenT: t, battenB: b,
    spacing: s.spacing, endGap: s.endGap, minPiece: s.minPiece, counter: s.counter, counterSpacing: s.counterSpacing,
    fixSpacing: s.fixSpacing, fixEnd: s.fixEnd, maxLength: maxStock, fixCount: s.fixCount >= 2 ? s.fixCount : undefined,
  };
  const errors = validateWalls(walls, common);
  const surveyErrors = errors.filter((e) => /Fläche|Öffnung|Tür|Fenster|Aussparung/.test(e));
  const layout = useMemo(() => (errors.length ? null : attempt(() => layoutWalls(walls, common)).value ?? null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(walls), JSON.stringify(common), errors.length]);
  const panels = attempt(() => panelCountWalls(walls, { coverWidth: s.coverWidth, panelLength: s.panelLength, wastePercent: s.panelWaste, perPack: s.perPack }));
  const cuts = layout ? cutList(layout.pieces) : [];
  const wallCuts = layout && multi ? cutListByWall(layout) : [];
  const purchase = useMemo(() => (layout ? purchaseBattens(layout.pieces, stocks, s.kerf) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, stocks.join(','), s.kerf]);
  const wood = s.wall === 'holz';
  // Gewicht je m²: aus Verkleidung × Dicke (oberer Richtwert) oder eigener Wert laut Hersteller
  const aw = s.coverId ? areaWeight(s.coverId, s.coverThick) : null;
  const perM2 = aw ? aw[1] : s.panelWeight;
  const weight = panels.value && isNum(perM2) ? panels.value.net * perM2 : NaN;
  const advice = layout && layout.wallFixings > 0 ? attempt(() => anchorAdvice(s.wall, weight, layout.wallFixings)) : {};
  const fixQty = layout ? withReserve(layout.wallFixings, s.reserve) : 0;
  const layerQty = layout ? withReserve(layout.layerScrews, s.reserve) : 0;
  const autoScrewL = isNum(t) && isNum(s.anchorDepth) ? screwLength(t, s.anchorDepth) : NaN;
  const screwL = s.screwLen > 0 ? s.screwLen : autoScrewL;
  // automatische Anzahl je Latte (für die Anzeige beim Plus/Minus): längste Latte
  const curTrag = layout?.walls[Math.max(0, walls.findIndex((w) => w.id === selId))]?.layout.layers.find((l) => l.id === 'trag')?.positions ?? [];
  const autoFix = layout ? Math.max(2, ...layout.pieces.filter((p) => p.layer === (s.counter ? 'konter' : 'trag')).map((p) => p.fixings.length)) : 2;
  const products = advice.value ? advice.value.products : [];
  // Gesamtgewicht (Holzlatten mit Eigengewicht) und Last je Befestigung gegen den Datenblattwert
  const battenKg = layout && s.material === 'holz' && isNum(t) && isNum(b) ? battenWeight(layout.lengthByLayer.trag + layout.lengthByLayer.konter, t, b) : 0;
  const totalKg = isNum(weight) ? weight + battenKg : NaN;
  const fix = layout && layout.wallFixings > 0 && isNum(totalKg) ? fixingCheck(totalKg, layout.wallFixings, s.allowKN) : null;
  const title = multi ? `Wandverkleidung, ${walls.length} Wände` : `Wandverkleidung ${fmt(cur.width, 0)} × ${fmt(cur.height, 0)}`;

  /* Wände bearbeiten */
  const setWalls = (ws: Wall[]) => patch({ walls: ws });
  const patchWall = (id: string, p: Partial<Wall>) => setWalls(walls.map((w) => (w.id === id ? { ...w, ...p } : w)));
  const addWall = () => {
    const last = walls[walls.length - 1];
    const w: Wall = { id: uid('wand'), name: nextWallName(walls), width: 3000, height: last?.height ?? 2500, openings: [], join: 'innen' };
    setWalls([...walls, w]);
    setSelId(w.id);
  };
  const duplicateWall = () => {
    const w: Wall = { ...cur, id: uid('wand'), name: `${wallName(cur, selIdx)} (Kopie)`, openings: cur.openings.map((o) => ({ ...o, id: uid('op') })), join: selIdx > 0 ? cur.join ?? 'innen' : 'innen' };
    setWalls([...walls.slice(0, selIdx + 1), w, ...walls.slice(selIdx + 1)]);
    setSelId(w.id);
  };
  const removeWall = () => {
    if (walls.length <= 1) return;
    const rest = walls.filter((w) => w.id !== cur.id);
    setWalls(rest);
    setSelId(rest[Math.min(selIdx, rest.length - 1)].id);
  };

  const setOpening = (id: string, p: Partial<Opening>) => patchWall(cur.id, { openings: cur.openings.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const addOpening = (kind: OpeningKind) => {
    const o: Opening = kind === 'tuer' ? { id: uid('op'), kind, width: 1000, height: 2100, x: 0, y: 0 } : kind === 'fenster' ? { id: uid('op'), kind, width: 1000, height: 1200, x: 0, y: 900 } : { id: uid('op'), kind, width: 300, height: 300, x: 0, y: 0 };
    patchWall(cur.id, { openings: [...cur.openings, o] });
  };

  const toShop = () => {
    if (!layout || !purchase?.best) return;
    const items: ShopItem[] = [];
    const dims = `${fmt(t, 0)} × ${fmt(b, 0)} mm`;
    const where = multi ? `, ${walls.length} Wände` : '';
    for (const r of purchase.rows) items.push({ key: `bt-latte-${r.length}`, group: s.material === 'holz' ? 'Platten & Holz' : 'Profile & Metall', name: `${mat.piece} ${dims}, ${fmtLength(r.length, 'mm')} lang`, qty: r.count, unit: 'Stück', detail: `Unterkonstruktion, laut Zuschnittplan${where}` });
    if (panels.value) {
      const pn = `Paneele, Deckbreite ${fmt(s.coverWidth, 0)} mm, Länge ${fmt(s.panelLength, 0)} mm`;
      if (panels.value.packs) items.push({ key: 'bt-paneel', group: 'Platten & Holz', name: pn, qty: panels.value.packs, unit: 'Paket', detail: `${panels.value.count} Stück inkl. ${fmt(s.panelWaste, 0)} % Zuschlag, ${fmt(s.perPack, 0)} je Paket` });
      else items.push({ key: 'bt-paneel', group: 'Platten & Holz', name: pn, qty: panels.value.count, unit: 'Stück', detail: `inkl. ${fmt(s.panelWaste, 0)} % Zuschlag, ${fmt(panels.value.net, 2)} m² netto` });
    }
    if (wood) items.push({ key: 'bt-holzschraube', group: 'Schrauben, Dübel & Beschläge', name: `Holzschrauben ${fmt(s.screwD, 0)} × ${fmt(screwL, 0)} mm`, qty: fixQty, unit: 'Stück', detail: `Latten direkt auf die Holzwand, inkl. ${fmt(s.reserve, 0)} % Reserve` });
    else items.push({ key: 'bt-duebel', group: 'Schrauben, Dübel & Beschläge', name: products[0] ? `${products[0].name} (für Latten)` : 'Dübel mit Schraube für Latten', qty: fixQty, unit: 'Stück', detail: `je Punkt 1 Dübel + Schraube ${fmt(s.screwD, 0)} × ${fmt(screwL, 0)} mm, inkl. ${fmt(s.reserve, 0)} % Reserve${s.material !== 'holz' ? ` – ${mat.wallFix}` : ''}` });
    if (layout.layerScrews > 0) items.push({ key: 'bt-lattenschraube', group: 'Schrauben, Dübel & Beschläge', name: `Holzschrauben kürzer als ${fmt(2 * t, 0)} mm (Latte auf Konterlatte)`, qty: layerQty, unit: 'Stück', detail: `inkl. ${fmt(s.reserve, 0)} % Reserve` });
    putOnShoppingList(multi ? title : `Wandverkleidung ${fmt(cur.width, 0)} × ${fmt(cur.height, 0)} mm`, 'Unterkonstruktion', items);
    setShopped(`${items.length} Positionen`);
    reward('done', 'Auf dem Einkaufszettel');
  };

  const prev = selIdx > 0 ? walls[selIdx - 1] : null;
  const curJoin: WallJoin = cur.join ?? 'innen';

  return (
    <div className="bt">
      <PageHeader moduleId={BATTEN_MODULE} title="Unterkonstruktion & Wandverkleidung" subtitle="Wände vermessen, Latten planen, Dübel zählen, Holz in Standardlängen einkaufen" />
      <LineLaserBar hint="für eine waagerechte erste Latte und senkrechte Fluchten" />
      <MeasurePicker options={[{ targetId: 'verkleiden', kinds: ['wand'], label: 'Als Wand übernehmen' }]} />

      <Card title={stepTitle(1, 'Vermessen: Was soll verkleidet werden?')}>
        <div className="bt-walls" role="group" aria-label="Wände">
          {walls.map((w, k) => (
            <button key={w.id} type="button" data-wall-tab={k} className={`bt-wall-tab ${k === selIdx ? 'on' : ''}`} aria-pressed={k === selIdx} onClick={() => setSelId(w.id)}>
              <strong>{wallName(w, k)}</strong>
              <span className="small muted">{isNum(w.width) && isNum(w.height) ? `${fmt(w.width / 1000, 2)} × ${fmt(w.height / 1000, 2)} m` : 'Maße fehlen'}{k > 0 ? ` · ${JOIN_LABEL[w.join ?? 'innen']}` : ''}</span>
            </button>
          ))}
          <button type="button" className="btn small" onClick={addWall}><Plus size={15} /> Wand</button>
        </div>
        {walls.length === 1 && <p className="small muted">Mehrere Wände? Mit „+ Wand“ weitere Wände anlegen – von links nach rechts, so wie man sie im Raum stehend sieht. Paneele, Latten und Befestigung gelten dann für alle Wände.</p>}

        <div key={cur.id} data-wall-editor={selIdx}>
          <div className="bt-wall-tools">
            <label className="field">
              <span className="field-label">Name der Wand</span>
              <input type="text" aria-label="Name der Wand" value={cur.name} placeholder={`Wand ${selIdx + 1}`} onChange={(e) => patchWall(cur.id, { name: e.target.value })} />
            </label>
            <button type="button" className="btn small" onClick={duplicateWall}><Copy size={15} /> Duplizieren</button>
            <button type="button" className="btn small" disabled={walls.length <= 1} onClick={removeWall}><Trash2 size={15} /> Entfernen</button>
          </div>

          {prev && (
            <div className="field bt-join">
              <span className="field-label">Wie schließt „{wallName(cur, selIdx)}“ an „{wallName(prev, selIdx - 1)}“ an?</span>
              <div className="choice-row" role="group" aria-label="Anschluss an die vorherige Wand">
                {JOINS.map((j) => (
                  <button key={j} type="button" data-join={j} className={`choice-btn ${curJoin === j ? 'on' : ''}`} aria-pressed={curJoin === j} onClick={() => patchWall(cur.id, { join: j })}>
                    <JoinIcon join={j} /> {JOIN_LABEL[j]}
                  </button>
                ))}
              </div>
              <p className="small muted">{JOIN_HELP[curJoin]} Der Anschluss bestimmt nur die 3D-Skizze – gerechnet wird jede Wand für sich.</p>
            </div>
          )}

          <div className="form-grid">
            <Field label="Breite der Fläche"><NumInput length ariaLabel="Breite der Fläche" value={cur.width} onChange={(v) => patchWall(cur.id, { width: v })} /></Field>
            <Field label="Höhe der Fläche"><NumInput length ariaLabel="Höhe der Fläche" value={cur.height} onChange={(v) => patchWall(cur.id, { height: v })} /></Field>
          </div>
          <details className="advanced bt-own" data-wall-own open={!!(cur.spacing || cur.positions?.length)}>
            <summary>Latten dieser Wand individuell anpassen{cur.spacing || cur.positions?.length ? ' (angepasst)' : ''}</summary>
            <div className="form-grid">
              <Field label="Lattenabstand nur für diese Wand" help={`leer = gemeinsamer Wert (${fmt(s.spacing, 0)} mm)`}><NumInput length allowEmpty ariaLabel="Lattenabstand dieser Wand" value={cur.spacing ?? NaN} placeholder={fmt(s.spacing, 0)} onChange={(v) => patchWall(cur.id, { spacing: Number.isFinite(v) && v > 0 ? v : undefined })} /></Field>
            </div>
            {cur.positions?.length ? (
              <>
                <p className="small">Latten einzeln gesetzt – {s.panelDir === 'senkrecht' ? 'Höhe der Lattenmitte über dem Boden' : 'Abstand der Lattenmitte vom linken Rand'}. Randlatten und Latten an Öffnungen bleiben immer.</p>
                <ul className="plain-list bt-pos" data-own-positions>
                  {cur.positions.map((p, k) => (
                    <li key={k}>
                      <span className="small muted">Latte {k + 1}</span>
                      <NumInput length ariaLabel={`Lage Latte ${k + 1}`} value={p} onChange={(v) => { if (Number.isFinite(v)) patchWall(cur.id, { positions: cur.positions!.map((x, j) => (j === k ? v : x)) }); }} />
                      <button type="button" className="btn icon ghost small" aria-label={`Latte ${k + 1} entfernen`} onClick={() => patchWall(cur.id, { positions: cur.positions!.filter((_, j) => j !== k) })}><Trash2 size={15} /></button>
                    </li>
                  ))}
                </ul>
                <div className="row-actions">
                  <button type="button" className="btn small" onClick={() => { const ps = [...cur.positions!].sort((x, y) => x - y); const span = s.panelDir === 'senkrecht' ? cur.height : cur.width; const all = [0, ...ps, span]; let best = 0; for (let k = 1; k < all.length; k++) if (all[k] - all[k - 1] > all[best + 1] - all[best]) best = k - 1; patchWall(cur.id, { positions: [...ps, Math.round((all[best] + all[best + 1]) / 2)].sort((x, y) => x - y) }); }}><Plus size={15} /> Latte in die größte Lücke</button>
                  <button type="button" className="btn small ghost" onClick={() => patchWall(cur.id, { positions: undefined })}>Wieder automatisch verteilen</button>
                </div>
              </>
            ) : (
              <button type="button" className="btn small" data-own-start disabled={!curTrag.length} onClick={() => patchWall(cur.id, { positions: curTrag.map((p) => Math.round(p)) })}>Latten einzeln setzen</button>
            )}
          </details>
          {guide ? <GuidedMeasure plan={guide === 'wand' ? WALL_PLAN : guide === 'tuer' ? DOOR_PLAN : WINDOW_PLAN} onCancel={() => setGuide(null)} onDone={(r) => {
            if (guide === 'wand') patchWall(cur.id, { width: r.width ?? cur.width, height: r.height ?? cur.height });
            else patchWall(cur.id, { openings: [...cur.openings, { id: uid('op'), kind: guide, width: r.width ?? 0, height: r.height ?? 0, x: r.x ?? 0, y: r.y ?? 0 }] });
            setGuide(null);
          }} /> : (
            <div className="row-actions no-print"><button type="button" className="btn small" data-guide="wand" onClick={() => setGuide('wand')}><Ruler size={15} /> Wand geführt messen</button><button type="button" className="btn small" onClick={() => setGuide('tuer')}><Ruler size={15} /> Tür geführt messen</button><button type="button" className="btn small" onClick={() => setGuide('fenster')}><Ruler size={15} /> Fenster geführt messen</button></div>
          )}
          <h3 className="sub-h">Öffnungen (bleiben frei){multi ? ` – ${wallName(cur, selIdx)}` : ''}</h3>
          <p className="small muted">Türen, Fenster, Durchbrüche. Links = Abstand vom linken Rand, unten = Abstand vom Boden (beim Fenster die Brüstungshöhe). Steckdosen nicht eintragen – die werden später ausgeschnitten.</p>
          {cur.openings.length > 0 && (
            <div className="table-wrap">
              <table className="grid bt-ops">
                <thead><tr><th>Art</th><th>Breite</th><th>Höhe</th><th>von links</th><th>vom Boden</th><th /></tr></thead>
                <tbody>
                  {cur.openings.map((o, k) => (
                    <tr key={o.id} data-opening={k}>
                      <td><select aria-label={`Art der Öffnung ${k + 1}`} value={o.kind} onChange={(e) => setOpening(o.id, { kind: e.target.value as OpeningKind })}>{KINDS.map((x) => <option key={x} value={x}>{OPENING_LABEL[x]}</option>)}</select></td>
                      <td><NumInput length ariaLabel={`Breite Öffnung ${k + 1}`} value={o.width} onChange={(v) => setOpening(o.id, { width: v })} /></td>
                      <td><NumInput length ariaLabel={`Höhe Öffnung ${k + 1}`} value={o.height} onChange={(v) => setOpening(o.id, { height: v })} /></td>
                      <td><NumInput length ariaLabel={`Abstand links Öffnung ${k + 1}`} value={o.x} onChange={(v) => setOpening(o.id, { x: v })} /></td>
                      <td><NumInput length ariaLabel={`Abstand Boden Öffnung ${k + 1}`} value={o.y} onChange={(v) => setOpening(o.id, { y: v })} /></td>
                      <td><button type="button" className="btn icon small" aria-label={`Öffnung ${k + 1} entfernen`} onClick={() => patchWall(cur.id, { openings: cur.openings.filter((x) => x.id !== o.id) })}><Trash2 size={16} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="bt-add">
            <button type="button" className="btn small" onClick={() => addOpening('tuer')}><Plus size={15} /> Tür</button>
            <button type="button" className="btn small" onClick={() => addOpening('fenster')}><Plus size={15} /> Fenster</button>
            <button type="button" className="btn small" onClick={() => addOpening('sonstiges')}><Plus size={15} /> Aussparung</button>
            <span className="small muted">Neue Wände und Öffnungen kommen mit Beispielmaßen – bitte nachmessen und eintragen.</span>
          </div>
          <Errors errors={surveyErrors} />
          <BattenSketch width={cur.width} height={cur.height} openings={cur.openings} />
        </div>
        {multi && (
          <>
            <Batten3D small walls={walls} battenT={t} />
            <p className="small muted">Alle Wände von schräg oben, maßstäblich. Mit den Pfeilen oder durch Ziehen drehen.</p>
          </>
        )}
      </Card>

      <Card title={stepTitle(2, 'Paneele')}>
        <div className="field">
          <span className="field-label">Wie laufen die Paneele?{multi ? ' (gilt für alle Wände)' : ''}</span>
          <div className="choice-row" role="group" aria-label="Richtung der Paneele">
            {(['senkrecht', 'waagerecht'] as PanelDir[]).map((d) => (
              <button key={d} type="button" data-dir={d} className={`choice-btn ${s.panelDir === d ? 'on' : ''}`} aria-pressed={s.panelDir === d} onClick={() => patch({ panelDir: d })}>
                Paneele {d} <span className="small muted">→ Latten {d === 'senkrecht' ? 'waagerecht' : 'senkrecht'}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="form-grid bt-gap">
          <Field label="Deckbreite eines Paneels" help="Sichtbare Breite ohne Feder – steht auf der Packung"><NumInput length ariaLabel="Deckbreite" value={s.coverWidth} onChange={(v) => patch({ coverWidth: v })} /></Field>
          <Field label="Länge eines Paneels"><NumInput length ariaLabel="Paneellänge" value={s.panelLength} onChange={(v) => patch({ panelLength: v })} /></Field>
          <Field label="Stück je Paket (optional)" help="0 = einzeln kaufen"><NumInput unit="Stk" ariaLabel="Stück je Paket" value={s.perPack} onChange={(v) => patch({ perPack: v })} /></Field>
          <Field label="Zuschlag für Verschnitt" help="Richtwert der App – an deine Erfahrung anpassen"><NumInput unit="%" ariaLabel="Zuschlag" value={s.panelWaste} onChange={(v) => patch({ panelWaste: v })} /></Field>
        </div>
        {panels.error ? <Errors errors={[panels.error]} /> : panels.value && (
          <div className="stats">
            <Stat primary label="Paneele" value={`${panels.value.count} Stück`} sub={panels.value.packs ? `${panels.value.packs} Paket(e)` : `inkl. ${fmt(s.panelWaste, 0)} % Zuschlag${multi ? `, alle ${walls.length} Wände` : ''}`} />
            <Stat label="Zu verkleiden (netto)" value={`${fmt(panels.value.net, 2)} m²`} sub={`${fmt(panels.value.gross, 2)} m² minus ${fmt(panels.value.openingArea, 2)} m² Öffnungen`} />
            <Stat label="Mit Zuschlag" value={`${fmt(panels.value.withWaste, 2)} m²`} sub={`1 Paneel = ${fmt(panels.value.panelArea, 3)} m²`} />
          </div>
        )}
        {multi && panels.value && <p className="small muted">Flächen aller Wände zusammengezählt ({panels.value.perWall.map((r, k) => `${wallName(walls[k], k)} ${fmt(r.net, 2)} m²`).join(', ')}), dann einmal aufgerundet.</p>}
      </Card>
      <Card title={stepTitle(3, 'Unterkonstruktion')}>
        <div className="field">
          <span className="field-label">Material</span>
          <div className="cn-tiles" role="group" aria-label="Material der Unterkonstruktion">
            {BATTEN_MATERIALS.map((m) => <button key={m.id} type="button" data-material={m.id} className={`cn-tile ${s.material === m.id ? 'on' : ''}`} aria-pressed={s.material === m.id} onClick={() => patch({ material: m.id, section: sectionsOf(m.id)[0].id, stocks: m.stocks })}><strong>{m.label}</strong><span className="small muted">{m.text}</span></button>)}
          </div>
          <p className="small muted">Befestigung an der Wand: {mat.wallFix}. Paneele darauf: {mat.panelFix}. Lieferlängen unten sind Beispielwerte – beim Händler prüfen.</p>
        </div>
        <div className="form-grid">
          <Field label="Querschnitt">
            <select aria-label="Lattenquerschnitt" value={sec.id} onChange={(e) => patch({ section: e.target.value })}>{sectionsOf(s.material).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
          </Field>
          {sec.id === 'eigen' && <>
            <Field label="Dicke (von der Wand weg)" help={s.material === 'holz' ? undefined : 'Maß laut Systemhersteller'}><NumInput length ariaLabel="Lattendicke" value={s.customT} onChange={(v) => patch({ customT: v })} /></Field>
            <Field label="Lattenbreite"><NumInput length ariaLabel="Lattenbreite" value={s.customB} onChange={(v) => patch({ customB: v })} /></Field>
          </>}
          <Field label="Lattenabstand (Achse zu Achse)" help="Beispielwert – Abstand laut Verlegeanleitung der Paneele"><NumInput length ariaLabel="Lattenabstand" value={s.spacing} onChange={(v) => patch({ spacing: v })} /></Field>
          <Field label="Abstand der Lattenenden zum Rand" help="0 = bis an den Rand"><NumInput length ariaLabel="Abstand zum Rand" value={s.endGap} onChange={(v) => patch({ endGap: v })} /></Field>
          <Field label="Kürzere Stücke weglassen" help="Beispielwert"><NumInput length ariaLabel="Kürzestes Stück" value={s.minPiece} onChange={(v) => patch({ minPiece: v })} /></Field>
        </div>
        <label className="bt-check"><input type="checkbox" checked={s.counter} onChange={(e) => patch({ counter: e.target.checked })} /> Mit Konterlattung (zweite Lage quer darunter, z. B. für Hinterlüftung oder unebene Wände)</label>
        {s.counter && (
          <div className="form-grid bt-gap">
            <Field label="Abstand der Konterlatten" help="Beispielwert – nach Untergrund und Anleitung"><NumInput length ariaLabel="Abstand der Konterlatten" value={s.counterSpacing} onChange={(v) => patch({ counterSpacing: v })} /></Field>
          </div>
        )}
        <p className="small muted">Randlatten sitzen immer an beiden Rändern, an jeder Öffnung kommt eine Latte direkt an die Kante und ein kurzes Querstück (Wechsel), damit die geschnittenen Paneelkanten fest aufliegen.</p>
      </Card>

      <Card title={stepTitle(4, 'Befestigung')}>
        <div className="field">
          <span className="field-label">Woraus ist die Wand?</span>
          <div className="choice-row" role="group" aria-label="Wandart">
            {WALLS.filter((w) => w.id !== 'blech').map((w) => <button key={w.id} type="button" data-wall={w.id} className={`choice-btn ${s.wall === w.id ? 'on' : ''}`} aria-pressed={s.wall === w.id} onClick={() => patch({ wall: w.id })}>{w.title}</button>)}
          </div>
          <p className="small muted">{WALLS.find((w) => w.id === s.wall)?.text} {WALLS.find((w) => w.id === s.wall)?.drill}</p>
        </div>
        <div className="form-grid bt-gap">
          <Field label="Befestigungen je Latte" help={s.fixCount >= 2 ? 'feste Anzahl – gleichmäßig zwischen den Randabständen' : 'automatisch nach Abstand'}>
            <span className="ek-count" data-fixcount>
              <button type="button" className="btn icon small" aria-label="Weniger Befestigungen" disabled={s.fixCount !== 0 && s.fixCount <= 2} onClick={() => patch({ fixCount: s.fixCount === 0 ? Math.max(2, autoFix - 1) : s.fixCount - 1 })}><Minus size={16} /></button>
              <b aria-label="Befestigungen je Latte">{s.fixCount >= 2 ? s.fixCount : `auto (${autoFix})`}</b>
              <button type="button" className="btn icon small" aria-label="Mehr Befestigungen" onClick={() => patch({ fixCount: s.fixCount === 0 ? autoFix + 1 : s.fixCount + 1 })}><Plus size={16} /></button>
              {s.fixCount >= 2 && <button type="button" className="btn small ghost" onClick={() => patch({ fixCount: 0 })}>Automatisch</button>}
            </span>
          </Field>
          {s.fixCount < 2 && <Field label="Abstand der Befestigungen entlang der Latte" help="Beispielwert – Angabe des Dübel- bzw. Paneelherstellers"><NumInput length ariaLabel="Abstand der Befestigungen" value={s.fixSpacing} onChange={(v) => patch({ fixSpacing: v })} /></Field>}
          <Field label="Schraubendurchmesser" help="Beispielwert – passend zum Dübel bzw. laut Hersteller"><select aria-label="Schraubendurchmesser" value={s.screwD} onChange={(e) => patch({ screwD: Number(e.target.value) })}>{[4, 5, 6, 8, 10].map((d) => <option key={d} value={d}>{d} mm</option>)}</select></Field>
          <Field label="Schraubenlänge" help={s.screwLen > 0 ? 'eigene Länge' : `leer = automatisch (${fmt(autoScrewL, 0)} mm: Lattendicke + Verankerungstiefe)`}><NumInput length allowEmpty ariaLabel="Schraubenlänge" value={s.screwLen > 0 ? s.screwLen : NaN} placeholder={fmt(autoScrewL, 0)} onChange={(v) => patch({ screwLen: Number.isFinite(v) && v > 0 ? v : 0 })} /></Field>
          <Field label="Höchstens so weit vom Lattenende" help="Beispielwert"><NumInput length ariaLabel="Randabstand der Befestigung" value={s.fixEnd} onChange={(v) => patch({ fixEnd: v })} /></Field>
          <Field label="Verkleidung (für das Gewicht)" help="Gewicht = Rohdichte × Dicke (Richtwert, oberer Wert)">
            <select aria-label="Verkleidung für das Gewicht" value={s.coverId} onChange={(e) => patch({ coverId: e.target.value, coverThick: COVERINGS.find((c) => c.id === e.target.value)?.thickness ?? s.coverThick })}>
              <option value="">Eigener Wert laut Hersteller</option>
              {COVERINGS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </Field>
          {s.coverId ? <Field label="Dicke der Verkleidung" help={aw ? `≈ ${fmt(aw[0], 1)}–${fmt(aw[1], 1)} kg/m²` : 'Hohlkammer – Gewicht laut Hersteller eintragen'}><NumInput length ariaLabel="Dicke der Verkleidung" value={s.coverThick} onChange={(v) => patch({ coverThick: v })} /></Field>
            : <Field label="Gewicht der Paneele" help="kg/m² laut Hersteller – hier Beispielwert"><NumInput unit="kg/m²" ariaLabel="Gewicht der Paneele" value={s.panelWeight} onChange={(v) => patch({ panelWeight: v })} /></Field>}
          <Field label="Zulässige Last je Befestigung" help="laut Datenblatt des Dübels/der Schraube für deine Wand – 1 kN ≈ 100 kg"><NumInput unit="kN" allowEmpty ariaLabel="Zulässige Last je Befestigung" value={s.allowKN > 0 ? s.allowKN : NaN} onChange={(v) => patch({ allowKN: Number.isFinite(v) && v > 0 ? v : 0 })} /></Field>
          {!wood && <Field label="Verankerungstiefe laut Dübel-Packung" help="Beispielwert – steht auf der Packung"><NumInput length ariaLabel="Verankerungstiefe" value={s.anchorDepth} onChange={(v) => patch({ anchorDepth: v })} /></Field>}
          {wood && <Field label="Einschraubtiefe im Holz" help="Beispielwert – nach Schraubenhersteller"><NumInput length ariaLabel="Verankerungstiefe" value={s.anchorDepth} onChange={(v) => patch({ anchorDepth: v })} /></Field>}
          <Field label="Reserve" help="Richtwert der App"><NumInput unit="%" ariaLabel="Reserve" value={s.reserve} onChange={(v) => patch({ reserve: v })} /></Field>
        </div>
      </Card>

      <Errors errors={errors.filter((e) => !surveyErrors.includes(e))} />
      {layout && (
        <Card title={stepTitle(5, 'Ergebnis')}>
          <div className="stats">
            {multi && <Stat label="Wände" value={`${walls.length} Wände`} sub={panels.value ? `${fmt(panels.value.gross, 2)} m² Wandfläche` : undefined} />}
            <Stat primary label={wood ? 'Schrauben in die Wand' : 'Dübel mit Schraube'} value={`${fixQty} Stück`} sub={`${layout.wallFixings} Punkte + ${fmt(s.reserve, 0)} % Reserve`} />
            {layout.layerScrews > 0 && <Stat label="Schrauben Latte → Konterlatte" value={`${layerQty} Stück`} sub={`${layout.layerScrews} + Reserve`} />}
            <Stat primary label="Zuzuschneidende Lattenstücke" value={`${layout.pieces.length} Stück`} sub={`${fmt((layout.lengthByLayer.trag + layout.lengthByLayer.konter) / 1000, 2)} m Latte`} />
            {purchase?.best && <Stat primary label="Latten kaufen" value={purchase.rows.map((r) => `${r.count} × ${fmt(r.length / 1000, 2)} m`).join(' + ')} sub={`Verschnitt ${fmt(purchase.waste / 1000, 2)} m`} />}
            {panels.value && <Stat label="Paneele" value={`${panels.value.count} Stück`} sub={panels.value.packs ? `${panels.value.packs} Paket(e)` : undefined} />}
          </div>

          <h3 className="sub-h">3D-Skizze</h3>
          <div data-material3d={s.material}><Batten3D walls={walls} layouts={layout.walls.map((w) => w.layout)} battenT={t} /></div>
          <p className="small muted">Schräg von oben, maßstäblich (Parallelprojektion, keine Verzerrung). Latten auf der Raumseite{s.counter ? ', Konterlatten darunter' : ''}. Von hinten gesehen verdeckt die Wand ihre Latten.</p>
          {multi && <Notice kind="info">Ecken: Jede Wand wird für sich gerechnet und behält ihre eigenen Randlatten – auch dort, wo zwei Wände zusammenstoßen. Wie die Paneele in der Ecke abgeschlossen werden (Eckleiste, Profil), steht in der Verlegeanleitung.</Notice>}

          <div className="bt-figure bt-wall-sketches">
            {layout.walls.map((w) => (
              <div key={w.wall.id} data-wall-sketch={w.index}>
                {multi && <h4>{wallName(w.wall, w.index)} – {fmt(w.wall.width, 0)} × {fmt(w.wall.height, 0)} mm</h4>}
                <BattenSketch width={w.wall.width} height={w.wall.height} openings={w.wall.openings} layout={w.layout} big />
              </div>
            ))}
            <Legend counter={s.counter} />
            <p className="small muted">Ansicht von vorn (von der Raumseite), maßstäblich. Rechts bzw. oben: Achsabstände der Traglatten in mm.</p>
          </div>
          {layout.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}

          <h3 className="sub-h">Zuschnittliste{multi ? ' je Wand' : ''}</h3>
          <div className="table-wrap">
            <table className="list" data-cutlist>
              <thead><tr>{multi && <th>Wand</th>}<th>Lage</th><th>Anzahl</th><th>Länge</th><th>Wofür</th></tr></thead>
              <tbody>
                {multi
                  ? wallCuts.map((c) => (
                    <tr key={`${c.wall}-${c.layer}-${c.length}`} data-cut-wall={c.wall}><td>{wallName(walls[c.wall], c.wall)}</td><td>{c.layer === 'trag' ? 'Traglattung' : 'Konterlattung'}</td><td><strong>{c.qty} ×</strong></td><td>{fmtLength(c.length, lu)}</td><td className="small">{c.roles.map((r) => ROLE_LABEL[r]).join(', ')}</td></tr>
                  ))
                  : cuts.map((c) => (
                    <tr key={`${c.layer}-${c.length}`}><td>{c.layer === 'trag' ? 'Traglattung' : 'Konterlattung'}</td><td><strong>{c.qty} ×</strong></td><td>{fmtLength(c.length, lu)}</td><td className="small">{c.roles.map((r) => ROLE_LABEL[r]).join(', ')}</td></tr>
                  ))}
              </tbody>
            </table>
          </div>
          {multi && (
            <>
              <h3 className="sub-h">Zuschnitt gesamt (alle Wände)</h3>
              <div className="table-wrap">
                <table className="list" data-cutlist-total>
                  <thead><tr><th>Lage</th><th>Anzahl</th><th>Länge</th><th>Wofür</th></tr></thead>
                  <tbody>
                    {cuts.map((c) => (
                      <tr key={`${c.layer}-${c.length}`}><td>{c.layer === 'trag' ? 'Traglattung' : 'Konterlattung'}</td><td><strong>{c.qty} ×</strong></td><td>{fmtLength(c.length, lu)}</td><td className="small">{c.roles.map((r) => ROLE_LABEL[r]).join(', ')}</td></tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td>Summe</td><td><strong>{layout.pieces.length} Stück</strong></td><td>{fmt((layout.lengthByLayer.trag + layout.lengthByLayer.konter) / 1000, 2)} m</td><td /></tr></tfoot>
                </table>
              </div>
            </>
          )}

          <h3 className="sub-h">Einkauf in Standardlängen{multi ? ' (alle Wände zusammen)' : ''}</h3>
          <p className="small muted">Übliche Baumarktlängen – an den Markt anpassen.{multi ? ' Die Stücke aller Wände werden gemeinsam aufgeteilt, damit Reste einer Wand an einer anderen genutzt werden.' : ''}</p>
          <div className="bt-stocks">
            {s.stocks.map((l, k) => (
              <span key={k} className="bt-stock">
                <NumInput length ariaLabel={`Kaufbare Länge ${k + 1}`} value={l} onChange={(v) => patch({ stocks: s.stocks.map((x, j) => (j === k ? v : x)) })} />
                <button type="button" className="btn icon small" aria-label={`Länge ${k + 1} entfernen`} disabled={s.stocks.length <= 1} onClick={() => patch({ stocks: s.stocks.filter((_, j) => j !== k) })}><Minus size={15} /></button>
              </span>
            ))}
            <button type="button" className="btn small" onClick={() => patch({ stocks: [...s.stocks, 2000] })}><Plus size={15} /> Länge</button>
            <Field label="Sägeschnitt"><NumInput length ariaLabel="Sägeschnitt" value={s.kerf} onChange={(v) => patch({ kerf: v })} /></Field>
          </div>
          {purchase && purchase.errors.length > 0 && <Errors errors={purchase.errors} />}
          {purchase?.best && (
            <>
              <ol className="bt-bars" data-bars>
                {purchase.best.bars.map((bar, k) => (
                  <li key={k}>
                    <span className="bt-bar-name small"><strong>Latte {k + 1}</strong> · {fmtLength(bar.length, lu)}</span>
                    <span className="bt-bar" aria-label={`Schnitte: ${bar.cuts.map((c) => fmtLength(c.length, lu)).join(', ')}, Rest ${fmtLength(bar.rest, lu)}`}>
                      {bar.cuts.map((c, j) => <span key={j} className="bt-cut" style={{ width: `${(c.length / bar.length) * 100}%` }}>{fmt(c.length, 0)}</span>)}
                      {bar.rest > 0 && <span className="bt-rest" style={{ width: `${(bar.rest / bar.length) * 100}%` }} title={`Rest ${fmt(bar.rest, 0)} mm`} />}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="small muted">Gekauft {fmt(purchase.bought / 1000, 2)} m, davon zugeschnitten {fmt(purchase.cut / 1000, 2)} m. Gute Lösung, nicht garantiert die kleinstmögliche.</p>
            </>
          )}

          <h3 className="sub-h">Gewicht und Befestigungen</h3>
          {fix && (
            <div data-fixcheck={fix.level}>
              <p className="small">Gewicht zusammen etwa <strong>{fmt(totalKg, 1)} kg</strong> ({fmt(weight, 1)} kg Verkleidung{battenKg > 0 ? ` + ${fmt(battenKg, 1)} kg Latten` : ''}) auf {layout.wallFixings} Befestigungen = <strong>{fmt(fix.perPointKg, 2)} kg je Punkt</strong>.</p>
              {fix.level === 'zuwenig' && <Notice kind="error">Achtung, das könnten zu wenige Befestigungen sein: rechnerisch {fmt(fix.usage!, 0)} % des eingetragenen Werts je Punkt. Mindestens {fix.minPoints} Befestigungen – Abstand der Befestigungen verringern, mehr je Latte setzen oder einen stärkeren Dübel wählen.</Notice>}
              {fix.level === 'knapp' && <Notice kind="warn">Knapp: rechnerisch {fmt(fix.usage!, 0)} % des eingetragenen Werts je Punkt (nur Eigengewicht, kein Nachweis). Lieber noch ein paar Befestigungen mehr setzen (Plus bei „Befestigungen je Latte“).</Notice>}
              {fix.level === 'ok' && <Notice>Rechnerische Auslastung {fmt(fix.usage!, 0)} % des eingetragenen Datenblattwerts – nur das gleichmäßig verteilte Eigengewicht, kein Nachweis (Lastrichtung, Randabstände und Untergrund sind nicht berücksichtigt).</Notice>}
              {fix.level === 'unbekannt' && <p className="small muted">Trag oben die zulässige Last je Befestigung aus dem Datenblatt ein – dann prüft die App, ob die Anzahl reicht.</p>}
            </div>
          )}

          <h3 className="sub-h">Dübel und Schrauben</h3>
          {wood ? (
            <Notice kind="info">Holzwand: kein Dübel nötig – die Latten direkt mit Holzschrauben befestigen. Schraubenlänge mindestens {fmt(screwL, 0)} mm (Lattendicke {fmt(t, 0)} + Einschraubtiefe {fmt(s.anchorDepth, 0)} mm).</Notice>
          ) : advice.error ? <Errors errors={[advice.error]} /> : advice.value && (
            <>
              <p className="small">Last je Punkt etwa {fmt(advice.value.perPointKg, 2)} kg ({fmt(advice.value.perPoint, 1)} N) – Einordnung „{advice.value.cls}“. Beispiele für Dübelarten in diesem Untergrund – ob die Last zulässig ist, steht nur im Datenblatt des jeweiligen Produkts:</p>
              <ul className="bt-products">{products.map((p) => <li key={p.id}><strong>{p.name}</strong> <span className="small muted">– {p.kind}. {p.how}</span></li>)}</ul>
              {advice.value.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
              <Notice>Schraubenlänge = Lattendicke + Verankerungstiefe laut Dübel-Packung = {fmt(t, 0)} + {fmt(s.anchorDepth, 0)} = mindestens {fmt(screwL, 0)} mm. Für Latten eignen sich Dübel, die durch die Latte hindurch gesetzt werden (Durchsteckmontage). Welche Last ein Dübel trägt, steht im Datenblatt des Herstellers.</Notice>
            </>
          )}
          {layout.layerScrews > 0 && <p className="small">Traglatte auf Konterlatte: je Kreuzung eine Holzschraube, kürzer als beide Latten zusammen ({fmt(2 * t, 0)} mm), damit sie nicht die Wand trifft.</p>}

          <Steps
            formula={[
              'Lattenzahl je Feld n = ⌈Abstand der Pflichtlatten / Lattenabstand⌉, gleichmäßig verteilt',
              'Befestigungen je Stück = max(2, ⌈(Länge − 2 · Randabstand) / Abstand⌉ + 1)',
              'Paneele = ⌈Nettofläche · (1 + Zuschlag) / (Deckbreite · Paneellänge)⌉',
              'Schraubenlänge = Lattendicke + Verankerungstiefe',
              'Menge mit Reserve = ⌈Anzahl · (1 + Reserve)⌉',
            ]}
            steps={[
              ...layout.walls.map((w) => {
                const rows = (id: 'trag' | 'konter') => w.layout.layers.find((l) => l.id === id)?.positions.length ?? 0;
                const pre = multi ? `${wallName(w.wall, w.index)}: ` : '';
                return `${pre}Traglatten ${rows('trag')} Reihen, größter Achsabstand ≤ ${fmt(s.spacing, 0)} mm${s.counter ? `; Konterlatten ${rows('konter')} Reihen, Abstand ≤ ${fmt(s.counterSpacing, 0)} mm` : ''}${multi ? `; ${w.layout.pieces.length} Stücke, ${w.layout.wallFixings} Befestigungen` : ''}`;
              }),
              `Befestigungen in der Wand${multi ? ' (alle Wände)' : ''}: ${layout.wallFixings} → mit ${fmt(s.reserve, 0)} % Reserve ${fixQty}`,
              ...(panels.value ? [`Paneele: ${fmt(panels.value.net, 3)} m² · ${fmt(1 + s.panelWaste / 100, 2)} / ${fmt(panels.value.panelArea, 4)} m² = ${fmt(panels.value.withWaste / panels.value.panelArea, 2)} → ${panels.value.count}`] : []),
            ]}
            source="Abstände, Gewichte und Zuschläge sind Beispiel- bzw. Richtwerte der App. Maßgeblich sind die Verlegeanleitung der Paneele und die Angaben des Dübelherstellers."
          />

          <div className="bt-shop no-print">
            <button type="button" className="btn primary" disabled={!purchase?.best} onClick={toShop}><ShoppingCart size={16} /> Auf den Einkaufszettel</button>
            {shopped && <span className="small" role="status" data-shopped>{shopped} eingetragen – <Link to="/einkauf">zum Einkaufszettel</Link></span>}
          </div>
        </Card>
      )}
      <SaveBar moduleId={BATTEN_MODULE} defaultTitle={title} input={s} />
    </div>
  );
}
