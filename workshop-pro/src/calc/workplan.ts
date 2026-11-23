/**
 * Werkstückprogramm: Bearbeitungen (Bohrung, Lochreihe, Nut, Falz, Tasche) an einem rechteckigen Werkstück.
 *
 * Koordinaten in mm: x entlang der Werkstücklänge ab der linken Kante, y entlang der Breite ab der vorderen Kante
 * (Bezugsecke vorn links = Anschlag). Tiefe 0 bedeutet „durchgehend“.
 *
 * buildPlan prüft die Bearbeitungen rein geometrisch (liegt alles im Werkstück, Tiefe ≤ Stärke) und erzeugt die
 * Arbeitsschritte in werkzeugsparender Reihenfolge: Falze, Nuten, Taschen, danach Bohrungen nach Durchmesser.
 * Drehzahl, Vorschub und Zustellung sind bewusst nicht enthalten – die liefern die Rechner „Fräsen“ und „Bohren“
 * bzw. der Werkzeughersteller.
 */
export interface WorkPart { length: number; width: number; thickness: number }

export type Op =
  | { id: string; type: 'bohrung'; x: number; y: number; d: number; depth: number }
  | { id: string; type: 'lochreihe'; axis: 'x' | 'y'; x: number; y: number; spacing: number; count: number; d: number; depth: number }
  | { id: string; type: 'nut'; axis: 'x' | 'y'; pos: number; width: number; depth: number; from: number; to: number }
  | { id: string; type: 'falz'; edge: 'vorn' | 'hinten' | 'links' | 'rechts'; width: number; depth: number }
  | { id: string; type: 'tasche'; x: number; y: number; w: number; h: number; depth: number; toolD: number };

export type OpType = Op['type'];
export const OP_LABEL: Record<OpType, string> = { bohrung: 'Bohrung', lochreihe: 'Lochreihe', nut: 'Nut', falz: 'Falz', tasche: 'Tasche' };

export type Shape = { kind: 'circle'; cx: number; cy: number; r: number } | { kind: 'rect'; x: number; y: number; w: number; h: number };

export interface PlanStep {
  opId: string;
  type: OpType;
  title: string;
  tool: string;
  /** true, wenn sich das Werkzeug gegenüber dem vorigen Schritt ändert */
  toolChange: boolean;
  /** Hauptmaße für die große Anzeige */
  main: { label: string; value: number }[];
  settings: { label: string; text: string }[];
  shapes: Shape[];
  /** Einzelpositionen (Lochreihe) */
  positions: { x: number; y: number }[];
  /** Kenngrößen für den Gerätevorschlag */
  job: { op: 'bohren' | 'falz' | 'nut' | 'einsetznut' | 'tasche'; depth: number; d?: number; edgeDist?: number };
}

export interface Plan { steps: PlanStep[]; errors: string[]; shapes: { opId: string; shapes: Shape[] }[] }

const fm = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
const pos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const nonNeg = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const EPS = 1e-9;

export function holePositions(op: Extract<Op, { type: 'lochreihe' }>): { x: number; y: number }[] {
  const n = Number.isInteger(op.count) && op.count > 0 && op.count <= 500 ? op.count : 0;
  return Array.from({ length: n }, (_, i) => (op.axis === 'x' ? { x: op.x + i * op.spacing, y: op.y } : { x: op.x, y: op.y + i * op.spacing }));
}

export function opShapes(op: Op, part: WorkPart): Shape[] {
  switch (op.type) {
    case 'bohrung': return [{ kind: 'circle', cx: op.x, cy: op.y, r: op.d / 2 }];
    case 'lochreihe': return holePositions(op).map((p) => ({ kind: 'circle', cx: p.x, cy: p.y, r: op.d / 2 }));
    case 'nut': {
      const run = op.axis === 'x' ? part.length : part.width;
      const to = op.to > 0 ? op.to : run;
      return [op.axis === 'x' ? { kind: 'rect', x: op.from, y: op.pos, w: to - op.from, h: op.width } : { kind: 'rect', x: op.pos, y: op.from, w: op.width, h: to - op.from }];
    }
    case 'falz':
      if (op.edge === 'vorn') return [{ kind: 'rect', x: 0, y: 0, w: part.length, h: op.width }];
      if (op.edge === 'hinten') return [{ kind: 'rect', x: 0, y: part.width - op.width, w: part.length, h: op.width }];
      if (op.edge === 'links') return [{ kind: 'rect', x: 0, y: 0, w: op.width, h: part.width }];
      return [{ kind: 'rect', x: part.length - op.width, y: 0, w: op.width, h: part.width }];
    case 'tasche': return [{ kind: 'rect', x: op.x, y: op.y, w: op.w, h: op.h }];
  }
}

