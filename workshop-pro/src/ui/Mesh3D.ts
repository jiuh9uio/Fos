/**
 * Kleiner Flächen-Renderer für die räumlichen Skizzen: Körper werden als Netz aus Vierecken erzeugt
 * (Querschnitt, der entlang der Hochachse wandert, sich dabei drehen und im Radius ändern kann), je Fläche
 * beleuchtet und von hinten nach vorn gezeichnet. Damit entstehen z. B. Spiralbohrer mit echten Spannuten.
 * Blickrichtung und Projektion sind dieselben wie in Iso.tsx.
 */
export type V3 = [number, number, number];
export type RGB = [number, number, number];

export interface Sweep {
  key?: string;
  /** Lage der Achse (parallel zu y) */
  cx: number; cz: number;
  y0: number; y1: number;
  rings: number; seg: number;
  /** Radius an der Stelle t (0 = unten, 1 = oben) */
  radius: (t: number) => number;
  /** Querschnitt: Anteil des Radius beim Winkel theta (1 = Kreis) */
  section?: (theta: number, t: number) => number;
  /** Verdrehung des Querschnitts in rad an der Stelle t (Drall) */
  twist?: (t: number) => number;
  color: RGB;
  /** Glanzlicht 0…1 (Metall) */
  shine?: number;
  capTop?: boolean; capBottom?: boolean;
}
export interface Facet { pts: V3[]; fill: string; depth: number; key?: string }

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** zum Betrachter */
export const VIEW: V3 = norm([1, 1, 1]);
/** Licht von links oben vorn */
const LIGHT: V3 = norm([0.2, 0.85, 0.95]);
const HALF: V3 = norm([LIGHT[0] + VIEW[0], LIGHT[1] + VIEW[1], LIGHT[2] + VIEW[2]]);

export function shade(color: RGB, n: V3, shine = 0): string {
  const diff = Math.max(0, dot(n, LIGHT)), spec = shine > 0 ? Math.pow(Math.max(0, dot(n, HALF)), 26) * shine : 0;
  const k = 0.3 + 0.7 * diff;
  const c = color.map((v) => Math.max(0, Math.min(255, Math.round(v * k + 255 * spec))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sichtbare, beleuchtete Flächen eines Körpers. */
export function sweepFacets(s: Sweep): Facet[] {
  const { rings, seg } = s, out: Facet[] = [];
  const v: V3[][] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, y = s.y0 + (s.y1 - s.y0) * t, R = s.radius(t), tw = s.twist ? s.twist(t) : 0, row: V3[] = [];
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * 2 * Math.PI, r = R * (s.section ? s.section(th, t) : 1), a = th + tw;
      row.push([s.cx + r * Math.cos(a), y, s.cz + r * Math.sin(a)]);
    }
    v.push(row);
  }
  const push = (pts: V3[], n: V3) => {
    if (dot(n, VIEW) <= 0.02) return;
    const c = pts.reduce((acc, p) => acc + p[0] + p[1] + p[2], 0) / pts.length;
    out.push({ pts, fill: shade(s.color, n, s.shine), depth: c, key: s.key });
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = v[i][j], b = v[i][(j + 1) % seg], c = v[i + 1][(j + 1) % seg], d = v[i + 1][j];
    const n = cross(sub(d, a), sub(b, a));
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) { const n2 = cross(sub(c, b), sub(c, d)); if (Math.hypot(n2[0], n2[1], n2[2]) < 1e-9) continue; push([a, b, c, d], norm(n2)); continue; }
    push([a, b, c, d], norm(n));
  }
  if (s.capTop) push([...v[rings]], [0, 1, 0]);
  if (s.capBottom) push([...v[0]].reverse(), [0, -1, 0]);
  return out;
}

export const sortFacets = (f: Facet[]): Facet[] => [...f].sort((a, b) => a.depth - b.depth);

/** Querschnitt Sechskant (Anteil des Umkreisradius). */
export const hexSection = (theta: number) => { const k = Math.PI / 3, m = ((theta % k) + k) % k; return Math.cos(Math.PI / 6) / Math.cos(m - Math.PI / 6); };
/** Querschnitt Spiralbohrer: zwei Stege (Winkel 0 und π), dazwischen zwei Spannuten bis auf den Kern. */
export const twistSection = (core = 0.34) => (theta: number) => core + (1 - core) * smooth(0.18, 0.78, Math.abs(Math.cos(theta)));
