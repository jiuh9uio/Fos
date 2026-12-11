import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Box, Copy, FolderPlus, Maximize2, MousePointer2, PenLine, Plus, Printer, Square, Trash2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { centroid, checkRoom, closingWall, interiorAngles, nextPoint, lRoom, rectRoom, roomArea, roomPerimeter, setCornerAngle, setWallLength, sketchBounds, snapPoint, wallsOf, type SketchRoom } from '../calc/sketch';
import { planGeometry } from '../calc/floorplan';
import type { Pt } from '../calc/flooring';
import { uid } from '../core/num';
import { useFloors } from '../store/floors';
import { addRoom, useRooms } from '../store/rooms';
import { setFloorRooms, useSketches } from '../store/sketches';
import { Card, Field, Notice, NumInput, PageHeader } from '../ui/components';
import { GuidedSurvey } from './GuidedSurvey';
import { Plan3D } from '../ui/Plan3D';
import './sketch.css';

export const SKETCH_MODULE = 'grundriss';
const corner = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `E${i + 1}`);
const m2 = (mm2: number) => `${(mm2 / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 })} m²`;
const m = (mm: number) => `${(mm / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
type View = { x: number; y: number; w: number; h: number };

/** Sichtbereich, der alle Räume (und die angefangene Zeichnung) mit Rand zeigt. */
function fitView(rooms: { pts: Pt[] }[], extra: Pt[] = []): View {
  const b = sketchBounds([...rooms, { pts: extra }]);
  if (!b) return { x: -1000, y: -1000, w: 12000, h: 8000 };
  const w = Math.max(b.x1 - b.x0, 4000) + 3000, h = Math.max(b.y1 - b.y0, 3000) + 3000;
  const W = Math.max(w, h * 1.5), H = W / 1.5;
  return { x: (b.x0 + b.x1) / 2 - W / 2, y: (b.y0 + b.y1) / 2 - H / 2, w: W, h: H };
}

/** Zeichenfläche: Raster, Räume mit Wandmaßen, Zeichnen per Klick, Ecken ziehen, Zoomen und Verschieben. */
function Canvas({ rooms, selId, onSelect, draft, drawing, onAddPoint, onMoveCorner, onBeginEdit, view, setView }: {
  rooms: SketchRoom[]; selId: string | null; onSelect: (id: string | null) => void;
  draft: Pt[]; drawing: boolean; onAddPoint: (p: Pt) => void; onMoveCorner: (roomId: string, i: number, p: Pt) => void; onBeginEdit: () => void;
  view: View; setView: (v: View) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<Pt | null>(null);
  const drag = useRef<{ kind: 'pan' | 'corner'; start: Pt; view: View; room?: string; i?: number; moved: boolean } | null>(null);
  const toWorld = (e: { clientX: number; clientY: number }): Pt => {
    const el = svg.current, ctm = el?.getScreenCTM?.();
    if (el && ctm) { const pt = el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const w = pt.matrixTransform(ctm.inverse()); return { x: w.x, y: w.y }; }
    const r = el?.getBoundingClientRect();
    return r && r.width ? { x: view.x + ((e.clientX - r.left) / r.width) * view.w, y: view.y + ((e.clientY - r.top) / r.height) * view.h } : { x: 0, y: 0 };
  };
  const tol = view.w * 0.015;
  const magnets = useMemo(() => rooms.flatMap((r) => r.pts), [rooms]);
  const snapped = (p: Pt) => snapPoint(p, draft[draft.length - 1] ?? null, { magnets: [...draft.slice(0, -1), ...magnets], magnetTol: tol });
  const font = view.w * 0.017;
  const grid = view.w > 30000 ? 5000 : view.w > 12000 ? 1000 : 500;
  const gx0 = Math.floor(view.x / grid) * grid, gy0 = Math.floor(view.y / grid) * grid;
  const lines: React.ReactElement[] = [];
  for (let x = gx0; x <= view.x + view.w; x += grid) lines.push(<line key={`x${x}`} x1={x} y1={view.y} x2={x} y2={view.y + view.h} className={x % (grid * 5) === 0 ? 'sk-grid major' : 'sk-grid'} />);
  for (let y = gy0; y <= view.y + view.h; y += grid) lines.push(<line key={`y${y}`} x1={view.x} y1={y} x2={view.x + view.w} y2={y} className={y % (grid * 5) === 0 ? 'sk-grid major' : 'sk-grid'} />);

  const down = (e: RPointerEvent<SVGSVGElement>) => {
    const t = e.target as Element;
    const c = t.closest('[data-corner]');
    if (c && !drawing) {
      drag.current = { kind: 'corner', start: toWorld(e), view, room: c.getAttribute('data-room')!, i: Number(c.getAttribute('data-corner')), moved: false };
    } else drag.current = { kind: 'pan', start: { x: e.clientX, y: e.clientY }, view, moved: false };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (drawing) setHover(snapped(toWorld(e)));
    if (!d) return;
    if (d.kind === 'pan') {
      const dx = e.clientX - d.start.x, dy = e.clientY - d.start.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
      if (!d.moved) return;
      const r = svg.current!.getBoundingClientRect();
      if (r.width) setView({ ...d.view, x: d.view.x - (dx / r.width) * d.view.w, y: d.view.y - (dy / r.height) * d.view.h });
    } else {
      if (!d.moved) onBeginEdit();
      d.moved = true;
      const room = rooms.find((x) => x.id === d.room);
      const others = rooms.flatMap((x) => (x.id === d.room ? x.pts.filter((_, k) => k !== d.i) : x.pts));
      const p = snapPoint(toWorld(e), null, { grid: 10, magnets: others, magnetTol: tol });
      if (room) onMoveCorner(room.id, d.i!, p);
    }
  };
  const up = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current; drag.current = null;
    if (d?.moved) return;
    if (drawing) { onAddPoint(snapped(toWorld(e))); return; }
    const r = (e.target as Element).closest('[data-sketch-room]');
    onSelect(r ? r.getAttribute('data-sketch-room') : null);
  };
  const wheel = (e: React.WheelEvent<SVGSVGElement>) => {
    const p = toWorld(e), k = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    setView({ x: p.x - (p.x - view.x) * k, y: p.y - (p.y - view.y) * k, w: view.w * k, h: view.h * k });
  };
  const preview = drawing && hover && draft.length > 0 ? { a: draft[draft.length - 1], b: hover } : null;
  return (
    <svg ref={svg} className={`sk-canvas ${drawing ? 'drawing' : ''}`} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setHover(null)} onWheel={wheel} role="img" aria-label="Grundriss der Etage" data-sketch-canvas>
      <g aria-hidden>{lines}</g>
      {rooms.map((r) => {
        const sel = r.id === selId, c = centroid(r.pts), walls = wallsOf(r.pts), cw = r.pts.length > 2 && roomArea(r.pts) > 0 && interiorAngles(r.pts).length > 0;
        const sign = (() => { let s = 0; for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i], q = r.pts[(i + 1) % r.pts.length]; s += p.x * q.y - q.x * p.y; } return s > 0 ? 1 : -1; })();
        return (
          <g key={r.id} data-sketch-room={r.id} className={`sk-room ${sel ? 'sel' : ''}`}>
            <polygon points={r.pts.map((p) => `${p.x},${p.y}`).join(' ')} className="sk-fill" />
            {cw && walls.map((w, i) => {
              if (w.length < 200) return null;
              const mx = (w.from.x + w.to.x) / 2, my = (w.from.y + w.to.y) / 2, nx = -(w.to.y - w.from.y) / w.length, ny = (w.to.x - w.from.x) / w.length;
              const off = font * 0.9 * -sign; // nach außen
              let ang = w.dir; if (ang > 90 && ang < 270) ang -= 180;
              return <text key={i} x={mx + nx * off} y={my + ny * off} fontSize={font * 0.8} className="sk-dim" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${ang} ${mx + nx * off} ${my + ny * off})`}>{m(w.length)}</text>;
            })}
            <text x={c.x} y={c.y - font * 0.4} fontSize={font} className="sk-name" textAnchor="middle">{r.name}</text>
            <text x={c.x} y={c.y + font * 0.9} fontSize={font * 0.8} className="sk-area" textAnchor="middle">{m2(roomArea(r.pts))}</text>
            {sel && !drawing && r.pts.map((p, i) => <g key={i} data-corner={i} data-room={r.id} className="sk-corner"><circle cx={p.x} cy={p.y} r={font * 0.55} /><text x={p.x} y={p.y - font * 0.9} fontSize={font * 0.7} textAnchor="middle">{corner(i)}</text></g>)}
          </g>
        );
      })}
      {draft.length > 0 && (
        <g className="sk-draft">
          <polyline points={draft.map((p) => `${p.x},${p.y}`).join(' ')} />
          {draft.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={font * (i === 0 ? 0.6 : 0.35)} className={i === 0 ? 'first' : ''} />)}
        </g>
      )}
      {preview && (
        <g className="sk-preview">
          <line x1={preview.a.x} y1={preview.a.y} x2={preview.b.x} y2={preview.b.y} />
          <text x={(preview.a.x + preview.b.x) / 2} y={(preview.a.y + preview.b.y) / 2 - font * 0.6} fontSize={font * 0.85} textAnchor="middle">{m(Math.hypot(preview.b.x - preview.a.x, preview.b.y - preview.a.y))}</text>
        </g>
      )}
      {drawing && hover && <circle cx={hover.x} cy={hover.y} r={font * 0.3} className="sk-cursor" />}
    </svg>
  );
}

