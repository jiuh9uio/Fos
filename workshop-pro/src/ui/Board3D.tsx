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

export interface BFace { pts: [number, number][]; fill: string; cls: string; key: string; /** Leitung: als Linienzug mit dieser Breite (mm) zeichnen */ wire?: number }
export interface BLabel { at: [number, number]; text: string; key: string; size: number; cls: string }
interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; fill: string; key: string; layer: number; cls?: string }
interface Wire { pts: [number, number, number][]; color: string; key: string; w: number }

const shade = (hex: string, f: number) => { const n = parseInt(hex.slice(1), 16); const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f))); return `#${[c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`; };
export const WIRE_COL = { L1: '#7a4a1e', L2: '#16181d', L3: '#8a9099', N: '#2563eb', PE: '#2e9e3e' } as const;
const BARS = 34; // Platz unter der letzten Reihe für die N- und PE-Klemmen

export function boardFaces(lay: Pick<Layout, 'devices' | 'rows' | 'perRow' | 'segs'>, caseRows: number | undefined, yaw: number, pitch: number, cover: boolean, wiresOn = true): { faces: BFace[]; labels: BLabel[]; rows: number; wires: number } {
  const rows = Math.max(1, lay.rows, caseRows ?? 0), W = lay.perRow * TE, H = rows * ROW, HB = H + BARS;
  const cx = W / 2, cy = HB / 2, cz = CASE_D / 2, big = Math.max(W + 2 * RIM, HB + 2 * RIM), F = big * 4.5;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // x nach rechts, y nach unten, z zum Betrachter; pitch > 0 = von oben geschaut
  const rot = (x: number, y: number, z: number): [number, number, number] => { const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw; return [x1, y * cp + z1 * sp, -y * sp + z1 * cp]; };
  const P3 = (x: number, y: number, z: number) => rot(x - cx, y - cy, z - cz);
  const proj = ([x, y, z]: [number, number, number]): [number, number] => { const k = F / (F - z); return [x * k, y * k]; };
  const P = (x: number, y: number, z: number) => proj(P3(x, y, z));
  const facing = (nx: number, ny: number, nz: number) => rot(nx, ny, nz)[2] > 0.02;

  const boxes: Box[] = [], wires: Wire[] = [], labels: BLabel[] = [];
  const decal = (key: string, x0: number, y0: number, x1: number, y1: number, z: number, fill: string) => boxes.push({ x0, y0, z0: z, x1, y1, z1: z + 0.25, fill, key, layer: 6, cls: 'b3-decal' });
  // Gehäuse: Rückwand und Rahmen (vier Leisten), innen die Hutschienen
  boxes.push({ x0: -RIM, y0: -RIM, z0: -4, x1: W + RIM, y1: HB + RIM, z1: 0, fill: '#e7e9ec', key: 'back', layer: 0 });
  boxes.push({ x0: -RIM, y0: -RIM, z0: 0, x1: W + RIM, y1: -RIM + 8, z1: CASE_D, fill: '#d5d9de', key: 'top', layer: 1 });
  boxes.push({ x0: -RIM, y0: HB + RIM - 8, z0: 0, x1: W + RIM, y1: HB + RIM, z1: CASE_D, fill: '#d5d9de', key: 'bottom', layer: 1 });
  boxes.push({ x0: -RIM, y0: -RIM, z0: 0, x1: -RIM + 8, y1: HB + RIM, z1: CASE_D, fill: '#d5d9de', key: 'left', layer: 1 });
  boxes.push({ x0: W + RIM - 8, y0: -RIM, z0: 0, x1: W + RIM, y1: HB + RIM, z1: CASE_D, fill: '#d5d9de', key: 'right', layer: 1 });
  for (let r = 0; r < rows; r++) { const m = r * ROW + ROW / 2; boxes.push({ x0: 0, y0: m - RAIL_H / 2, z0: 0, x1: W, y1: m + RAIL_H / 2, z1: 7, fill: '#aeb4bc', key: `rail${r}`, layer: 2, cls: 'b3-rail' }); }
  // Klemmleisten für Schutzleiter (grün) und Neutralleiter (blau) unten im Kasten
  const bar = (key: string, x0: number, x1: number, fill: string, text: string) => {
    boxes.push({ x0, y0: H + 6, z0: 0, x1, y1: H + 20, z1: 16, fill, key, layer: 2 });
    for (let x = x0 + 5; x < x1 - 3; x += 9) boxes.push({ x0: x - 2, y0: H + 10, z0: 16, x1: x + 2, y1: H + 14, z1: 17.5, fill: '#d9dde2', key: `${key}s${Math.round(x)}`, layer: 2 });
    if (!cover) labels.push({ key: `lb:${key}`, text, at: P((x0 + x1) / 2, H + 29, 16), size: 6.5, cls: 'b3-nr' });
  };
  bar('pe', 4, W / 2 - 4, WIRE_COL.PE, 'PE (Schutzleiter)');
  bar('n', W / 2 + 4, W - 4, WIRE_COL.N, 'N (Neutralleiter)');

  const SH = 7 + BODY_D, zf = 7 + NOSE_D; // Schulter (Klemmenebene) und Vorderkante der Gerätenase
  const outs: { x: number; row: number; color: string; key: string }[] = [], feeds: typeof outs = [], mains: { x: number; row: number }[] = [];
  for (const d of lay.devices) {
    const x0 = d.col * TE + 0.6, x1 = (d.col + d.te) * TE - 0.6, m = d.row * ROW + ROW / 2, w = x1 - x0;
    const body = d.kind === 'extra' ? '#eceef1' : '#f6f6f4';
    boxes.push({ x0, y0: m - DEV_H / 2, z0: 7, x1, y1: m + DEV_H / 2, z1: SH, fill: body, key: `b:${d.key}`, layer: 3, cls: 'b3-dev' });
    boxes.push({ x0, y0: m - NOSE_H / 2, z0: SH, x1, y1: m + NOSE_H / 2, z1: zf, fill: body, key: `n:${d.key}`, layer: 5, cls: 'b3-dev' });
    // Pole: Leitungsschutzschalter je Außenleiter, RCD vier (L1 L2 L3 N), Hauptschalter drei, Überspannungsschutz je Platz ein Modul
    const poles = d.kind === 'ls' ? Math.max(1, d.phases.length) : d.kind === 'rcd' ? 4 : d.extra === 'haupt' ? 3 : Math.max(1, d.te);
    const pc = (k: number) => x0 + (k + 0.5) * (w / poles);
    for (let k = 0; k < poles; k++) {
      // Klemmschrauben oben und unten auf der Schulter (bei abgenommener Abdeckung zu sehen)
      for (const sy of [m - DEV_H / 2 + 6, m + DEV_H / 2 - 11]) {
        boxes.push({ x0: pc(k) - 3, y0: sy, z0: SH, x1: pc(k) + 3, y1: sy + 5.5, z1: SH + 0.3, fill: '#8d949d', key: `s:${d.key}:${k}:${Math.round(sy)}`, layer: 3.5, cls: 'b3-decal' });
        boxes.push({ x0: pc(k) - 2.2, y0: sy + 2.4, z0: SH + 0.3, x1: pc(k) + 2.2, y1: sy + 3.2, z1: SH + 0.5, fill: '#3a3f47', key: `q:${d.key}:${k}:${Math.round(sy)}`, layer: 3.5, cls: 'b3-decal' });
      }
      if (k > 0) decal(`sep:${d.key}:${k}`, x0 + k * (w / poles) - 0.2, m - NOSE_H / 2, x0 + k * (w / poles) + 0.2, m + NOSE_H / 2, zf, '#c3c7cd');
    }
    if (d.kind === 'ls' || d.extra === 'haupt') {
      // Schalthebel in dunkler Mulde, je Pol einer; mehrpolige Hebel sind mit einer Brücke verbunden
      const lw = Math.min(TE * 0.46, (w / poles) * 0.5), red = d.kind === 'extra';
      for (let k = 0; k < poles; k++) {
        decal(`m:${d.key}:${k}`, pc(k) - lw / 2 - 1, m - 17, pc(k) + lw / 2 + 1, m + 1, zf, '#cfd3d8');
        boxes.push({ x0: pc(k) - lw / 2, y0: m - 15.5, z0: zf, x1: pc(k) + lw / 2, y1: m - 4, z1: zf + 10, fill: red ? '#b3261e' : '#2b2f36', key: `l:${d.key}:${k}`, layer: 7 });
      }
      if (poles > 1) boxes.push({ x0: pc(0) - lw / 2, y0: m - 15.5, z0: zf + 6, x1: pc(poles - 1) + lw / 2, y1: m - 12.5, z1: zf + 10, fill: red ? '#b3261e' : '#2b2f36', key: `lb:${d.key}`, layer: 7 });
      // Schaltstellungsanzeige und Beschriftungsfeld
      for (let k = 0; k < poles; k++) decal(`i:${d.key}:${k}`, pc(k) - 2, m + 3, pc(k) + 2, m + 5.2, zf, red ? '#2e9e3e' : '#c0392b');
      if (d.kind === 'ls') d.phases.forEach((ph, k) => decal(`p:${d.key}:${k}`, pc(k) - 2.6, m - 21.5, pc(k) + 2.6, m - 19, zf, WIRE_COL[ph]));
    } else if (d.kind === 'rcd') {
      const lw = Math.min(w * 0.34, TE * 1.3), lc = x0 + w * 0.34;
      decal(`m:${d.key}`, lc - lw / 2 - 1, m - 17, lc + lw / 2 + 1, m + 1, zf, '#cfd3d8');
      boxes.push({ x0: lc - lw / 2, y0: m - 15.5, z0: zf, x1: lc + lw / 2, y1: m - 4, z1: zf + 10, fill: '#2b2f36', key: `l:${d.key}:0`, layer: 7 });
      boxes.push({ x0: x1 - w * 0.3, y0: m - 14, z0: zf, x1: x1 - w * 0.12, y1: m - 5, z1: zf + 2.5, fill: '#f2c200', key: `t:${d.key}`, layer: 7 });
      labels.push({ key: `tt:${d.key}`, text: 'T', at: P(x1 - w * 0.21, m - 7.2, zf + 2.8), size: 5.5, cls: 'b3-nr' });
      labels.push({ key: `ma:${d.key}`, text: '30 mA', at: P((x0 + x1) / 2, m + 19.5, zf + 0.5), size: 5, cls: 'b3-rated' });
    } else {
      // Überspannungsschutz / Löschmodul: steckbare Module mit Sichtfenster, kein Hebel
      for (let k = 0; k < poles; k++) { decal(`mod:${d.key}:${k}`, pc(k) - w / poles / 2 + 1.5, m - 18, pc(k) + w / poles / 2 - 1.5, m + 4, zf, '#dfe2e6'); decal(`win:${d.key}:${k}`, pc(k) - 2.4, m - 14, pc(k) + 2.4, m - 9, zf + 0.3, '#2e9e3e'); }
    }
    const text = d.kind === 'ls' ? d.circuit?.nr.trim() ?? '' : d.kind === 'rcd' ? d.rcd : d.extra === 'haupt' ? 'Haupt' : d.extra === 'spd' ? 'SPD' : 'Lösch';
    decal(`f:${d.key}`, x0 + 1.2, m + 7, x1 - 1.2, m + 14.5, zf, '#ffffff');
    labels.push({ key: `t:${d.key}`, text, at: P((x0 + x1) / 2, m + 13, zf + 0.5), size: Math.min(7.5, w * 0.4), cls: 'b3-nr' });
    if (d.kind === 'ls' && d.circuit) labels.push({ key: `r:${d.key}`, text: `${d.circuit.characteristic}${Number.isFinite(d.circuit.rated) ? d.circuit.rated : ''}`, at: P((x0 + x1) / 2, m + 20.5, zf + 0.5), size: Math.min(6, w * 0.34), cls: 'b3-rated' });
    // Leitungen: Abgang oben am Schutzschalter, Zuleitung oben am RCD
    if (d.kind === 'ls') d.phases.forEach((ph, k) => outs.push({ x: pc(k), row: d.row, color: WIRE_COL[ph], key: `wo:${d.key}:${k}` }));
    if (d.kind === 'extra' && d.extra === 'haupt' && !mains.length) for (let k = 0; k < 3; k++) mains.push({ x: pc(k), row: d.row });
    if (d.kind === 'rcd') (['L1', 'L2', 'L3', 'N'] as const).forEach((c, k) => feeds.push({ x: pc(k), row: d.row, color: WIRE_COL[c], key: `wf:${d.key}:${k}` }));
  }
  // Phasenschiene (Kammschiene) unten an jeder Gerätegruppe
  lay.segs.forEach((sg, k) => { const m = sg.row * ROW + ROW / 2; boxes.push({ x0: sg.col * TE + 2, y0: m + DEV_H / 2 - 4, z0: SH - 16, x1: (sg.col + sg.te) * TE - 2, y1: m + DEV_H / 2 + 3, z1: SH - 4, fill: '#7d8591', key: `bus${k}`, layer: 3.4, cls: 'b3-bus' }); });
  if (wiresOn && !cover) {
    // Mit Abdeckung sind die Leitungen verdeckt und werden nicht gezeichnet.
    // Alle Leitungen liegen in einer Ebene knapp hinter der Klemmenebene, sauber nebeneinander wie ein gebundener Kabelbaum:
    // Abgänge laufen über der Reihe nach rechts und im rechten Kanal nach oben, Zuleitungen kommen im linken Kanal.
    const zT = SH - 12, GAP = 2.7, LANES = 5, LIFTS = 9;
    type V = [number, number, number];
    // Ecken ausrunden, damit die Adern wie gebogener Draht aussehen
    const round = (pts: V[], r = 3.2): V[] => {
      const out: V[] = [pts[0]];
      for (let n = 1; n < pts.length - 1; n++) {
        const a = pts[n - 1], b = pts[n], c = pts[n + 1];
        const la = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), lc = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
        const rr = Math.min(r, la / 2, lc / 2);
        if (rr < 0.3) { out.push(b); continue; }
        const p1: V = [b[0] + (a[0] - b[0]) * rr / la, b[1] + (a[1] - b[1]) * rr / la, b[2] + (a[2] - b[2]) * rr / la];
        const p2: V = [b[0] + (c[0] - b[0]) * rr / lc, b[1] + (c[1] - b[1]) * rr / lc, b[2] + (c[2] - b[2]) * rr / lc];
        for (let t = 0; t <= 5; t++) { const u = t / 5, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u; out.push([w0 * p1[0] + w1 * b[0] + w2 * p2[0], w0 * p1[1] + w1 * b[1] + w2 * p2[1], w0 * p1[2] + w1 * b[2] + w2 * p2[2]]); }
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    const rowTop = (r: number) => r * ROW + ROW / 2 - DEV_H / 2, rowBot = (r: number) => r * ROW + ROW / 2 + DEV_H / 2;
    const chan = (gi: number, right: boolean): [number, number] => { const xi = gi % LANES, zi = Math.floor(gi / LANES); return [right ? W + 4 + xi * GAP : -4 - xi * GAP, zT - zi * 3]; };
    // Abgänge: weiter links = höher über der Reihe und weiter außen im Kanal, so kreuzt sich nichts
    const so = [...outs].sort((a, b) => a.row - b.row || a.x - b.x);
    so.forEach((o, gi) => {
      const inRow = so.filter((q) => q.row === o.row), k = inRow.length - 1 - inRow.indexOf(o);
      const y = rowTop(o.row) - 5 - (k % LIFTS) * GAP, zl = zT - Math.floor(k / LIFTS) * 3, [xm, zm] = chan(gi, true);
      wires.push({ key: o.key, color: o.color, w: 2, pts: round([[o.x, rowTop(o.row) + 2, zT], [o.x, y, zl], [xm, y, zm], [xm, -RIM + 9, zm]]) });
    });
    // Zuleitungen: Außenleiter vom Hauptschalter (falls vorhanden) nach unten zu jedem FI-Schalter, sonst von oben; Neutralleiter von oben
    const sf = [...feeds].sort((a, b) => b.row - a.row || b.x - a.x);
    const phase = (c: string) => [WIRE_COL.L1, WIRE_COL.L2, WIRE_COL.L3].indexOf(c as never);
    let drop = 0;
    sf.forEach((o, gi) => {
      const inRow = sf.filter((q) => q.row === o.row), k = inRow.indexOf(o);
      const y = rowTop(o.row) - 5 - (k % LIFTS) * GAP, zl = zT - Math.floor(k / LIFTS) * 3, [xm, zm] = chan(gi, false);
      const end: V[] = [[xm, y, zm], [o.x, y, zl], [o.x, rowTop(o.row) + 2, zT]];
      const ph = phase(o.color), src = ph >= 0 ? mains[ph] : undefined;
      if (src) { const yd = rowBot(src.row) + 5 + (drop++ % LIFTS) * GAP; wires.push({ key: o.key, color: o.color, w: 2.6, pts: round([[src.x, rowBot(src.row) - 2, zT], [src.x, yd, zT], [xm, yd, zm], ...end]) }); }
      else wires.push({ key: o.key, color: o.color, w: 2.6, pts: round([[xm, -RIM + 9, zm], ...end]) });
    });
    // Einspeisung von oben in den Hauptschalter (nur wenn er in der obersten Reihe sitzt, sonst läge sie quer über anderen Geräten)
    mains.forEach((m, k) => { if (m.row === 0) wires.push({ key: `ws:${k}`, color: [WIRE_COL.L1, WIRE_COL.L2, WIRE_COL.L3][k], w: 3.2, pts: [[m.x, -RIM + 9, zT], [m.x, rowTop(0) + 2, zT]] }); });
  }
  if (cover) {
    // Abdeckung: Platte auf Höhe der Geräteschulter, mit einem Schlitz je Reihe für die Gerätenasen
    const z0 = SH + 1.5, z1 = z0 + 3;
    let at = -RIM + 8;
    for (let r = 0; r <= rows; r++) {
      const to = r < rows ? r * ROW + ROW / 2 - NOSE_H / 2 - 1 : HB + RIM - 8;
      boxes.push({ x0: -RIM + 8, y0: at, z0, x1: W + RIM - 8, y1: to, z1, fill: '#fafbfc', key: `cov${r}`, layer: 4, cls: 'b3-cover' });
      at = r * ROW + ROW / 2 + NOSE_H / 2 + 1;
    }
  }
  // Maler-Reihenfolge: nach Schicht (hinten → vorn), innerhalb der Schicht das Entferntere zuerst
  const depth = (b: Box) => P3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)[2];
  const faces: BFace[] = [];
  const q = (a: [number, number, number][]) => a.map(([x, y, z]) => P(x, y, z));
  let wiresDone = false;
  const drawWires = () => { if (wiresDone) return; wiresDone = true; for (const w of wires) faces.push({ key: w.key, cls: 'b3-wire', fill: w.color, wire: w.w, pts: q(w.pts) }); };
  for (const b of [...boxes].sort((p, r) => p.layer - r.layer || depth(p) - depth(r))) {
    if (b.layer >= 4) drawWires(); // Leitungen liegen hinter Abdeckung und Gerätenasen
    const cls = b.cls ?? 'b3-part';
    if (facing(0, -1, 0)) faces.push({ key: `${b.key}:o`, cls, fill: shade(b.fill, 1.04), pts: q([[b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x0, b.y0, b.z1]]) });
    if (facing(0, 1, 0)) faces.push({ key: `${b.key}:u`, cls, fill: shade(b.fill, 0.72), pts: q([[b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]]) });
    if (facing(-1, 0, 0)) faces.push({ key: `${b.key}:l`, cls, fill: shade(b.fill, 0.84), pts: q([[b.x0, b.y0, b.z0], [b.x0, b.y1, b.z0], [b.x0, b.y1, b.z1], [b.x0, b.y0, b.z1]]) });
    if (facing(1, 0, 0)) faces.push({ key: `${b.key}:r`, cls, fill: shade(b.fill, 0.8), pts: q([[b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1]]) });
    faces.push({ key: `${b.key}:v`, cls, fill: b.fill, pts: q([[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]]) });
  }
  drawWires();
  return { faces, labels, rows, wires: wires.length };
}

