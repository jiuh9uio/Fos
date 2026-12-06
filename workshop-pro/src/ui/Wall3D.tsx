import { useId, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';

/**
 * Eine belegte Wand als drehbares 3D-Modell (eigene Projektion wie Plan3D, keine Bibliothek):
 * die Wand steht hinten, davor ein Stück Fußboden, je nach Blickrichtung die linke oder rechte Nachbarwand.
 * Reine Ansicht – gerechnet wird im Wandplan.
 */
export interface WallPiece3D { /** Wandkoordinaten in mm, y von oben */ pts: { x: number; y: number }[]; fill: string }
export interface WallHole3D { x: number; /** Unterkante über dem Boden */ y: number; w: number; h: number; kind: 'tuer' | 'fenster' | 'sonstiges' }

const PITCH = 0.3, MAX_YAW = 0.9, THICK = 160;
export const clampPitch = (p: number) => Math.max(0.04, Math.min(1.35, p));
export const clampZoom = (z: number) => Math.max(1, Math.min(5, z));
export interface Label3D { at: [number, number]; text: string; key: string }
const m2 = (mm: number) => `${(mm / 1000).toFixed(2).replace('.', ',')} m`;
export const clampYaw = (y: number) => Math.max(-MAX_YAW, Math.min(MAX_YAW, y));
export interface Face3D { pts: [number, number][]; cls: string; fill?: string; key: string; /** nur innerhalb dieser Öffnung sichtbar */ clip?: number }

/**
 * Flächen in Malreihenfolge (hinten zuerst). Mit Fluchtpunkt-Perspektive (Entferntes wird kleiner) und sichtbarer
 * Wanddicke an Oberkante und Laibungen – ohne beides kippt das Bild für das Auge zwischen „Ecke nach innen“ und
 * „Ecke nach außen“ hin und her.
 */
export function wallFaces(width: number, height: number, pieces: WallPiece3D[], holes: WallHole3D[], yaw: number, pitch = PITCH): { faces: Face3D[]; clips: [number, number][][]; labels: Label3D[] } {
  const D = Math.max(900, Math.min(2200, width * 0.7));
  const big = Math.max(width, height), F = big * 2.6;
  const cx = width / 2, cy = D / 2, cz = height / 2, cos = Math.cos(yaw), sin = Math.sin(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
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
  // Maße am Modell: Breite über der Wand, Höhe an der freien Wandkante
  const hx = side && side.x === 0 ? width : 0, off = big * 0.11 * (hx ? 1 : -1);
  const labels: Label3D[] = [
    { key: 'w', text: m2(width), at: P(width / 2, -THICK, height + big * 0.07) },
    { key: 'h', text: m2(height), at: P(hx + off, 0, height / 2) },
  ];
  return { faces, clips, labels };
}

const VIEWS: { id: string; label: string; yaw: number; pitch: number }[] = [
  { id: 'vorn', label: 'Von vorn', yaw: 0, pitch: 0.08 },
  { id: 'links', label: 'Schräg links', yaw: 0.5, pitch: 0.3 },
  { id: 'rechts', label: 'Schräg rechts', yaw: -0.5, pitch: 0.3 },
  { id: 'oben', label: 'Von oben', yaw: 0, pitch: 1.3 },
];

export function Wall3D({ width, height, pieces, holes, grout, label = 'Wand in 3D' }: { width: number; height: number; pieces: WallPiece3D[]; holes: WallHole3D[]; /** Fugenfarbe */ grout?: string; label?: string }) {
  const [yaw, setYaw] = useState(0.4), [pitch, setPitch] = useState(PITCH), [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const id = useId().replace(/:/g, '');
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const { faces, clips, labels } = useMemo(() => wallFaces(width, height, pieces, holes, yaw, pitch), [width, height, pieces, holes, yaw, pitch]);
  const all = [...faces.flatMap((f) => f.pts), ...labels.map((l) => l.at)];
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max(x1 - x0, y1 - y0) * 0.07;
  // Sichtfenster: alles, beim Zoomen ein Ausschnitt um die Mitte (verschiebbar mit den Pfeilknöpfen)
  const fw = x1 - x0 + 2 * pad, fh = y1 - y0 + 2 * pad, vw = fw / zoom, vh = fh / zoom;
  const vx = x0 - pad + (fw - vw) / 2 + pan[0] * (fw - vw) / 2, vy = y0 - pad + (fh - vh) / 2 + pan[1] * (fh - vh) / 2;
  const fs = Math.max(fw, fh) * 0.03 / Math.sqrt(zoom);
  const str = (pts: [number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const wall = faces.find((f) => f.key === 'wall')!;
  const go = (v: { yaw: number; pitch: number }) => { setYaw(v.yaw); setPitch(v.pitch); setZoom(1); setPan([0, 0]); };
  const nudge = (dx: number, dy: number) => setPan(([a, b]) => [Math.max(-1, Math.min(1, a + dx)), Math.max(-1, Math.min(1, b + dy))]);
  return (
    <div className="p3 w3" data-wall3d data-yaw={yaw.toFixed(2)} data-pitch={pitch.toFixed(2)} data-zoom={zoom.toFixed(2)}>
      <div className="w3-views no-print" role="group" aria-label="Ansicht">
        {VIEWS.map((v) => <button key={v.id} type="button" className={`btn small ${Math.abs(v.yaw - yaw) < 0.01 && Math.abs(v.pitch - pitch) < 0.01 ? 'active' : ''}`} data-view3d={v.id} onClick={() => go(v)}>{v.label}</button>)}
      </div>
      <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} role="img" aria-label={label} style={grout ? ({ '--w3-grout': grout } as React.CSSProperties) : undefined}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, yaw, pitch }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (d) { setYaw(clampYaw(d.yaw + (e.clientX - d.x) * 0.008)); setPitch(clampPitch(d.pitch + (e.clientY - d.y) * 0.006)); } }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <defs>
          {clips.map((c, i) => <clipPath key={i} id={`${id}c${i}`}><polygon points={str(c)} /></clipPath>)}
          {/* Licht von links oben: die Wand wird nach rechts unten etwas dunkler */}
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.16" /><stop offset="0.55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.14" /></linearGradient>
        </defs>
        {faces.map((f) => <polygon key={f.key} points={str(f.pts)} className={f.cls} style={f.fill ? { fill: f.fill } : undefined} clipPath={f.clip !== undefined ? `url(#${id}c${f.clip})` : undefined} />)}
        <polygon points={str(wall.pts)} fill={`url(#${id}g)`} pointerEvents="none" data-wall3d-light />
        {labels.map((l) => <text key={l.key} x={l.at[0]} y={l.at[1]} fontSize={fs} textAnchor="middle" dominantBaseline="middle" className="w3-dim" data-dim3d={l.key}>{l.text}</text>)}
      </svg>
      <div className="p3-ctl no-print">
        <button type="button" className="btn icon small ghost" aria-label="Nach links drehen" onClick={() => setYaw((y) => clampYaw(y - 0.3))}><RotateCcw size={16} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Nach rechts drehen" onClick={() => setYaw((y) => clampYaw(y + 0.3))}><RotateCw size={16} /></button>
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