function depthText(depth: number, t: number): string {
  return depth <= EPS || depth >= t - EPS ? `durchgehend (${fm(t)} mm)` : `${fm(depth)} mm`;
}

function check(op: Op, part: WorkPart, name: string): string[] {
  const e: string[] = [];
  const { length: L, width: W, thickness: T } = part;
  const depthOk = (d: number, through: boolean) => {
    if (!nonNeg(d)) e.push(`${name}: Tiefe muss ≥ 0 sein.`);
    else if (d > T + EPS) e.push(`${name}: Tiefe ${fm(d)} mm ist größer als die Materialstärke ${fm(T)} mm.`);
    else if (!through && (d <= EPS || d >= T - EPS)) e.push(`${name}: Tiefe muss größer als 0 und kleiner als die Materialstärke sein.`);
  };
  const holeIn = (x: number, y: number, d: number, label: string) => {
    if (x - d / 2 < -EPS || x + d / 2 > L + EPS || y - d / 2 < -EPS || y + d / 2 > W + EPS) e.push(`${label} liegt nicht vollständig im Werkstück.`);
  };
  switch (op.type) {
    case 'bohrung':
      if (!pos(op.d)) e.push(`${name}: Durchmesser muss größer als 0 sein.`);
      if (!nonNeg(op.x) || !nonNeg(op.y)) e.push(`${name}: Position muss ≥ 0 sein.`);
      else if (pos(op.d)) holeIn(op.x, op.y, op.d, name);
      depthOk(op.depth, true);
      break;
    case 'lochreihe': {
      if (!pos(op.d)) e.push(`${name}: Durchmesser muss größer als 0 sein.`);
      if (!Number.isInteger(op.count) || op.count < 1 || op.count > 500) e.push(`${name}: Anzahl muss eine ganze Zahl von 1 bis 500 sein.`);
      if (!pos(op.spacing)) e.push(`${name}: Lochabstand muss größer als 0 sein.`);
      else if (pos(op.d) && op.spacing < op.d - EPS) e.push(`${name}: Lochabstand ist kleiner als der Durchmesser – die Löcher überschneiden sich.`);
      if (!nonNeg(op.x) || !nonNeg(op.y)) e.push(`${name}: Position muss ≥ 0 sein.`);
      else if (pos(op.d) && pos(op.spacing)) {
        const ps = holePositions(op);
        if (ps.length) {
          const before = e.length;
          holeIn(ps[0].x, ps[0].y, op.d, `${name}: erstes Loch`);
          if (e.length === before) holeIn(ps[ps.length - 1].x, ps[ps.length - 1].y, op.d, `${name}: letztes Loch`);
        }
      }
      depthOk(op.depth, true);
      break;
    }
    case 'nut': {
      const across = op.axis === 'x' ? W : L, run = op.axis === 'x' ? L : W;
      if (!pos(op.width)) e.push(`${name}: Nutbreite muss größer als 0 sein.`);
      if (!nonNeg(op.pos)) e.push(`${name}: Abstand muss ≥ 0 sein.`);
      else if (pos(op.width) && op.pos + op.width > across + EPS) e.push(`${name}: Nut liegt nicht vollständig im Werkstück.`);
      if (!nonNeg(op.from) || !nonNeg(op.to)) e.push(`${name}: Anfang und Ende müssen ≥ 0 sein.`);
      else {
        const to = op.to > 0 ? op.to : run;
        if (to > run + EPS) e.push(`${name}: Ende liegt außerhalb des Werkstücks.`);
        else if (to - op.from <= EPS) e.push(`${name}: Ende muss hinter dem Anfang liegen.`);
      }
      depthOk(op.depth, false);
      break;
    }
    case 'falz': {
      const across = op.edge === 'vorn' || op.edge === 'hinten' ? W : L;
      if (!pos(op.width)) e.push(`${name}: Falzbreite muss größer als 0 sein.`);
      else if (op.width >= across - EPS) e.push(`${name}: Falzbreite muss kleiner als das Werkstück sein.`);
      depthOk(op.depth, false);
      break;
    }
    case 'tasche':
      if (!pos(op.w) || !pos(op.h)) e.push(`${name}: Länge und Breite müssen größer als 0 sein.`);
      if (!pos(op.toolD)) e.push(`${name}: Fräserdurchmesser muss größer als 0 sein.`);
      else if (pos(op.w) && pos(op.h) && op.toolD > Math.min(op.w, op.h) + EPS) e.push(`${name}: Fräser Ø ${fm(op.toolD)} mm ist größer als die Tasche.`);
      if (!nonNeg(op.x) || !nonNeg(op.y)) e.push(`${name}: Position muss ≥ 0 sein.`);
      else if (pos(op.w) && pos(op.h) && (op.x + op.w > L + EPS || op.y + op.h > W + EPS)) e.push(`${name}: Tasche liegt nicht vollständig im Werkstück.`);
      depthOk(op.depth, true);
      break;
  }
  return e;
}

