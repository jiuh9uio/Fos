import { useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { Layout } from '../calc/boardLayout';
import { clampZoom } from './Wall3D';

/**
 * Verteilerkasten in 3D (eigene Projektion mit Fluchtpunkt, keine Bibliothek): Gehäuse, Hutschienen, Geräte als Körper
 * mit Schalthebel, auf Wunsch mit Abdeckung. Plätze und Reihen kommen aus dem Baukasten.
 * Proportionen schematisch (ein Platz 17,5 mm breit gezeichnet) – keine Herstellermaße.
 */
const TE = 17.5, ROW = 125, DEV_H = 84, NOSE_H = 45, BODY_D = 44, NOSE_D = 64, CASE_D = 92, RIM = 26, RAIL_H = 35;
export const clampBoardYaw = (y: number) => Math.max(-1, Math.min(1, y));
export const clampBoardPitch = (p: number) => Math.max(-0.5, Math.min(0.7, p));

export interface BFace { pts: [number, number][]; fill: string; cls: string; key: string }
export interface BLabel { at: [number, number]; text: string; key: string; size: number; cls: string }
interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; fill: string; key: string; layer: number; cls?: string }

const shade = (hex: string, f: number) => { const n = parseInt(hex.slice(1), 16); const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f))); return `#${[c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`; };
const PHASE_DOT = { L1: '#7a4a1e', L2: '#16181d', L3: '#8a9099' } as const;

