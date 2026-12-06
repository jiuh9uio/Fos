import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { Pt } from '../calc/flooring';
import { inConvex } from '../calc/polygeo';
import type { FloorPiece, PlanShape } from './Plan3D';
import { clampZoom, type WallHole3D, type WallPiece3D } from './Wall3D';

/**
 * Ganzer Raum in 3D (eigene Projektion mit Fluchtpunkt, keine Bibliothek): Boden mit Belag, alle Wände mit ihrem
 * Belag, Türen und Fenster. Wände, die zwischen Betrachter und Raum stehen, werden weggelassen (nur ein niedriger
 * Sockel bleibt) – so sieht man wie im CAD immer in den Raum hinein. Reine Ansicht, keine Mengenberechnung.
 */
export interface RoomWall3D { /** linkes Ende, von innen gesehen */ a: Pt; /** rechtes Ende */ b: Pt; length: number; /** Normale in den Raum */ n: Pt }
export interface RoomWallCover { pieces: WallPiece3D[]; holes: WallHole3D[] }
export interface Face3 { pts: [number, number][]; cls: string; fill?: string; opacity?: number; key: string }
export interface RoomLabel { at: [number, number]; text: string; key: string }

/** Wände des Grundrisses so ausrichten, wie man sie von innen sieht (links → rechts). */
export function orientWalls(shape: PlanShape): RoomWall3D[] {
  const inside = (p: Pt) => shape.floors.some((cv) => inConvex(p, cv, 1e-6));
  const out = shape.walls.map(([a, b]) => {
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1;
    let n = { x: dy / length, y: -dx / length };
    if (!inside({ x: (a.x + b.x) / 2 + n.x * 30, y: (a.y + b.y) / 2 + n.y * 30 })) n = { x: -n.x, y: -n.y };
    // von innen auf die Wand geschaut (Blick entgegen n) liegt „rechts“ bei (n.y, −n.x) – Plan von oben, y nach unten
    const right = { x: n.y, y: -n.x };
    return dx * right.x + dy * right.y >= 0 ? { a, b, length, n } : { a: b, b: a, length, n };
  });
  // Teilstücke derselben geraden Wand (Naht zwischen zwei Raumteilen) zu einer Wand zusammenfassen
  const near = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y) < 0.5;
  for (let again = true; again;) {
    again = false;
    search: for (let i = 0; i < out.length; i++) for (let j = 0; j < out.length; j++) {
      const p = out[i], q = out[j];
      if (i === j || !near(p.b, q.a) || Math.hypot(p.n.x - q.n.x, p.n.y - q.n.y) > 1e-6) continue;
      out[i] = { a: p.a, b: q.b, length: p.length + q.length, n: p.n };
      out.splice(j, 1);
      again = true;
      break search;
    }
  }
  return out;
}

export const clampRoomPitch = (p: number) => Math.max(0.12, Math.min(1.5, p));
const m2 = (mm: number) => `${(mm / 1000).toFixed(2).replace('.', ',')} m`;
const LIGHT = { x: 0.6, y: 0.8 };