const EDGE_TEXT = { vorn: 'vordere Längskante', hinten: 'hintere Längskante', links: 'linke Querkante', rechts: 'rechte Querkante' } as const;

function jobOf(op: Op, part: WorkPart): PlanStep['job'] {
  const eff = (d: number) => (d <= EPS || d >= part.thickness - EPS ? part.thickness : d);
  const edge = (x: number, y: number) => Math.min(x, part.length - x, y, part.width - y);
  switch (op.type) {
    case 'bohrung': return { op: 'bohren', depth: eff(op.depth), d: op.d, edgeDist: edge(op.x, op.y) };
    case 'lochreihe': return { op: 'bohren', depth: eff(op.depth), d: op.d, edgeDist: Math.max(...holePositions(op).map((p) => edge(p.x, p.y))) };
    case 'nut': {
      const run = op.axis === 'x' ? part.length : part.width;
      const full = op.from <= EPS && (op.to <= 0 || op.to >= run - EPS);
      return { op: full ? 'nut' : 'einsetznut', depth: op.depth };
    }
    case 'falz': return { op: 'falz', depth: op.depth };
    case 'tasche': return { op: 'tasche', depth: eff(op.depth) };
  }
}

function step(op: Op, part: WorkPart, nr: number): Omit<PlanStep, 'toolChange'> {
  const shapes = opShapes(op, part);
  const base = { opId: op.id, type: op.type, shapes, positions: [] as { x: number; y: number }[], job: jobOf(op, part) };
  switch (op.type) {
    case 'bohrung':
      return { ...base, title: `Bohrung ${nr}`, tool: `Bohrer Ø ${fm(op.d)} mm`, main: [{ label: 'X ab linker Kante', value: op.x }, { label: 'Y ab Vorderkante', value: op.y }], settings: [{ label: 'Tiefe', text: depthText(op.depth, part.thickness) }] };
    case 'lochreihe': {
      const ps = holePositions(op);
      const last = ps[ps.length - 1];
      return {
        ...base, positions: ps, title: `Lochreihe ${nr}`, tool: `Bohrer Ø ${fm(op.d)} mm`,
        main: [{ label: 'Erstes Loch X', value: op.x }, { label: 'Erstes Loch Y', value: op.y }],
        settings: [
          { label: 'Löcher', text: `${op.count} Stück im Abstand ${fm(op.spacing)} mm, ${op.axis === 'x' ? 'entlang der Länge' : 'entlang der Breite'}` },
          { label: 'Letztes Loch', text: `X ${fm(last.x)} / Y ${fm(last.y)} mm` },
          { label: 'Tiefe', text: depthText(op.depth, part.thickness) },
        ],
      };
    }
    case 'nut': {
      const run = op.axis === 'x' ? part.length : part.width;
      const to = op.to > 0 ? op.to : run;
      const full = op.from <= EPS && to >= run - EPS;
      return {
        ...base, title: `Nut ${nr}`, tool: `Nutwerkzeug, Nutbreite ${fm(op.width)} mm`,
        main: [{ label: op.axis === 'x' ? 'Abstand ab Vorderkante' : 'Abstand ab linker Kante', value: op.pos }, { label: 'Nuttiefe', value: op.depth }],
        settings: [
          { label: 'Verlauf', text: `${op.axis === 'x' ? 'längs (parallel zur Länge)' : 'quer (parallel zur Breite)'}, ${full ? 'durchgehend' : `von ${fm(op.from)} bis ${fm(to)} mm (Einsetznut)`}` },
          { label: 'Nutbreite', text: `${fm(op.width)} mm – gemessen ab der Kante bis zur nahen Nutflanke ${fm(op.pos)} mm, bis zur fernen ${fm(op.pos + op.width)} mm` },
        ],
      };
    }
    case 'falz':
      return {
        ...base, title: `Falz ${nr}`, tool: 'Falzwerkzeug',
        main: [{ label: 'Falzbreite', value: op.width }, { label: 'Falztiefe', value: op.depth }],
        settings: [{ label: 'Kante', text: EDGE_TEXT[op.edge] }, { label: 'Reststärke', text: `${fm(part.thickness - op.depth)} mm` }],
      };
    case 'tasche':
      return {
        ...base, title: `Tasche ${nr}`, tool: `Fräser Ø ${fm(op.toolD)} mm`,
        main: [{ label: 'X ab linker Kante', value: op.x }, { label: 'Y ab Vorderkante', value: op.y }],
        settings: [
          { label: 'Größe', text: `${fm(op.w)} × ${fm(op.h)} mm (in X × Y)` },
          { label: 'Tiefe', text: depthText(op.depth, part.thickness) },
          { label: 'Eckenradius', text: `${fm(op.toolD / 2)} mm (halber Fräserdurchmesser) – scharfe Ecken nachstechen` },
          { label: 'Fräsermitte fährt', text: `X ${fm(op.x + op.toolD / 2)} bis ${fm(op.x + op.w - op.toolD / 2)} / Y ${fm(op.y + op.toolD / 2)} bis ${fm(op.y + op.h - op.toolD / 2)} mm` },
        ],
      };
  }
}