export function boardFaces(lay: Pick<Layout, 'devices' | 'rows' | 'perRow'>, caseRows: number | undefined, yaw: number, pitch: number, cover: boolean): { faces: BFace[]; labels: BLabel[]; rows: number } {
  const rows = Math.max(1, lay.rows, caseRows ?? 0), W = lay.perRow * TE, H = rows * ROW;
  const cx = W / 2, cy = H / 2, cz = CASE_D / 2, big = Math.max(W + 2 * RIM, H + 2 * RIM), F = big * 4.5;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // x nach rechts, y nach unten, z zum Betrachter; pitch > 0 = von oben geschaut
  const rot = (x: number, y: number, z: number): [number, number, number] => { const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw; return [x1, y * cp + z1 * sp, -y * sp + z1 * cp]; };
  const P3 = (x: number, y: number, z: number) => rot(x - cx, y - cy, z - cz);
  const proj = ([x, y, z]: [number, number, number]): [number, number] => { const k = F / (F - z); return [x * k, y * k]; };
  const P = (x: number, y: number, z: number) => proj(P3(x, y, z));
  const facing = (nx: number, ny: number, nz: number) => rot(nx, ny, nz)[2] > 0.02;

  const boxes: Box[] = [];
  // Gehäuse: Rückwand und Rahmen (vier Leisten), innen die Hutschienen
  boxes.push({ x0: -RIM, y0: -RIM, z0: -4, x1: W + RIM, y1: H + RIM, z1: 0, fill: '#e7e9ec', key: 'back', layer: 0 });
  boxes.push({ x0: -RIM, y0: -RIM, z0: 0, x1: W + RIM, y1: -RIM + 8, z1: CASE_D, fill: '#d5d9de', key: 'top', layer: 1 });
  boxes.push({ x0: -RIM, y0: H + RIM - 8, z0: 0, x1: W + RIM, y1: H + RIM, z1: CASE_D, fill: '#d5d9de', key: 'bottom', layer: 1 });
  boxes.push({ x0: -RIM, y0: -RIM, z0: 0, x1: -RIM + 8, y1: H + RIM, z1: CASE_D, fill: '#d5d9de', key: 'left', layer: 1 });
  boxes.push({ x0: W + RIM - 8, y0: -RIM, z0: 0, x1: W + RIM, y1: H + RIM, z1: CASE_D, fill: '#d5d9de', key: 'right', layer: 1 });
  for (let r = 0; r < rows; r++) { const m = r * ROW + ROW / 2; boxes.push({ x0: 0, y0: m - RAIL_H / 2, z0: 0, x1: W, y1: m + RAIL_H / 2, z1: 7, fill: '#aeb4bc', key: `rail${r}`, layer: 2, cls: 'b3-rail' }); }
  const labels: BLabel[] = [];
  for (const d of lay.devices) {
    const x0 = d.col * TE + 0.6, x1 = (d.col + d.te) * TE - 0.6, m = d.row * ROW + ROW / 2;
    const body = d.kind === 'rcd' ? '#eef0f3' : d.kind === 'extra' ? '#e3e6ea' : '#f4f5f7';
    boxes.push({ x0, y0: m - DEV_H / 2, z0: 7, x1, y1: m + DEV_H / 2, z1: 7 + BODY_D, fill: body, key: `b:${d.key}`, layer: 3, cls: 'b3-dev' });
    boxes.push({ x0, y0: m - NOSE_H / 2, z0: 7 + BODY_D, x1, y1: m + NOSE_H / 2, z1: 7 + NOSE_D, fill: body, key: `n:${d.key}`, layer: 5, cls: 'b3-dev' });
    // Schalthebel je Pol (RCD: ein breiter Hebel und die Prüftaste)
    const zf = 7 + NOSE_D, levers = d.kind === 'ls' ? d.phases.length || 1 : 1, lw = d.kind === 'ls' ? TE * 0.42 : Math.min(d.te * TE * 0.5, TE * 1.4);
    for (let k = 0; k < levers; k++) {
      const lc = d.kind === 'ls' ? x0 + (k + 0.5) * ((x1 - x0) / levers) : (x0 + x1) / 2 - (d.kind === 'rcd' ? TE * 0.5 : 0);
      boxes.push({ x0: lc - lw / 2, y0: m - 15, z0: zf, x1: lc + lw / 2, y1: m - 1, z1: zf + 9, fill: d.kind === 'extra' ? '#b3261e' : '#2b2f36', key: `l:${d.key}:${k}`, layer: 6 });
    }
    if (d.kind === 'rcd') boxes.push({ x0: x1 - TE * 0.9, y0: m - 12, z0: zf, x1: x1 - TE * 0.35, y1: m - 3, z1: zf + 3, fill: '#2563eb', key: `t:${d.key}`, layer: 6 });
    if (d.kind === 'ls') d.phases.forEach((ph, k) => { const lc = x0 + (k + 0.5) * ((x1 - x0) / d.phases.length); boxes.push({ x0: lc - 2.4, y0: m - 21, z0: zf, x1: lc + 2.4, y1: m - 17.5, z1: zf + 0.6, fill: PHASE_DOT[ph], key: `p:${d.key}:${k}`, layer: 6 }); });
    const text = d.kind === 'ls' ? d.circuit?.nr.trim() ?? '' : d.kind === 'rcd' ? d.rcd : d.extra === 'haupt' ? 'Haupt' : d.extra === 'spd' ? 'SPD' : 'Lösch';
    labels.push({ key: `t:${d.key}`, text, at: P((x0 + x1) / 2, m + 12, zf + 0.5), size: Math.min(8, (x1 - x0) * 0.42), cls: 'b3-nr' });
    if (d.kind === 'ls' && d.circuit) labels.push({ key: `r:${d.key}`, text: `${d.circuit.characteristic}${Number.isFinite(d.circuit.rated) ? d.circuit.rated : ''}`, at: P((x0 + x1) / 2, m + 19.5, zf + 0.5), size: Math.min(5.5, (x1 - x0) * 0.32), cls: 'b3-rated' });
  }
  if (cover) {
    // Abdeckung: Platte auf Höhe der Geräteschulter, mit einem Schlitz je Reihe für die Gerätenasen
    const z0 = 7 + BODY_D + 1, z1 = z0 + 3;
    let at = -RIM + 8;
    for (let r = 0; r <= rows; r++) {
      const to = r < rows ? r * ROW + ROW / 2 - NOSE_H / 2 - 1 : H + RIM - 8;
      boxes.push({ x0: -RIM + 8, y0: at, z0, x1: W + RIM - 8, y1: to, z1, fill: '#fafbfc', key: `cov${r}`, layer: 4, cls: 'b3-cover' });
      at = r * ROW + ROW / 2 + NOSE_H / 2 + 1;
    }
  }
  // Maler-Reihenfolge: nach Schicht (hinten → vorn), innerhalb der Schicht das Entferntere zuerst
  const depth = (b: Box) => P3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)[2];
  const faces: BFace[] = [];
  for (const b of [...boxes].sort((p, q) => p.layer - q.layer || depth(p) - depth(q))) {
    const q = (a: [number, number, number][]) => a.map(([x, y, z]) => P(x, y, z));
    const cls = b.cls ?? 'b3-part';
    if (facing(0, -1, 0)) faces.push({ key: `${b.key}:o`, cls, fill: shade(b.fill, 1.04), pts: q([[b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x0, b.y0, b.z1]]) });
    if (facing(0, 1, 0)) faces.push({ key: `${b.key}:u`, cls, fill: shade(b.fill, 0.72), pts: q([[b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]]) });
    if (facing(-1, 0, 0)) faces.push({ key: `${b.key}:l`, cls, fill: shade(b.fill, 0.84), pts: q([[b.x0, b.y0, b.z0], [b.x0, b.y1, b.z0], [b.x0, b.y1, b.z1], [b.x0, b.y0, b.z1]]) });
    if (facing(1, 0, 0)) faces.push({ key: `${b.key}:r`, cls, fill: shade(b.fill, 0.8), pts: q([[b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1]]) });
    faces.push({ key: `${b.key}:v`, cls, fill: b.fill, pts: q([[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]]) });
  }
  return { faces, labels, rows };
}

