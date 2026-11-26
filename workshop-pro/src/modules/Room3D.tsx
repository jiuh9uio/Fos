import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { planGeometry, type FloorPlan } from '../calc/floorplan';
import type { Pt } from '../calc/flooring';
import { inConvex } from '../calc/polygeo';
import type { ProjectTask } from '../calc/project';
import { taskZone, type RoomZone } from '../calc/projectWizard';
import { isLite } from '../ui/renderMode';

/**
 * Raum als 3D-Puppenhaus (eigene Projektion, keine Bibliothek): Boden, Wände in Raumhöhe, die dem Betrachter
 * zugewandten Wände aufgeschnitten. Die gewählte Aufgabe leuchtet; der Raum dreht sich animiert zur Stelle.
 * Ein Tipp im Markiermodus wird auf den Boden zurückgerechnet und an eine nahe Wand angeheftet.
 */
interface Wall { a: Pt; b: Pt; h: number; n: Pt /* Normale nach innen */ }
const PITCH = (32 * Math.PI) / 180;
const WALL_SNAP = 450; // mm: Tipp so nah an einer Wand → Nadel an der Wand

function buildWalls(plan: FloorPlan, height: number, heights?: number[]): { walls: Wall[]; floor: Pt[][]; center: Pt } | null {
  let g;
  try { g = planGeometry(plan, 0); } catch { return null; }
  const parts = g.rawParts;
  const inside = (p: Pt) => parts.some((c) => inConvex(p, c, 1e-6));
  const segs: [Pt, Pt][] = plan.rooms.length === 1 && plan.cutouts.length === 0 && plan.rooms[0].pts
    ? plan.rooms[0].pts.map((p, i, a) => [p, a[(i + 1) % a.length]] as [Pt, Pt])
    : g.outline.map((o) => [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }] as [Pt, Pt]);
  const useHeights = heights && heights.length === segs.length && heights.every((h) => h > 0);
  const walls = segs.map(([a, b], i) => {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    let n = { x: -dy / l, y: dx / l };
    const mid = { x: (a.x + b.x) / 2 + n.x * 40, y: (a.y + b.y) / 2 + n.y * 40 };
    if (!inside(mid)) n = { x: -n.x, y: -n.y };
    return { a, b, h: useHeights ? heights![i] : height, n };
  });
  return { walls, floor: parts, center: { x: (g.bbox.x0 + g.bbox.x1) / 2, y: (g.bbox.y0 + g.bbox.y1) / 2 } };
}

function nearestWall(walls: Wall[], p: Pt): { i: number; d: number; foot: Pt } | null {
  let best: { i: number; d: number; foot: Pt } | null = null;
  walls.forEach((w, i) => {
    const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, l2 = dx * dx + dy * dy || 1;
    const t = Math.min(1, Math.max(0, ((p.x - w.a.x) * dx + (p.y - w.a.y) * dy) / l2));
    const foot = { x: w.a.x + t * dx, y: w.a.y + t * dy }, d = Math.hypot(p.x - foot.x, p.y - foot.y);
    if (!best || d < best.d) best = { i, d, foot };
  });
  return best;
}

/** Drehwinkel, bei dem die Innenseite einer Wand dem Betrachter zugewandt ist (Wand steht hinten). */
export const yawFacing = (n: Pt) => Math.atan2(n.x, n.y);