const ORDER: Record<OpType, number> = { falz: 0, nut: 1, tasche: 2, bohrung: 3, lochreihe: 3 };

export function buildPlan(part: WorkPart, ops: Op[]): Plan {
  const errors: string[] = [];
  if (!pos(part.length) || !pos(part.width) || !pos(part.thickness)) errors.push('Werkstück: Länge, Breite und Stärke müssen größer als 0 sein.');
  const nrs = new Map<string, number>();
  const counter: Partial<Record<OpType, number>> = {};
  for (const op of ops) {
    counter[op.type] = (counter[op.type] ?? 0) + 1;
    nrs.set(op.id, counter[op.type]!);
  }
  if (!errors.length) for (const op of ops) errors.push(...check(op, part, `${OP_LABEL[op.type]} ${nrs.get(op.id)}`));
  if (errors.length) return { steps: [], errors, shapes: [] };
  const sorted = ops.map((op, i) => ({ op, i })).sort((a, b) => {
    const o = ORDER[a.op.type] - ORDER[b.op.type];
    if (o) return o;
    if (ORDER[a.op.type] === 3) {
      const d = (a.op as { d: number }).d - (b.op as { d: number }).d;
      if (Math.abs(d) > EPS) return d;
    }
    return a.i - b.i;
  });
  let prev = '';
  const steps = sorted.map(({ op }) => {
    const s = step(op, part, nrs.get(op.id)!);
    const toolChange = s.tool !== prev;
    prev = s.tool;
    return { ...s, toolChange };
  });
  return { steps, errors, shapes: ops.map((op) => ({ opId: op.id, shapes: opShapes(op, part) })) };
}

/**
 * Spiegelt alle Bearbeitungen, z. B. um aus der linken Schrankseite die rechte zu machen.
 * 'y' = vorn ↔ hinten (Y wird gespiegelt), 'x' = links ↔ rechts (X wird gespiegelt).
 */
export function mirrorOps(part: WorkPart, ops: Op[], axis: 'x' | 'y'): Op[] {
  const L = part.length, W = part.width;
  return ops.map((op): Op => {
    switch (op.type) {
      case 'bohrung': return axis === 'y' ? { ...op, y: W - op.y } : { ...op, x: L - op.x };
      case 'lochreihe': {
        const span = (Math.max(1, op.count) - 1) * op.spacing;
        if (axis === 'y') return { ...op, y: op.axis === 'y' ? W - op.y - span : W - op.y };
        return { ...op, x: op.axis === 'x' ? L - op.x - span : L - op.x };
      }
      case 'nut': {
        // Nut quer zur Spiegelrichtung: Abstand spiegeln; Nut in Spiegelrichtung: Anfang und Ende tauschen
        const acrossMirrored = (op.axis === 'x') === (axis === 'y');
        if (acrossMirrored) return { ...op, pos: (axis === 'y' ? W : L) - op.pos - op.width };
        const run = op.axis === 'x' ? L : W;
        const to = op.to > 0 ? op.to : run;
        return { ...op, from: run - to, to: op.from > 0 ? run - op.from : 0 };
      }
      case 'falz': {
        const swap = axis === 'y' ? { vorn: 'hinten', hinten: 'vorn', links: 'links', rechts: 'rechts' } as const : { vorn: 'vorn', hinten: 'hinten', links: 'rechts', rechts: 'links' } as const;
        return { ...op, edge: swap[op.edge] };
      }
      case 'tasche': return axis === 'y' ? { ...op, y: W - op.y - op.h } : { ...op, x: L - op.x - op.w };
    }
  });
}

