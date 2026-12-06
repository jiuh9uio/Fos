import { AlignJustify as TiAlignJustify, Grid3x3 as TiGrid3x3, Map as TiMap, Square as TiSquare, Trees as TiTrees } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LineLaserBar } from '../ui/LineLaser';
import { MeasurePicker } from './MeasurePicker';
import { PositionList } from '../ui/PositionList';
import { useSearchParams } from 'react-router-dom';
import { Crosshair, Printer } from 'lucide-react';
import { deck, type DeckInput, type DeckResult } from '../calc/deck';
import { herringbone, plankRows, type HerringboneAlign, type HerringboneResult, type PlankRowResult, type Room } from '../calc/flooring';
import { layPattern, PATTERNS, type PatternId, type PatternResult } from '../calc/parquet';
import { deckShopping, FLOOR_SHOP_DEFAULTS, floorShopping, TILE_SHOP_DEFAULTS, tileShopping, type FloorPiece, type FloorShopOptions, type TileShopOptions } from '../calc/shopping';
import { fmt } from '../core/num';
import { fmtArea, fmtLength } from '../core/units';
import { useSettings } from '../store/settings';
import { useProjects } from '../store/projects';
import { useModuleState } from '../store/useModuleState';
import { FloorPlanner } from './FloorPlanner';
import { attempt, PatternThumb, PlanFrame, ShopCard, Slider, TileQuickCalcLink } from './FloorShared';
import { normalizeWall, WALL_DEFAULTS, WallPlanner, type WallState } from './WallPlanner';
import { tilesForArea } from '../calc/tiles';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps, Tabs } from '../ui/components';
import { Deck3D } from '../ui/Scenes3D';

export const FLOOR_MODULE = 'boden';

interface FloorState {
  tab: 'planer' | 'fischgraet' | 'dielen' | 'muster' | 'fliesen' | 'terrasse' | 'wand';
  room: Room;
  gap: number;
  hb: { plankLength: number; plankWidth: number; direction: 'laenge' | 'breite'; diagonal: boolean; align: HerringboneAlign; wastePercent: number };
  rows: { plankLength: number; plankWidth: number; direction: 'laenge' | 'breite'; minPiece: number; minRowWidth: number; wastePercent: number; minStagger?: number };
  mu: { pattern: PatternId; plankLength: number; plankWidth: number; direction: 'laenge' | 'breite'; diagonal: boolean; offsetX: number; offsetY: number; wastePercent: number };
  shop: FloorShopOptions;
  tile: { pattern: 'parallel' | 'englisch' | 'drittel'; direction: 'laenge' | 'breite'; diagonal: boolean; offsetX: number; offsetY: number; wastePercent: number };
  tileShop: TileShopOptions;
  deck: DeckInput;
  wall: WallState;
}

const DEFAULTS: FloorState = {
  tab: 'planer',
  room: { length: 4500, width: 3600, cutLength: 0, cutWidth: 0 },
  gap: 10,
  hb: { plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, align: 'auto', wastePercent: 10 },
  rows: { plankLength: 2200, plankWidth: 180, direction: 'laenge', minPiece: 300, minRowWidth: 60, wastePercent: 5 },
  mu: { pattern: 'chevron45', plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10 },
  shop: FLOOR_SHOP_DEFAULTS,
  tile: { pattern: 'englisch', direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10 },
  tileShop: TILE_SHOP_DEFAULTS,
  wall: WALL_DEFAULTS,
  deck: { length: 4000, width: 3000, boardWidth: 140, boardLength: 4000, gap: 5, joistSpacing: 500, overhang: 50, supportSpacing: 800, screwsPerCrossing: 2, slopePercent: 2, wastePercent: 5 },
};

/** Gemeinsamer Rahmen aller Verlegepläne: Bildausschnitt mit Platz für die Maßketten. */
function planViewBox(room: Room): string {
  const m = Math.max(room.length, room.width) * 0.11;
  return `${-m} ${-m} ${room.length + m * 1.4} ${room.width + m * 1.4}`;
}

/** Raumumriss und Maßketten über dem Belag. */
function PlanDecor({ room }: { room: Room }) {
  const big = Math.max(room.length, room.width);
  const m = big * 0.11, fs = big * 0.032, sw = big / 260;
  const cut = room.cutLength > 0 && room.cutWidth > 0;
  const outline = cut
    ? `0,0 ${room.length},0 ${room.length},${room.width - room.cutWidth} ${room.length - room.cutLength},${room.width - room.cutWidth} ${room.length - room.cutLength},${room.width} 0,${room.width}`
    : `0,0 ${room.length},0 ${room.length},${room.width} 0,${room.width}`;
  const dx = -m * 0.55, dy = -m * 0.55, t = fs * 0.45;
  return (
    <>
      <polygon points={outline} className="tile-outline" strokeWidth={sw * 2} />
      <g className="tile-dim" strokeWidth={sw * 0.5}>
        <line x1={0} y1={dy} x2={room.length} y2={dy} /><line x1={0} y1={dy - t} x2={0} y2={dy + t} /><line x1={room.length} y1={dy - t} x2={room.length} y2={dy + t} />
        <text x={room.length / 2} y={dy - fs * 0.6} fontSize={fs} textAnchor="middle">{fmt(room.length / 1000, 2)} m</text>
        <line x1={dx} y1={0} x2={dx} y2={room.width} /><line x1={dx - t} y1={0} x2={dx + t} y2={0} /><line x1={dx - t} y1={room.width} x2={dx + t} y2={room.width} />
        <text x={dx - fs * 0.6} y={room.width / 2} fontSize={fs} textAnchor="middle" transform={`rotate(-90 ${dx - fs * 0.6} ${room.width / 2})`}>{fmt(room.width / 1000, 2)} m</text>
      </g>
    </>
  );
}
const pieceStroke = (room: Room) => Math.max(room.length, room.width) / 430;

