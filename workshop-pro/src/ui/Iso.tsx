/**
 * Kleiner Baukasten für räumliche Skizzen (isometrisch, reine SVG-Zeichnung ohne Bibliothek).
 * Achsen: x nach rechts vorn, z nach links vorn, y nach oben; sichtbar sind Oberseite, linke Front (+z) und rechte Front (+x).
 * Die Skizzen dienen der Orientierung – Proportionen können zur Lesbarkeit angepasst sein.
 */
export type P3 = [number, number, number];
export interface Box { x: number; y: number; z: number; w: number; h: number; d: number; c?: string; key?: string }
/** Freie Fläche im Raum (z. B. Dachfläche, Schwalbe); shade: t = hell, l = mittel, r = dunkel */
export interface Poly { pts: P3[]; c?: string; shade?: 't' | 'l' | 'r'; key?: string }
export interface Dim3 { a: P3; b: P3; text: string; dx?: number; dy?: number; anchor?: 'start' | 'middle' | 'end' }

const P = (p: P3): [number, number] => [(p[0] - p[2]) * 0.866, (p[0] + p[2]) * 0.5 - p[1]];
const str = (a: P3[]) => a.map((p) => { const q = P(p); return `${q[0].toFixed(1)},${q[1].toFixed(1)}`; }).join(' ');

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

export function Iso({ boxes, polys = [], dims = [], label, thumb, note }: { boxes: Box[]; polys?: Poly[]; dims?: Dim3[]; label: string; thumb?: boolean; note?: string }) {
  const sorted = sortBoxes(boxes.filter((b) => b.w > 0 && b.h > 0 && b.d > 0));
  const corners: P3[] = [];
  for (const b of sorted) for (const dx of [0, b.w]) for (const dy of [0, b.h]) for (const dz of [0, b.d]) corners.push([b.x + dx, b.y + dy, b.z + dz]);
  for (const p of polys) corners.push(...p.pts);
  if (!thumb) for (const d of dims) corners.push(d.a, d.b);
  if (corners.length === 0) return null;
  const pr = corners.map(P);
  let minX = Math.min(...pr.map((p) => p[0])), maxX = Math.max(...pr.map((p) => p[0])), minY = Math.min(...pr.map((p) => p[1])), maxY = Math.max(...pr.map((p) => p[1]));
  const span = Math.max(maxX - minX, (maxY - minY) * 1.4, 1e-6);
  const pad = span * (thumb ? 0.04 : 0.2);
  const padX = thumb ? pad : span * (dims.length ? 0.42 : 0.12);
  minX -= padX; maxX += padX; minY -= pad * (thumb ? 1 : 0.6); maxY += pad * (thumb ? 1 : 0.75);
  const fs = (maxX - minX) * 0.034, lw = span / 380;
  return (
    <svg className={`d3 iso ${thumb ? 'd3-thumb' : ''}`} viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label={label} strokeWidth={lw}>
      {sorted.map((b, i) => (
        <g key={b.key ?? i} className={`iso-b c-${b.c ?? 'wood'}`} data-box={b.key}>
          <polygon className="iso-l" points={str([[b.x, b.y, b.z + b.d], [b.x + b.w, b.y, b.z + b.d], [b.x + b.w, b.y + b.h, b.z + b.d], [b.x, b.y + b.h, b.z + b.d]])} />
          <polygon className="iso-r" points={str([[b.x + b.w, b.y, b.z], [b.x + b.w, b.y, b.z + b.d], [b.x + b.w, b.y + b.h, b.z + b.d], [b.x + b.w, b.y + b.h, b.z]])} />
          <polygon className="iso-t" points={str([[b.x, b.y + b.h, b.z], [b.x + b.w, b.y + b.h, b.z], [b.x + b.w, b.y + b.h, b.z + b.d], [b.x, b.y + b.h, b.z + b.d]])} />
        </g>
      ))}
      {polys.map((p, i) => <polygon key={p.key ?? `p${i}`} data-poly={p.key} className={`c-${p.c ?? 'wood'} iso-${p.shade ?? 'l'}`} points={str(p.pts)} />)}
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