export function Room3D({ plan, height, heights, tasks, selected, onSelect, placing, onPlace }: {
  plan: FloorPlan; height: number; heights?: number[]; tasks: ProjectTask[]; selected: string | null; onSelect: (id: string | null) => void;
  placing: boolean; onPlace: (x: number, y: number) => void;
}) {
  const model = useMemo(() => buildWalls(plan, height, heights), [plan, height, heights]);
  const [yaw, setYaw] = useState(-0.6);
  const anim = useRef<number | null>(null);
  const drag = useRef<{ x: number; yaw: number; moved: boolean } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sel = tasks.find((t) => t.id === selected) ?? null;
  const zone: RoomZone | null = sel ? taskZone(sel.action) : null;
  const reduce = isLite() || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const animateTo = (target: number) => {
    if (anim.current) cancelAnimationFrame(anim.current);
    const from = yaw;
    // kürzester Weg
    const d = ((target - from) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    if (reduce || typeof requestAnimationFrame === 'undefined') { setYaw(from + d); return; }
    const t0 = performance.now(), dur = 900;
    const step = (t: number) => {
      const f = Math.min((t - t0) / dur, 1), e = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2;
      setYaw(from + d * e);
      if (f < 1) anim.current = requestAnimationFrame(step); else anim.current = null;
    };
    anim.current = requestAnimationFrame(step);
  };
  useEffect(() => () => { if (anim.current) cancelAnimationFrame(anim.current); }, []);
  // Bei Auswahl einer Aufgabe zur Stelle drehen
  useEffect(() => {
    if (!model || !sel) return;
    if (sel.mark) {
      const nw = nearestWall(model.walls, sel.mark);
      if (nw && nw.d < WALL_SNAP) animateTo(yawFacing(model.walls[nw.i].n) + 0.6); // schräg statt frontal: Wand hinten, Raum bleibt räumlich
    } else if (zone) animateTo(yaw + 0.5); // kleiner Schwenk zur Betonung
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, model]);

  if (!model) return null;
  const { walls, floor, center } = model;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const P = (x: number, y: number, z: number) => {
    const X = x - center.x, Y = y - center.y, xr = X * cos - Y * sin, yr = X * sin + Y * cos;
    return { sx: xr, sy: yr * Math.sin(PITCH) - z * Math.cos(PITCH), d: yr + z * 0.001 };
  };
  const pts = (arr: { sx: number; sy: number }[]) => arr.map((q) => `${q.sx.toFixed(1)},${q.sy.toFixed(1)}`).join(' ');
  const maxH = Math.max(...walls.map((w) => w.h));
  // Wand zum Betrachter (Außennormale zeigt nach vorn) → aufgeschnitten
  const facing = (w: Wall) => { const ox = -w.n.x, oy = -w.n.y; return ox * sin + oy * cos > 0.15; };
  const light = (w: Wall) => { const nx = w.n.x * cos - w.n.y * sin; return 0.55 + 0.35 * (0.5 + 0.5 * nx); };

  type Shape = { d: number; key: string; el: ReactNode };
  const shapes: Shape[] = [];
  walls.forEach((w, i) => {
    const cut = facing(w), h = cut ? Math.min(w.h * 0.22, 600) : w.h;
    const quad = [P(w.a.x, w.a.y, 0), P(w.b.x, w.b.y, 0), P(w.b.x, w.b.y, h), P(w.a.x, w.a.y, h)];
    const glow = zone === 'waende';
    const markHere = sel?.mark && (() => { const nw = nearestWall(walls, sel.mark!); return nw && nw.i === i && nw.d < WALL_SNAP; })();
    shapes.push({
      d: (quad[0].d + quad[1].d) / 2, key: `w${i}`,
      el: <polygon key={`w${i}`} points={pts(quad)} className={`r3-wall ${cut ? 'cut' : ''} ${glow ? 'glow' : ''} ${markHere ? 'focus' : ''}`} style={{ ['--l' as string]: light(w).toFixed(3) }} />,
    });
    // Sockel: schmaler Streifen unten an der Innenseite
    if (zone === 'sockel') {
      const s = 70, o = 12;
      const sq = [P(w.a.x + w.n.x * o, w.a.y + w.n.y * o, 0), P(w.b.x + w.n.x * o, w.b.y + w.n.y * o, 0), P(w.b.x + w.n.x * o, w.b.y + w.n.y * o, s), P(w.a.x + w.n.x * o, w.a.y + w.n.y * o, s)];
      shapes.push({ d: (sq[0].d + sq[1].d) / 2 + 1, key: `s${i}`, el: <polygon key={`s${i}`} points={pts(sq)} className="r3-sockel glow" /> });
    }
  });
  shapes.sort((a, b) => a.d - b.d);

  // Nadeln
  const pins = tasks.map((t, idx) => ({ t, idx })).filter(({ t }) => t.mark).map(({ t, idx }) => {
    const nw = nearestWall(walls, t.mark!);
    const onWall = !!nw && nw.d < WALL_SNAP;
    const w = onWall ? walls[nw!.i] : null;
    const base = onWall ? { x: nw!.foot.x + w!.n.x * 15, y: nw!.foot.y + w!.n.y * 15, z: Math.min(1200, w!.h * 0.5) } : { x: t.mark!.x, y: t.mark!.y, z: 0 };
    const head = onWall ? { x: base.x + w!.n.x * 260, y: base.y + w!.n.y * 260, z: base.z + 380 } : { ...base, z: 900 };
    return { t, n: idx + 1, base: P(base.x, base.y, base.z), head: P(head.x, head.y, head.z), wallPt: onWall };
  }).sort((a, b) => a.head.d - b.head.d);

  // Bildausschnitt
  const all: { sx: number; sy: number }[] = [];
  walls.forEach((w) => { all.push(P(w.a.x, w.a.y, 0), P(w.a.x, w.a.y, w.h)); });
  const minX = Math.min(...all.map((p) => p.sx)), maxX = Math.max(...all.map((p) => p.sx)), minY = Math.min(...all.map((p) => p.sy)), maxY = Math.max(...all.map((p) => p.sy));
  const span = Math.max(maxX - minX, maxY - minY), pad = span * 0.08, r = span * 0.028;

  const toFloor = (cx: number, cy: number) => {
    const s = svg.current; const ctm = s?.getScreenCTM(); if (!ctm) return null;
    const m = ctm.inverse(); const sx = m.a * cx + m.c * cy + m.e, sy = m.b * cx + m.d * cy + m.f;
    const yr = sy / Math.sin(PITCH), xr = sx;
    return { x: center.x + xr * cos + yr * sin, y: center.y - xr * sin + yr * cos };
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => { drag.current = { x: e.clientX, yaw, moved: false }; };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current; if (!d || placing) return;
    const dx = e.clientX - d.x; if (Math.abs(dx) > 4) { d.moved = true; if (anim.current) cancelAnimationFrame(anim.current); setYaw(d.yaw + dx * 0.01); }
  };
  const up = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current; drag.current = null;
    if (placing && (!d || !d.moved)) {
      const p = toFloor(e.clientX, e.clientY);
      if (!p) return;
      // in den Raum holen: nächster Wandpunkt, wenn außerhalb
      const inside = floor.some((c) => inConvex(p, c, 1e-6));
      const nw = nearestWall(walls, p);
      const q = inside || !nw ? p : { x: nw.foot.x + walls[nw.i].n.x * 30, y: nw.foot.y + walls[nw.i].n.y * 30 };
      onPlace(Math.round(q.x), Math.round(q.y));
    }
  };

  return (
    <div className="r3">
      <svg ref={svg} className={`r3-svg ${placing ? 'placing' : ''}`} viewBox={`${minX - pad} ${minY - pad - r * 3} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad + r * 3}`} role="img"
        aria-label={sel ? `Raum in 3D, markiert: ${sel.title}` : 'Raum in 3D'} data-zone={zone ?? ''} data-yaw={yaw.toFixed(2)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => { drag.current = null; }}>
        <defs>
          <linearGradient id="r3-floor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: 'var(--r3-floor-a)' }} /><stop offset="1" style={{ stopColor: 'var(--r3-floor-b)' }} /></linearGradient>
          <pattern id="r3-ceil" width={span / 30} height={span / 30} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2={span / 30} stroke="#f0b429" strokeWidth={span / 400} /></pattern>
        </defs>
        {/* Boden mit Fliesenraster für Tiefenwirkung */}
        {floor.map((c, i) => <polygon key={`f${i}`} points={pts(c.map((q) => P(q.x, q.y, 0)))} className={`r3-floor ${zone === 'boden' ? 'glow' : ''}`} />)}
        {zone !== 'boden' && (() => {
          const xs = walls.flatMap((w) => [w.a.x, w.b.x]), ys = walls.flatMap((w) => [w.a.y, w.b.y]);
          const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), step = 600, lines = [];
          for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) { const a = P(x, y0, 0), b = P(x, y1, 0); lines.push(<line key={`gx${x}`} x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} />); }
          for (let y = Math.ceil(y0 / step) * step; y < y1; y += step) { const a = P(x0, y, 0), b = P(x1, y, 0); lines.push(<line key={`gy${y}`} x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} />); }
          return <g className="r3-grid" clipPath="url(#r3-clip)">{lines}</g>;
        })()}
        <clipPath id="r3-clip">{floor.map((c, i) => <polygon key={i} points={pts(c.map((q) => P(q.x, q.y, 0)))} />)}</clipPath>
        {/* Bodenkreis unter gewählter Nadel */}
        {pins.filter((p) => p.t.id === selected && !p.wallPt).map((p) => <ellipse key="ring" cx={p.base.sx} cy={p.base.sy} rx={r * 2.2} ry={r * 2.2 * Math.sin(PITCH)} className="r3-ring" />)}
        {shapes.map((s) => s.el)}
        {zone === 'decke' && floor.map((c, i) => <polygon key={`c${i}`} points={pts(c.map((q) => P(q.x, q.y, maxH)))} className="r3-ceiling-fill glow" />)}
        {zone === 'decke' && floor.map((c, i) => <polygon key={`ch${i}`} points={pts(c.map((q) => P(q.x, q.y, maxH)))} className="r3-ceiling" fill="url(#r3-ceil)" />)}
        {pins.map((p) => {
          const on = p.t.id === selected;
          return (
            <g key={p.t.id} className={`r3-pin ${on ? 'on' : ''} ${p.t.status}`} data-pin3d={p.t.title}
              onPointerUp={(e) => { if (placing) return; e.stopPropagation(); onSelect(on ? null : p.t.id); }}>
              {p.wallPt && <circle cx={p.base.sx} cy={p.base.sy} r={r * (on ? 0.9 : 0.5)} className="r3-spot" />}
              <line x1={p.base.sx} y1={p.base.sy} x2={p.head.sx} y2={p.head.sy} className="r3-stick" />
              <circle cx={p.head.sx} cy={p.head.sy} r={on ? r * 1.35 : r} className="r3-head" />
              <text x={p.head.sx} y={p.head.sy} fontSize={r * (on ? 1.3 : 1.05)} textAnchor="middle" dominantBaseline="central">{p.n}</text>
            </g>
          );
        })}
        <text x={minX - pad * 0.6} y={maxY + pad * 0.7} fontSize={r * 0.9} className="r3-note">Höhe {(maxH / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} m</text>
      </svg>
      <div className="r3-ctrl no-print">
        <button type="button" className="btn small" aria-label="Raum nach links drehen" onClick={() => animateTo(yaw - Math.PI / 4)}><RotateCcw size={16} /></button>
        <span className="small muted">{placing ? 'Auf den Boden oder an eine Wand tippen' : 'Zum Drehen wischen'}</span>
        <button type="button" className="btn small" aria-label="Raum nach rechts drehen" onClick={() => animateTo(yaw + Math.PI / 4)}><RotateCw size={16} /></button>
      </div>
    </div>
  );
}