const VIEWS = [{ id: 'vorn', label: 'Von vorn', yaw: 0, pitch: 0 }, { id: 'links', label: 'Schräg links', yaw: 0.45, pitch: 0.2 }, { id: 'rechts', label: 'Schräg rechts', yaw: -0.45, pitch: 0.2 }];

export function Board3D({ lay, caseRows, label = 'Verteiler in 3D' }: { lay: Layout; caseRows?: number; label?: string }) {
  const [yaw, setYaw] = useState(-0.45), [pitch, setPitch] = useState(0.2), [zoom, setZoom] = useState(1), [cover, setCover] = useState(true), [wiresOn, setWiresOn] = useState(true);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const { faces, labels } = useMemo(() => boardFaces(lay, caseRows, yaw, pitch, cover, wiresOn), [lay, caseRows, yaw, pitch, cover, wiresOn]);
  // Maßstab für die Leitungsdicke: Bildschirm-Einheiten je Millimeter
  const unit = faces.length ? Math.abs(faces[0].pts[1][0] - faces[0].pts[0][0]) / (lay.perRow * 17.5 + 52) : 1;
  const xs = faces.flatMap((f) => f.pts.map((p) => p[0])), ys = faces.flatMap((f) => f.pts.map((p) => p[1]));
  if (!xs.length) return null;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max(x1 - x0, y1 - y0) * 0.05;
  const fw = x1 - x0 + 2 * pad, fh = y1 - y0 + 2 * pad, vw = fw / zoom, vh = fh / zoom;
  const str = (pts: [number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const go = (v: { yaw: number; pitch: number }) => { setYaw(v.yaw); setPitch(v.pitch); setZoom(1); };
  return (
    <div className="p3 b3" data-board3d data-yaw={yaw.toFixed(2)} data-pitch={pitch.toFixed(2)}>
      <div className="w3-views no-print" role="group" aria-label="Ansicht">
        {VIEWS.map((v) => <button key={v.id} type="button" className={`btn small ${Math.abs(v.yaw - yaw) < 0.01 && Math.abs(v.pitch - pitch) < 0.01 ? 'active' : ''}`} data-view3d={v.id} onClick={() => go(v)}>{v.label}</button>)}
        <label className="check"><input type="checkbox" data-board3d-cover checked={cover} onChange={(e) => setCover(e.target.checked)} /> Abdeckung zeigen</label>
        <label className="check"><input type="checkbox" data-board3d-wires checked={wiresOn} disabled={cover} onChange={(e) => setWiresOn(e.target.checked)} /> Leitungen zeigen</label>
      </div>
      <svg viewBox={`${x0 - pad + (fw - vw) / 2} ${y0 - pad + (fh - vh) / 2} ${vw} ${vh}`} role="img" aria-label={label}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, yaw, pitch }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (d) { setYaw(clampBoardYaw(d.yaw + (e.clientX - d.x) * 0.008)); setPitch(clampBoardPitch(d.pitch + (e.clientY - d.y) * 0.006)); } }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {faces.map((f) => (f.wire
          ? <g key={f.key}>
            <polyline points={str(f.pts)} className={f.cls} style={{ stroke: shade(f.fill, 0.45), strokeWidth: Math.max(0.9, f.wire * unit * 1.3) }} />
            <polyline points={str(f.pts)} className={f.cls} data-wire style={{ stroke: f.fill, strokeWidth: Math.max(0.6, f.wire * unit) }} />
            <polyline points={str(f.pts)} className={f.cls} style={{ stroke: '#ffffff', strokeOpacity: 0.32, strokeWidth: Math.max(0.2, f.wire * unit * 0.28) }} />
          </g>
          : <polygon key={f.key} points={str(f.pts)} className={f.cls} style={{ fill: f.fill }} />))}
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
