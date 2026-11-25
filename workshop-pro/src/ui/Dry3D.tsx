import type { CeilingElement, DrySettings, ElementResult, WallElement } from '../calc/drywall';
import { studPositions } from '../calc/drywall';
import { fmt } from '../core/num';

type P2 = [number, number];
const pts = (a: P2[]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
const m = (mm: number) => `${fmt(mm / 1000, 2)} m`;

/**
 * Räumliche Skizze einer Ständerwand / Vorsatzschale: vorn teilweise beplankt, rechts offen, damit
 * Ständer, Anschlussprofile und Dämmung sichtbar sind. Die Wanddicke ist zur Lesbarkeit überhöht gezeichnet;
 * Türen sind gleichmäßig verteilt (die Lage wird nicht erfasst).
 */
export function Wall3D({ e, studs, boardWidth, spacing, thumb }: { e: WallElement; studs?: number[]; boardWidth: number; spacing: number; thumb?: boolean }) {
  const L = e.length, H = e.height;
  if (!(L > 0) || !(H > 0)) return null;
  const u = Math.max(L, H);
  const T = u * 0.07, sw = u * 0.014, rh = u * 0.016, bt = T * 0.22;
  const P = (x: number, y: number, z: number): P2 => [x * 0.9 - z * 0.55, -y + x * 0.2 + z * 0.3];
  const positions = studs ?? studPositions(L, spacing);
  let cover = boardWidth > 0 && L > boardWidth * 1.5 ? Math.max(boardWidth, Math.round((L * 0.52) / boardWidth) * boardWidth) : L * 0.5;
  if (cover > L * 0.75) cover = L * 0.5;
  const cover2 = cover * 0.55;
  const zf = T + e.layers * bt;
  const gap = e.doors.length ? (L - e.doors.reduce((a, d) => a + d.width, 0)) / (e.doors.length + 1) : 0;
  let dx = 0;
  const doors = e.doors.map((d) => { dx += gap; const o = { x: dx, w: d.width, h: Math.min(d.height, H - rh) }; dx += d.width; return o; }).filter((d) => d.x >= 0 && d.x + d.w <= L);
  const face = (x0: number, x1: number, y0: number, y1: number, z: number): P2[] => [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
  const side = (x: number, y0: number, y1: number, z0: number, z1: number): P2[] => [P(x, y0, z0), P(x, y0, z1), P(x, y1, z1), P(x, y1, z0)];
  const top = (x0: number, x1: number, y: number, z0: number, z1: number): P2[] => [P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)];
  // Blechdicke und Lippen der Profile zur Lesbarkeit überhöht
  const wt = T * 0.07, lip = T * 0.14;
  /** U-Querschnitt am Profilende (Ebene x), Steg bei y0, Flansche nach y0 + h (h < 0: nach unten offen) */
  const uEnd = (x: number, y0: number, h: number): P2[] => { const s = Math.sign(h), w = wt * s; return [P(x, y0, 0), P(x, y0, T), P(x, y0 + h, T), P(x, y0 + h, T - wt), P(x, y0 + w, T - wt), P(x, y0 + w, wt), P(x, y0 + h, wt), P(x, y0 + h, 0)]; };
  const corners = [P(0, 0, 0), P(L, 0, 0), P(0, H, 0), P(L, H, 0), P(0, 0, zf), P(L, 0, zf), P(0, H, zf), P(L, H, zf)];
  const pad = u * (thumb ? 0.04 : 0.17);
  const minX = Math.min(...corners.map((c) => c[0])) - pad * (thumb ? 1 : 3), maxX = Math.max(...corners.map((c) => c[0])) + pad * 0.4;
  const minY = Math.min(...corners.map((c) => c[1])) - pad * 0.95, maxY = Math.max(...corners.map((c) => c[1])) + pad;
  const fs = (maxX - minX) * 0.04;
  const off = u * 0.07;
  const lw = u / 420;
  const joints = boardWidth > 0 ? Array.from({ length: Math.max(0, Math.ceil(cover / boardWidth) - 1) }, (_, i) => (i + 1) * boardWidth) : [];
  const dimL: [P2, P2] = [P(0, -off, zf), P(L, -off, zf)];
  const dimH: [P2, P2] = [P(-off, 0, zf), P(-off, H, zf)];
  const mid = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return (
    <svg className={`d3 ${thumb ? 'd3-thumb' : ''}`} viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label={`Räumliche Skizze: ${e.sides === 2 ? 'Ständerwand' : 'Vorsatzschale'} ${m(L)} × ${m(H)} mit ${positions.length} Ständern`} strokeWidth={lw}>
      {e.sides === 2
        ? <polygon points={pts(face(0, L, 0, H, -bt))} className="d3-back" />
        : <polygon points={pts(face(-u * 0.03, L + u * 0.03, 0, H + u * 0.03, -bt))} className="d3-mass" />}
      {e.insulation && <polygon points={pts(face(cover, L, rh, H - rh, T * 0.35))} className="d3-ins" />}
      {/* UW-Anschlussprofil unten: nach oben offenes U – man sieht in die Rinne hinein, am Ende den U-Querschnitt */}
      <polygon points={pts(face(0, L, 0, rh, 0))} className="d3-rail-side" />
      <polygon points={pts(top(0, L, wt, 0, T))} className="d3-rail-side" />
      <polygon points={pts(face(0, L, 0, rh, T))} className="d3-rail" />
      <polygon points={pts(uEnd(L, 0, rh))} className="d3-rail-top" />
      {/* CW-Ständer: C-Profil, alle in dieselbe Richtung offen – Steg links, Flansche vorn und hinten mit Lippe */}
      {positions.filter((p) => p + sw > cover).map((p, i) => {
        const x0 = Math.max(0, p - sw / 2), x1 = Math.min(L, p + sw / 2);
        if (doors.some((d) => p > d.x + sw && p < d.x + d.w - sw)) return null;
        return (
          <g key={i} data-stud3d>
            <polygon points={pts(face(x0, x1, rh, H - rh, wt))} className="d3-stud-side" />
            <polygon points={pts(side(x0 + wt * 0.3, rh, H - rh, 0, T))} className="d3-stud-side" />
            <polygon points={pts(side(x1, rh, H - rh, 0, lip))} className="d3-stud" />
            <polygon points={pts(side(x1, rh, H - rh, T - lip, T))} className="d3-stud" />
            <polygon points={pts(face(x0, x1, rh, H - rh, T))} className="d3-stud" />
          </g>
        );
      })}
      {/* UW-Anschlussprofil oben: nach unten offen, von oben sieht man den Steg */}
      <polygon points={pts(top(0, L, H, 0, T))} className="d3-rail-top" />
      <polygon points={pts(face(0, L, H - rh, H, T))} className="d3-rail" />
      <polygon points={pts(uEnd(L, H, -rh))} className="d3-rail-side" />
      {/* Beplankung vorn, aufgeschnitten */}
      <polygon points={pts(side(cover, 0, H, T, T + bt))} className="d3-board-edge" />
      <polygon points={pts(top(0, cover, H, T, T + bt))} className="d3-board-edge" />
      <polygon points={pts(face(0, cover, 0, H, T + bt))} className="d3-board" />
      {joints.map((j) => <polyline key={j} points={pts([P(j, 0, T + bt), P(j, H, T + bt)])} className="d3-joint" />)}
      {e.layers === 2 && <>
        <polygon points={pts(side(cover2, 0, H, T + bt, zf))} className="d3-board-edge" />
        <polygon points={pts(top(0, cover2, H, T + bt, zf))} className="d3-board-edge" />
        <polygon points={pts(face(0, cover2, 0, H, zf))} className="d3-board d3-board2" />
      </>}
      {doors.map((d, i) => <polygon key={i} data-door3d points={pts(face(d.x, d.x + d.w, 0, d.h, d.x < (e.layers === 2 ? cover2 : cover) ? zf : T))} className="d3-door" />)}
      {!thumb && <>
        <polyline points={pts(dimL)} className="d3-dim" /><polyline points={pts(dimH)} className="d3-dim" />
        {[...dimL, ...dimH].map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={lw * 2.2} className="d3-dot" />)}
        <text x={mid(...dimL)[0]} y={mid(...dimL)[1] + fs * 1.25} fontSize={fs} textAnchor="middle" className="d3-t">Länge {m(L)}</text>
        <text x={mid(...dimH)[0] - fs * 0.5} y={mid(...dimH)[1]} fontSize={fs} textAnchor="end" className="d3-t">Höhe {m(H)}</text>
        <text x={maxX - fs * 0.4} y={minY + fs * 1.2} fontSize={fs * 0.85} textAnchor="end" className="d3-t d3-t2">{positions.length} Ständer · alle {fmt(spacing / 10, 1)} cm</text>
      </>}
    </svg>
  );
}

