/**
 * Vieleck-Geometrie für Grundrisse mit schrägen Wänden – ohne Fremdbibliothek.
 *
 * Grundidee: Jede Fläche wird in konvexe Teile zerlegt (Dreiecke). Vereinigung und Abzug laufen dann nur noch
 * zwischen konvexen Vielecken: „P ohne C“ zerfällt in höchstens so viele konvexe Stücke, wie C Kanten hat.
 * Alle Vielecke sind gegen den Uhrzeigersinn orientiert (y nach unten gezeichnet spielt dafür keine Rolle,
 * maßgeblich ist das Vorzeichen der Schuhformel).
 */
import { CalcError } from '../core/num';
import type { Pt } from './flooring';

const EPS = 1e-7;
export const AREA_EPS = 1e-3; // mm² – kleinere Splitter werden verworfen

export function signedArea(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    s += p[i].x * q.y - q.x * p[i].y;
  }
  return s / 2;
}
export const area = (p: Pt[]) => Math.abs(signedArea(p));
export const ccw = (p: Pt[]): Pt[] => (signedArea(p) < 0 ? [...p].reverse() : p);
const cross = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** Schneidet ein konvexes Vieleck an der Geraden a→b; keep = 1 behält die linke, −1 die rechte Seite. */
function halfPlane(poly: Pt[], a: Pt, b: Pt, keep: 1 | -1): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const c = poly[i], n = poly[(i + 1) % poly.length];
    const dc = cross(a, b, c) * keep, dn = cross(a, b, n) * keep;
    if (dc >= -EPS) out.push(c);
    if ((dc > EPS && dn < -EPS) || (dc < -EPS && dn > EPS)) {
      const t = dc / (dc - dn);
      out.push({ x: c.x + t * (n.x - c.x), y: c.y + t * (n.y - c.y) });
    }
  }
  return out;
}

/** Schnitt eines (konvexen) Vielecks mit einem konvexen, gegen den Uhrzeigersinn orientierten Vieleck. */
export function clipConvex(subject: Pt[], clip: Pt[]): Pt[] {
  let out = subject;
  for (let i = 0; i < clip.length && out.length >= 3; i++) out = halfPlane(out, clip[i], clip[(i + 1) % clip.length], 1);
  return out.length >= 3 ? out : [];
}

const bbox = (p: Pt[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of p) {
    if (q.x < x0) x0 = q.x;
    if (q.x > x1) x1 = q.x;
    if (q.y < y0) y0 = q.y;
    if (q.y > y1) y1 = q.y;
  }
  return { x0, y0, x1, y1 };
};
export const polyBox = bbox;
const apart = (a: Pt[], b: Pt[]) => {
  const p = bbox(a), q = bbox(b);
  return p.x1 <= q.x0 + EPS || q.x1 <= p.x0 + EPS || p.y1 <= q.y0 + EPS || q.y1 <= p.y0 + EPS;
};

/** P ohne C (beide konvex, C gegen den Uhrzeigersinn): Liste konvexer Reststücke. */
export function subtractConvex(p: Pt[], c: Pt[]): Pt[][] {
  if (apart(p, c)) return [p];
  const inter = clipConvex(p, c);
  if (inter.length < 3 || area(inter) < AREA_EPS) return [p];
  const out: Pt[][] = [];
  let rem = p;
  for (let i = 0; i < c.length && rem.length >= 3; i++) {
    const a = c[i], b = c[(i + 1) % c.length];
    const outside = halfPlane(rem, a, b, -1);
    if (outside.length >= 3 && area(outside) > AREA_EPS) out.push(outside);
    rem = halfPlane(rem, a, b, 1);
  }
  return out;
}

/** Zerlegt ein einfaches Vieleck in Dreiecke (Ohrenabschneiden). Wirft bei sich selbst schneidenden Formen. */
export function triangulate(input: Pt[], name = 'Fläche'): Pt[][] {
  const p = ccw(input.filter((q, i) => { const n = input[(i + 1) % input.length]; return Math.hypot(q.x - n.x, q.y - n.y) > 1e-6; }));
  if (p.length < 3 || area(p) < AREA_EPS) throw new CalcError(`${name}: Die Form hat keine Fläche.`);
  const idx = p.map((_, i) => i);
  const tris: Pt[][] = [];
  // Punkte auf dem Rand des Dreiecks zählen mit (sonst würde ein Ohr über eine einspringende Ecke hinweg geschnitten)
  const same = (u: Pt, v: Pt) => Math.hypot(u.x - v.x, u.y - v.y) < 1e-6;
  const inTri = (a: Pt, b: Pt, c: Pt, q: Pt) => !same(a, q) && !same(b, q) && !same(c, q) && cross(a, b, q) >= -EPS && cross(b, c, q) >= -EPS && cross(c, a, q) >= -EPS;
  let guard = 0;
  while (idx.length > 3) {
    if (guard++ > 10000) throw new CalcError(`${name}: Die Form überschneidet sich selbst.`);
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const ia = idx[(k + idx.length - 1) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length];
      const a = p[ia], b = p[ib], c = p[ic];
      const turn = cross(a, b, c);
      if (turn < -EPS) continue; // einspringende Ecke
      if (Math.abs(turn) <= EPS) { idx.splice(k, 1); cut = true; break; } // Punkte auf einer Linie
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && inTri(a, b, c, p[j]))) continue;
      tris.push([a, b, c]);
      idx.splice(k, 1);
      cut = true;
      break;
    }
    if (!cut) throw new CalcError(`${name}: Die Form überschneidet sich selbst.`);
  }
  if (idx.length === 3 && Math.abs(cross(p[idx[0]], p[idx[1]], p[idx[2]])) > EPS) tris.push([p[idx[0]], p[idx[1]], p[idx[2]]]);
  const sum = tris.reduce((s, t) => s + area(t), 0);
  if (Math.abs(sum - area(p)) > Math.max(1, area(p) * 1e-6)) throw new CalcError(`${name}: Die Form überschneidet sich selbst.`);
  return tris;
}

export function inConvex(q: Pt, c: Pt[], tol = 1e-6): boolean {
  for (let i = 0; i < c.length; i++) if (cross(c[i], c[(i + 1) % c.length], q) < -tol) return false;
  return true;
}

/** Abschnitt [t0, t1] der Strecke a→b, der im konvexen Vieleck liegt (Cyrus-Beck); null, wenn keiner. */
export function segInConvex(a: Pt, b: Pt, c: Pt[]): [number, number] | null {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (let i = 0; i < c.length; i++) {
    const p = c[i], q = c[(i + 1) % c.length];
    const nx = -(q.y - p.y), ny = q.x - p.x; // nach innen
    const num = nx * (a.x - p.x) + ny * (a.y - p.y);
    const den = nx * dx + ny * dy;
    if (Math.abs(den) < 1e-12) {
      if (num < -1e-9) return null;
      continue;
    }
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t1 - t0 < 1e-9) return null;
  }
  return [t0, t1];
}

/** [0, 1] ohne die übergebenen Abschnitte. */
export function complement(parts: [number, number][]): [number, number][] {
  const s = [...parts].sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  let pos = 0;
  for (const [a, b] of s) {
    if (a > pos + 1e-9) out.push([pos, a]);
    pos = Math.max(pos, b);
  }
  if (pos < 1 - 1e-9) out.push([pos, 1]);
  return out;
}
/** Vereinigung von Abschnitten. */
export function unionIntervals(parts: [number, number][]): [number, number][] {
  return complement(complement(parts));
}