const VIEWS = [{ id: 'vorn', label: 'Von vorn', yaw: 0, pitch: 0 }, { id: 'links', label: 'Schräg links', yaw: 0.45, pitch: 0.2 }, { id: 'rechts', label: 'Schräg rechts', yaw: -0.45, pitch: 0.2 }];

export function Board3D({ lay, caseRows, label = 'Verteiler in 3D' }: { lay: Layout; caseRows?: number; label?: string }) {
  const [yaw, setYaw] = useState(-0.45), [pitch, setPitch] = useState(0.2), [zoom, setZoom] = useState(1), [cover, setCover] = useState(true);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const { faces, labels } = useMemo(() => boardFaces(lay, caseRows, yaw, pitch, cover), [lay, caseRows, yaw, pitch, cover]);
  const xs = faces.flatMap((f) => f.pts.map((p) => p[0])), ys = faces.flatMap((f) => f.pts.map((p) => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max(x1 - x0, y1 - y0) * 0.05;
  const fw = x1 - x0 + 2 * pad, fh = y1 - y0 + 2 * pad, vw = fw / zoom, vh = fh / zoom;
  const str = (pts: [number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const go = (v: { yaw: number; pitch: number }) => { setYaw(v.yaw); setPitch(v.pitch); setZoom(1); };
  return (
    <div className="p3 b3" data-board3d data-yaw={yaw.toFixed(2)} data-pitch={pitch.toFixed(2)}>
      <div className="w3-views no-print" role="group" aria-label="Ansicht">
        {VIEWS.map((v) => <button key={v.id} type="button" className={`btn small ${Math.abs(v.yaw - yaw) < 0.01 && Math.abs(v.pitch - pitch) < 0.01 ? 'active' : ''}`} data-view3d={v.id} onClick={() => go(v)}>{v.label}</button>)}
        <label className="check"><input type="checkbox" data-board3d-cover checked={cover} onChange={(e) => setCover(e.target.checked)} /> Abdeckung zeigen</label>
      </div>
      <svg viewBox={`${x0 - pad + (fw - vw) / 2} ${y0 - pad + (fh - vh) / 2} ${vw} ${vh}`} role="img" aria-label={label}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, yaw, pitch }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (d) { setYaw(clampBoardYaw(d.yaw + (e.clientX - d.x) * 0.008)); setPitch(clampBoardPitch(d.pitch + (e.clientY - d.y) * 0.006)); } }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {faces.map((f) => <polygon key={f.key} points={str(f.pts)} className={f.cls} style={{ fill: f.fill }} />)}
        {labels.map((l) => <text key={l.key} x={l.at[0]} y={l.at[1]} fontSize={l.size} textAnchor="middle" className={l.cls}>{l.text}</text>)}
      </svg>
      <div className="p3-ctl no-print">
        <button type="button" className="btn icon small ghost" aria-label="Nach links drehen" onClick={() => setYaw((y) => clampBoardYaw(y + 0.25))}><RotateCcw size={16} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Nach rechts drehen" onClick={() => setYaw((y) => clampBoardYaw(y - 0.25))}><RotateCw size={16} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Kleiner" disabled={zoom <= 1} onClick={() => setZoom((z) => clampZoom(z / 1.4))}><ZoomOut size={16} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Größer" disabled={zoom >= 5} onClick={() => setZoom((z) => clampZoom(z * 1.4))}><ZoomIn size={16} /></button>
        <span className="small muted">ziehen: drehen und kippen</span>
      </div>
    </div>
  );
}