/** Verlegeplan Fischgrät: gezeichnet werden exakt die berechneten, am Raum geschnittenen Stabpolygone (1 Einheit = 1 mm). */
export function HerringboneSvg({ r, room }: { r: HerringboneResult; room: Room }) {
  return (
    <svg className="sheet-svg tile-svg" viewBox={planViewBox(room)} role="img" aria-label={`Fischgrät-Verlegeplan mit ${r.pieces.length} Stäben`}>
      {r.pieces.map((p, i) => p.polys.map((poly, j) => (
        <polygon key={`${i}-${j}`} data-plank={p.kind} data-full={p.full ? '1' : '0'} points={poly.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')} className={`plan-piece ${p.full ? `full tone-${p.kind === 'A' ? 0 : 1}` : 'cutp'}`} strokeWidth={pieceStroke(room)} />
      )))}
      <PlanDecor room={room} />
    </svg>
  );
}

export function RowsSvg({ r, room, plankLength }: { r: PlankRowResult; room: Room; plankLength?: number }) {
  // Rechenkoordinaten: x = Verlegerichtung. Bei Querverlegung für die Anzeige zurücktauschen.
  const rect = (x: number, y: number, w: number, h: number) => (r.swapped ? { x: y, y: x, width: h, height: w } : { x, y, width: w, height: h });
  const full = (len: number) => plankLength === undefined || len >= plankLength - 0.01;
  return (
    <svg className="sheet-svg tile-svg" viewBox={planViewBox(room)} role="img" aria-label={`Verlegeplan mit ${r.rowCount} Dielenreihen`}>
      {r.rows.map((row, i) => row.segments.map((sg, j) => <rect key={`${i}-${j}`} data-seg data-full={full(sg.length) ? '1' : '0'} {...rect(row.x0 + sg.x, row.y, sg.length, row.width)} className={`plan-piece ${full(sg.length) ? `full tone-${i % 2}` : 'cutp'}`} strokeWidth={pieceStroke(room)} />))}
      <PlanDecor room={room} />
    </svg>
  );
}

export function DeckSvg({ d, r }: { d: DeckInput; r: DeckResult }) {
  const pad = Math.max(d.length, d.width) * 0.03;
  const jw = Math.max(d.length / 120, 30);
  const span = d.length - 2 * d.overhang;
  return (
    <svg className="sheet-svg floor-svg" viewBox={`${-pad} ${-pad} ${d.length + 2 * pad} ${Math.max(d.width, r.coveredWidth) + 2 * pad}`} role="img" aria-label={`Terrassenplan: ${r.rows} Dielenreihen auf ${r.joists} Unterkonstruktionsbalken`}>
      {Array.from({ length: r.rows }, (_, i) => <rect key={i} data-board x={0} y={i * (d.boardWidth + d.gap)} width={d.length} height={d.boardWidth} className="plank plank-A" />)}
      {Array.from({ length: r.joists }, (_, i) => <rect key={`j${i}`} data-joist x={(r.joistAt[i] ?? d.overhang + (i * span) / Math.max(1, r.joists - 1)) - jw / 2} y={0} width={jw} height={d.width} className="joist" />)}
      <rect x={0} y={0} width={d.length} height={d.width} className="deck-outline" />
    </svg>
  );
}

function RoomFields({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const set = (p: Partial<Room>) => patch({ room: { ...s.room, ...p } });
  return (
    <Card title="Raum (Aufmaß)">
      <div className="form-grid">
        <NumField label="Raumlänge" length value={s.room.length} onChange={(v) => set({ length: v })} />
        <NumField label="Raumbreite" length value={s.room.width} onChange={(v) => set({ width: v })} />
        <NumField label="Dehnfuge zur Wand" length value={s.gap} onChange={(v) => patch({ gap: v })} help="laut Hersteller, häufig 10–15 mm" />
      </div>
      <details className="advanced" open={s.room.cutLength > 0 && s.room.cutWidth > 0}>
        <summary>L-förmiger Raum: Aussparung in einer Ecke</summary>
        <div className="form-grid">
          <NumField label="Aussparung in Raumlänge" length value={s.room.cutLength} onChange={(v) => set({ cutLength: v })} help="0 = rechteckiger Raum" />
          <NumField label="Aussparung in Raumbreite" length value={s.room.cutWidth} onChange={(v) => set({ cutWidth: v })} />
        </div>
        <p className="muted small">Die Aussparung liegt in der Zeichnung unten rechts. Andere Raumformen (Nischen, schräge Wände) sind noch nicht abgebildet – solche Räume in Teilflächen aufteilen.</p>
      </details>
    </Card>
  );
}

function Herringbone({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const { lengthUnit: lu } = useSettings();
  const set = (p: Partial<FloorState['hb']>) => patch({ hb: { ...s.hb, ...p } });
  const { value: r, error } = attempt(() => herringbone({ room: s.room, gap: s.gap, ...s.hb }));
  return (
    <>
      <Card title="Fischgrät">
        <div className="form-grid">
          <NumField label="Stablänge" length value={s.hb.plankLength} onChange={(v) => set({ plankLength: v })} />
          <NumField label="Stabbreite" length value={s.hb.plankWidth} onChange={(v) => set({ plankWidth: v })} />
          <SelectField label="Verlegeart" value={s.hb.diagonal ? 'diagonal' : s.hb.direction} onChange={(v) => (v === 'diagonal' ? set({ diagonal: true }) : set({ diagonal: false, direction: v as 'laenge' | 'breite' }))} options={[{ value: 'laenge', label: 'Zickzack entlang der Raumlänge' }, { value: 'breite', label: 'Zickzack entlang der Raumbreite' }, { value: 'diagonal', label: 'Stäbe parallel zu den Wänden (Muster diagonal)' }]} />
          {!s.hb.diagonal && <SelectField<HerringboneAlign> label="Ausrichtung zur Raummitte" value={s.hb.align} onChange={(v) => set({ align: v })} options={[{ value: 'auto', label: 'Empfehlung (breitere Randstücke)' }, { value: 'spitze', label: 'Zickzack-Spitze auf Raummitte' }, { value: 'bahn', label: 'Bahnmitte auf Raummitte' }]} />}
          <NumField label="Verschnittzuschlag" unit="%" value={s.hb.wastePercent} onChange={(v) => set({ wastePercent: v })} help="Fischgrät üblich 10–15 % (Erfahrungswert)" />
        </div>
      </Card>
      {error && <Errors errors={[error]} />}
      {r && (
        <>
          <Card title="Verlegeplan" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
            <PlanFrame full="Ganze Stäbe (zwei Töne = links / rechts)" cutLabel="Zuschnitte" size={`${fmt(s.hb.plankLength / 10, 1)} × ${fmt(s.hb.plankWidth / 10, 1)} cm`} summary={[
              { label: 'Ganze / zugeschnitten', value: <span data-count>{r.fullA + r.fullB} <small>/ {r.cutA + r.cutB}</small></span> },
              { label: `Stäbe links / rechts inkl. ${fmt(s.hb.wastePercent, 1)} % Reserve`, value: <span data-need>{r.needA} <small>/ {r.needB}</small></span> },
              { label: 'Verlegefläche', value: fmtArea(r.netArea, lu) },
            ]}>
              <HerringboneSvg r={r} room={s.room} />
            </PlanFrame>
            <div className="stats">
              <Stat label="Einkaufsmenge" value={fmtArea(r.purchaseArea, lu)} sub={`rechnerische Untergrenze ${r.minPlanks} Stäbe`} />
              <Stat label="Bahnbreite" value={fmtLength(r.stripWidth, lu)} sub={`Versatz je Stab ${fmtLength(r.stepLength, lu)}`} />
              {!s.hb.diagonal && <Stat label="Randstreifen an der Wand" value={fmtLength(r.edgeStrip, lu)} sub={r.align === 'spitze' ? 'Spitze auf Raummitte' : 'Bahnmitte auf Raummitte'} />}
            </div>
            {!s.hb.diagonal && s.hb.align === 'auto' && (
              <Notice>
                Empfohlen: <strong>{r.align === 'spitze' ? 'Zickzack-Spitze' : 'Bahnmitte'} auf die Raummitte</strong> legen.
                Vergleich – {r.alternatives.map((a) => `${a.align === 'spitze' ? 'Spitze mittig' : 'Bahn mittig'}: ${a.planks} Stäbe, Randstreifen ${fmtLength(a.edgeStrip, lu)}`).join(' · ')}.
                In beiden Fällen ist das Bild zur Raummitte symmetrisch; gewählt wird die Variante ohne schmale Anschnitte an den Längswänden.
              </Notice>
            )}
            {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <Notice>
              Jeder angeschnittene Stab ist als ganzer Stab gezählt; Abschnitte lassen sich bei Fischgrät nur teilweise wiederverwenden. Bei Nut-Feder- oder Klickparkett gibt es linke und rechte Stäbe – beide Sorten getrennt bestellen.
              Verlegung von der Raummitte aus an einer Richtschnur beginnen; Wände sind selten parallel, deshalb vor dem Start die Randstücke an beiden Wänden prüfen.
            </Notice>
            <Steps steps={r.steps} formula={['Bahnbreite = L / √2', 'Versatz je Stab in Laufrichtung = B · √2', 'Untergrenze = Fläche / (L · B)']} />
          </Card>
          <FloorShop s={s} patch={patch} name="Fischgrät" netArea={r.netArea} pieces={[{ label: 'Stab links (A)', length: s.hb.plankLength, width: s.hb.plankWidth, need: r.needA }, { label: 'Stab rechts (B)', length: s.hb.plankLength, width: s.hb.plankWidth, need: r.needB }]} />
        </>
      )}
    </>
  );
}

function PlankRows({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const { lengthUnit: lu } = useSettings();
  const set = (p: Partial<FloorState['rows']>) => patch({ rows: { ...s.rows, ...p } });
  const { value: r, error } = attempt(() => plankRows({ room: s.room, gap: s.gap, ...s.rows, minStagger: s.rows.minStagger ?? 300 }));
  return (
    <>
      <Card title="Schiffsboden: Dielen, Parkett, Laminat (Reihenverlegung)">
        <div className="form-grid">
          <NumField label="Dielenlänge" length value={s.rows.plankLength} onChange={(v) => set({ plankLength: v })} />
          <NumField label="Dielenbreite (Deckmaß)" length value={s.rows.plankWidth} onChange={(v) => set({ plankWidth: v })} />
          <SelectField label="Verlegerichtung" value={s.rows.direction} onChange={(v) => set({ direction: v })} options={[{ value: 'laenge', label: 'entlang der Raumlänge' }, { value: 'breite', label: 'entlang der Raumbreite' }]} />
          <NumField label="Mindestlänge Anfangs-/Endstück" length value={s.rows.minPiece} onChange={(v) => set({ minPiece: v })} help="laut Hersteller, häufig 300–400 mm" />
          <NumField label="Mindest-Stoßversatz benachbarter Reihen" length value={s.rows.minStagger ?? 300} onChange={(v) => set({ minStagger: v })} help="laut Verlegeanleitung; verhindert Kreuzfugen. 0 = nicht prüfen" />
          <NumField label="Mindestbreite Randreihe" length value={s.rows.minRowWidth} onChange={(v) => set({ minRowWidth: v })} />
          <NumField label="Verschnittzuschlag" unit="%" value={s.rows.wastePercent} onChange={(v) => set({ wastePercent: v })} />
        </div>
      </Card>
      {error && <Errors errors={[error]} />}
      {r && (
        <Card title="Verlegeplan" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
          <PlanFrame full="Ganze Dielen" cutLabel="Zuschnitte und Reststücke" size={`${fmt(s.rows.plankLength / 10, 1)} × ${fmt(s.rows.plankWidth / 10, 1)} cm`} summary={[
            { label: 'Dielen im Plan', value: <span data-count>{r.planksUsed}</span> },
            { label: `Dielen inkl. ${fmt(s.rows.wastePercent, 1)} % Reserve`, value: <span data-need>{r.need}</span> },
            { label: 'Verlegefläche', value: fmtArea(r.netArea, lu) },
          ]}>
            <RowsSvg r={r} room={s.room} plankLength={s.rows.plankLength} />
          </PlanFrame>
          <div className="stats">
            <Stat label="Einkaufsmenge" value={fmtArea(r.purchaseArea, lu)} />
            <Stat label="Reihen" value={r.rowCount} />
            <Stat label="Erste / letzte Reihe" value={`${fmtLength(r.firstRowWidth, lu, false)} / ${fmtLength(r.lastRowWidth, lu)}`} />
          </div>
          {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
          <Steps steps={r.steps} formula={['Reihen = aufrunden(Verlegebreite / Dielenbreite)', 'Letzte Reihe = Verlegebreite − (Reihen − 1) · Dielenbreite']} />
        </Card>
      )}
      {r && <FloorShop s={s} patch={patch} name="Dielenboden" netArea={r.netArea} pieces={[{ label: 'Diele', length: s.rows.plankLength, width: s.rows.plankWidth, need: r.need }]} />}
    </>
  );
}

function Deck({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const { lengthUnit: lu } = useSettings();
  const d = s.deck;
  const set = (p: Partial<DeckInput>) => patch({ deck: { ...d, ...p } });
  const { value: r, error } = attempt(() => deck(d));
  return (
    <>
      <Card title="Terrasse">
        <div className="form-grid">
          <NumField label="Länge (in Dielenrichtung)" length value={d.length} onChange={(v) => set({ length: v })} />
          <NumField label="Breite (quer zu den Dielen)" length value={d.width} onChange={(v) => set({ width: v })} />
          <NumField label="Dielenbreite" length value={d.boardWidth} onChange={(v) => set({ boardWidth: v })} />
          <NumField label="Lieferlänge der Dielen" length value={d.boardLength} onChange={(v) => set({ boardLength: v })} />
          <NumField label="Fugenbreite" length value={d.gap} onChange={(v) => set({ gap: v })} help="laut Hersteller, holzarten- und feuchteabhängig" />
          <NumField label="Max. Achsabstand Unterkonstruktion" length value={d.joistSpacing} onChange={(v) => set({ joistSpacing: v })} help="laut Dielenhersteller, häufig 400–500 mm" />
        </div>
        <details className="advanced">
          <summary>Erweiterte Einstellungen</summary>
          <div className="form-grid">
            <NumField label="Dielenüberstand am Rand" length value={d.overhang} onChange={(v) => set({ overhang: v })} />
            <NumField label="Max. Abstand der Auflager" length value={d.supportSpacing} onChange={(v) => set({ supportSpacing: v })} help="Stelzlager / Platten unter der Unterkonstruktion" />
            <NumField label="Schrauben je Kreuzungspunkt" value={d.screwsPerCrossing} onChange={(v) => set({ screwsPerCrossing: v })} />
            <NumField label="Gefälle" unit="%" value={d.slopePercent} onChange={(v) => set({ slopePercent: v })} />
            <NumField label="Verschnittzuschlag Dielen" unit="%" value={d.wastePercent} onChange={(v) => set({ wastePercent: v })} />
          </div>
        </details>
        {r && <PositionList id="balken" item="Balken" where="Abstand der Balkenachse vom Terrassenanfang (in Dielenrichtung)" note="Zusätzliche Balken an Dielenstößen rechnet das Programm weiter dazu." auto={r.manual ? [] : r.joistAt} values={d.joistPositions} lo={0} hi={d.length} onChange={(v) => set({ joistPositions: v })} />}
      </Card>
      {error && <Errors errors={[error]} />}
      {r && (
        <Card title="Material und Plan" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
          <div className="d3-stage d3-narrow no-print"><Deck3D d={d} r={r} /></div>
          <DeckSvg d={d} r={r} />
          <p className="muted small">Draufsicht: Dielen waagerecht, Unterkonstruktion (dunkel) quer darunter. Rahmen = Sollmaß.</p>
          <div className="stats">
            <Stat primary label="Dielen" value={r.boardsNeed} sub={`${r.rows} Reihen · ${fmt(r.runningMeters, 1)} lfm netto`} />
            <Stat primary label="Unterkonstruktion" value={`${r.joists + r.jointJoists} Balken`} sub={`je ${fmtLength(d.width, lu)} · ${fmt(r.joistMeters, 1)} lfm`} />
            <Stat label={r.manual ? 'Größter Achsabstand' : 'Achsabstand tatsächlich'} value={fmtLength(r.joistSpacingActual, lu)} />
            <Stat label="Auflager" value={r.supports} sub={`${r.supportsPerJoist} je Balken`} />
            <Stat label="Schrauben" value={r.screws} sub="ohne Zuschlag" />
            <Stat label="Letzte Diele" value={fmtLength(r.lastBoardWidth, lu)} sub={r.widthExcess > 0.05 ? `Belag ${fmtLength(r.widthExcess, lu)} breiter als Sollmaß` : 'geht genau auf'} />
            <Stat label="Höhenunterschied (Gefälle)" value={fmtLength(r.slopeHeight, lu)} />
            <Stat label="Fläche" value={fmtArea(r.area, lu)} sub={`Dielen ohne Stoß-Verschnitt mind. ${r.boardsMin}`} />
          </div>
          {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
          <Notice>Mengenermittlung ohne statischen Nachweis. Achs- und Auflagerabstände, Fugenbreiten und Schraubentyp gibt der Dielen- bzw. Systemhersteller vor; aufgeständerte Terrassen und Balkone benötigen eine Bemessung.</Notice>
          <Steps steps={r.steps} formula={['Reihen = aufrunden((B + Fuge) / (Dielenbreite + Fuge))', 'UK-Balken = aufrunden((L − 2 · Überstand) / Achsabstand) + 1', 'Schrauben = Reihen · Balken · Schrauben je Kreuzung']} />
        </Card>
      )}
      {r && <ShopCard title={`Terrasse ${fmt(d.length / 1000, 2)} × ${fmt(d.width / 1000, 2)} m`} source="Terrasse" items={deckShopping(d, r)}><p className="muted small no-print">Nicht enthalten: Unterbau (Schotter, Vlies), Abstandhalter, Randabschluss und Holzschutz.</p></ShopCard>}
    </>
  );
}

/** Verlegeplan eines Musters oder Fliesenrasters: gezeichnet werden exakt die berechneten, am Raum geschnittenen Polygone. */
export function PatternSvg({ r, room, flat = false }: { r: PatternResult; room: Room; flat?: boolean }) {
  return (
    <svg className="sheet-svg tile-svg" viewBox={planViewBox(room)} role="img" aria-label={`Verlegeplan: ${r.full} ganze Stücke, ${r.cut} Zuschnitte`}>
      {r.pieces.map((p, i) => p.polys.map((poly, j) => (
        <polygon key={`${i}-${j}`} data-piece={p.kind} data-full={p.full ? '1' : '0'} points={poly.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')} className={`plan-piece ${p.full ? `full tone-${flat ? 0 : p.tone}` : 'cutp'}`} strokeWidth={pieceStroke(room)} />
      )))}
      <PlanDecor room={room} />
    </svg>
  );
}

interface GalleryItem { key: string; name: string; group: string; description: string }
const GALLERY: GalleryItem[] = [
  ...PATTERNS.filter((p) => p.group === 'Fischgrät').map((p) => ({ key: p.id as string, name: p.name, group: p.group as string, description: p.description })),
  { key: 'schiffsboden', name: 'Schiffsboden', group: 'Verbände', description: 'Unregelmäßiger (wilder) Verband: Reststück einer Reihe beginnt die nächste.' },
  ...PATTERNS.filter((p) => p.group !== 'Fischgrät').map((p) => ({ key: p.id as string, name: p.name, group: p.group as string, description: p.description })),
];
function FloorShop({ s, patch, pieces, netArea, name }: { s: FloorState; patch: (p: Partial<FloorState>) => void; pieces: FloorPiece[]; netArea: number; name: string }) {
  const set = (p: Partial<FloorShopOptions>) => patch({ shop: { ...s.shop, ...p } });
  const { value, error } = attempt(() => floorShopping(pieces, netArea, s.room, s.shop));
  return (
    <ShopCard title={`${name} ${fmt(s.room.length / 1000, 2)} × ${fmt(s.room.width / 1000, 2)} m`} source="Boden" items={value ?? null} error={error}>
      <div className="form-grid no-print">
        <NumField label="Stück je Paket" value={s.shop.perPack} onChange={(v) => set({ perPack: v })} help="0 = Einzelstücke" />
        <NumField label="Türbreiten zusammen" length value={s.shop.doorWidth} onChange={(v) => set({ doorWidth: v })} help="dort keine Sockelleiste" />
        <NumField label="Länge Sockelleiste" length value={s.shop.skirtingLength} onChange={(v) => set({ skirtingLength: v })} />
        <NumField label="Zuschlag Sockelleisten" unit="%" value={s.shop.skirtingWastePercent} onChange={(v) => set({ skirtingWastePercent: v })} />
        <label className="check"><input type="checkbox" checked={s.shop.underlay} onChange={(e) => set({ underlay: e.target.checked })} /> schwimmend verlegt (Dämmunterlage)</label>
      </div>
      <p className="muted small no-print">Kleber, Grundierung und Oberflächenbehandlung hängen vom System ab und stehen nicht in der Liste – Verbrauch laut Hersteller auf die Verlegefläche umrechnen.</p>
    </ShopCard>
  );
}

function Tiles({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const { lengthUnit: lu } = useSettings();
  const t = s.tile, o = s.tileShop;
  const set = (p: Partial<FloorState['tile']>) => patch({ tile: { ...t, ...p } });
  const setO = (p: Partial<TileShopOptions>) => patch({ tileShop: { ...o, ...p } });
  // Raster = Fliese + eine Fugenbreite; gezeichnet wird das Raster, die Fuge liegt auf den Linien
  const { value: r, error } = attempt(() => layPattern({ pattern: t.pattern, room: s.room, gap: s.gap, plankLength: o.tileLength + o.jointWidth, plankWidth: o.tileWidth + o.jointWidth, direction: t.direction, diagonal: t.diagonal, offsetX: t.offsetX, offsetY: t.offsetY, wastePercent: t.wastePercent }));
  const need = r ? r.kinds[0].need : 0;
  // Gegenprobe mit der Flächenformel der Schnellrechner (calc/tiles.ts) – ohne Verlegeplan, ohne Zuschnitt-Zählung
  const byArea = r ? attempt(() => tilesForArea({ area: r.netArea / 1e6, length: o.tileLength, width: o.tileWidth, joint: o.jointWidth, wastePercent: t.wastePercent })).value : undefined;
  const shop = r ? attempt(() => tileShopping(need, r.netArea, s.room, o)) : { value: undefined, error: undefined };
  const span = Math.max(50, Math.round(o.tileLength / 5) * 5);
  return (
    <>
      <Card title="Fliesen">
        <div className="form-grid">
          <NumField label="Fliesenlänge" length value={o.tileLength} onChange={(v) => setO({ tileLength: v })} />
          <NumField label="Fliesenbreite" length value={o.tileWidth} onChange={(v) => setO({ tileWidth: v })} />
          <NumField label="Fugenbreite" length value={o.jointWidth} onChange={(v) => setO({ jointWidth: v })} help="laut Fliesenhersteller" />
          <SelectField label="Verband" value={t.pattern} onChange={(v) => set({ pattern: v, offsetX: 0, offsetY: 0 })} options={[{ value: 'parallel', label: 'Kreuzfuge' }, { value: 'englisch', label: 'Halbverband' }, { value: 'drittel', label: 'Drittelverband' }]} />
          <SelectField label="Richtung" value={t.direction} onChange={(v) => set({ direction: v })} options={[{ value: 'laenge', label: 'Fliesenlänge entlang der Raumlänge' }, { value: 'breite', label: 'Fliesenlänge entlang der Raumbreite' }]} />
          <SelectField label="Verlegung" value={t.diagonal ? 'diagonal' : 'gerade'} onChange={(v) => set({ diagonal: v === 'diagonal' })} options={[{ value: 'gerade', label: 'gerade zur Wand' }, { value: 'diagonal', label: 'diagonal (45°)' }]} />
          <NumField label="Verschnittzuschlag" unit="%" value={t.wastePercent} onChange={(v) => set({ wastePercent: v })} help="Erfahrungswert, diagonal höher ansetzen" />
        </div>
        <p className="muted small">Die „Dehnfuge zur Wand“ oben ist hier die Randfuge. Bei großformatigen Fliesen gibt der Hersteller oft einen höchstzulässigen Versatz vor – dann Drittelverband statt Halbverband wählen.</p>
      </Card>
      {error && <Errors errors={[error]} />}
      {r && (
        <Card title="Verlegeplan" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
          <PlanFrame full="Ganze Fliesen" cutLabel="Zuschnitte" size={`${fmt(o.tileLength / 10, 1)} × ${fmt(o.tileWidth / 10, 1)} cm`} slidersOpen={t.offsetX !== 0 || t.offsetY !== 0}
            sliders={<>
              <div className="slider-row">
                <Slider label="Raster verschieben →" value={t.offsetX} min={-span} max={span} onChange={(v) => set({ offsetX: v })} />
                <Slider label="Raster verschieben ↓" value={t.offsetY} min={-span} max={span} onChange={(v) => set({ offsetY: v })} />
                <button className="btn" disabled={t.offsetX === 0 && t.offsetY === 0} onClick={() => set({ offsetX: 0, offsetY: 0 })}><Crosshair size={16} /> Zentrieren</button>
              </div>
              <p className="muted small">Das Raster so verschieben, dass an gegenüberliegenden Wänden gleich breite Zuschnitte entstehen und keine schmalen Streifen bleiben. Die Stückzahlen rechnen mit.</p>
            </>}
            summary={[
              { label: 'Ganze / zugeschnitten', value: <span data-count>{r.full} <small>/ {r.cut}</small></span> },
              { label: `Fliesen inkl. ${fmt(t.wastePercent, 1)} % Reserve`, value: <span data-need>{need}</span> },
              { label: 'Verlegefläche', value: fmtArea(r.netArea, lu) },
            ]}>
            <PatternSvg r={r} room={s.room} flat />
          </PlanFrame>
          {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
          {byArea && <p className="muted small" data-by-area>Nur aus der Fläche gerechnet (wie der Schnellrechner „Fliesenbedarf“): {byArea.count} Fliesen. Der Verlegeplan zählt die Zuschnitte einzeln und liegt deshalb meist darüber.</p>}
          <Steps steps={r.steps} formula={['Rastermaß = Fliesenmaß + Fugenbreite', 'Bedarf = aufrunden(ganze · (1 + Zuschlag)) + Zuschnitte (gerade verlegt: Reststücke werden in der nächsten Reihe weiterverwendet)']} />
        </Card>
      )}
      <TileQuickCalcLink />
      {r && (
        <ShopCard title={`Fliesen ${fmt(s.room.length / 1000, 2)} × ${fmt(s.room.width / 1000, 2)} m`} source="Fliesen" items={shop.value ?? null} error={shop.error}>
          <div className="form-grid no-print">
            <NumField label="Stück je Paket" value={o.perPack} onChange={(v) => setO({ perPack: v })} help="0 = Einzelstücke" />
            <NumField label="Kleberverbrauch" unit="kg/m²" value={o.adhesivePerM2} onChange={(v) => setO({ adhesivePerM2: v })} help="laut Datenblatt, zur Zahnung passend" />
            <NumField label="Sackgröße Kleber" unit="kg" value={o.adhesiveBag} onChange={(v) => setO({ adhesiveBag: v })} />
            <NumField label="Zuschlag Kleber" unit="%" value={o.adhesiveWastePercent} onChange={(v) => setO({ adhesiveWastePercent: v })} help="0 = Verbrauch laut Datenblatt" />
            <NumField label="Fugentiefe" length value={o.jointDepth} onChange={(v) => setO({ jointDepth: v })} help="etwa Fliesendicke" />
            <NumField label="Dichte Fugenmörtel" unit="kg/dm³" value={o.groutDensity} onChange={(v) => setO({ groutDensity: v })} help="laut Datenblatt" />
            <NumField label="Gebinde Fugenmörtel" unit="kg" value={o.groutBag} onChange={(v) => setO({ groutBag: v })} />
            <NumField label="Zuschlag Fugenmörtel" unit="%" value={o.groutWastePercent} onChange={(v) => setO({ groutWastePercent: v })} help="0 = Verbrauch laut Datenblatt" />
            <NumField label="Türbreiten zusammen" length value={o.doorWidth} onChange={(v) => setO({ doorWidth: v })} />
            <NumField label="Länge Sockelfliese" length value={o.skirtingTileLength} onChange={(v) => setO({ skirtingTileLength: v })} help="0 = kein Sockel" />
            {o.skirtingTileLength > 0 && <NumField label="Zuschlag Sockelfliesen" unit="%" value={o.skirtingWastePercent} onChange={(v) => setO({ skirtingWastePercent: v })} />}
          </div>
          <p className="muted small no-print">Nicht enthalten: Grundierung, Abdichtung in Nassbereichen, Entkopplung, Ausgleichsmasse und Schienen – je nach Untergrund erforderlich.</p>
        </ShopCard>
      )}
    </>
  );
}

function selectedKey(s: FloorState): string {
  return s.tab === 'fischgraet' ? 'fischgraet1' : s.tab === 'dielen' ? 'schiffsboden' : s.mu.pattern;
}

function PatternGallery({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const sel = selectedKey(s);
  const pick = (key: string) => {
    if (key === 'fischgraet1') patch({ tab: 'fischgraet' });
    else if (key === 'schiffsboden') patch({ tab: 'dielen' });
    else patch({ tab: 'muster', mu: { ...s.mu, pattern: key as PatternId, offsetX: 0, offsetY: 0 } });
  };
  const groups = [...new Set(GALLERY.map((g) => g.group))];
  return (
    <Card title="Verlegemuster" className="no-print">
      {groups.map((g) => (
        <div key={g} className="pattern-group">
          <h4>{g}</h4>
          <div className="pattern-grid" role="radiogroup" aria-label={g}>
            {GALLERY.filter((x) => x.group === g).map((x) => (
              <button key={x.key} type="button" role="radio" aria-checked={sel === x.key} className={`pattern-card ${sel === x.key ? 'active' : ''}`} onClick={() => pick(x.key)} title={x.description}>
                <PatternThumb id={x.key} />
                <span>{x.name}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="muted small">Tafelparkett (z. B. Versailles-Tafeln), Friese und Bordüren sind noch nicht berechenbar – dafür die Fläche innerhalb des Frieses als Raum eingeben.</p>
    </Card>
  );
}

function PatternPlan({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const { lengthUnit: lu } = useSettings();
  const m = s.mu;
  const set = (p: Partial<FloorState['mu']>) => patch({ mu: { ...m, ...p } });
  const meta = PATTERNS.find((p) => p.id === m.pattern) ?? PATTERNS[0];
  const { value: r, error } = attempt(() => layPattern({ room: s.room, gap: s.gap, ...m }));
  const span = Math.max(50, Math.round(m.plankLength / 5) * 5);
  return (
    <>
      <Card title={meta.name}>
        <p className="muted">{meta.description}</p>
        <div className="form-grid">
          <NumField label="Stablänge" length value={m.plankLength} onChange={(v) => set({ plankLength: v })} help={m.pattern.startsWith('chevron') ? 'an der langen Kante gemessen' : undefined} />
          <NumField label="Stabbreite" length value={m.plankWidth} onChange={(v) => set({ plankWidth: v })} />
          <SelectField label="Richtung" value={m.direction} onChange={(v) => set({ direction: v })} options={[{ value: 'laenge', label: 'entlang der Raumlänge' }, { value: 'breite', label: 'entlang der Raumbreite' }]} />
          <SelectField label="Verlegung" value={m.diagonal ? 'diagonal' : 'gerade'} onChange={(v) => set({ diagonal: v === 'diagonal' })} options={[{ value: 'gerade', label: 'gerade zur Wand' }, { value: 'diagonal', label: 'diagonal (45° gedreht)' }]} />
          <NumField label="Verschnittzuschlag" unit="%" value={m.wastePercent} onChange={(v) => set({ wastePercent: v })} help="Erfahrungswert, bei Diagonal- und Fischgrätverlegung höher ansetzen" />
        </div>
      </Card>
      {error && <Errors errors={[error]} />}
      {r && (
        <Card title="Verlegeplan" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
          <PlanFrame full="Ganze Stäbe" cutLabel="Zuschnitte" size={`${fmt(m.plankLength / 10, 1)} × ${fmt(m.plankWidth / 10, 1)} cm`} slidersOpen={m.offsetX !== 0 || m.offsetY !== 0}
            sliders={<>
              <div className="slider-row">
                <Slider label="Muster verschieben →" value={m.offsetX} min={-span} max={span} onChange={(v) => set({ offsetX: v })} />
                <Slider label="Muster verschieben ↓" value={m.offsetY} min={-span} max={span} onChange={(v) => set({ offsetY: v })} />
                <button className="btn" disabled={m.offsetX === 0 && m.offsetY === 0} onClick={() => set({ offsetX: 0, offsetY: 0 })}><Crosshair size={16} /> Zentrieren</button>
              </div>
              <p className="muted small">Das Muster verschieben, bis an den Wänden keine schmalen Streifen entstehen – die Stückzahlen rechnen mit.</p>
            </>}
            summary={[
              { label: 'Ganze / zugeschnitten', value: <span data-count>{r.full} <small>/ {r.cut}</small></span> },
              { label: `Stück inkl. ${fmt(m.wastePercent, 1)} % Reserve`, value: <span data-need>{r.kinds.reduce((a, k) => a + k.need, 0)}</span> },
              { label: 'Verlegefläche', value: fmtArea(r.netArea, lu) },
            ]}>
            <PatternSvg r={r} room={s.room} />
          </PlanFrame>
          <div className="stats">
            {r.kinds.map((k) => <Stat key={k.key} label={`${k.label} ${fmtLength(k.length, lu, false)} × ${fmtLength(k.width, lu)}`} value={`${k.need} Stück`} sub={`${k.full} ganz + ${fmt(m.wastePercent, 1)} % Reserve, ${k.cut} Zuschnitte`} />)}
            <Stat label="Einkaufsmenge" value={fmtArea(r.purchaseArea, lu)} />
            {r.info.filter((x) => x.value > 0).map((x) => <Stat key={x.label} label={x.label} value={fmtLength(x.value, lu)} />)}
          </div>
          {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
          <Notice>
            Jeder Zuschnitt ist als eigener Stab gezählt, der Verschnittzuschlag kommt nur auf die ganzen Stäbe; bei Reihenverbänden werden Reststücke in der nächsten Reihe weiterverwendet. Die Rechnung ist rein geometrisch: Sortierung, Nut-Feder-Richtung (linke/rechte Stäbe), Mindeststücklängen und die Verlegevorgaben des Herstellers sind nicht berücksichtigt.
            {m.pattern.startsWith('chevron') && ' Beim französischen Fischgrät werden die Stäbe werkseitig schräg abgelängt geliefert – linke und rechte Stäbe getrennt bestellen.'}
          </Notice>
          <Steps steps={r.steps} formula={['Bedarf je Sorte = aufrunden(ganze · (1 + Zuschlag)) + Zuschnitte (Reihenverbände: Zuschnitte aus Reststücken)', 'Kontrolle: Summe der Stabflächen = Verlegefläche']} />
        </Card>
      )}
      {r && <FloorShop s={s} patch={patch} name={meta.name} netArea={r.netArea} pieces={r.kinds.map((k) => ({ label: k.label, length: k.length, width: k.width, need: k.need }))} />}
    </>
  );
}

export default function FloorPage() {
  const { state: s, patch } = useModuleState<FloorState>(FLOOR_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<FloorState>;
    return { tab: (['planer', 'fischgraet', 'dielen', 'muster', 'fliesen', 'terrasse', 'wand'] as const).find((t) => t === r.tab) ?? d.tab, gap: typeof r.gap === 'number' ? r.gap : d.gap, room: { ...d.room, ...(r.room ?? {}) }, hb: { ...d.hb, ...(r.hb ?? {}) }, rows: { ...d.rows, ...(r.rows ?? {}) }, mu: { ...d.mu, ...(r.mu ?? {}) }, shop: { ...d.shop, ...(r.shop ?? {}) }, tile: { ...d.tile, ...(r.tile ?? {}) }, tileShop: { ...d.tileShop, ...(r.tileShop ?? {}) }, deck: { ...d.deck, ...(r.deck ?? {}) }, wall: r.wall ? normalizeWall(r.wall) : d.wall };
  });
  const [params, setParams] = useSearchParams();
  const wanted = params.get('muster');
  // Projekt mit Raum: der Grundriss ist schon da – nur der Planer, keine Einzelraum-Rechner daneben
  const { activeProjectId } = useSettings();
  const project = useProjects().find((p) => p.id === activeProjectId);
  const roomPlan = !!project?.room;
  useEffect(() => { if (roomPlan && s.tab !== 'planer' && s.tab !== 'wand') patch({ tab: 'planer' }); }, [roomPlan, s.tab, patch]);
  // Einstieg über Suche und Anleitungen: Muster und Fliesen öffnen den Planer, der wilde Verband den Einzelraum-Rechner
  const [forPlanner, setForPlanner] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted) return;
    if (wanted === 'schiffsboden') patch({ tab: 'dielen' });
    else {
      patch({ tab: 'planer' });
      setForPlanner(wanted);
    }
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);
  const title = s.tab === 'wand' ? 'Wand' : s.tab === 'fischgraet' ? 'Fischgrät' : s.tab === 'dielen' ? 'Dielenboden' : s.tab === 'muster' ? (PATTERNS.find((p) => p.id === s.mu.pattern)?.name ?? 'Parkett') : s.tab === 'fliesen' ? 'Fliesen' : 'Terrasse';
  return (
    <>
      <PageHeader moduleId={FLOOR_MODULE} title="Boden & Terrasse" subtitle="Grundriss anlegen, Verlegung ausprobieren, Materialliste mitnehmen – für Fliesen, Parkett, Laminat, Terrassenplatten und Wandverkleidung" />
      <LineLaserBar hint="rechtwinklige Startlinie für Fliesen und Dielen" />
      <MeasurePicker options={[{ targetId: 'boden', kinds: ['boden', 'raum'], label: 'In den Bodenplaner' }, { targetId: 'terrasse', kinds: ['boden', 'raum'], label: 'Als Terrasse' }]} />
      {roomPlan ? (
        <>
          <Notice>Der Grundriss kommt aus dem Projekt „{project!.name}“ – Belag (Fliesen, Parkett, Laminat, Dielen) und Muster wählst du direkt im Planer. Die Einzelraum-Rechner braucht es hier nicht.</Notice>
          <Tabs<'planer' | 'wand'> value={s.tab === 'wand' ? 'wand' : 'planer'} onChange={(t) => patch({ tab: t })} tabs={[{ id: 'planer', label: 'Boden (Grundriss)' }, { id: 'wand', label: 'Wand' }]} />
        </>
      ) : (
        <Tabs<'planer' | 'parkett' | 'fliesen' | 'terrasse' | 'wand'> menu="Was möchtest du planen?" tone="bau" value={s.tab === 'terrasse' || s.tab === 'fliesen' || s.tab === 'planer' || s.tab === 'wand' ? s.tab : 'parkett'} onChange={(t) => patch({ tab: t === 'parkett' ? 'fischgraet' : t })} tabs={[{ id: 'planer', hint: 'Mehrere Räume aufzeichnen', icon: TiMap, label: 'Grundriss-Planer' }, { id: 'parkett', hint: 'Ein Raum mit Parkett oder Laminat', icon: TiAlignJustify, label: 'Einzelraum: Parkett' }, { id: 'fliesen', hint: 'Ein Raum mit Fliesen', icon: TiGrid3x3, label: 'Einzelraum: Fliesen' }, { id: 'terrasse', hint: 'Dielen für draußen', icon: TiTrees, label: 'Holzterrasse' }, { id: 'wand', hint: 'Eine Wand verkleiden', icon: TiSquare, label: 'Wand: Fliesen & Paneele' }]} />
      )}
      {s.tab === 'planer' && <FloorPlanner initialPattern={forPlanner} wall={s.wall} />}
      {s.tab === 'wand' && <WallPlanner s={s.wall} set={(p) => patch({ wall: { ...s.wall, ...p } })} />}
      {s.tab !== 'terrasse' && s.tab !== 'fliesen' && s.tab !== 'planer' && s.tab !== 'wand' && <PatternGallery s={s} patch={patch} />}
      {s.tab !== 'terrasse' && s.tab !== 'planer' && s.tab !== 'wand' && <RoomFields s={s} patch={patch} />}
      {s.tab === 'muster' && <PatternPlan s={s} patch={patch} />}
      {s.tab === 'fliesen' && <Tiles s={s} patch={patch} />}
      {s.tab === 'fischgraet' && <Herringbone s={s} patch={patch} />}
      {s.tab === 'dielen' && <PlankRows s={s} patch={patch} />}
      {s.tab === 'terrasse' && <Deck s={s} patch={patch} />}
      {s.tab !== 'planer' && <SaveBar moduleId={FLOOR_MODULE} defaultTitle={s.tab === 'wand' ? `Wand ${fmt(s.wall.width / 1000, 2)} × ${fmt(s.wall.height / 1000, 2)} m` : `${title} ${fmt((s.tab === 'terrasse' ? s.deck.length : s.room.length) / 1000, 2)} × ${fmt((s.tab === 'terrasse' ? s.deck.width : s.room.width) / 1000, 2)} m`} input={s} />}
    </>
  );
}
