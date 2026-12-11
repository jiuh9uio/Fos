import { useRef, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { addDevice, connect, fromCircuit, moveDevice, PALETTE, removeDevice, removeWire, RAILS, schematicHints, toCircuit, type Schematic } from '../calc/schematic';
import { BOX, operate, RAIL, ROLE, simulate, SWITCH_CIRCUITS, terminals, VIEW, type SwState, type WireRole } from '../calc/switchWiring';
import { uid } from '../core/num';
import { newSchematic, removeSchematic, saveSchematic, useSchematics } from '../store/schematics';
import { Card, Field, Notice } from '../ui/components';
import { Diagram } from './ElektroSwitches';

/** Eigene Lichtschaltung zeichnen und ausprobieren – dieselbe Durchgangsrechnung wie bei den fertigen Schaltungen. */
export function ElektroSchematic() {
  const list = useSchematics();
  const [selId, setSelId] = useState(''), [mode, setMode] = useState<'bauen' | 'probieren'>('bauen');
  const [pick, setPick] = useState<string | null>(null), [wireSel, setWireSel] = useState<number | null>(null), [msg, setMsg] = useState('');
  const [state, setState] = useState<SwState>({});
  const svg = useRef<SVGSVGElement>(null), drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const s = list.find((x) => x.id === selId) ?? list[list.length - 1]; // ohne Auswahl: die zuletzt angelegte
  const set = (n: Schematic) => saveSchematic(n);
  const fromTemplate = (cid: string) => { const c = SWITCH_CIRCUITS.find((x) => x.id === cid); if (!c) return; const n = fromCircuit(c, uid('sp')); saveSchematic(n); setSelId(n.id); setMode('bauen'); setState({}); };
  if (!s) return (
    <Card title="Eigene Schaltung zeichnen">
      <p>Schalter, Lampen und Steckdosen hinsetzen, Klemmen verbinden und dann ausprobieren, ob die Lampe so leuchtet, wie sie soll.</p>
      <p className="row-actions"><button type="button" className="btn primary" data-sch-new onClick={() => setSelId(newSchematic().id)}><Plus size={16} /> Leeres Blatt</button>
        <select aria-label="Fertige Schaltung als Vorlage" data-sch-template value="" onChange={(e) => fromTemplate(e.target.value)}><option value="">… oder Vorlage wählen</option>{SWITCH_CIRCUITS.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></p>
    </Card>
  );
  const c = toCircuit(s), sim = simulate(c, state), hints = schematicHints(s);
  const pt = (e: React.PointerEvent) => { const r = svg.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * VIEW.w, y: ((e.clientY - r.top) / r.height) * VIEW.h }; };
  const clickTerm = (t: string) => {
    setMsg(''); setWireSel(null);
    if (!pick) { setPick(t); return; }
    const r = connect(s, pick, t); setPick(null);
    if ('error' in r) setMsg(r.error); else set(r);
  };
  const overlay = mode === 'bauen' ? <g data-sch-overlay>
    {RAILS.map((r) => <rect key={r} x={RAIL.x1} y={RAIL[r] - 6} width={RAIL.x2 - RAIL.x1} height={12} fill={pick === r ? 'rgba(245,196,0,.35)' : 'transparent'} style={{ cursor: 'pointer' }} data-sch-rail={r} onClick={() => clickTerm(r)} />)}
    {s.wires.map((w, i) => { const p = c.wires.find((x) => x.from === w.from && x.to === w.to)?.pts; return p && <polyline key={i} points={p.map((q) => q.join(',')).join(' ')} fill="none" stroke={wireSel === i ? '#f5c400' : 'transparent'} strokeWidth={10} style={{ cursor: 'pointer' }} data-sch-wire={i} onClick={() => { setWireSel(i); setPick(null); }} />; })}
    {s.devices.map((d) => {
      const box = d.kind === 'lampe' ? { x: d.x - 18, y: d.y - 18, w: 36, h: 36 } : { x: d.x, y: d.y, w: BOX.w, h: BOX.h };
      return <g key={d.id}>
        <rect x={box.x + 8} y={box.y + 8} width={box.w - 16} height={box.h - 16} fill="transparent" style={{ cursor: 'move' }} data-sch-drag={d.id}
          onPointerDown={(e) => { const p = pt(e); drag.current = { id: d.id, dx: p.x - d.x, dy: p.y - d.y }; (e.target as Element).setPointerCapture?.(e.pointerId); }}
          onPointerMove={(e) => { if (drag.current?.id !== d.id) return; const p = pt(e); set(moveDevice(s, d.id, p.x - drag.current.dx, p.y - drag.current.dy)); }}
          onPointerUp={() => { drag.current = null; }} />
        {terminals(d).map((t) => <circle key={t.id} cx={t.x} cy={t.y} r={7} fill={pick === t.id ? '#f5c400' : 'rgba(31,111,208,.15)'} stroke="#1f6fd0" style={{ cursor: 'crosshair' }} data-sch-term={t.id} onClick={() => clickTerm(t.id)} />)}
      </g>;
    })}
  </g> : null;
  const w = wireSel !== null ? s.wires[wireSel] : null;
  return (
    <>
      <Card title="Eigene Schaltung" actions={<span className="row-actions no-print">
        {list.length > 1 && <select aria-label="Schaltung wählen" value={s.id} onChange={(e) => { setSelId(e.target.value); setState({}); setPick(null); }}>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
        <button type="button" className="btn small" onClick={() => { setSelId(newSchematic().id); setState({}); }}><Plus size={15} /> Neu</button>
        <select aria-label="Vorlage übernehmen" value="" onChange={(e) => fromTemplate(e.target.value)}><option value="">Vorlage …</option>{SWITCH_CIRCUITS.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
        <button type="button" className="btn icon small ghost" aria-label="Kopie" onClick={() => { const n = { ...s, id: uid('sp'), name: `${s.name} (Kopie)` }; saveSchematic(n); setSelId(n.id); }}><Copy size={15} /></button>
        <button type="button" className="btn icon small ghost" aria-label="Schaltung löschen" onClick={() => { if (confirm(`„${s.name}“ löschen?`)) { removeSchematic(s.id); setSelId(''); } }}><Trash2 size={15} /></button>
      </span>}>
        <div data-sch-editor={s.id}>
          <Field label="Name"><input type="text" value={s.name} maxLength={60} onChange={(e) => set({ ...s, name: e.target.value })} /></Field>
          <div className="choice-row no-print" role="group" aria-label="Modus">
            <button type="button" className={`choice-btn ${mode === 'bauen' ? 'on' : ''}`} aria-pressed={mode === 'bauen'} data-sch-mode="bauen" onClick={() => setMode('bauen')}>Bauen</button>
            <button type="button" className={`choice-btn ${mode === 'probieren' ? 'on' : ''}`} aria-pressed={mode === 'probieren'} data-sch-mode="probieren" onClick={() => { setMode('probieren'); setPick(null); setWireSel(null); }}>Ausprobieren</button>
          </div>
          {mode === 'bauen' && <>
            <div className="variants no-print" data-sch-palette>{PALETTE.map((p) => <button key={p.kind} type="button" className="btn small" data-sch-add={p.kind} onClick={() => set(addDevice(s, p.kind))}>{p.label}</button>)}</div>
            <p className="small muted no-print">Verbinden: erst eine Klemme (blauer Kreis) oder eine Schiene antippen, dann die zweite. Geräte in der Mitte anfassen und verschieben. Einen Draht antippen, um ihn zu ändern oder zu löschen.</p>
          </>}
          {mode === 'probieren' && <p className="small muted no-print">Schalter antippen – die Lampen zeigen, ob Strom fließt. Dicke gelbe Linien führen Spannung.</p>}
          <Diagram c={c} state={state} svgRef={svg} overlay={overlay} onTap={(id, r) => { if (mode === 'probieren') setState((st) => operate(c, st, id, r)); }} />
          {pick && <p className="small" data-sch-pick>Erste Klemme: <strong>{pick}</strong> – jetzt die zweite antippen. <button type="button" className="btn small ghost" onClick={() => setPick(null)}>Abbrechen</button></p>}
          {msg && <Notice kind="error" onClose={() => setMsg('')}><span data-sch-msg>{msg}</span></Notice>}
          {w && mode === 'bauen' && <div className="row-actions no-print" data-sch-wire-panel>
            <span className="small">Draht {w.from} → {w.to}</span>
            <select aria-label="Art des Drahts" value={w.role} onChange={(e) => set({ ...s, wires: s.wires.map((x, k) => (k === wireSel ? { ...x, role: e.target.value as WireRole } : x)) })}>{(Object.keys(ROLE) as WireRole[]).map((r) => <option key={r} value={r}>{ROLE[r].label}</option>)}</select>
            <button type="button" className="btn small" data-sch-wire-del onClick={() => { set(removeWire(s, wireSel!)); setWireSel(null); }}><Trash2 size={14} /> Draht löschen</button>
          </div>}
          {mode === 'bauen' && s.devices.length > 0 && <details className="advanced no-print"><summary>Gerät entfernen</summary><div className="variants">{s.devices.map((d) => <button key={d.id} type="button" className="btn small" data-sch-del={d.id} onClick={() => { set(removeDevice(s, d.id)); setState({}); }}><Trash2 size={13} /> {d.id}</button>)}</div></details>}
          {sim.short && <Notice kind="error"><span data-sch-short>Kurzschluss: L ist direkt mit N oder PE verbunden. In echt löst die Sicherung aus – Verdrahtung prüfen.</span></Notice>}
          {hints.length > 0 && <ul className="small" data-sch-hints>{hints.map((h) => <li key={h}>{h}</li>)}</ul>}
          <p className="small muted">Die Zeichnung zeigt nur, wie die Schaltung funktioniert. Sie prüft keine echte Anlage. Klemmennamen und Farben echter Geräte stehen auf dem Gerät; jeden Draht vor dem Anklemmen messen. Arbeiten an der festen Installation gehören in die Hand einer Elektrofachkraft.</p>
        </div>
      </Card>
    </>
  );
}
