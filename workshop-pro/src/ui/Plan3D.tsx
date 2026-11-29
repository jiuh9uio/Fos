import { useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import type { Pt } from '../calc/flooring';
import { planGeometry, type FloorPlan } from '../calc/floorplan';
import { inConvex } from '../calc/polygeo';

/**
 * Grundriss als drehbares 3D-Puppenhaus (eigene Projektion, keine Bibliothek): Böden, Wände in Raumhöhe, die dem
 * Betrachter zugewandten Wände niedrig und durchscheinend, damit man hineinsieht. Optional liegen Belagstücke
 * (Fliesen, Dielen, Platten) auf dem Boden. Mehrere Räume = ganze Etage.
 */
export interface Room3DInput { pts: Pt[]; height: number; name?: string; selected?: boolean }
export interface FloorPiece { pts: Pt[]; fill: string }
/** Grundriss aus dem Bodenplaner/Projekt (Rechtecke, freie Formen, Aussparungen): Bodenteile + Umriss als Wände. */
export interface PlanShape { floors: Pt[][]; walls: [Pt, Pt][]; height: number }
export function planShape(plan: FloorPlan, height: number): PlanShape | null {
  try {
    const g = planGeometry(plan, 0);
    const walls: [Pt, Pt][] = plan.rooms.length === 1 && plan.cutouts.length === 0 && plan.rooms[0].pts
      ? plan.rooms[0].pts.map((p, i, a) => [p, a[(i + 1) % a.length]] as [Pt, Pt])
      : g.outline.map((o) => [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }] as [Pt, Pt]);
    return { floors: g.rawParts, walls, height };
  } catch { return null; }
}

