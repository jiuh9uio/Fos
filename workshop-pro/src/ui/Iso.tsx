/**
 * Kleiner Baukasten für räumliche Skizzen (isometrisch, reine SVG-Zeichnung ohne Bibliothek).
 * Achsen: x nach rechts vorn, z nach links vorn, y nach oben; sichtbar sind Oberseite, linke Front (+z) und rechte Front (+x).
 * Die Skizzen dienen der Orientierung – Proportionen können zur Lesbarkeit angepasst sein.
 */
import { sortFacets, type Facet } from './Mesh3D';
import { isLite } from './renderMode';

/** Umriss eines Körpers (Lehrbuch-Modus): konvexe Hülle der sichtbaren Flächen. */
const outline = (f: Facet[]) => flatQ(hull(f.flatMap((x) => x.pts.map(P))));
const flatQ = (q: [number, number][]) => q.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

export type P3 = [number, number, number];
/** cyl: Zylinder in der Hülle des Quaders mit Achse x, y oder z; bore: Innenradius als Anteil (Rohr); spin: drehend dargestellt */
export interface Box { x: number; y: number; z: number; w: number; h: number; d: number; c?: string; key?: string; cyl?: 'x' | 'y' | 'z'; bore?: number; spin?: boolean;
  /** Kegel: Radius läuft am Anfang (kleine Koordinate) oder Ende der Achse auf taperTo (Anteil, Vorgabe 0) zu */
  taper?: 'start' | 'end'; taperTo?: number;
  /** Spiralnuten: Anzahl Umdrehungen über die Länge (zwei Gänge) */
  helix?: number;
  /** umlaufende Rillen an diesen Stellen der Achse (0…1) */
  bands?: number[];
  /** beleuchteter Körper (Mesh3D) statt Quader/Zylinder; der Quader dient dann nur als Hülle für die Zeichenreihenfolge */
  mesh?: Facet[] }
/** Freie Fläche im Raum (z. B. Dachfläche, Schwalbe); shade: t = hell, l = mittel, r = dunkel */
export interface Poly { pts: P3[]; c?: string; shade?: 't' | 'l' | 'r'; key?: string; /** verdeckte Kontur: gestrichelt und durchscheinend */ hidden?: boolean }
/** Nummerierte Markierung in der Skizze; die Erklärung steht in der Legende darunter. */
export interface Mark { at: P3; n: number; title: string; text?: string }
export interface Dim3 { a: P3; b: P3; text: string; dx?: number; dy?: number; anchor?: 'start' | 'middle' | 'end' }

const P = (p: P3): [number, number] => [(p[0] - p[2]) * 0.866, (p[0] + p[2]) * 0.5 - p[1]];
const str = (a: P3[]) => a.map((p) => { const q = P(p); return `${q[0].toFixed(1)},${q[1].toFixed(1)}`; }).join(' ');

