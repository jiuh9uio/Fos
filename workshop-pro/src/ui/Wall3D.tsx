import { useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';

/**
 * Eine belegte Wand als drehbares 3D-Modell (eigene Projektion wie Plan3D, keine Bibliothek):
 * die Wand steht hinten, davor ein Stück Fußboden, je nach Blickrichtung die linke oder rechte Nachbarwand.
 * Reine Ansicht – gerechnet wird im Wandplan.
 */
export interface WallPiece3D { /** Wandkoordinaten in mm, y von oben */ pts: { x: number; y: number }[]; fill: string }
export interface WallHole3D { x: number; /** Unterkante über dem Boden */ y: number; w: number; h: number; kind: 'tuer' | 'fenster' | 'sonstiges' }

const PITCH = 0.32, MAX_YAW = 0.95;
export const clampYaw = (y: number) => Math.max(-MAX_YAW, Math.min(MAX_YAW, y));

/** Flächen in Malreihenfolge (hinten zuerst): Boden, Nachbarwand, Wand, Belagstücke, Öffnungen. */
export function wallFaces(width: number, height: number, pieces: WallPiece3D[], holes: WallHole3D[], yaw: number): { pts: [number, number][]; cls: string; fill?: string; key: string }[] {
  const D = Math.max(600, Math.min(1800, width * 0.55));
  const cx = width / 2, cy = D / 2, cos = Math.cos(yaw), sin = Math.sin(yaw), sp = Math.sin(PITCH), cp = Math.cos(PITCH);
  const P = (x: number, y: number, z: number): [number, number] => {
    const rx = (x - cx) * cos - (y - cy) * sin, ry = (x - cx) * sin + (y - cy) * cos;
    return [rx, ry * sp - z * cp];
  };
  const out: { pts: [number, number][]; cls: string; fill?: string; key: string }[] = [];
  out.push({ key: 'floor', cls: 'p3-floor', pts: [P(0, 0, 0), P(width, 0, 0), P(width, D, 0), P(0, D, 0)] });
  // Nachbarwand: die, deren Innenseite zum Betrachter zeigt
  if (yaw > 0.04) out.push({ key: 'side', cls: 'p3-wall side', pts: [P(0, 0, 0), P(0, D, 0), P(0, D, height), P(0, 0, height)] });
  else if (yaw < -0.04) out.push({ key: 'side', cls: 'p3-wall side', pts: [P(width, 0, 0), P(width, D, 0), P(width, D, height), P(width, 0, height)] });
  out.push({ key: 'wall', cls: 'p3-wall back', pts: [P(0, 0, 0), P(width, 0, 0), P(width, 0, height), P(0, 0, height)] });
  pieces.forEach((pc, i) => out.push({ key: `p${i}`, cls: 'p3-piece', fill: pc.fill, pts: pc.pts.map((q) => P(q.x, 0, height - q.y)) }));
  holes.forEach((o, i) => {
    const h = Math.min(o.h, height - o.y);
    if (h > 0) out.push({ key: `o${i}`, cls: `w3-hole ${o.kind}`, pts: [P(o.x, 0, o.y), P(o.x + o.w, 0, o.y), P(o.x + o.w, 0, o.y + h), P(o.x, 0, o.y + h)] });
  });
  return out;
}

export function Wall3D({ width, height, pieces, holes, label = 'Wand in 3D' }: { width: number; height: number; pieces: WallPiece3D[]; holes: WallHole3D[]; label?: string }) {
  const [yaw, setYaw] = useState(0.45);
  const drag = useRef<{ x: number; yaw: number } | null>(null);
  const faces = useMemo(() => wallFaces(width, height, pieces, holes, yaw), [width, height, pieces, holes, yaw]);
  const xs = faces.flatMap((f) => f.pts.map((p) => p[0])), ys = faces.flatMap((f) => f.pts.map((p) => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max(x1 - x0, y1 - y0) * 0.05;
  return (
    <div className="p3" data-wall3d>
      <svg viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`} role="img" aria-label={label}
        onPointerDown={(e) => { drag.current = { x: e.clientX, yaw }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current) setYaw(clampYaw(drag.current.yaw + (e.clientX - drag.current.x) * 0.008)); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {faces.map((f) => <polygon key={f.key} points={f.pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} className={f.cls} style={f.fill ? { fill: f.fill } : undefined} />)}
      </svg>
      <div className="p3-ctl no-print">
        <button type="button" className="btn icon small ghost" aria-label="Nach links drehen" onClick={() => setYaw((y) => clampYaw(y - 0.3))}><RotateCcw size={16} /></button>
        <span className="small muted">ziehen zum Drehen</span>
        <button type="button" className="btn icon small ghost" aria-label="Nach rechts drehen" onClick={() => setYaw((y) => clampYaw(y + 0.3))}><RotateCw size={16} /></button>
      </div>
    </div>
  );
}
