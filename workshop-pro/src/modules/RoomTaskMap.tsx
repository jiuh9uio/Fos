import { useMemo, useRef, useState } from 'react';
import { Room3D } from './Room3D';
import { MapPin } from 'lucide-react';
import { planGeometry, type FloorPlan } from '../calc/floorplan';
import type { ProjectTask } from '../calc/project';
import { taskZone, ZONE_LABEL } from '../calc/projectWizard';
import { attempt } from './FloorShared';

/**
 * Raumskizze mit den Aufgaben: Die gewählte Aufgabe leuchtet in der Skizze (Boden, Wände, Decke oder Sockel),
 * eigene Aufgaben stehen als nummerierte Nadel an der markierten Stelle. Im Markiermodus setzt ein Tipp die Nadel.
 */
export function RoomTaskMap({ plan, height = 2500, heights, tasks, selected, onSelect, placing, onPlace }: {
  plan: FloorPlan; height?: number; heights?: number[]; tasks: ProjectTask[]; selected: string | null; onSelect: (id: string | null) => void;
  placing: boolean; onPlace: (x: number, y: number) => void;
}) {
  const geo = useMemo(() => attempt(() => planGeometry(plan, 0)), [plan]);
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<'3d' | 'plan'>('3d');
  if (!geo.value) return null;
  const g = geo.value, b = g.bbox;
  const W = b.x1 - b.x0, H = b.y1 - b.y0, big = Math.max(W, H), m = big * 0.08, sw = big / 140, fs = big * 0.035;
  const sel = tasks.find((t) => t.id === selected) ?? null;
  const zone = sel ? taskZone(sel.action) : null;
  const pinned = tasks.filter((t) => t.mark);
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!placing || !svg.current) return;
    const ctm = svg.current.getScreenCTM();
    if (!ctm) return;
    const m = ctm.inverse();
    // auf den Raum (umschließendes Rechteck) begrenzen
    const x = Math.min(Math.max(m.a * e.clientX + m.c * e.clientY + m.e, b.x0), b.x1), y = Math.min(Math.max(m.b * e.clientX + m.d * e.clientY + m.f, b.y0), b.y1);
    onPlace(Math.round(x), Math.round(y));
  };
  return (
    <div className={`rtm ${placing ? 'placing' : ''}`}>
      <div className="choice-row compact rtm-view" role="group" aria-label="Ansicht des Raums">
        <button type="button" className={`choice-btn ${view === '3d' ? 'on' : ''}`} aria-pressed={view === '3d'} onClick={() => setView('3d')}>3D</button>
        <button type="button" className={`choice-btn ${view === 'plan' ? 'on' : ''}`} aria-pressed={view === 'plan'} onClick={() => setView('plan')}>Grundriss</button>
      </div>
      {view === '3d' ? <Room3D plan={plan} height={height} heights={heights} tasks={tasks} selected={selected} onSelect={onSelect} placing={placing} onPlace={onPlace} /> : <svg ref={svg} className="rtm-svg" viewBox={`${b.x0 - m} ${b.y0 - m} ${W + 2 * m} ${H + 2 * m}`} role="img" aria-label={sel ? `Raum, markiert: ${sel.title}` : 'Raum mit Aufgaben'} onPointerDown={tap} data-zone={zone ?? ''}>
        {g.rawParts.map((pts, i) => <polygon key={i} points={pts.map((q) => `${q.x},${q.y}`).join(' ')} className={`rtm-floor ${zone === 'boden' ? 'on' : ''} ${zone === 'decke' ? 'ceiling' : ''}`} />)}
        {zone === 'decke' && <g className="rtm-hatch">{g.rawParts.map((pts, i) => <polygon key={i} points={pts.map((q) => `${q.x},${q.y}`).join(' ')} fill="url(#rtm-h)" />)}</g>}
        <defs><pattern id="rtm-h" width={big / 25} height={big / 25} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2={big / 25} stroke="#f0b429" strokeWidth={sw * 0.6} /></pattern></defs>
        {g.outline.map((o, i) => <line key={i} x1={o.x1} y1={o.y1} x2={o.x2} y2={o.y2} className={`rtm-wall ${zone === 'waende' ? 'on' : ''}`} strokeWidth={zone === 'waende' ? sw * 2.4 : sw} />)}
        {zone === 'sockel' && g.outline.map((o, i) => {
          // Sockellinie knapp innen an der Wand
          const dx = o.x2 - o.x1, dy = o.y2 - o.y1, l = Math.hypot(dx, dy) || 1, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
          let nx = -dy / l, ny = dx / l;
          if ((cx - (o.x1 + o.x2) / 2) * nx + (cy - (o.y1 + o.y2) / 2) * ny < 0) { nx = -nx; ny = -ny; }
          const k = sw * 2.2, ux = dx / l, uy = dy / l, t = Math.min(k, l / 3); // an den Ecken etwas kürzen
          return <line key={`s${i}`} x1={o.x1 + nx * k + ux * t} y1={o.y1 + ny * k + uy * t} x2={o.x2 + nx * k - ux * t} y2={o.y2 + ny * k - uy * t} className="rtm-sockel" strokeWidth={sw * 1.6} />;
        })}
        {pinned.map((t) => {
          const n = tasks.indexOf(t) + 1, on = t.id === selected;
          return (
            <g key={t.id} className={`rtm-pin ${on ? 'on' : ''} ${t.status}`} transform={`translate(${t.mark!.x} ${t.mark!.y})`} onPointerDown={(e) => { if (placing) return; e.stopPropagation(); onSelect(on ? null : t.id); }} data-pin={t.title}>
              <path d={`M0 0 C ${-fs * 0.9} ${-fs * 1.2} ${-fs * 0.9} ${-fs * 2.4} 0 ${-fs * 2.4} C ${fs * 0.9} ${-fs * 2.4} ${fs * 0.9} ${-fs * 1.2} 0 0 Z`} />
              <text y={-fs * 1.55} fontSize={fs * 0.95} textAnchor="middle" dominantBaseline="central">{n}</text>
            </g>
          );
        })}
      </svg>}
      <p className="small muted rtm-cap">
        {placing ? <><MapPin size={14} /> In die Skizze tippen, wo „{sel?.title}“ ist.</>
          : sel ? (zone ? <>Markiert: <strong>{ZONE_LABEL[zone]}</strong> – {sel.title}</> : sel.mark ? <>Nadel {tasks.indexOf(sel) + 1}: <strong>{sel.title}</strong></> : <>„{sel.title}“ hat noch keine Stelle im Raum.</>)
          : 'Aufgabe antippen – die Stelle leuchtet in der Skizze.'}
      </p>
    </div>
  );
}