/** Zahl, die erst beim Verlassen des Felds oder mit Enter übernommen wird (Zwischenstände wie „4“, „45“ … verbiegen sonst den Raum). */
function CommitNum({ value, onCommit, length, unit, ariaLabel }: { value: number; onCommit: (v: number) => void; length?: boolean; unit?: string; ariaLabel: string }) {
  const [v, setV] = useState(value);
  const [base, setBase] = useState(value);
  if (base !== value) { setBase(value); setV(value); }
  const commit = () => { if (Number.isFinite(v) && v !== value) onCommit(v); };
  return <span className="commit-num" onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }}><NumInput length={length} unit={unit} ariaLabel={ariaLabel} value={v} onChange={setV} /></span>;
}

const TURNS: { label: string; v: number }[] = [{ label: 'geradeaus', v: 0 }, { label: '90° rechts', v: 90 }, { label: '90° links', v: -90 }, { label: '45° rechts', v: 45 }, { label: '45° links', v: -45 }];
const DIRS: { label: string; v: number }[] = [{ label: 'nach rechts', v: 0 }, { label: 'nach unten', v: 90 }, { label: 'nach links', v: 180 }, { label: 'nach oben', v: 270 }];

export default function SketchPage() {
  const floors = useFloors();
  const all = useSketches();
  const hotel = useRooms();
  const [params, setParams] = useSearchParams();
  const floor = floors.find((f) => f.id === params.get('etage')) ?? floors[0];
  const rooms = useMemo(() => (floor ? all[floor.id]?.rooms ?? [] : []), [all, floor]);
  const [selId, setSelId] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [draft, setDraft] = useState<Pt[]>([]);
  const [view, setView] = useState<View>(() => fitView(rooms));
  const [hist, setHist] = useState<SketchRoom[][]>([]);
  const [len, setLen] = useState(4000), [turn, setTurn] = useState(90), [dir, setDir] = useState(0), [custom, setCustom] = useState(false);
  const [rw, setRw] = useState(4000), [rd, setRd] = useState(3000), [lw, setLw] = useState(1500), [ld, setLd] = useState(1200);
  const [msg, setMsg] = useState<string | null>(null);
  // Genau vermessen ist immer geführt (A→B, B→C …); „Wand + Winkel“ für Räume mit bekannten Winkeln
  const [method, setMethod] = useState<'genau' | 'knick' | 'rechteck'>('genau');
  const [guideRun, setGuideRun] = useState(0);
  const [view3d, setView3d] = useState(false);
  const sel = rooms.find((r) => r.id === selId) ?? null;

  // Laser-Aufmaß: jede Messung im Längenfeld fügt sofort die Wand an (Knick wie eingestellt), der Cursor bleibt im Feld
  const laserAdd = useRef<(mm: number) => void>(() => {});
  const [laserWalls, setLaserWalls] = useState(false);
  useEffect(() => {
    if (!laserWalls) return;
    const el = document.querySelector<HTMLInputElement>('input[aria-label="Länge der Wand"]');
    if (!el) return;
    const h = (e: Event) => { const mm = (e as CustomEvent<number>).detail; if (Number.isFinite(mm) && mm > 0) { laserAdd.current(mm); window.setTimeout(() => el.focus(), 0); } };
    el.addEventListener('wp-laser', h);
    return () => el.removeEventListener('wp-laser', h);
  }, [laserWalls, floor?.id, selId, method]);

  if (!floor) return <><PageHeader moduleId={SKETCH_MODULE} title="Grundriss" /><Notice>Erst unter <Link to="/raeume">Räume</Link> eine Etage anlegen.</Notice></>;
  const save = (next: SketchRoom[]) => { setHist((h) => [...h.slice(-29), rooms]); setFloorRooms(floor.id, next); };
  const undo = () => { const prev = hist[hist.length - 1]; if (!prev) return; setHist((h) => h.slice(0, -1)); setFloorRooms(floor.id, prev); };
  const patchRoom = (id: string, p: Partial<SketchRoom>) => save(rooms.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const safe = (fn: () => void) => { try { fn(); setMsg(null); } catch (e) { setMsg((e as Error).message); } };
  const startPoint = (): Pt => { const b = sketchBounds(rooms); return b ? { x: Math.round((b.x1 + 1000) / 100) * 100, y: Math.round(b.y0 / 100) * 100 } : { x: 0, y: 0 }; };
  const finish = (pts: Pt[]) => {
    const errs = checkRoom(pts);
    if (errs.length) { setMsg(errs.join(' ')); return; }
    const r: SketchRoom = { id: uid('gr'), name: `Raum ${rooms.length + 1}`, pts: pts.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })), height: 2500 };
    save([...rooms, r]); setDraft([]); setDrawing(false); setSelId(r.id); setMsg(null);
  };
  const addPoint = (p: Pt) => {
    if (draft.length >= 3 && Math.hypot(p.x - draft[0].x, p.y - draft[0].y) < 1) { finish(draft); return; }
    setDraft((d) => [...d, p]);
  };
  const addWall = (length = len) => safe(() => {
    const base = draft.length ? draft : [startPoint()];
    const p = nextPoint(base, length, turn, dir);
    setDraft([...base, p]);
    if (!drawing) setDrawing(true);
    setView((v) => { const b = sketchBounds([{ pts: [...base, p] }])!; return b.x1 > v.x + v.w || b.y1 > v.y + v.h || b.x0 < v.x || b.y0 < v.y ? fitView(rooms, [...base, p]) : v; });
  });
  laserAdd.current = (mm: number) => addWall(mm);
  const close = closingWall(draft);
  const floorRooms = hotel.filter((h) => h.area === floor.name);
  const linked = (r: SketchRoom) => hotel.find((h) => h.id === r.roomId);
  // ein Raum der Raumliste gehört zu genau einem gezeichneten Raum – sonst findet „Projekt im Raum“ nur einen davon
  const takenBy = (hid: string, self: string) => Object.values(all).some((f) => f.rooms.some((r) => r.roomId === hid && r.id !== self));
  const opt = (h: { id: string; name: string; area?: string }, other: boolean) => { const t = !!sel && takenBy(h.id, sel.id); return <option key={h.id} value={h.id} disabled={t} data-sketch-taken={t ? '1' : undefined}>{h.name}{other && h.area ? ` (${h.area})` : ''}{t ? ' – schon im Grundriss' : ''}</option>; };
  const total = rooms.reduce((s, r) => s + roomArea(r.pts), 0);
  // überlappende Räume sind ein Zeichenfehler – die Vereinigungsfläche zeigt, wie viel doppelt gezählt wäre
  const overlap = (() => { if (rooms.length < 2) return 0; try { const b = sketchBounds(rooms)!; const u = planGeometry({ rooms: rooms.map((r) => ({ id: r.id, name: r.name, x: 0, y: 0, w: Math.round(b.x1 - b.x0), h: Math.round(b.y1 - b.y0), pts: r.pts.map((p) => ({ x: Math.round(p.x - b.x0), y: Math.round(p.y - b.y0) })) })), cutouts: [] }, 0).area; return Math.max(0, total - u); } catch { return 0; } })();

  return (
    <div className="sketch-page">
      <PageHeader moduleId={SKETCH_MODULE} title="Grundriss" subtitle="Räume einer Etage zeichnen – mit beliebig vielen Wänden und Winkeln, Maße Wand für Wand" />
      <div className="tabs no-print" role="tablist" aria-label="Etage">
        {floors.map((f) => <button key={f.id} role="tab" aria-selected={f.id === floor.id} className={f.id === floor.id ? 'active' : ''} onClick={() => { setParams({ etage: f.id }, { replace: true }); setSelId(null); setDraft([]); setDrawing(false); setHist([]); setView(fitView(all[f.id]?.rooms ?? [])); }}>{f.name}{all[f.id]?.rooms.length ? ` (${all[f.id].rooms.length})` : ''}</button>)}
      </div>
      <Card className="sk-card" title={<>{floor.name}{floor.use ? <span className="muted small"> · {floor.use}</span> : null}</>} actions={<span className="row-actions no-print">
        <button className={`btn small ${!drawing ? 'active' : ''}`} onClick={() => { setDrawing(false); setDraft([]); }}><MousePointer2 size={15} /> Auswählen</button>
        <button className={`btn small ${drawing ? 'active primary' : ''}`} onClick={() => { setDrawing(true); setSelId(null); }}><PenLine size={15} /> Raum zeichnen</button>
        <button className="btn icon small ghost" aria-label="Vergrößern" onClick={() => setView((v) => ({ x: v.x + v.w * 0.1, y: v.y + v.h * 0.1, w: v.w * 0.8, h: v.h * 0.8 }))}><ZoomIn size={16} /></button>
        <button className="btn icon small ghost" aria-label="Verkleinern" onClick={() => setView((v) => ({ x: v.x - v.w * 0.125, y: v.y - v.h * 0.125, w: v.w * 1.25, h: v.h * 1.25 }))}><ZoomOut size={16} /></button>
        <button className="btn icon small ghost" aria-label="Alles zeigen" onClick={() => setView(fitView(rooms, draft))}><Maximize2 size={16} /></button>
        <button className={`btn small ${view3d ? 'active' : ''}`} aria-pressed={view3d} data-view3d disabled={!rooms.length} onClick={() => { setView3d((v) => !v); setDrawing(false); setDraft([]); }}><Box size={15} /> 3D</button>
        <button className="btn icon small ghost" aria-label="Rückgängig" disabled={!hist.length} onClick={undo}><Undo2 size={16} /></button>
        <button className="btn icon small ghost" aria-label="Drucken" onClick={() => window.print()}><Printer size={16} /></button>
      </span>}>
        {drawing && <p className="small sk-hint no-print">{draft.length === 0 ? 'Ecke für Ecke anklicken (rastet auf 15°-Winkel und volle Zentimeter ein) – oder rechts Wand für Wand mit Maß eingeben.' : draft.length < 3 ? 'Weiter Ecken setzen …' : 'Zum Schließen die erste Ecke anklicken oder „Raum schließen“.'}</p>}
        {view3d && !drawing && rooms.length > 0 ? <Plan3D rooms={rooms.map((r) => ({ pts: r.pts, height: r.height, name: r.name, selected: r.id === selId }))} label={`${floor.name} in 3D`} />
          : <Canvas rooms={rooms} selId={selId} onSelect={setSelId} draft={draft} drawing={drawing} onAddPoint={addPoint} view={view} setView={setView}
          onBeginEdit={() => setHist((h) => [...h.slice(-29), rooms])}
          onMoveCorner={(id, i, p) => setFloorRooms(floor.id, rooms.map((r) => (r.id === id ? { ...r, pts: r.pts.map((q, k) => (k === i ? p : q)) } : r)))} />}
        {overlap > 1e4 && <Notice kind="warn"><span data-sketch-overlap>Räume überschneiden sich um {m2(overlap)} – diese Fläche wäre doppelt gezählt. Ecken der betroffenen Räume prüfen.</span></Notice>}
        <p className="small muted">{rooms.length} {rooms.length === 1 ? 'Raum' : 'Räume'} · zusammen {m2(total)} · Mausrad = zoomen, Fläche ziehen = verschieben, ausgewählten Raum an den Ecken ziehen.</p>
        {msg && <Notice kind="error">{msg}</Notice>}
      </Card>

      <div className="sk-panels no-print">
        <Card title={draft.length ? `Neuer Raum – ${draft.length} ${draft.length === 1 ? 'Ecke' : 'Ecken'}` : 'Raum hinzufügen'}>
          {!draft.length && (
            <div className="choice-row" role="group" aria-label="Wie wird der Raum erfasst?">
              <button type="button" className={`choice-btn ${method === 'genau' ? 'on' : ''}`} aria-pressed={method === 'genau'} data-method="genau" onClick={() => setMethod('genau')}>Genau vermessen</button>
              <button type="button" className={`choice-btn ${method === 'knick' ? 'on' : ''}`} aria-pressed={method === 'knick'} data-method="knick" onClick={() => setMethod('knick')}>Wand + Winkel</button>
              <button type="button" className={`choice-btn ${method === 'rechteck' ? 'on' : ''}`} aria-pressed={method === 'rechteck'} data-method="rechteck" onClick={() => setMethod('rechteck')}>Rechteck</button>
            </div>
          )}
          {method === 'genau' && !draft.length ? <GuidedSurvey key={guideRun} onCancel={() => setMethod('knick')} onDone={(r) => { const p0 = startPoint(); const x0 = Math.min(...r.pts.map((q) => q.x)), y0 = Math.min(...r.pts.map((q) => q.y)); const pts = r.pts.map((q) => ({ x: q.x - x0 + p0.x, y: q.y - y0 + p0.y })); finish(pts); setView(fitView([...rooms, { pts }])); setGuideRun((n) => n + 1); }} /> : method === 'rechteck' && !draft.length ? <>
            <div className="form-grid">
              <Field label="Breite"><NumInput length ariaLabel="Breite des Rechtecks" value={rw} onChange={setRw} /></Field>
              <Field label="Tiefe"><NumInput length ariaLabel="Tiefe des Rechtecks" value={rd} onChange={setRd} /></Field>
            </div>
            <button className="btn primary" disabled={!(rw > 0 && rd > 0)} onClick={() => { const p = startPoint(); finish(rectRoom(p.x, p.y, rw, rd)); setView(fitView([...rooms, { pts: rectRoom(p.x, p.y, rw, rd) }])); }}><Plus size={16} /> Rechteck einfügen</button>
            <details className="advanced" data-sketch-lform>
              <summary>L-Form (eine Ecke fehlt)</summary>
              <p className="small muted">Breite und Tiefe wie oben; dazu, wie groß die fehlende Ecke hinten rechts ist. Drehen und Ecken verschieben geht danach im Bild.</p>
              <div className="form-grid">
                <Field label="Ecke fehlt – Breite"><NumInput length ariaLabel="Fehlende Ecke Breite" value={lw} onChange={setLw} /></Field>
                <Field label="Ecke fehlt – Tiefe"><NumInput length ariaLabel="Fehlende Ecke Tiefe" value={ld} onChange={setLd} /></Field>
              </div>
              {!lRoom(0, 0, rw, rd, lw, ld) && <p className="small bad-text" data-sketch-lform-error>Die fehlende Ecke muss kleiner sein als Breite und Tiefe.</p>}
              <button className="btn" data-sketch-lform-add disabled={!lRoom(0, 0, rw, rd, lw, ld)} onClick={() => { const p = startPoint(), pts = lRoom(p.x, p.y, rw, rd, lw, ld); if (!pts) return; finish(pts); setView(fitView([...rooms, { pts }])); }}><Plus size={16} /> L-Form einfügen</button>
            </details>
          </> : <>
          <p className="small muted">Für Räume, deren Winkel du kennst: an einer Ecke anfangen, Wand messen (auch mit dem Laser), Knick zur nächsten Wand angeben, weiter. Die letzte Wand schließt der Raum selbst.</p>
          <div className="form-grid">
            <Field label="Länge der Wand"><NumInput length ariaLabel="Länge der Wand" value={len} onChange={setLen} /></Field>
            {draft.length < 2 ? (
              <Field label="Erste Wand verläuft"><select value={dir} onChange={(e) => setDir(Number(e.target.value))}>{DIRS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}</select></Field>
            ) : (
              <Field label="Knick zur vorigen Wand">
                <select value={custom ? 'x' : turn} onChange={(e) => { if (e.target.value === 'x') setCustom(true); else { setCustom(false); setTurn(Number(e.target.value)); } }}>
                  {TURNS.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}<option value="x">anderer Winkel …</option>
                </select>
              </Field>
            )}
            {custom && draft.length >= 2 && <Field label="Knick in Grad (+ rechts, − links)"><NumInput unit="°" ariaLabel="Knick in Grad" value={turn} onChange={setTurn} /></Field>}
          </div>
          <div className="row-actions">
            <button className="btn primary" onClick={() => addWall()}><Plus size={16} /> Wand anfügen</button>
            {draft.length > 0 && <button className="btn" onClick={() => setDraft((d) => d.slice(0, -1))}>Letzte Ecke zurück</button>}
            {draft.length >= 3 && <button className="btn" onClick={() => finish(draft)}><Square size={15} /> Raum schließen</button>}
            {draft.length > 0 && <button className="btn ghost" onClick={() => { setDraft([]); setDrawing(false); }}>Abbrechen</button>}
          </div>
          <label className="check small"><input type="checkbox" checked={laserWalls} onChange={(e) => setLaserWalls(e.target.checked)} /> Laser-Aufmaß: jede Laser-Messung fügt die Wand sofort an – vorher nur den Knick wählen</label>
          {close && <p className="small" data-closing>Schlusswand zurück zur Ecke A: <strong>{m(close.length)}</strong></p>}
          </>}
        </Card>

        {sel && (
          <Card title={sel.name} className="sk-sel" actions={<span className="row-actions">
            <button className="btn icon small ghost" aria-label="Kopie daneben" onClick={() => { const b = sketchBounds([sel])!; const r = { ...sel, id: uid('gr'), name: `${sel.name} (Kopie)`, roomId: undefined, pts: sel.pts.map((p) => ({ x: p.x + (b.x1 - b.x0) + 500, y: p.y })) }; save([...rooms, r]); setSelId(r.id); }}><Copy size={16} /></button>
            <button className="btn icon small ghost" aria-label="Raum aus dem Grundriss löschen" onClick={() => { if (confirm(`„${sel.name}“ aus dem Grundriss löschen?`)) { save(rooms.filter((r) => r.id !== sel.id)); setSelId(null); } }}><Trash2 size={16} /></button>
          </span>}>
            <div className="form-grid">
              <Field label="Name"><input type="text" value={sel.name} onChange={(e) => patchRoom(sel.id, { name: e.target.value })} /></Field>
              <Field label="Raumhöhe"><CommitNum length ariaLabel="Raumhöhe" value={sel.height} onCommit={(v) => { if (v > 0) patchRoom(sel.id, { height: v }); }} /></Field>
              <Field label="Gehört zu Raum">
                <select value={sel.roomId ?? ''} onChange={(e) => patchRoom(sel.id, { roomId: e.target.value || undefined, name: hotel.find((h) => h.id === e.target.value)?.name ?? sel.name })}>
                  <option value="">– nicht verknüpft –</option>
                  {floorRooms.map((h) => opt(h, false))}
                  {hotel.filter((h) => h.area !== floor.name).length > 0 && <optgroup label="andere Etagen">{hotel.filter((h) => h.area !== floor.name).map((h) => opt(h, true))}</optgroup>}
                </select>
              </Field>
            </div>
            {!sel.roomId && <button className="btn small" onClick={() => safe(() => { const h = addRoom(sel.name, floor.name); patchRoom(sel.id, { roomId: h.id }); })}><FolderPlus size={14} /> Als Raum „{sel.name}“ auf {floor.name} anlegen</button>}
            {linked(sel) && <p className="small">Verknüpft mit <Link to={`/raeume?id=${sel.roomId}`}>{linked(sel)!.name}</Link> – Projekte in diesem Raum übernehmen den Grundriss.</p>}
            <div className="stats sk-stats">
              <span><b>{m2(roomArea(sel.pts))}</b> Fläche</span>
              <span><b>{m(roomPerimeter(sel.pts))}</b> Umfang</span>
              <span><b>{((roomPerimeter(sel.pts) * sel.height) / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} m²</b> Wände brutto (Türen und Fenster nicht abgezogen)</span>
            </div>
            {checkRoom(sel.pts).map((e) => <Notice key={e} kind="warn">{e}</Notice>)}
            <div className="table-wrap">
              <table className="grid sk-walls">
                <thead><tr><th>Wand</th><th>Länge</th><th>Winkel danach</th></tr></thead>
                <tbody>
                  {wallsOf(sel.pts).map((w, i) => {
                    const n = sel.pts.length, j = (i + 1) % n, ang = interiorAngles(sel.pts)[j];
                    return (
                      <tr key={i} data-wall={i}>
                        <td>{corner(i)}–{corner(j)}</td>
                        <td><CommitNum length ariaLabel={`Länge Wand ${corner(i)}–${corner(j)}`} value={Math.round(w.length)} onCommit={(v) => { if (v > 0) safe(() => patchRoom(sel.id, { pts: setWallLength(sel.pts, i, v) })); }} /></td>
                        <td>{j === 0 || j === n - 1 ? <span className="muted small">{ang.toLocaleString('de-DE')}° (ergibt sich)</span> : <CommitNum unit="°" ariaLabel={`Winkel an Ecke ${corner(j)}`} value={ang} onCommit={(v) => { if (v > 0 && v < 360) safe(() => patchRoom(sel.id, { pts: setCornerAngle(sel.pts, j, v) })); }} />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="small muted">Länge ändern streckt den Raum in Wandrichtung (Rechteck bleibt Rechteck). Winkel = Innenwinkel im Raum: 90° normale Ecke, 270° einspringende Ecke, 135° schräge Wand.</p>
          </Card>
        )}
      </div>

      {rooms.length > 0 && (
        <Card title={`Räume auf ${floor.name}`} className="no-print">
          <ul className="plain-list">
            {rooms.map((r) => (
              <li key={r.id} data-sketch-row={r.name}>
                <button className="btn small ghost" onClick={() => { setSelId(r.id); setDrawing(false); }}>{r.name}</button>
                <span className="muted small">{m2(roomArea(r.pts))} · {r.pts.length} Wände{linked(r) ? ` · ${linked(r)!.name}` : ''}</span>
                {r.roomId && <Link className="btn small" to={`/raeume?id=${r.roomId}`}>Raum öffnen</Link>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
