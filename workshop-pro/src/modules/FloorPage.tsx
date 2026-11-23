import { Printer } from 'lucide-react';
import { deck, type DeckInput, type DeckResult } from '../calc/deck';
import { herringbone, plankRows, type Box, type HerringboneAlign, type HerringboneResult, type PlankRowResult, type Room } from '../calc/flooring';
import { CalcError, fmt } from '../core/num';
import { fmtArea, fmtLength } from '../core/units';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps, Tabs } from '../ui/components';

export const FLOOR_MODULE = 'boden';

interface FloorState {
  tab: 'fischgraet' | 'dielen' | 'terrasse';
  room: Room;
  gap: number;
  hb: { plankLength: number; plankWidth: number; direction: 'laenge' | 'breite'; diagonal: boolean; align: HerringboneAlign; wastePercent: number };
  rows: { plankLength: number; plankWidth: number; direction: 'laenge' | 'breite'; minPiece: number; minRowWidth: number; wastePercent: number };
  deck: DeckInput;
}

const DEFAULTS: FloorState = {
  tab: 'fischgraet',
  room: { length: 4500, width: 3600, cutLength: 0, cutWidth: 0 },
  gap: 10,
  hb: { plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, align: 'auto', wastePercent: 10 },
  rows: { plankLength: 2200, plankWidth: 180, direction: 'laenge', minPiece: 300, minRowWidth: 60, wastePercent: 5 },
  deck: { length: 4000, width: 3000, boardWidth: 140, boardLength: 4000, gap: 5, joistSpacing: 500, overhang: 50, supportSpacing: 800, screwsPerCrossing: 2, slopePercent: 2, wastePercent: 5 },
};

function attempt<T>(fn: () => T): { value?: T; error?: string } {
  try {
    return { value: fn() };
  } catch (e) {
    if (e instanceof CalcError) return { error: e.message };
    throw e;
  }
}

function RoomOutline({ boxes, room }: { boxes: Box[]; room: Room }) {
  const cut = room.cutLength > 0 && room.cutWidth > 0;
  const pts = cut
    ? `0,0 ${room.length},0 ${room.length},${room.width - room.cutWidth} ${room.length - room.cutLength},${room.width - room.cutWidth} ${room.length - room.cutLength},${room.width} 0,${room.width}`
    : `0,0 ${room.length},0 ${room.length},${room.width} 0,${room.width}`;
  return (
    <>
      <polygon points={pts} className="room-wall" />
      {boxes.map((b, i) => <rect key={i} x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} className="room-floor" />)}
    </>
  );
}

/** Verlegeplan Fischgrät: gezeichnet werden exakt die berechneten, am Raum geschnittenen Stabpolygone (1 Einheit = 1 mm). */
export function HerringboneSvg({ r, room }: { r: HerringboneResult; room: Room }) {
  const pad = Math.max(room.length, room.width) * 0.02;
  return (
    <svg className="sheet-svg floor-svg" viewBox={`${-pad} ${-pad} ${room.length + 2 * pad} ${room.width + 2 * pad}`} role="img" aria-label={`Fischgrät-Verlegeplan mit ${r.pieces.length} Stäben`}>
      <RoomOutline boxes={r.boxes} room={room} />
      {r.pieces.map((p, i) => p.polys.map((poly, j) => (
        <polygon key={`${i}-${j}`} data-plank={p.kind} data-full={p.full ? '1' : '0'} points={poly.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')} className={`plank plank-${p.kind} ${p.full ? '' : 'cut'}`} />
      )))}
    </svg>
  );
}

export function RowsSvg({ r, room }: { r: PlankRowResult; room: Room }) {
  // Rechenkoordinaten: x = Verlegerichtung. Bei Querverlegung für die Anzeige zurücktauschen.
  const pad = Math.max(room.length, room.width) * 0.02;
  const rect = (x: number, y: number, w: number, h: number) => (r.swapped ? { x: y, y: x, width: h, height: w } : { x, y, width: w, height: h });
  const boxes = r.swapped ? r.boxes.map((b) => ({ x0: b.y0, y0: b.x0, x1: b.y1, y1: b.x1 })) : r.boxes;
  return (
    <svg className="sheet-svg floor-svg" viewBox={`${-pad} ${-pad} ${room.length + 2 * pad} ${room.width + 2 * pad}`} role="img" aria-label={`Verlegeplan mit ${r.rowCount} Dielenreihen`}>
      <RoomOutline boxes={boxes} room={room} />
      {r.rows.map((row, i) => row.segments.map((s, j) => <rect key={`${i}-${j}`} data-seg {...rect(row.x0 + s.x, row.y, s.length, row.width)} className={`plank ${s.fromOffcut ? 'plank-B' : 'plank-A'}`} />))}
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
      {Array.from({ length: r.joists }, (_, i) => <rect key={`j${i}`} data-joist x={d.overhang + (i * span) / (r.joists - 1) - jw / 2} y={0} width={jw} height={d.width} className="joist" />)}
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
            <HerringboneSvg r={r} room={s.room} />
            <p className="muted small">Kräftig = ganze Stäbe, hell = an der Wand angeschnitten. Zwei Farben = linke und rechte Stäbe (Sorte A und B).</p>
            <div className="stats">
              <Stat primary label="Stäbe Sorte A / B" value={`${r.needA} / ${r.needB}`} sub={`inkl. ${fmt(s.hb.wastePercent, 1)} % Zuschlag`} />
              <Stat primary label="Einkaufsmenge" value={fmtArea(r.purchaseArea, lu)} sub={`Verlegefläche ${fmtArea(r.netArea, lu)}`} />
              <Stat label="Im Plan: ganz / angeschnitten" value={`${r.fullA + r.fullB} / ${r.cutA + r.cutB}`} sub={`rechnerische Untergrenze ${r.minPlanks} Stäbe`} />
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
        </>
      )}
    </>
  );
}