export function roomFaces(shape: PlanShape, walls: RoomWall3D[], covers: (RoomWallCover | undefined)[], floorPieces: FloorPiece[], yaw: number, pitch: number): { faces: Face3[]; labels: RoomLabel[]; hidden: number[] } {
  const H = shape.height, all = shape.floors.flat();
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, cz = H * 0.4;
  const big = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), H), F = big * 2.8;
  const cos = Math.cos(yaw), sin = Math.sin(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const R = (x: number, y: number): [number, number] => [(x - cx) * cos - (y - cy) * sin, (x - cx) * sin + (y - cy) * cos];
  const P = (x: number, y: number, z: number): [number, number] => {
    const [rx, ry] = R(x, y), zz = z - cz, k = F / (F - (ry * cp + zz * sp));
    return [rx * k, (ry * sp - zz * cp) * k];
  };
  const faces: Face3[] = [];
  shape.floors.forEach((f, k) => faces.push({ key: `f${k}`, cls: 'r3-floor', pts: f.map((p) => P(p.x, p.y, 0)) }));
  floorPieces.forEach((pc, k) => faces.push({ key: `fp${k}`, cls: 'p3-piece r3-fp', fill: pc.fill, pts: pc.pts.map((p) => P(p.x, p.y, 0)) }));
  // Kamera steht auf der Blickachse; eine Wand ist zu sehen, wenn ihre Innenseite zur Kamera zeigt
  const camY = F * cp;
  const info = walls.map((w, i) => {
    const [mx, my] = R((w.a.x + w.b.x) / 2, (w.a.y + w.b.y) / 2);
    const nrx = w.n.x * cos - w.n.y * sin, nry = w.n.x * sin + w.n.y * cos;
    return { i, w, seen: nrx * -mx + nry * (camY - my) > 0, dist: mx * mx + (camY - my) * (camY - my) };
  });
  const labels: RoomLabel[] = [];
  for (const { i, w, seen } of [...info].sort((p, q) => q.dist - p.dist)) {
    if (!seen) { faces.push({ key: `c${i}`, cls: 'r3-curb', pts: [P(w.a.x, w.a.y, 0), P(w.b.x, w.b.y, 0), P(w.b.x, w.b.y, 60), P(w.a.x, w.a.y, 60)] }); continue; }
    const tx = (w.b.x - w.a.x) / w.length, ty = (w.b.y - w.a.y) / w.length;
    const at = (u: number, v: number) => P(w.a.x + tx * u, w.a.y + ty * u, H - v); // Wandkoordinaten: u von links, v von oben
    const quad = [at(0, H), at(w.length, H), at(w.length, 0), at(0, 0)];
    faces.push({ key: `w${i}`, cls: 'r3-wall', pts: quad });
    const c = covers[i];
    c?.pieces.forEach((pc, k) => faces.push({ key: `w${i}p${k}`, cls: 'p3-piece r3-wp', fill: pc.fill, pts: pc.pts.map((p) => at(p.x, p.y)) }));
    c?.holes.forEach((o, k) => {
      const top = Math.min(H, o.y + o.h);
      if (top <= o.y) return;
      faces.push({ key: `w${i}o${k}`, cls: `r3-hole ${o.kind}`, pts: [at(o.x, H - o.y), at(o.x + o.w, H - o.y), at(o.x + o.w, H - top), at(o.x, H - top)] });
    });
    // festes Licht im Raum: jede Wand hat ihre eigene Helligkeit, unabhängig vom Blickwinkel
    faces.push({ key: `w${i}s`, cls: 'r3-shade', opacity: 0.02 + 0.16 * (1 - (w.n.x * LIGHT.x + w.n.y * LIGHT.y)) / 2, pts: quad });
    labels.push({ key: `l${i}`, text: `Wand ${i + 1} · ${m2(w.length)}`, at: P((w.a.x + w.b.x) / 2, (w.a.y + w.b.y) / 2, H + big * 0.05) });
  }
  const hidden = info.filter((x) => !x.seen).map((x) => x.i);
  return { faces, labels, hidden };
}

const Q = Math.PI / 4;
const VIEWS: { id: string; label: string; yaw: number; pitch: number }[] = [
  { id: 'ecke1', label: 'Ecke 1', yaw: -Q, pitch: 0.5 },
  { id: 'ecke2', label: 'Ecke 2', yaw: Q, pitch: 0.5 },
  { id: 'ecke3', label: 'Ecke 3', yaw: 3 * Q, pitch: 0.5 },
  { id: 'ecke4', label: 'Ecke 4', yaw: -3 * Q, pitch: 0.5 },
  { id: 'oben', label: 'Von oben', yaw: 0, pitch: 1.5 },
];

