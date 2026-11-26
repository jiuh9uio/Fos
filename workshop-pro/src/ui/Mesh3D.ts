/**
 * Kleiner Flächen-Renderer für die räumlichen Skizzen: Körper werden als Netz aus Vierecken erzeugt
 * (Querschnitt, der entlang der Hochachse wandert, sich dabei drehen und im Radius ändern kann), je Fläche
 * beleuchtet und von hinten nach vorn gezeichnet. Damit entstehen z. B. Spiralbohrer mit echten Spannuten.
 * Blickrichtung und Projektion sind dieselben wie in Iso.tsx.
 */
import { isLite } from './renderMode';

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
  /** Farbe je Stelle (z. B. dunkle Spannut, blanker Steg); fehlt = color */
  colorAt?: (theta: number, t: number) => RGB;
  /** Höhenversatz je Winkel (z. B. Sägezähne am unteren Rand) */
  yOffset?: (theta: number, t: number) => number;
  /** Glanzlicht 0…1 (Metall) */
  shine?: number;
  capTop?: boolean; capBottom?: boolean;
  /** Zuschlag zur Zeichentiefe: flache Auflagen (Schlitze, Aufdrucke) auf einer großen Fläche zuverlässig davor zeichnen */
  depthBias?: number;
  /** Lage im Raum: Drehung/Verschiebung der fertigen Punkte (muss eine echte Drehung sein, keine Spiegelung) */
  xf?: (p: V3) => V3;
}
export interface Facet { pts: V3[]; fill: string; depth: number; key?: string }

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Blickrichtung, Licht und Art der Oberfläche einer Darstellung. */
export interface Cam { view: V3; light: V3; half: V3; right: V3; up: V3; chrome: boolean }
export function makeCam(view: V3, light: V3, chrome = false): Cam {
  const v = norm(view), l = norm(light), right = norm(cross([0, 1, 0], v)), up = cross(v, right);
  return { view: v, light: l, half: norm([l[0] + v[0], l[1] + v[1], l[2] + v[2]]), right, up, chrome };
}
/** Schrägansicht der räumlichen Skizzen (wie Iso.tsx): zum Betrachter (1,1,1), Licht von links oben vorn. */
export const ISO_CAM = makeCam([1, 1, 1], [0.2, 0.85, 0.95]);
export const VIEW: V3 = ISO_CAM.view;
/** Frontansicht für Werkzeugbilder: fast gerade von vorn, poliertes Metall. */
export const FRONT_CAM = makeCam([0.22, 0.2, 1], [-0.55, 0.55, 0.75], true);