function PlankRows({ s, patch }: { s: FloorState; patch: (p: Partial<FloorState>) => void }) {
  const { lengthUnit: lu } = useSettings();
  const set = (p: Partial<FloorState['rows']>) => patch({ rows: { ...s.rows, ...p } });
  const { value: r, error } = attempt(() => plankRows({ room: s.room, gap: s.gap, ...s.rows }));
  return (
    <>
      <Card title="Dielen, Parkett, Laminat (Reihenverlegung)">
        <div className="form-grid">
          <NumField label="Dielenlänge" length value={s.rows.plankLength} onChange={(v) => set({ plankLength: v })} />
          <NumField label="Dielenbreite (Deckmaß)" length value={s.rows.plankWidth} onChange={(v) => set({ plankWidth: v })} />
          <SelectField label="Verlegerichtung" value={s.rows.direction} onChange={(v) => set({ direction: v })} options={[{ value: 'laenge', label: 'entlang der Raumlänge' }, { value: 'breite', label: 'entlang der Raumbreite' }]} />
          <NumField label="Mindestlänge Anfangs-/Endstück" length value={s.rows.minPiece} onChange={(v) => set({ minPiece: v })} help="laut Hersteller, häufig 300–400 mm" />
          <NumField label="Mindestbreite Randreihe" length value={s.rows.minRowWidth} onChange={(v) => set({ minRowWidth: v })} />
          <NumField label="Verschnittzuschlag" unit="%" value={s.rows.wastePercent} onChange={(v) => set({ wastePercent: v })} />
        </div>
      </Card>
      {error && <Errors errors={[error]} />}
      {r && (
        <Card title="Verlegeplan" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
          <RowsSvg r={r} room={s.room} />
          <p className="muted small">Hell markiert: Reihenanfang aus dem Reststück der vorherigen Reihe.</p>
          <div className="stats">
            <Stat primary label="Dielen" value={r.need} sub={`${r.planksUsed} im Plan + ${fmt(s.rows.wastePercent, 1)} %`} />
            <Stat primary label="Einkaufsmenge" value={fmtArea(r.purchaseArea, lu)} sub={`Verlegefläche ${fmtArea(r.netArea, lu)}`} />
            <Stat label="Reihen" value={r.rowCount} />
            <Stat label="Erste / letzte Reihe" value={`${fmtLength(r.firstRowWidth, lu, false)} / ${fmtLength(r.lastRowWidth, lu)}`} />
          </div>
          {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
          <Steps steps={r.steps} formula={['Reihen = aufrunden(Verlegebreite / Dielenbreite)', 'Letzte Reihe = Verlegebreite − (Reihen − 1) · Dielenbreite']} />
        </Card>
      )}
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
      </Card>
      {error && <Errors errors={[error]} />}
      {r && (
        <Card title="Material und Plan" actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
          <DeckSvg d={d} r={r} />
          <p className="muted small">Draufsicht: Dielen waagerecht, Unterkonstruktion (dunkel) quer darunter. Rahmen = Sollmaß.</p>
          <div className="stats">
            <Stat primary label="Dielen" value={r.boardsNeed} sub={`${r.rows} Reihen · ${fmt(r.runningMeters, 1)} lfm netto`} />
            <Stat primary label="Unterkonstruktion" value={`${r.joists + r.jointJoists} Balken`} sub={`je ${fmtLength(d.width, lu)} · ${fmt(r.joistMeters, 1)} lfm`} />
            <Stat label="Achsabstand tatsächlich" value={fmtLength(r.joistSpacingActual, lu)} />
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
    </>
  );
}

export default function FloorPage() {
  const { state: s, patch } = useModuleState<FloorState>(FLOOR_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<FloorState>;
    return { tab: r.tab ?? d.tab, gap: typeof r.gap === 'number' ? r.gap : d.gap, room: { ...d.room, ...(r.room ?? {}) }, hb: { ...d.hb, ...(r.hb ?? {}) }, rows: { ...d.rows, ...(r.rows ?? {}) }, deck: { ...d.deck, ...(r.deck ?? {}) } };
  });
  const title = s.tab === 'fischgraet' ? 'Fischgrät' : s.tab === 'dielen' ? 'Dielenboden' : 'Terrasse';
  return (
    <>
      <PageHeader moduleId={FLOOR_MODULE} title="Boden & Terrasse" subtitle="Parkett im Fischgrät- oder Reihenverband aus dem Raumaufmaß planen, Terrassen mit Unterkonstruktion kalkulieren" />
      <Tabs value={s.tab} onChange={(tab) => patch({ tab })} tabs={[{ id: 'fischgraet', label: 'Fischgrät' }, { id: 'dielen', label: 'Dielen / Reihen' }, { id: 'terrasse', label: 'Terrasse' }]} />
      {s.tab !== 'terrasse' && <RoomFields s={s} patch={patch} />}
      {s.tab === 'fischgraet' && <Herringbone s={s} patch={patch} />}
      {s.tab === 'dielen' && <PlankRows s={s} patch={patch} />}
      {s.tab === 'terrasse' && <Deck s={s} patch={patch} />}
      <SaveBar moduleId={FLOOR_MODULE} defaultTitle={`${title} ${fmt((s.tab === 'terrasse' ? s.deck.length : s.room.length) / 1000, 2)} × ${fmt((s.tab === 'terrasse' ? s.deck.width : s.room.width) / 1000, 2)} m`} input={s} />
    </>
  );
}