type Q = [number, number];
const cross = (o: Q, a: Q, b: Q) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Konvexe Hülle (Andrew) – Umriss eines projizierten Zylinders. */
export function hull(points: Q[]): Q[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const lo: Q[] = [], up: Q[] = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const N = 28;
const scaleAt = (b: Box, t: number): number => { const k = b.taperTo ?? 0; return b.taper === 'start' ? k + (1 - k) * t : b.taper === 'end' ? 1 + (k - 1) * t : 1; };
/** Punkt auf der Mantelfläche: t = Lage entlang der Achse (0…1), a = Winkel, scale = Anteil des Radius */
function surf(b: Box, t: number, a: number, scale = 1): P3 {
  const c = Math.cos(a) * scale, s = Math.sin(a) * scale;
  if (b.cyl === 'x') return [b.x + b.w * t, b.y + b.h / 2 + (b.h / 2) * c, b.z + b.d / 2 + (b.d / 2) * s];
  if (b.cyl === 'y') return [b.x + b.w / 2 + (b.w / 2) * c, b.y + b.h * t, b.z + b.d / 2 + (b.d / 2) * s];
  return [b.x + b.w / 2 + (b.w / 2) * c, b.y + b.h / 2 + (b.h / 2) * s, b.z + b.d * t];
}
function ring(b: Box, far: boolean, scale = 1): P3[] {
  const t = far ? 0 : 1, k = scale * scaleAt(b, t);
  return Array.from({ length: N }, (_, i) => surf(b, t, (i / N) * 2 * Math.PI, k));
}
/** Zum Betrachter gewandte Mantelhälfte (für alle drei Achsen dieselbe Bedingung). */
const facing = (a: number) => Math.cos(a) + Math.sin(a) > 0.02;
/** Sichtbare Stücke der Spiralnuten als Linienzüge. */
export function helixRuns(b: Box, turns: number): P3[][] {
  const runs: P3[][] = [];
  for (const phase of [0, Math.PI]) {
    let cur: P3[] = [];
    for (let i = 0; i <= 72; i++) {
      const t = i / 72, a = phase + turns * 2 * Math.PI * t;
      if (facing(a)) cur.push(surf(b, t, a, scaleAt(b, t)));
      else if (cur.length) { if (cur.length > 1) runs.push(cur); cur = []; }
    }
    if (cur.length > 1) runs.push(cur);
  }
  return runs;
}
const band = (b: Box, t: number): P3[] => Array.from({ length: 15 }, (_, i) => surf(b, t, -Math.PI / 4 + (i / 14) * Math.PI, scaleAt(b, t)));
const flat = (q: Q[]) => q.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/** Zeichenreihenfolge: was in einer Achse vollständig „dahinter“ liegt, wird zuerst gezeichnet. */
export function sortBoxes(boxes: Box[]): Box[] {
  const e = 1e-6, n = boxes.length;
  const before = (a: Box, b: Box) => a.x + a.w <= b.x + e || a.z + a.d <= b.z + e || a.y + a.h <= b.y + e;
  const key = (b: Box) => b.x + b.w / 2 + b.z + b.d / 2 + b.y + b.h / 2;
  const indeg = new Array<number>(n).fill(0), out: number[][] = boxes.map(() => []);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const ij = before(boxes[i], boxes[j]), ji = before(boxes[j], boxes[i]);
    if (ij && !ji) { out[i].push(j); indeg[j]++; } else if (ji && !ij) { out[j].push(i); indeg[i]++; }
  }
  const done = new Array<boolean>(n).fill(false), res: Box[] = [];
  for (let k = 0; k < n; k++) {
    let pick = -1;
    for (let i = 0; i < n; i++) if (!done[i] && indeg[i] <= 0 && (pick < 0 || key(boxes[i]) < key(boxes[pick]))) pick = i;
    if (pick < 0) for (let i = 0; i < n; i++) if (!done[i] && (pick < 0 || key(boxes[i]) < key(boxes[pick]))) pick = i;
    done[pick] = true; res.push(boxes[pick]);
    for (const j of out[pick]) indeg[j]--;
  }
  return res;
}