export function shade(color: RGB, n: V3, shine = 0, cam: Cam = ISO_CAM): string {
  if (isLite()) return bookShade(color, n, cam);
  const diff = Math.max(0, dot(n, cam.light)), spec = shine > 0 ? Math.pow(Math.max(0, dot(n, cam.half)), cam.chrome ? 38 : 26) * shine : 0;
  let k = 0.3 + 0.7 * diff, add = 255 * spec;
  if (cam.chrome && shine > 0) {
    // poliertes Metall: helles Lichtband, dunkle Zone daneben, zweite Spiegelung am abgewandten Rand, dunkle Kanten
    const nx = dot(n, cam.right), facing = Math.max(0, dot(n, cam.view));
    k = (0.16 + 0.5 * diff + 0.42 * Math.pow(diff, 5)) * (0.62 + 0.38 * facing);
    // nach oben weisende Flächen (Schraubenkopf, Kragen, Stirnflächen) spiegeln die helle Umgebung über dem Teil –
    // ohne diesen Anteil wirken flache Köpfe auf Produktfotos fälschlich schwarz
    k += 0.62 * smooth(0.55, 0.97, dot(n, cam.up));
    add = 255 * (Math.pow(Math.max(0, dot(n, cam.half)), 18) * shine * 0.9 + 0.34 * shine * smooth(0.5, 0.74, nx) * (1 - smooth(0.78, 0.98, nx)));
    // dunkle Bereiche (Spannuten, Brünierung) spiegeln schwächer als blanker Stahl
    add *= 0.35 + 0.65 * ((color[0] + color[1] + color[2]) / 765);
  }
  const c = color.map((v) => Math.max(0, Math.min(255, Math.round(v * k + add))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Lehrbuch: drei Stufen von Weiß bis Grau, Farbe nur als leichter Hauch (wie Strichzeichnungen in Werkzeugkatalogen). */
function bookShade(color: RGB, n: V3, cam: Cam): string {
  const d = dot(n, cam.light);
  const k = d > 0.55 ? 1 : d > 0.15 ? 0.86 : 0.7;
  const lum = (color[0] * 0.3 + color[1] * 0.59 + color[2] * 0.11) / 255;
  const base = 0.78 + 0.22 * lum; // auch dunkle Teile bleiben hell – Konturen kommen aus den Linien
  const c = color.map((v) => Math.round(255 * k * (base * 0.85 + (v / 255) * 0.15)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sichtbare, beleuchtete Flächen eines Körpers für die gewählte Blickrichtung. */
export function sweepFacets(s: Sweep, cam: Cam = ISO_CAM): Facet[] {
  // Lehrbuch-Modus: halb so viele Ringe und Segmente – deutlich weniger Flächen zum Zeichnen
  const rings = isLite() ? Math.max(2, Math.ceil(s.rings / 2)) : s.rings, seg = isLite() ? Math.max(8, Math.ceil(s.seg / 2)) : s.seg, out: Facet[] = [];
  const v: V3[][] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, y = s.y0 + (s.y1 - s.y0) * t, R = s.radius(t), tw = s.twist ? s.twist(t) : 0, row: V3[] = [];
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * 2 * Math.PI, r = R * (s.section ? s.section(th, t) : 1), a = th + tw;
      const p: V3 = [s.cx + r * Math.cos(a), y + (s.yOffset ? s.yOffset(th, t) : 0), s.cz + r * Math.sin(a)];
      row.push(s.xf ? s.xf(p) : p);
    }
    v.push(row);
  }
  const push = (pts: V3[], n: V3, color: RGB) => {
    if (dot(n, cam.view) <= 0.02) return;
    const c = pts.reduce((acc, p) => acc + dot(p, cam.view), 0) / pts.length;
    out.push({ pts, fill: shade(color, n, s.shine, cam), depth: c + (s.depthBias ?? 0), key: s.key });
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = v[i][j], b = v[i][(j + 1) % seg], c = v[i + 1][(j + 1) % seg], d = v[i + 1][j];
    const color = s.colorAt ? s.colorAt(((j + 0.5) / seg) * 2 * Math.PI, (i + 0.5) / rings) : s.color;
    let n = cross(sub(d, a), sub(b, a));
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) n = cross(sub(c, b), sub(c, d));
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) continue;
    push([a, b, c, d], norm(n), color);
  }
  const capN = (sign: number): V3 => { if (!s.xf) return [0, sign, 0]; const o = s.xf([0, 0, 0]), q = s.xf([0, sign, 0]); return norm(sub(q, o)); };
  if (s.capTop) push([...v[rings]], capN(1), s.color);
  if (s.capBottom) push([...v[0]].reverse(), capN(-1), s.color);
  return out;
}

export const sortFacets = (f: Facet[]): Facet[] => [...f].sort((a, b) => a.depth - b.depth);

/** Querschnitt Sechskant (Anteil des Umkreisradius). */
export const hexSection = (theta: number) => { const k = Math.PI / 3, m = ((theta % k) + k) % k; return Math.cos(Math.PI / 6) / Math.cos(m - Math.PI / 6); };
/** Querschnitt Spiralbohrer: zwei Stege (Winkel 0 und π), dazwischen zwei Spannuten bis auf den Kern. */
export const twistSection = (core = 0.34) => (theta: number) => core + (1 - core) * smooth(0.18, 0.78, Math.abs(Math.cos(theta)));

/** Achse des Körpers zum Betrachter legen (Drehung um die x-Achse): aus „oben“ wird „vorn“. */
export const faceFront = (p: V3): V3 => [p[0], -p[2], p[1]];
/** Achse waagerecht legen (Drehung um die z-Achse): aus „oben“ wird „rechts“. */
export const layFlat = (p: V3): V3 => [p[1], -p[0], p[2]];
