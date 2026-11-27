/**
 * 3D-Skizze der Wände (eigene Projektion, keine Bibliothek): alle Wände stehen auf dem Boden entlang ihres Grundrisses
 * (calc/battens.ts → wallPlan). Senkrechte Parallelprojektion mit Drehung um die Hochachse und fester Neigung von 30°,
 * gleicher Maßstab in alle Richtungen – Winkel und Längen werden nur durch die Projektion verkürzt, nicht verzerrt.
 * Zeichenreihenfolge: hinten zuerst (Maler-Verfahren). Latten sitzen auf der Raumseite; von hinten gesehen verdeckt
 * die Wand ihre Latten (die werden dann gar nicht erst gezeichnet).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { wallName, wallPlan, type BattenLayout, type Point, type Wall } from '../calc/battens';
import { fmt, isNum } from '../core/num';
import { isLite } from '../ui/renderMode';

const PITCH = (30 * Math.PI) / 180;
const STEP = 30;
const PANEL_T = 10; // mm, nur für die Darstellung

interface Q { sx: number; sy: number; d: number }
const pts = (a: Q[]) => a.map((q) => `${q.sx.toFixed(1)},${q.sy.toFixed(1)}`).join(' ');
const ring = (a: Q[]) => `M${a.map((q) => `${q.sx.toFixed(1)} ${q.sy.toFixed(1)}`).join('L')}Z`;
const avg = (a: Q[]) => a.reduce((s, q) => s + q.d, 0) / a.length;

export function Batten3D({ walls, layouts, battenT, small, initialYaw = -30 }: {
  walls: Wall[];
  /** Lattung je Wand (gleiche Reihenfolge); ohne → nur die Wände */
  layouts?: (BattenLayout | null)[] | null;
  /** Lattendicke in mm */
  battenT: number;
  small?: boolean;
  /** Anfangsdrehung in Grad */
  initialYaw?: number;
}) {
  const plan = useMemo(() => wallPlan(walls), [walls]);
  const [yaw, setYawState] = useState(initialYaw);
  const [showPanels, setShowPanels] = useState(false);
  const yawRef = useRef(initialYaw);
  const setYaw = (v: number) => { yawRef.current = v; setYawState(v); };
  const anim = useRef<number | null>(null);
  const drag = useRef<{ x: number; yaw: number } | null>(null);
  const lite = isLite();
  const reduce = lite || (typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => () => { if (anim.current != null) cancelAnimationFrame(anim.current); }, []);

  const valid = walls.length > 0 && walls.every((w) => isNum(w.width) && w.width > 0 && isNum(w.height) && w.height > 0);
  if (!valid) return null;

  const turn = (delta: number) => {
    if (anim.current != null) cancelAnimationFrame(anim.current);
    const from = yawRef.current, to = from + delta;
    if (reduce || typeof requestAnimationFrame === 'undefined') { setYaw(to); return; }
    const t0 = performance.now(), dur = 260;
    const step = (t: number) => {
      const f = Math.min((t - t0) / dur, 1), e = 1 - (1 - f) * (1 - f);
      setYaw(from + delta * e);
      anim.current = f < 1 ? requestAnimationFrame(step) : null;
    };
    anim.current = requestAnimationFrame(step);
  };

  // Mittelpunkt und Radius des Grundrisses → Bildausschnitt bleibt beim Drehen gleich
  const xs = plan.flatMap((p) => [p.a.x, p.b.x]), ys = plan.flatMap((p) => [p.a.y, p.b.y]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const R = Math.max(...plan.flatMap((p) => [Math.hypot(p.a.x - cx, p.a.y - cy), Math.hypot(p.b.x - cx, p.b.y - cy)]), 500) + 300;
  const maxH = Math.max(...walls.map((w) => w.height));
  const rad = (yaw * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad), sP = Math.sin(PITCH), cP = Math.cos(PITCH);
  /** Grundriss (x, y) und Höhe z → Bildpunkt; d = Tiefe (größer = näher am Betrachter) */
  const P = (x: number, y: number, z: number): Q => {
    const X = x - cx, Y = y - cy, xr = X * cos - Y * sin, yr = X * sin + Y * cos;
    return { sx: xr, sy: yr * sP - z * cP, d: yr * cP + z * sP };
  };
  /** Waagerechte Richtung zeigt zum Betrachter? */
  const toViewer = (v: Point) => v.x * sin + v.y * cos;
  const span = 2 * R, fs = Math.max(span, maxH) * (small ? 0.045 : 0.032);

  type Group = { d: number; key: string; els: ReactNode[] };
  const groups: Group[] = [];
  const labels: ReactNode[] = [];
  walls.forEach((w, k) => {
    const pw = plan[k];
    const W = (u: number, v: number, off = 0) => P(pw.a.x + pw.d.x * u + pw.n.x * off, pw.a.y + pw.d.y * u + pw.n.y * off, v);
    const rect = (x0: number, y0: number, x1: number, y1: number, off = 0) => [W(x0, y0, off), W(x1, y0, off), W(x1, y1, off), W(x0, y1, off)];
    const outer = rect(0, 0, w.width, w.height);
    const ops = w.openings.filter((o) => [o.x, o.y, o.width, o.height].every(isNum) && o.width > 0 && o.height > 0)
      .map((o) => rect(Math.max(0, o.x), Math.max(0, o.y), Math.min(w.width, o.x + o.width), Math.min(w.height, o.y + o.height)));
    const front = toViewer(pw.n) > 0;
    const els: ReactNode[] = [
      <path key="w" data-wall3d={k} d={[outer, ...ops].map(ring).join(' ')} fillRule="evenodd" className={`bt3-wall ${front ? 'front' : 'back'}`} />,
    ];
    if (ops.length) els.push(<path key="o" d={ops.map(ring).join(' ')} className="bt3-open" />);
    const layout = layouts?.[k];
    const tt = isNum(battenT) && battenT > 0 ? battenT : 24;
    const two = !!layout && layout.layers.length > 1;
    // Wände, auf deren Rückseite man schaut, werden durchsichtig gezeichnet (aufgeschnitten wie ein Puppenhaus) – ihre Latten bleiben sichtbar
    if (layout) {
      for (const layer of layout.layers) {
        const w0 = layer.id === 'trag' && two ? tt : 0, w1 = w0 + tt;
        const strips = layer.pieces.map((p) => {
          const face = rect(p.x0, p.y0, p.x1, p.y1, w1);
          const polys: { q: Q[]; side: boolean }[] = [];
          if (!lite) {
            // sichtbare Längsseite: oben bei waagerechten Latten, links/rechts bei senkrechten
            const side = p.axis === 'x'
              ? [W(p.x0, p.y1, w0), W(p.x1, p.y1, w0), W(p.x1, p.y1, w1), W(p.x0, p.y1, w1)]
              : (() => { const u = toViewer(pw.d) > 0 ? p.x1 : p.x0; return [W(u, p.y0, w0), W(u, p.y1, w0), W(u, p.y1, w1), W(u, p.y0, w1)]; })();
            polys.push({ q: side, side: true });
          }
          polys.push({ q: face, side: false });
          return { d: avg(face), id: p.id, role: p.role, polys };
        }).sort((a, b) => a.d - b.d);
        for (const s of strips) s.polys.forEach((pp, j) => els.push(
          <polygon key={`${layer.id}-${s.id}-${j}`} data-strip={pp.side ? undefined : layer.id} points={pts(pp.q)} className={`bt3-strip ${layer.id} ${s.role} ${pp.side ? 'side' : ''}`} />,
        ));
      }
    }
    if (showPanels) {
      const off = (layout ? layout.layers.length : 1) * tt + PANEL_T;
      const pOuter = rect(0, 0, w.width, w.height, off);
      const pOps = w.openings.filter((o) => [o.x, o.y, o.width, o.height].every(isNum) && o.width > 0 && o.height > 0)
        .map((o) => rect(Math.max(0, o.x), Math.max(0, o.y), Math.min(w.width, o.x + o.width), Math.min(w.height, o.y + o.height), off));
      const el = <path key="p" data-panel3d={k} d={[pOuter, ...pOps].map(ring).join(' ')} fillRule="evenodd" className="bt3-panel" />;
      // von hinten liegt die Paneelschicht hinter der Wand
      if (front) els.push(el); else els.unshift(el);
    }
    if (!front) els.push(els.shift()!); // durchsichtige Rückseite über den Latten
    groups.push({ d: avg(outer), key: w.id, els });
    const top = W(w.width / 2, w.height);
    labels.push(
      <text key={w.id} x={top.sx} y={top.sy - fs * 0.9} fontSize={fs} textAnchor="middle" className="bt3-lbl" data-label3d={k}>
        {wallName(w, k)}
        {!small && <tspan className="sub" fontSize={fs * 0.75} x={top.sx} dy={-fs * 1.05}>{fmt(w.width / 1000, 2)} × {fmt(w.height / 1000, 2)} m</tspan>}
      </text>,
    );
  });
  groups.sort((a, b) => a.d - b.d);

  // Boden: Rechteck um den Grundriss
  const m = 400;
  const fx0 = Math.min(...xs) - m, fx1 = Math.max(...xs) + m, fy0 = Math.min(...ys) - m, fy1 = Math.max(...ys) + m;
  const floor = [P(fx0, fy0, 0), P(fx1, fy0, 0), P(fx1, fy1, 0), P(fx0, fy1, 0)];
  const pad = fs * (small ? 1.2 : 1.6);
  const top = -R * sP - maxH * cP - fs * (small ? 2.2 : 3.4);
  const vb = `${(-R - pad).toFixed(0)} ${(top - pad).toFixed(0)} ${(2 * R + 2 * pad).toFixed(0)} ${(R * sP - top + 2 * pad).toFixed(0)}`;

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    drag.current = { x: e.clientX, yaw: yawRef.current };
    if (anim.current != null) { cancelAnimationFrame(anim.current); anim.current = null; }
    (e.currentTarget as Element & { setPointerCapture?: (id: number) => void }).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 2) setYaw(d.yaw + dx * 0.4);
  };
  const end = () => { drag.current = null; };
  const n = walls.length;

  return (
    <div className={`bt3 ${small ? 'small' : ''}`}>
      <svg className="bt3-svg" viewBox={vb} role="img" data-3d={small ? 'survey' : 'result'} data-yaw={yaw.toFixed(1)}
        aria-label={`3D-Skizze: ${n} ${n === 1 ? 'Wand' : 'Wände'}${layouts ? ' mit Lattung' : ''}, gedreht um ${fmt(((yaw % 360) + 360) % 360, 0)}°`}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        <polygon points={pts(floor)} className="bt3-floor" />
        {groups.map((g) => <g key={g.key}>{g.els}</g>)}
        {labels}
      </svg>
      <div className="bt3-ctrl no-print">
        <button type="button" className="btn small icon" aria-label="Nach links drehen" title="30° nach links drehen" onClick={() => turn(-STEP)}><RotateCcw size={16} /></button>
        <span className="small muted">Zum Drehen ziehen</span>
        <button type="button" className="btn small icon" aria-label="Nach rechts drehen" title="30° nach rechts drehen" onClick={() => turn(STEP)}><RotateCw size={16} /></button>
        {!small && (
          <button type="button" className={`btn small ${showPanels ? 'on' : ''}`} aria-pressed={showPanels} onClick={() => setShowPanels((v) => !v)}>Paneele zeigen</button>
        )}
      </div>
    </div>
  );
}

export default Batten3D;