export function Iso({ boxes, polys = [], dims = [], marks = [], facets = [], label, thumb, note }: { boxes: Box[]; polys?: Poly[]; dims?: Dim3[]; marks?: Mark[]; facets?: Facet[]; label: string; thumb?: boolean; note?: string }) {
  const sorted = sortBoxes(boxes.filter((b) => b.w > 0 && b.h > 0 && b.d > 0));
  const corners: P3[] = [];
  for (const b of sorted) for (const dx of [0, b.w]) for (const dy of [0, b.h]) for (const dz of [0, b.d]) corners.push([b.x + dx, b.y + dy, b.z + dz]);
  for (const p of polys) corners.push(...p.pts);
  for (let i = 0; i < facets.length; i += 7) corners.push(...facets[i].pts);
  if (!thumb) for (const d of dims) corners.push(d.a, d.b);
  if (corners.length === 0) return null;
  const pr = corners.map(P);
  let minX = Math.min(...pr.map((p) => p[0])), maxX = Math.max(...pr.map((p) => p[0])), minY = Math.min(...pr.map((p) => p[1])), maxY = Math.max(...pr.map((p) => p[1]));
  const span = Math.max(maxX - minX, (maxY - minY) * 1.4, 1e-6);
  const pad = span * (thumb ? 0.04 : 0.2);
  const padX = thumb ? pad : span * (dims.length ? 0.55 : 0.12);
  minX -= padX; maxX += padX; minY -= pad * (thumb ? 1 : 0.6); maxY += pad * (thumb ? 1 : 0.75);
  const fs = (maxX - minX) * 0.034, lw = span / 380;
  return (
    <svg className={`d3 iso ${thumb ? 'd3-thumb' : ''}`} viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label={label} strokeWidth={lw}>
      {sorted.map((b, i) => b.mesh ? (
        <g key={b.key ?? i} className="iso-b iso-mesh" data-box={b.key}>{sortFacets(b.mesh).map((f, k) => <polygon key={k} data-mesh={f.key} points={str(f.pts)} style={{ fill: f.fill, stroke: f.fill }} />)}{isLite() && <polygon className="iso-outline" points={outline(b.mesh)} />}</g>
      ) : b.cyl ? (
        <g key={b.key ?? i} className={`iso-b iso-cyl c-${b.c ?? 'metal'}`} data-box={b.key} data-cyl={b.cyl}>
          <polygon className="iso-l" points={flat(hull([...ring(b, true), ...ring(b, false)].map(P)))} />
          <polygon className="iso-shade" style={{ fill: `url(#isoShade${b.cyl.toUpperCase()})` }} points={flat(hull([...ring(b, true), ...ring(b, false)].map(P)))} />
          {b.bands?.map((t) => <polyline key={`b${t}`} className="iso-band" points={str(band(b, t))} />)}
          {b.helix ? helixRuns(b, b.helix).map((r, k) => <polyline key={`h${k}`} className="iso-flute" data-flute points={str(r)} />) : null}
          {scaleAt(b, 1) > 0.03 && <polygon className="iso-t" points={str(ring(b, false))} />}
          {b.bore ? <polygon className="iso-hole" points={str(ring(b, false, b.bore))} /> : null}
          {b.spin && <polyline className="iso-spin" points={str(ring(b, false, 0.62).slice(0, 9))} />}
        </g>
      ) : (
        <g key={b.key ?? i} className={`iso-b c-${b.c ?? 'wood'}`} data-box={b.key}>
          <polygon className="iso-l" points={str([[b.x, b.y, b.z + b.d], [b.x + b.w, b.y, b.z + b.d], [b.x + b.w, b.y + b.h, b.z + b.d], [b.x, b.y + b.h, b.z + b.d]])} />
          <polygon className="iso-r" points={str([[b.x + b.w, b.y, b.z], [b.x + b.w, b.y, b.z + b.d], [b.x + b.w, b.y + b.h, b.z + b.d], [b.x + b.w, b.y + b.h, b.z]])} />
          <polygon className="iso-t" points={str([[b.x, b.y + b.h, b.z], [b.x + b.w, b.y + b.h, b.z], [b.x + b.w, b.y + b.h, b.z + b.d], [b.x, b.y + b.h, b.z + b.d]])} />
        </g>
      ))}
      {facets.length > 0 && <g className="iso-mesh">{sortFacets(facets).map((f, i) => <polygon key={i} data-mesh={f.key} points={str(f.pts)} style={{ fill: f.fill, stroke: f.fill }} />)}{isLite() && [...new Set(facets.map((f) => f.key ?? ''))].map((k) => <polygon key={`o${k}`} className="iso-outline" points={outline(facets.filter((f) => (f.key ?? '') === k))} />)}</g>}
      {polys.map((p, i) => <polygon key={p.key ?? `p${i}`} data-poly={p.key} className={p.hidden ? 'iso-hidden' : `c-${p.c ?? 'wood'} iso-${p.shade ?? 'l'}`} points={str(p.pts)} />)}
      {!thumb && dims.map((d, i) => {
        const a = P(d.a), b = P(d.b), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        return (
          <g key={`d${i}`}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="d3-dim" />
            <circle cx={a[0]} cy={a[1]} r={lw * 2.2} className="d3-dot" /><circle cx={b[0]} cy={b[1]} r={lw * 2.2} className="d3-dot" />
            <text x={mx + (d.dx ?? 0) * fs} y={my + (d.dy ?? 1.25) * fs} fontSize={fs} textAnchor={d.anchor ?? 'middle'} className="d3-t">{d.text}</text>
          </g>
        );
      })}
      {!thumb && marks.map((m) => { const q = P(m.at); return (
        <g key={`m${m.n}`} className="iso-mark" data-mark={m.n}>
          <circle cx={q[0]} cy={q[1]} r={fs * 1.05} className="iso-mark-halo" /><circle cx={q[0]} cy={q[1]} r={fs * 0.8} className="iso-mark-dot" />
          <text x={q[0]} y={q[1]} fontSize={fs * 1.05} textAnchor="middle" dominantBaseline="central" className="iso-mark-n">{m.n}</text>
        </g>
      ); })}
      {!thumb && note && <text x={maxX - fs * 0.4} y={minY + fs * 1.3} fontSize={fs * 0.85} textAnchor="end" className="d3-t d3-t2">{note}</text>}
    </svg>
  );
}

/** Übliche Bemaßung eines Körpers mit Grundfläche w × d und Höhe h (Ursprung 0/0/0). */
export function boxDims(w: number, h: number, d: number, tw: string, th: string, td: string): Dim3[] {
  const o = Math.max(w, h, d) * 0.09;
  const out: Dim3[] = [];
  if (tw) out.push({ a: [0, 0, d + o], b: [w, 0, d + o], text: tw, dx: -1, anchor: 'end' });
  if (td) out.push({ a: [w + o, 0, 0], b: [w + o, 0, d], text: td, dx: 1, anchor: 'start' });
  if (th) out.push({ a: [-o * 0.2, 0, d + o], b: [-o * 0.2, h, d + o], text: th, dx: -0.6, dy: 0.3, anchor: 'end' });
  return out;
}

/** Legende zu den nummerierten Markierungen einer Skizze. */
export function MarkLegend({ marks }: { marks: Mark[] }) {
  if (marks.length === 0) return null;
  return <ol className="mark-legend">{marks.map((m) => <li key={m.n}><span className="mark-n" aria-hidden>{m.n}</span><span><strong>{m.title}</strong>{m.text && <span className="muted small">{m.text}</span>}</span></li>)}</ol>;
}