/** Räumliche Skizze einer abgehängten Decke von oben: Platten, Tragprofile, Grundprofile, Abhänger. */
export function Ceiling3D({ e, r, s, thumb }: { e: CeilingElement; r?: ElementResult; s: DrySettings; thumb?: boolean }) {
  const L = e.length, W = e.width;
  if (!(L > 0) || !(W > 0)) return null;
  const u = Math.max(L, W);
  const P = (x: number, y: number, z: number): P2 => [(x - y) * 0.82, (x + y) * 0.4 - z];
  const up = (v: number) => Math.ceil(v - 1e-9);
  const mains = r?.mainCount ?? up(W / s.mainSpacing) + 1, carriers = r?.carrierCount ?? up(L / s.carrierSpacing) + 1;
  const hangPerMain = mains ? Math.round((r?.hangers ?? mains * (up(L / s.hangerSpacing) + 1)) / mains) : 0;
  const ys = Array.from({ length: mains }, (_, i) => (mains > 1 ? (i * W) / (mains - 1) : W / 2));
  const xs = Array.from({ length: carriers }, (_, i) => (carriers > 1 ? (i * L) / (carriers - 1) : L / 2));
  const hx = Array.from({ length: hangPerMain }, (_, k) => (hangPerMain > 1 ? (k * L) / (hangPerMain - 1) : L / 2));
  const z1 = u * 0.012, z2 = u * 0.04, z3 = u * 0.24;
  const all = [P(0, 0, 0), P(L, 0, 0), P(0, W, 0), P(L, W, 0), P(0, 0, z3), P(L, 0, z3), P(0, W, z3)];
  const pad = u * (thumb ? 0.04 : 0.16);
  const minX = Math.min(...all.map((c) => c[0])) - pad, maxX = Math.max(...all.map((c) => c[0])) + pad;
  const minY = Math.min(...all.map((c) => c[1])) - pad * 0.4, maxY = Math.max(...all.map((c) => c[1])) + pad;
  const fs = (maxX - minX) * 0.034, lw = u / 420;
  const bw = s.boardWidth > 0 ? s.boardWidth : 1250;
  const joints = Array.from({ length: Math.max(0, Math.ceil(W / bw) - 1) }, (_, i) => (i + 1) * bw);
  const mid = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const off = u * 0.07;
  return (
    <svg className={`d3 ${thumb ? 'd3-thumb' : ''}`} viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label={`Räumliche Skizze: abgehängte Decke ${m(L)} × ${m(W)} mit ${mains} Grund- und ${carriers} Tragprofilen`} strokeWidth={lw}>
      <polygon points={pts([P(0, 0, z3), P(L, 0, z3), P(L, W, z3), P(0, W, z3)])} className="d3-slab" />
      <polygon points={pts([P(0, 0, 0), P(L, 0, 0), P(L, W, 0), P(0, W, 0)])} className="d3-board" />
      {joints.map((j) => <polyline key={j} points={pts([P(0, j, 0), P(L, j, 0)])} className="d3-joint" />)}
      {xs.map((x, i) => <polyline key={`c${i}`} data-carrier3d points={pts([P(x, 0, z1), P(x, W, z1)])} className="d3-cd" strokeWidth={lw * 3} />)}
      {ys.map((y, i) => <polyline key={`m${i}`} data-main3d points={pts([P(0, y, z2), P(L, y, z2)])} className="d3-main" strokeWidth={lw * 5} />)}
      {ys.flatMap((y, i) => hx.map((x, k) => (
        <g key={`h${i}-${k}`} data-hanger3d>
          <polyline points={pts([P(x, y, z2), P(x, y, z3)])} className="d3-hang" strokeWidth={lw * 1.6} />
          <circle cx={P(x, y, z3)[0]} cy={P(x, y, z3)[1]} r={lw * 3.2} className="d3-hang-dot" />
        </g>
      )))}
      {!thumb && <>
        <polyline points={pts([P(0, W + off, 0), P(L, W + off, 0)])} className="d3-dim" />
        <polyline points={pts([P(L + off, 0, 0), P(L + off, W, 0)])} className="d3-dim" />
        <text x={mid(P(0, W + off, 0), P(L, W + off, 0))[0] - fs} y={mid(P(0, W + off, 0), P(L, W + off, 0))[1] + fs * 1.3} fontSize={fs} textAnchor="end" className="d3-t">Länge {m(L)}</text>
        <text x={mid(P(L + off, 0, 0), P(L + off, W, 0))[0] + fs} y={mid(P(L + off, 0, 0), P(L + off, W, 0))[1] + fs * 1.3} fontSize={fs} textAnchor="start" className="d3-t">Breite {m(W)}</text>
      </>}
    </svg>
  );
}