export function Room3D({ shape, covers, floorPieces, grout, label = 'Raum in 3D' }: { shape: PlanShape; /** Belag je Wand in der Reihenfolge von orientWalls(shape) */ covers?: (RoomWallCover | undefined)[]; floorPieces: FloorPiece[]; /** Fugenfarbe der Wände */ grout?: string; label?: string }) {
  const [yaw, setYaw] = useState(-Q), [pitch, setPitch] = useState(0.5), [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const walls = useMemo(() => orientWalls(shape), [shape]);
  const { faces, labels } = useMemo(() => roomFaces(shape, walls, covers ?? [], floorPieces, yaw, pitch), [shape, walls, covers, floorPieces, yaw, pitch]);
  const all = [...faces.flatMap((f) => f.pts), ...labels.map((l) => l.at)];
  if (!all.length) return null;
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max(x1 - x0, y1 - y0) * 0.06;
  const fw = x1 - x0 + 2 * pad, fh = y1 - y0 + 2 * pad, vw = fw / zoom, vh = fh / zoom;
  const vx = x0 - pad + (fw - vw) / 2 + pan[0] * (fw - vw) / 2, vy = y0 - pad + (fh - vh) / 2 + pan[1] * (fh - vh) / 2;
  const fs = Math.max(fw, fh) * 0.026 / Math.sqrt(zoom);
  const str = (pts: [number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const go = (v: { yaw: number; pitch: number }) => { setYaw(v.yaw); setPitch(v.pitch); setZoom(1); setPan([0, 0]); };
  const nudge = (dx: number, dy: number) => setPan(([a, b]) => [Math.max(-1, Math.min(1, a + dx)), Math.max(-1, Math.min(1, b + dy))]);
  return (
    <div className="p3 w3 r3" data-room3d data-yaw={yaw.toFixed(2)} data-pitch={pitch.toFixed(2)} data-zoom={zoom.toFixed(2)}>
      <div className="w3-views no-print" role="group" aria-label="Ansicht">
        <span className="small muted">Blick aus:</span>
        {VIEWS.map((v) => <button key={v.id} type="button" className={`btn small ${Math.abs(v.yaw - yaw) < 0.01 && Math.abs(v.pitch - pitch) < 0.01 ? 'active' : ''}`} data-view3d={v.id} onClick={() => go(v)}>{v.label}</button>)}
      </div>
      <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} role="img" aria-label={label} style={grout ? ({ '--w3-grout': grout } as React.CSSProperties) : undefined}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, yaw, pitch }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (d) { setYaw(d.yaw + (e.clientX - d.x) * 0.01); setPitch(clampRoomPitch(d.pitch + (e.clientY - d.y) * 0.006)); } }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {faces.map((f) => <polygon key={f.key} points={str(f.pts)} className={f.cls} style={f.fill || f.opacity !== undefined ? { fill: f.fill, opacity: f.opacity } : undefined} />)}
        {labels.map((l) => <text key={l.key} x={l.at[0]} y={l.at[1]} fontSize={fs} textAnchor="middle" dominantBaseline="middle" className="w3-dim" data-dim3d={l.key}>{l.text}</text>)}
      </svg>
      <div className="p3-ctl no-print">
        <button type="button" className="btn icon small ghost" aria-label="Nach links drehen" onClick={() => setYaw((y) => y - Math.PI / 8)}><RotateCcw size={16} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Nach rechts drehen" onClick={() => setYaw((y) => y + Math.PI / 8)}><RotateCw size={16} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Kleiner" disabled={zoom <= 1} onClick={() => { setZoom((z) => clampZoom(z / 1.4)); if (zoom / 1.4 <= 1) setPan([0, 0]); }}><ZoomOut size={16} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Größer" disabled={zoom >= 5} onClick={() => setZoom((z) => clampZoom(z * 1.4))}><ZoomIn size={16} /></button>
        {zoom > 1 && <>
          <button type="button" className="btn icon small ghost" aria-label="Ausschnitt nach links" onClick={() => nudge(-0.25, 0)}><ArrowLeft size={16} /></button>
          <button type="button" className="btn icon small ghost" aria-label="Ausschnitt nach oben" onClick={() => nudge(0, -0.25)}><ArrowUp size={16} /></button>
          <button type="button" className="btn icon small ghost" aria-label="Ausschnitt nach unten" onClick={() => nudge(0, 0.25)}><ArrowDown size={16} /></button>
          <button type="button" className="btn icon small ghost" aria-label="Ausschnitt nach rechts" onClick={() => nudge(0.25, 0)}><ArrowRight size={16} /></button>
        </>}
        <span className="small muted">ziehen: drehen und kippen</span>
      </div>
    </div>
  );
}
