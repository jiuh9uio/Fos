import { useId, useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';

/**
 * Eine belegte Wand als drehbares 3D-Modell (eigene Projektion wie Plan3D, keine Bibliothek):
 * die Wand steht hinten, davor ein Stück Fußboden, je nach Blickrichtung die linke oder rechte Nachbarwand.
 * Reine Ansicht – gerechnet wird im Wandplan.
 */
export interface WallPiece3D { /** Wandkoordinaten in mm, y von oben */ pts: { x: number; y: number }[]; fill: string }
export interface WallHole3D { x: number; /** Unterkante über dem Boden */ y: number; w: number; h: number; kind: 'tuer' | 'fenster' | 'sonstiges' }

const PITCH = 0.3, MAX_YAW = 0.9, THICK = 160;
export const clampYaw = (y: number) => Math.max(-MAX_YAW, Math.min(MAX_YAW, y));
export interface Face3D { pts: [number, number][]; cls: string; fill?: string; key: string; /** nur innerhalb dieser Öffnung sichtbar */ clip?: number }

/**
 * Flächen in Malreihenfolge (hinten zuerst). Mit Fluchtpunkt-Perspektive (Entferntes wird kleiner) und sichtbarer
 * Wanddicke an Oberkante und Laibungen – ohne beides kippt das Bild für das Auge zwischen „Ecke nach innen“ und
 * „Ecke nach außen“ hin und her.
 */
export function wallFaces(width: number, height: number, pieces: WallPiece3D[], holes: WallHole3D[], yaw: number): { faces: Face3D[]; clips: [number, number][][] } {
  const D = Math.max(900, Math.min(2200, width * 0.7));
  const big = Math.max(width, height), F = big * 2.6;
  const cx = width / 2, cy = D / 2, cz = height / 2, cos = Math.cos(yaw), sin = Math.sin(yaw), sp = Math.sin(PITCH), cp = Math.cos(PITCH);
  const P = (x: number, y: number, z: number): [number, number] => {
    const rx = (x - cx) * cos - (y - cy) * sin, ry = (x - cx) * sin + (y - cy) * cos, zz = z - cz;
    const d = ry * cp + zz * sp;          // zum Betrachter hin positiv
    const k = F / (F - d);                // näher = größer
    return [rx * k, (ry * sp - zz * cp) * k];
  };
  const q = (a: [number, number, number][]) => a.map(([x, y, z]) => P(x, y, z));
  const faces: Face3D[] = [];
  faces.push({ key: 'floor', cls: 'w3-floor', pts: q([[0, 0, 0], [width, 0, 0], [width, D, 0], [0, D, 0]]) });
  faces.push({ key: 'shadow', cls: 'w3-shadow', pts: q([[0, 0, 0], [width, 0, 0], [width, 140, 0], [0, 140, 0]]) });
  // Nachbarwand: die, deren Innenseite zum Betrachter zeigt – mit Dicke oben und an der Stirn
  const side = yaw > 0.04 ? { x: 0, t: -THICK } : yaw < -0.04 ? { x: width, t: THICK } : null;
  if (side) {
    faces.push({ key: 'side', cls: 'w3-side', pts: q([[side.x, 0, 0], [side.x, D, 0], [side.x, D, height], [side.x, 0, height]]) });
    faces.push({ key: 'side-shadow', cls: 'w3-shadow', pts: q([[side.x, 0, 0], [side.x, D, 0], [side.x - Math.sign(side.t) * 140, D, 0], [side.x - Math.sign(side.t) * 140, 0, 0]]) });
    faces.push({ key: 'side-cap', cls: 'w3-cap', pts: q([[side.x, -THICK, height], [side.x, D, height], [side.x + side.t, D, height], [side.x + side.t, -THICK, height]]) });
    faces.push({ key: 'side-end', cls: 'w3-end', pts: q([[side.x, D, 0], [side.x + side.t, D, 0], [side.x + side.t, D, height], [side.x, D, height]]) });
  }
  faces.push({ key: 'cap', cls: 'w3-cap', pts: q([[0, 0, height], [width, 0, height], [width, -THICK, height], [0, -THICK, height]]) });
  faces.push({ key: 'wall', cls: 'w3-wall', pts: q([[0, 0, 0], [width, 0, 0], [width, 0, height], [0, 0, height]]) });
  pieces.forEach((pc, i) => faces.push({ key: `p${i}`, cls: 'p3-piece', fill: pc.fill, pts: pc.pts.map((v) => P(v.x, 0, height - v.y)) }));
  const clips: [number, number][][] = [];
  holes.forEach((o, i) => {
    const top = Math.min(o.y + o.h, height), x0 = o.x, x1 = o.x + o.w, z0 = o.y;
    if (top <= z0) return;
    const n = clips.push(q([[x0, 0, z0], [x1, 0, z0], [x1, 0, top], [x0, 0, top]])) - 1;
    // Blick durch die Öffnung: Rückseite, dann die vier Laibungen – alles auf die Öffnung beschnitten
    faces.push({ key: `o${i}-back`, cls: `w3-back ${o.kind}`, clip: n, pts: q([[x0, -THICK, z0], [x1, -THICK, z0], [x1, -THICK, top], [x0, -THICK, top]]) });
    faces.push({ key: `o${i}-l`, cls: 'w3-reveal', clip: n, pts: q([[x0, 0, z0], [x0, -THICK, z0], [x0, -THICK, top], [x0, 0, top]]) });
    faces.push({ key: `o${i}-r`, cls: 'w3-reveal dark', clip: n, pts: q([[x1, 0, z0], [x1, -THICK, z0], [x1, -THICK, top], [x1, 0, top]]) });
    faces.push({ key: `o${i}-t`, cls: 'w3-reveal dark', clip: n, pts: q([[x0, 0, top], [x1, 0, top], [x1, -THICK, top], [x0, -THICK, top]]) });
    faces.push({ key: `o${i}-b`, cls: z0 > 0 ? 'w3-reveal sill' : 'w3-floor', clip: n, pts: q([[x0, 0, z0], [x1, 0, z0], [x1, -THICK, z0], [x0, -THICK, z0]]) });
    faces.push({ key: `o${i}`, cls: 'w3-frame', pts: clips[n] });
  });
  return { faces, clips };
}

export function Wall3D({ width, height, pieces, holes, label = 'Wand in 3D' }: { width: number; height: number; pieces: WallPiece3D[]; holes: WallHole3D[]; label?: string }) {
  const [yaw, setYaw] = useState(0.4);
  const id = useId().replace(/:/g, '');
  const drag = useRef<{ x: number; yaw: number } | null>(null);
  const { faces, clips } = useMemo(() => wallFaces(width, height, pieces, holes, yaw), [width, height, pieces, holes, yaw]);
  const xs = faces.flatMap((f) => f.pts.map((p) => p[0])), ys = faces.flatMap((f) => f.pts.map((p) => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max(x1 - x0, y1 - y0) * 0.05;
  const str = (pts: [number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const wall = faces.find((f) => f.key === 'wall')!;
  return (
    <div className="p3 w3" data-wall3d>
      <svg viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`} role="img" aria-label={label}
        onPointerDown={(e) => { drag.current = { x: e.clientX, yaw }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current) setYaw(clampYaw(drag.current.yaw + (e.clientX - drag.current.x) * 0.008)); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <defs>
          {clips.map((c, i) => <clipPath key={i} id={`${id}c${i}`}><polygon points={str(c)} /></clipPath>)}
          {/* Licht von links oben: die Wand wird nach rechts unten etwas dunkler */}
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.16" /><stop offset="0.55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.14" /></linearGradient>
        </defs>
        {faces.map((f) => <polygon key={f.key} points={str(f.pts)} className={f.cls} style={f.fill ? { fill: f.fill } : undefined} clipPath={f.clip !== undefined ? `url(#${id}c${f.clip})` : undefined} />)}
        <polygon points={str(wall.pts)} fill={`url(#${id}g)`} pointerEvents="none" data-wall3d-light />
      </svg>
      <div className="p3-ctl no-print">
        <button type="button" className="btn icon small ghost" aria-label="Nach links drehen" onClick={() => setYaw((y) => clampYaw(y - 0.3))}><RotateCcw size={16} /></button>
        <span className="small muted">ziehen zum Drehen</span>
        <button type="button" className="btn icon small ghost" aria-label="Nach rechts drehen" onClick={() => setYaw((y) => clampYaw(y + 0.3))}><RotateCw size={16} /></button>
      </div>
    </div>
  );
}
