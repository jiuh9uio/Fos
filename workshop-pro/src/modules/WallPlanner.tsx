import { useState } from 'react';
/**
 * Wand-Verlegeplaner: Fliesen, Paneele und Holzverkleidung in allen Mustern des Bodenplaners auf eine Wand legen –
 * mit Türen und Fenstern an ihrer Position. Rechnung in calc/wallLayout.ts (gleiche Musterberechnung wie am Boden).
 */
import { Crosshair, DoorOpen, Plus, Printer, SquareDashed, Trash2 } from 'lucide-react';
import { PATTERNS, type PatternId } from '../calc/parquet';
import { TILE_SHOP_DEFAULTS, type TileShopOptions } from '../calc/shopping';
import { openingLabel, wallLayout, wallShopping, type OpeningKind, type WallLayoutResult, type WallMaterial, type WallOpening } from '../calc/wallLayout';
import { fmt } from '../core/num';
import { fmtArea, fmtLength } from '../core/units';
import { useSettings } from '../store/settings';
import { Card, Errors, Notice, NumField, SelectField, Stat, Steps } from '../ui/components';
import { Wall3D } from '../ui/Wall3D';
import { attempt, PatternThumb, PlanFrame, ShopCard, Slider } from './FloorShared';

export interface WallState {
  width: number; height: number; edgeGap: number; openings: WallOpening[];
  material: WallMaterial; pattern: PatternId; pieceLength: number; pieceWidth: number; joint: number;
  direction: 'waagrecht' | 'senkrecht'; diagonal: boolean; offsetX: number; offsetY: number; wastePercent: number;
  perPack: number; tileShop: TileShopOptions;
  /** Aussehen im 3D-Modell (Farbwerte); ohne Angabe die Standardtöne */
  tileColor?: string; groutColor?: string;
}
const HEX = /^#[0-9a-f]{6}$/i;
/** Farbvorschläge fürs 3D-Modell – reine Darstellung, keine Produktfarben */
export const TILE_COLORS: { value: string; label: string }[] = [{ value: '#ece9e2', label: 'Weiß' }, { value: '#d8d2c6', label: 'Beige' }, { value: '#b9bcc0', label: 'Hellgrau' }, { value: '#6f7378', label: 'Anthrazit' }, { value: '#c9a27a', label: 'Holz hell' }, { value: '#8a5a3a', label: 'Holz dunkel' }, { value: '#9fb7b0', label: 'Salbei' }, { value: '#7d95ad', label: 'Blau' }];
export const GROUT_COLORS: { value: string; label: string }[] = [{ value: '#ffffff', label: 'Weiß' }, { value: '#b5b5b0', label: 'Grau' }, { value: '#4a4a4a', label: 'Anthrazit' }, { value: '#cdbb9c', label: 'Beige' }];
/** Farbe etwas heller (+) oder dunkler (−), damit Nachbarstücke nicht wie eine Fläche wirken */
export function tint(hex: string, d: number): string { const n = parseInt(hex.slice(1), 16); const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + d))); return `#${[c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`; }

/** Beispielwand: 3 m breit, 2,5 m hoch, eine Tür – alle Werte sind Beispiele und werden durch eigene Maße ersetzt. */
export const WALL_DEFAULTS: WallState = {
  width: 3000, height: 2500, edgeGap: 3,
  openings: [{ id: 'o1', kind: 'tuer', x: 300, y: 0, w: 885, h: 2010 }],
  material: 'fliesen', pattern: 'englisch', pieceLength: 600, pieceWidth: 300, joint: 3,
  direction: 'waagrecht', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10,
  perPack: 0, tileShop: TILE_SHOP_DEFAULTS,
};