const PITCH = (34 * Math.PI) / 180;
const inPoly = (p: Pt, poly: Pt[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};
const centroid = (pts: Pt[]) => ({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length });

interface Face { pts: [number, number][]; depth: number; cls: string; fill?: string; key: string }

export function Plan3D({ rooms = [], shape, pieces, label = 'Grundriss in 3D', small }: { rooms?: Room3DInput[]; shape?: PlanShape | null; pieces?: FloorPiece[]; label?: string; small?: boolean }) {
  const [yaw, setYaw] = useState(-0.65);
  const drag = useRef<{ x: number; yaw: number } | null>(null);
  const all = [...rooms.flatMap((r) => r.pts), ...(shape?.floors.flat() ?? [])];
  const c = all.length ? { x: (Math.min(...all.map((p) => p.x)) + Math.max(...all.map((p) => p.x))) / 2, y: (Math.min(...all.map((p) => p.y)) + Math.max(...all.map((p) => p.y))) / 2 } : { x: 0, y: 0 };
  const faces = useMemo(() => {
    const cos = Math.cos(yaw), sin = Math.sin(yaw), sp = Math.sin(PITCH), cp = Math.cos(PITCH);
    // Plan (x, y) und Höhe z → Bildschirm; y zeigt vom Betrachter weg
    const P = (x: number, y: number, z: number): { s: [number, number]; d: number } => {
      const rx = (x - c.x) * cos - (y - c.y) * sin, ry = (x - c.x) * sin + (y - c.y) * cos;
      return { s: [rx, ry * sp - z * cp], d: ry }; // größeres ry = näher am Betrachter (weiter unten im Bild)
    };
    const out: Face[] = [];
    const multi = rooms.length > 1;
    rooms.forEach((r, ri) => {
      const fl = r.pts.map((p) => P(p.x, p.y, 0));
      out.push({ pts: fl.map((q) => q.s), depth: -1e9 + ri, cls: `p3-floor ${r.selected ? 'sel' : ''}`, key: `f${ri}` });
      r.pts.forEach((a, i) => {
        const b = r.pts[(i + 1) % r.pts.length];
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        let n = { x: dy / l, y: -dx / l };
        const mid = { x: (a.x + b.x) / 2 + n.x * 30, y: (a.y + b.y) / 2 + n.y * 30 };
        if (inPoly(mid, r.pts)) n = { x: -n.x, y: -n.y }; // nach außen
        // zeigt die Außenseite zum Betrachter (Betrachter steht auf +y im gedrehten System)?
        const ny = n.x * sin + n.y * cos;
        // nur klar hinten stehende Wände in voller Höhe; mehrere Räume (Etage) wie im Architektenmodell auf Brüstungshöhe
        const front = ny > -0.35 || P((a.x + b.x) / 2, (a.y + b.y) / 2, 0).d > 0;
        const h = front ? Math.min(r.height * 0.12, 300) : multi ? Math.min(r.height, 1100) : r.height;
        const q = [P(a.x, a.y, 0), P(b.x, b.y, 0), P(b.x, b.y, h), P(a.x, a.y, h)];
        out.push({ pts: q.map((x) => x.s), depth: (q[0].d + q[1].d) / 2 + (front ? 1e6 : 0), cls: `p3-wall ${front ? 'front' : ''} ${ny < -0.5 ? 'back' : 'side'}`, key: `w${ri}-${i}` });
      });
    });
    if (shape) {
      const inside = (p: Pt) => shape.floors.some((cv) => inConvex(p, cv, 1e-6));
      shape.floors.forEach((f, k) => out.push({ pts: f.map((p) => P(p.x, p.y, 0).s), depth: -1e9 + k, cls: 'p3-floor part', key: `sf${k}` }));
      shape.walls.forEach(([a, b], i) => {
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        let n = { x: dy / l, y: -dx / l };
        if (inside({ x: (a.x + b.x) / 2 + n.x * 30, y: (a.y + b.y) / 2 + n.y * 30 })) n = { x: -n.x, y: -n.y };
        const ny = n.x * sin + n.y * cos, front = ny > -0.35 || P((a.x + b.x) / 2, (a.y + b.y) / 2, 0).d > 0, h = front ? Math.min(shape.height * 0.12, 300) : shape.height;
        const q = [P(a.x, a.y, 0), P(b.x, b.y, 0), P(b.x, b.y, h), P(a.x, a.y, h)];
        out.push({ pts: q.map((x) => x.s), depth: (q[0].d + q[1].d) / 2 + (front ? 1e6 : 0), cls: `p3-wall ${front ? 'front' : ''} ${ny < -0.5 ? 'back' : 'side'}`, key: `sw${i}` });
      });
    }
    (pieces ?? []).forEach((pc, k) => { const q = pc.pts.map((p) => P(p.x, p.y, 0)); out.push({ pts: q.map((x) => x.s), depth: -5e8, cls: 'p3-piece', fill: pc.fill, key: `p${k}` }); });
    return out.sort((a, b) => a.depth - b.depth);
  }, [rooms, shape, pieces, yaw, c.x, c.y]);
  const xs = faces.flatMap((f) => f.pts.map((p) => p[0])), ys = faces.flatMap((f) => f.pts.map((p) => p[1]));
  if (!xs.length) return null;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max(x1 - x0, y1 - y0) * 0.06;
  const fs = Math.max(x1 - x0, y1 - y0) * (small ? 0.05 : 0.03);
  const cos = Math.cos(yaw), sin = Math.sin(yaw), sp = Math.sin(PITCH);
  return (
    <div className={`p3 ${small ? 'small' : ''}`} data-plan3d>
      <svg viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`} role="img" aria-label={label}
        onPointerDown={(e) => { drag.current = { x: e.clientX, yaw }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current) setYaw(drag.current.yaw + (e.clientX - drag.current.x) * 0.01); }}
        onPointerUp={() => { drag.current = null; }}>
        {faces.map((f) => <polygon key={f.key} points={f.pts.map((p) => p.join(',')).join(' ')} className={f.cls} style={f.fill ? { fill: f.fill } : undefined} />)}
        {!small && rooms.map((r, i) => {
          if (!r.name) return null;
          const m = centroid(r.pts), rx = (m.x - c.x) * cos - (m.y - c.y) * sin, ry = (m.x - c.x) * sin + (m.y - c.y) * cos;
          return <text key={`n${i}`} x={rx} y={ry * sp} fontSize={fs} className="p3-name" textAnchor="middle">{r.name}</text>;
        })}
      </svg>
      <div className="p3-ctl no-print">
        <button type="button" className="btn icon small ghost" aria-label="Nach links drehen" onClick={() => setYaw((y) => y - Math.PI / 8)}><RotateCcw size={16} /></button>
        <span className="small muted">ziehen zum Drehen</span>
        <button type="button" className="btn icon small ghost" aria-label="Nach rechts drehen" onClick={() => setYaw((y) => y + Math.PI / 8)}><RotateCw size={16} /></button>
      </div>
    </div>
  );
}