/* ---------- Programmdatei ---------- */
export const PROGRAM_FORMAT = 'workshop-pro-programm';
export interface Program { id: string; name: string; note: string; part: WorkPart; ops: Op[]; savedAt: string }

const TYPES: OpType[] = ['bohrung', 'lochreihe', 'nut', 'falz', 'tasche'];
const NUM_FIELDS: Record<OpType, string[]> = {
  bohrung: ['x', 'y', 'd', 'depth'], lochreihe: ['x', 'y', 'spacing', 'count', 'd', 'depth'], nut: ['pos', 'width', 'depth', 'from', 'to'], falz: ['width', 'depth'], tasche: ['x', 'y', 'w', 'h', 'depth', 'toolD'],
};

/** Liest eine Programmdatei streng: unbekannte Bearbeitungen oder fehlende Zahlen führen zu einem Fehler, nichts wird ergänzt. */
export function parseProgramFile(text: string): Omit<Program, 'id' | 'savedAt'>[] {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist keine gültige JSON-Datei.');
  }
  const f = raw as { format?: string; programs?: unknown };
  if (!f || f.format !== PROGRAM_FORMAT || !Array.isArray(f.programs)) throw new Error('Die Datei ist keine Workshop-Pro-Programmdatei.');
  return f.programs.map((p, pi) => {
    const x = p as Partial<Program>;
    const where = `Programm ${pi + 1}`;
    if (!x || typeof x.name !== 'string' || !x.name.trim()) throw new Error(`${where}: Name fehlt.`);
    const part = x.part as WorkPart | undefined;
    if (!part || ![part.length, part.width, part.thickness].every((v) => typeof v === 'number' && Number.isFinite(v))) throw new Error(`${where}: Werkstückmaße fehlen.`);
    if (!Array.isArray(x.ops)) throw new Error(`${where}: Bearbeitungen fehlen.`);
    const ops = x.ops.map((o, oi) => {
      const op = o as Record<string, unknown>;
      const type = op?.type as OpType;
      if (!TYPES.includes(type)) throw new Error(`${where}, Bearbeitung ${oi + 1}: unbekannte Art.`);
      for (const k of NUM_FIELDS[type]) if (typeof op[k] !== 'number' || !Number.isFinite(op[k] as number)) throw new Error(`${where}, Bearbeitung ${oi + 1}: Wert „${k}“ fehlt.`);
      if ((type === 'lochreihe' || type === 'nut') && op.axis !== 'x' && op.axis !== 'y') throw new Error(`${where}, Bearbeitung ${oi + 1}: Richtung fehlt.`);
      if (type === 'falz' && !['vorn', 'hinten', 'links', 'rechts'].includes(op.edge as string)) throw new Error(`${where}, Bearbeitung ${oi + 1}: Kante fehlt.`);
      const out: Record<string, unknown> = { id: `op${pi}-${oi}`, type };
      for (const k of NUM_FIELDS[type]) out[k] = op[k];
      if (op.axis) out.axis = op.axis;
      if (op.edge) out.edge = op.edge;
      return out as unknown as Op;
    });
    return { name: x.name.trim(), note: typeof x.note === 'string' ? x.note : '', part: { length: part.length, width: part.width, thickness: part.thickness }, ops };
  });
}

export function programFile(programs: Pick<Program, 'name' | 'note' | 'part' | 'ops'>[]): string {
  return JSON.stringify({ format: PROGRAM_FORMAT, version: 1, programs: programs.map((p) => ({ name: p.name, note: p.note, part: p.part, ops: p.ops })) }, null, 2);
}