export function normalizeWall(raw: unknown): WallState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<WallState>;
  const kinds: OpeningKind[] = ['tuer', 'fenster', 'sonstiges'];
  const openings = Array.isArray(r.openings)
    ? r.openings.filter((o): o is WallOpening => !!o && typeof o === 'object' && kinds.includes(o.kind) && [o.x, o.y, o.w, o.h].every((v) => typeof v === 'number')).map((o, i) => ({ ...o, id: typeof o.id === 'string' ? o.id : `o${i}` }))
    : WALL_DEFAULTS.openings;
  return { ...WALL_DEFAULTS, ...r, openings, material: r.material === 'paneel' ? 'paneel' : 'fliesen', pattern: PATTERNS.some((p) => p.id === r.pattern) ? r.pattern! : WALL_DEFAULTS.pattern, tileShop: { ...TILE_SHOP_DEFAULTS, ...(r.tileShop ?? {}) }, tileColor: typeof r.tileColor === 'string' && HEX.test(r.tileColor) ? r.tileColor : undefined, groutColor: typeof r.groutColor === 'string' && HEX.test(r.groutColor) ? r.groutColor : undefined };
}

/** Typische Beispielmaße beim Hinzufügen – sofort durch das eigene Aufmaß ersetzen. */
const NEW_OPENING: Record<OpeningKind, Omit<WallOpening, 'id' | 'x'>> = {
  tuer: { kind: 'tuer', y: 0, w: 885, h: 2010 },
  fenster: { kind: 'fenster', y: 900, w: 1000, h: 1200 },
  sonstiges: { kind: 'sonstiges', y: 1000, w: 600, h: 600 },
};

/** Neue Öffnung mittig in die breiteste freie Lücke der Wand setzen (in ihrer Höhe), damit sie nicht auf einer anderen liegt. */
function freeX(s: WallState, w: number, y: number, h: number): number {
  const busy = s.openings.filter((o) => o.y < y + h && y < o.y + o.h).map((o) => [o.x, o.x + o.w] as const).sort((a, b) => a[0] - b[0]);
  let best: [number, number] = [0, 0], at = 0;
  for (const [a, b] of [...busy, [s.width, s.width] as const]) {
    if (a - at > best[1] - best[0]) best = [at, a];
    at = Math.max(at, b);
  }
  const gap = best[1] - best[0];
  return gap >= w ? Math.round(best[0] + (gap - w) / 2) : Math.max(0, Math.round((s.width - w) / 2));
}

const MATERIAL: Record<WallMaterial, { label: string; piece: string; pieces: string; example: string }> = {
  fliesen: { label: 'Fliesen / Platten', piece: 'Fliese', pieces: 'Fliesen', example: 'z. B. 600 × 300 mm, Fuge 3 mm' },
  paneel: { label: 'Paneele / Holz', piece: 'Paneel', pieces: 'Stücke', example: 'z. B. Profilholz 2000 × 96 mm, ohne Fuge' },
};

type Seam = { vertical: boolean; at: number; from: number; to: number };
/** Gemeinsame Kanten benachbarter Teilflächen (nur Rechenhilfe, keine echte Fuge). */
function seamsOf(boxes: WallLayoutResult['boxes']): Seam[] {
  const out: Seam[] = [];
  for (const a of boxes) for (const b of boxes) {
    if (Math.abs(a.x1 - b.x0) < 1e-6 && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0)) out.push({ vertical: true, at: a.x1, from: Math.max(a.y0, b.y0), to: Math.min(a.y1, b.y1) });
    if (Math.abs(a.y1 - b.y0) < 1e-6 && Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0)) out.push({ vertical: false, at: a.y1, from: Math.max(a.x0, b.x0), to: Math.min(a.x1, b.x1) });
  }
  return out;
}
function onSeam(a: { x: number; y: number }, b: { x: number; y: number }, seams: Seam[]): boolean {
  const e = 1e-6;
  return seams.some((m) => m.vertical
    ? Math.abs(a.x - m.at) < e && Math.abs(b.x - m.at) < e && Math.min(a.y, b.y) >= m.from - e && Math.max(a.y, b.y) <= m.to + e
    : Math.abs(a.y - m.at) < e && Math.abs(b.y - m.at) < e && Math.min(a.x, b.x) >= m.from - e && Math.max(a.x, b.x) <= m.to + e);
}

function WallSvg({ r, s }: { r: WallLayoutResult; s: WallState }) {
  const W = s.width, H = s.height, big = Math.max(W, H);
  const seams = seamsOf(r.boxes);
  const m = big * 0.11, fs = big * 0.032, sw = big / 260, t = fs * 0.45, dx = -m * 0.55, dy = -m * 0.55;
  return (
    <svg className="sheet-svg tile-svg" viewBox={`${-m} ${-m} ${W + m * 1.4} ${H + m * 1.4}`} role="img" aria-label={`Wandansicht: ${r.plan.full} ganze Stücke, ${r.plan.cut} Zuschnitte`}>
      {r.plan.pieces.map((p, i) => p.polys.map((poly, j) => (
        <polygon key={`${i}-${j}`} data-piece={p.kind} data-full={p.full ? '1' : '0'} points={poly.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')} className={`plan-piece ${p.full ? `full tone-${s.material === 'fliesen' && s.pattern === 'parallel' ? 0 : p.tone}` : 'cutp seamless'}`} strokeWidth={p.full ? sw * 0.6 : sw * 0.3} />
      )))}
      {/* Kanten der Zuschnitte ohne die inneren Rechennähte zwischen den Teilflächen – sonst sähe man Fugen, die es nicht gibt */}
      <path className="wall-cut-edges" strokeWidth={sw * 0.6} d={r.plan.pieces.filter((p) => !p.full).flatMap((p) => p.polys.flatMap((poly) => poly.map((a, k) => [a, poly[(k + 1) % poly.length]] as const).filter(([a, b]) => !onSeam(a, b, seams)).map(([a, b]) => `M${a.x.toFixed(2)},${a.y.toFixed(2)}L${b.x.toFixed(2)},${b.y.toFixed(2)}`))).join('')} />
      <rect x={0} y={0} width={W} height={H} className="tile-outline" strokeWidth={sw * 2} />
      {s.openings.map((o, i) => {
        const h = Math.min(o.h, H - o.y);
        if (h <= 0) return null;
        const y = H - o.y - h;
        return (
          <g key={o.id} className="wall-opening" data-opening={o.kind}>
            <rect x={o.x} y={y} width={o.w} height={h} strokeWidth={sw} />
            <text x={o.x + o.w / 2} y={y + h / 2} fontSize={fs} textAnchor="middle" dominantBaseline="middle">{openingLabel(o.kind)} {i + 1}</text>
          </g>
        );
      })}
      <line x1={-m * 0.2} y1={H} x2={W + m * 0.2} y2={H} className="wall-floor" strokeWidth={sw * 3} />
      <g className="tile-dim" strokeWidth={sw * 0.5}>
        <line x1={0} y1={dy} x2={W} y2={dy} /><line x1={0} y1={dy - t} x2={0} y2={dy + t} /><line x1={W} y1={dy - t} x2={W} y2={dy + t} />
        <text x={W / 2} y={dy - fs * 0.6} fontSize={fs} textAnchor="middle">{fmt(W / 1000, 2)} m breit</text>
        <line x1={dx} y1={0} x2={dx} y2={H} /><line x1={dx - t} y1={0} x2={dx + t} y2={0} /><line x1={dx - t} y1={H} x2={dx + t} y2={H} />
        <text x={dx - fs * 0.6} y={H / 2} fontSize={fs} textAnchor="middle" transform={`rotate(-90 ${dx - fs * 0.6} ${H / 2})`}>{fmt(H / 1000, 2)} m hoch</text>
      </g>
    </svg>
  );
}

/** Farben in 3D: zwei Töne im Wechsel, Zuschnitte etwas dunkler */
const WALL_TONES = { fliesen: ['#dcd8d0', '#d2cdc4', '#bdb6aa'], holz: ['#c8955c', '#d4a46c', '#a97a45'] } as const;

/** Farbe eines Wandstücks im 3D-Modell */
export function wallPieceFill(s: Pick<WallState, 'tileColor' | 'material'>, p: { tone: number; full: boolean }): string {
  return s.tileColor ? tint(s.tileColor, p.tone % 2 ? -7 : 5) : WALL_TONES[s.material === 'fliesen' ? 'fliesen' : 'holz'][p.full ? p.tone % 2 : 2];
}

export function WallPlanner({ s, set }: { s: WallState; set: (p: Partial<WallState>) => void }) {
  const { lengthUnit: lu } = useSettings();
  const mat = MATERIAL[s.material];
  const meta = PATTERNS.find((p) => p.id === s.pattern) ?? PATTERNS[0];
  const { value: r, error } = attempt(() => wallLayout(s));
  const shop = r ? attempt(() => wallShopping(r, s, s.material, s.tileShop, s.perPack)) : { value: undefined, error: undefined };
  const span = Math.max(50, Math.round((s.pieceLength + s.joint) / 5) * 5);
  const need = r ? r.plan.kinds.reduce((a, k) => a + k.need, 0) : 0;
  const setOpening = (id: string, p: Partial<WallOpening>) => set({ openings: s.openings.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const addOpening = (kind: OpeningKind) => {
    const base = NEW_OPENING[kind];
    const w = Math.min(base.w, s.width), h = Math.min(base.h, Math.max(1, s.height - base.y));
    set({ openings: [...s.openings, { ...base, w, h, id: `o${Date.now().toString(36)}`, x: freeX(s, w, base.y, h) }] });
  };
  const setO = (p: Partial<TileShopOptions>) => set({ tileShop: { ...s.tileShop, ...p } });
  const groups = [...new Set(PATTERNS.map((p) => p.group))];
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const goStep = (n: 1 | 2 | 3 | 4) => { setStep(n); window.scrollTo?.(0, 0); };
  const nav = (back: 0 | 1 | 2 | 3, next: 0 | 2 | 3 | 4, label: string) => <div className="wiz-nav no-print">{back ? <button type="button" className="btn big" onClick={() => goStep(back)}>Zurück</button> : <span />}{next ? <button type="button" className="btn primary big" data-wall-next onClick={() => goStep(next)}>{label}</button> : null}</div>;
  return (
    <>
      <Notice>Für Wände: Fliesenspiegel, Badwand, Küchenrückwand, Holz- oder Paneelverkleidung. Du gibst die Wand und ihre Türen und Fenster ein, wählst ein Muster – der Plan zeigt jede ganze Fliese und jeden Zuschnitt, darunter steht die Einkaufsliste. Alle vorausgefüllten Zahlen sind Beispiele.</Notice>

      <ol className="wiz-bar no-print" data-wall-steps>
        {([[1, 'Wand'], [2, 'Türen & Fenster'], [3, 'Muster'], [4, 'Ansicht & Material']] as const).map(([n, label]) => (
          <li key={n}><button type="button" className={step === n ? 'on' : n < step ? 'done' : ''} aria-current={step === n ? 'step' : undefined} data-wall-step={n} onClick={() => goStep(n)}><span>{n}</span>{label}</button></li>
        ))}
      </ol>
      <div className={step === 1 ? "area-on" : "area-off"} data-wall-pane="1">
      <Card title="1. Die Wand">
        <div className="form-grid">
          <NumField label="Wandbreite" length value={s.width} onChange={(v) => set({ width: v })} help="von Ecke zu Ecke, z. B. 3000 mm" />
          <NumField label="Höhe der Verkleidung" length value={s.height} onChange={(v) => set({ height: v })} help="ganze Wand: Raumhöhe, z. B. 2500 mm – Fliesenspiegel: nur bis zur gewünschten Höhe, z. B. 1200 mm" />
          <NumField label="Randfuge" length value={s.edgeGap} onChange={(v) => set({ edgeGap: v })} help="Abstand zu Boden, Decke, Ecken und Laibungen (Silikon- oder Bewegungsfuge), z. B. 3 mm; Herstellerangabe beachten" />
        </div>
      </Card>

      {nav(0, 2, 'Weiter: Türen & Fenster')}
      </div>
      <div className={step === 2 ? "area-on" : "area-off"} data-wall-pane="2">
      <Card title="2. Türen, Fenster und Aussparungen">
        <p className="muted small">Jede Öffnung wird von der Fläche abgezogen und im Plan ausgespart. Gemessen wird von der <strong>linken Wandecke</strong> und vom <strong>Fußboden</strong> aus.</p>
        {s.openings.length === 0 && <p className="muted">Keine Öffnung – die ganze Wand wird belegt.</p>}
        {s.openings.map((o, i) => (
          <div key={o.id} className="wall-opening-row">
            <div className="form-grid">
              <SelectField label={`Öffnung ${i + 1}`} value={o.kind} onChange={(v) => setOpening(o.id, { kind: v })} options={[{ value: 'tuer', label: 'Tür' }, { value: 'fenster', label: 'Fenster' }, { value: 'sonstiges', label: 'Aussparung (Nische, Spiegel, Kasten)' }]} />
              <NumField label="Abstand von links" length value={o.x} onChange={(v) => setOpening(o.id, { x: v })} help="linke Wandecke bis Öffnung, z. B. 300 mm" />
              <NumField label="Unterkante über Boden" length value={o.y} onChange={(v) => setOpening(o.id, { y: v })} help={o.kind === 'tuer' ? 'bei Türen meist 0' : 'z. B. Brüstung 900 mm'} />
              <NumField label="Breite" length value={o.w} onChange={(v) => setOpening(o.id, { w: v })} help="z. B. 885 mm" />
              <NumField label="Höhe" length value={o.h} onChange={(v) => setOpening(o.id, { h: v })} help="z. B. 2010 mm" />
            </div>
            <button type="button" className="btn ghost" onClick={() => set({ openings: s.openings.filter((x) => x.id !== o.id) })} aria-label={`Öffnung ${i + 1} entfernen`}><Trash2 size={16} /> Entfernen</button>
          </div>
        ))}
        <div className="row-actions no-print">
          <button type="button" className="btn" onClick={() => addOpening('tuer')}><DoorOpen size={16} /> Tür dazu</button>
          <button type="button" className="btn" onClick={() => addOpening('fenster')}><Plus size={16} /> Fenster dazu</button>
          <button type="button" className="btn" onClick={() => addOpening('sonstiges')}><SquareDashed size={16} /> Aussparung dazu</button>
        </div>
      </Card>

      {nav(1, 3, 'Weiter: Muster')}
      </div>
      <div className={step === 3 ? "area-on" : "area-off"} data-wall-pane="3">
      <Card title="3. Belag und Muster" className="no-print">
        <div className="form-grid">
          <SelectField label="Was kommt an die Wand?" value={s.material} onChange={(v) => set(v === 'paneel' ? { material: v, joint: 0 } : { material: v, joint: s.joint || 3 })} options={[{ value: 'fliesen', label: MATERIAL.fliesen.label }, { value: 'paneel', label: MATERIAL.paneel.label }]} help={mat.example} />
          <NumField label={`Länge ${mat.piece}`} length value={s.pieceLength} onChange={(v) => set({ pieceLength: v })} help="Maß laut Packung, z. B. 600 mm" />
          <NumField label={`Breite ${mat.piece}`} length value={s.pieceWidth} onChange={(v) => set({ pieceWidth: v })} help={s.material === 'paneel' ? 'sichtbare Deckbreite, z. B. 96 mm' : 'z. B. 300 mm'} />
          {s.material === 'fliesen' && <NumField label="Fugenbreite" length value={s.joint} onChange={(v) => set({ joint: v })} help="laut Fliesenhersteller, z. B. 3 mm" />}
          <SelectField label="Richtung" value={s.direction} onChange={(v) => set({ direction: v })} options={[{ value: 'waagrecht', label: 'lange Seite waagrecht' }, { value: 'senkrecht', label: 'lange Seite senkrecht' }]} />
          <SelectField label="Verlegung" value={s.diagonal ? 'diagonal' : 'gerade'} onChange={(v) => set({ diagonal: v === 'diagonal' })} options={[{ value: 'gerade', label: 'gerade' }, { value: 'diagonal', label: 'diagonal (45° gedreht)' }]} />
          <NumField label="Verschnittzuschlag" unit="%" value={s.wastePercent} onChange={(v) => set({ wastePercent: v })} help="Reserve für Bruch und Fehlschnitt, Erfahrungswert z. B. 10 %" />
        </div>
        {groups.map((g) => (
          <div key={g} className="pattern-group">
            <h4>{g}</h4>
            <div className="pattern-grid" role="radiogroup" aria-label={`Wandmuster ${g}`}>
              {PATTERNS.filter((p) => p.group === g).map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={s.pattern === p.id} className={`pattern-card ${s.pattern === p.id ? 'active' : ''}`} onClick={() => set({ pattern: p.id, offsetX: 0, offsetY: 0 })} title={p.description}>
                  <PatternThumb id={p.id} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <p className="muted small">{meta.name}: {meta.description}</p>
      </Card>

      {nav(2, 4, 'Weiter: Ansicht & Material')}
      </div>
      <div className={step === 4 ? "area-on" : "area-off"} data-wall-pane="4">
      {error && <Errors errors={[error]} />}
      {r && (
        <Card title="4. Wandansicht" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
          <PlanFrame full={`Ganze ${mat.pieces}`} cutLabel="Zuschnitte" size={`${fmt(s.pieceLength / 10, 1)} × ${fmt(s.pieceWidth / 10, 1)} cm`} slidersOpen={s.offsetX !== 0 || s.offsetY !== 0}
            sliders={<>
              <div className="slider-row">
                <Slider label="Muster verschieben →" value={s.offsetX} min={-span} max={span} onChange={(v) => set({ offsetX: v })} />
                <Slider label="Muster verschieben ↓" value={s.offsetY} min={-span} max={span} onChange={(v) => set({ offsetY: v })} />
                <button className="btn" disabled={s.offsetX === 0 && s.offsetY === 0} onClick={() => set({ offsetX: 0, offsetY: 0 })}><Crosshair size={16} /> Zentrieren</button>
              </div>
              <p className="muted small">So verschieben, dass an den Ecken und an Tür- und Fensterkanten keine schmalen Streifen bleiben. Die Stückzahlen rechnen mit.</p>
            </>}
            summary={[
              { label: 'Ganze / zugeschnitten', value: <span data-count>{r.plan.full} <small>/ {r.plan.cut}</small></span> },
              { label: `${mat.pieces} inkl. Reserve`, value: <span data-need>{need}</span> },
              { label: 'Belagsfläche', value: <span data-net>{fmtArea(r.netArea, lu)}</span> },
            ]}>
            <WallSvg r={r} s={s} />
          </PlanFrame>
          <details className="no-print fp-3d" open data-wall3d-box>
            <summary><strong>In 3D ansehen</strong> <span className="muted small">– so sieht die Wand fertig aus</span></summary>
            <div className="w3-look no-print" data-wall3d-look>
              <span className="swatches" role="group" aria-label={`Farbe ${mat.pieces}`}><span className="small muted">Farbe:</span>{TILE_COLORS.map((c) => <button key={c.value} type="button" className={`swatch ${s.tileColor === c.value ? 'on' : ''}`} style={{ background: c.value }} title={c.label} aria-label={`Farbe ${c.label}`} aria-pressed={s.tileColor === c.value} data-tile-color={c.value} onClick={() => set({ tileColor: s.tileColor === c.value ? undefined : c.value })} />)}</span>
              {s.material === 'fliesen' && <span className="swatches" role="group" aria-label="Fugenfarbe"><span className="small muted">Fuge:</span>{GROUT_COLORS.map((c) => <button key={c.value} type="button" className={`swatch ${s.groutColor === c.value ? 'on' : ''}`} style={{ background: c.value }} title={c.label} aria-label={`Fuge ${c.label}`} aria-pressed={s.groutColor === c.value} data-grout-color={c.value} onClick={() => set({ groutColor: s.groutColor === c.value ? undefined : c.value })} />)}</span>}
            </div>
            <Wall3D width={s.width} height={s.height} label="Belegte Wand in 3D" grout={s.material === 'fliesen' ? s.groutColor : undefined} holes={s.openings.map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h, kind: o.kind }))}
              pieces={r.plan.pieces.flatMap((p) => p.polys.map((poly) => ({ pts: poly, fill: wallPieceFill(s, p) })))} />
          </details>
          <div className="stats">
            <Stat label="Wand gesamt" value={fmtArea(r.grossArea, lu)} />
            <Stat label="Türen/Fenster abgezogen" value={fmtArea(r.openingArea, lu)} />
            <Stat label="Anschlüsse (Silikon/Leisten)" value={fmtLength(r.edgeLength, lu)} sub="Boden, Decke, Ecken, Laibungen" />
            {r.plan.kinds.length > 1 && r.plan.kinds.map((k) => <Stat key={k.key} label={k.label} value={`${k.need} Stück`} sub={`${k.full} ganz, ${k.cut} Zuschnitte`} />)}
          </div>
          {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
          <Notice>
            Reine Flächen- und Stückrechnung. Untergrund, Abdichtung im Nassbereich, Befestigung und Unterkonstruktion sowie die Verlegevorgaben des Herstellers sind nicht berücksichtigt. Ob die Wand das Gewicht trägt, berechnet diese Seite nicht.
            {s.material === 'paneel' && ' Bei Nut-und-Feder-Paneelen ist die Breite die sichtbare Deckbreite.'}
          </Notice>
          <Steps steps={r.plan.steps} formula={[
            'Belagsfläche = Wandbreite · Höhe − Türen/Fenster (jeweils abzüglich Randfuge)',
            ...(s.joint > 0 ? ['Rastermaß = Stückmaß + Fugenbreite'] : []),
            'Bedarf = aufrunden(ganze · (1 + Zuschlag)) + Zuschnitte; bei Reihenverbänden werden Reststücke weiterverwendet',
            'Kontrolle: Summe aller Stücke = Belagsfläche',
          ]} />
        </Card>
      )}
      {r && (
        <ShopCard title={`Wand ${fmt(s.width / 1000, 2)} × ${fmt(s.height / 1000, 2)} m – ${meta.name}`} source="Wand" items={shop.value ?? null} error={shop.error}>
          <div className="form-grid no-print">
            <NumField label="Stück je Paket" value={s.perPack} onChange={(v) => set({ perPack: v })} help="0 = Einzelstücke; Zahl steht auf der Packung" />
            {s.material === 'fliesen' && <>
              <NumField label="Kleberverbrauch" unit="kg/m²" value={s.tileShop.adhesivePerM2} onChange={(v) => setO({ adhesivePerM2: v })} help="laut Datenblatt des Klebers, zur Zahnung passend" />
              <NumField label="Sackgröße Kleber" unit="kg" value={s.tileShop.adhesiveBag} onChange={(v) => setO({ adhesiveBag: v })} />
              <NumField label="Fugentiefe" length value={s.tileShop.jointDepth} onChange={(v) => setO({ jointDepth: v })} help="etwa Fliesendicke" />
              <NumField label="Dichte Fugenmörtel" unit="kg/dm³" value={s.tileShop.groutDensity} onChange={(v) => setO({ groutDensity: v })} help="laut Datenblatt" />
              <NumField label="Gebinde Fugenmörtel" unit="kg" value={s.tileShop.groutBag} onChange={(v) => setO({ groutBag: v })} />
            </>}
          </div>
          <p className="muted small no-print">{s.material === 'fliesen'
            ? 'Nicht enthalten: Grundierung, Abdichtung in Nassbereichen, Kanten- und Eckschienen – je nach Untergrund und Ausführung erforderlich.'
            : 'Nicht enthalten: Unterkonstruktion (Lattung), Befestigung (Krallen, Clips, Schrauben) und Oberflächenbehandlung – je nach System laut Hersteller.'}</p>
        </ShopCard>
      )}
      {nav(3, 0, '')}
      </div>
    </>
  );
}
