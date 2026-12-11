import { useState, type ReactNode, type Ref } from 'react';
import { BOX, contacts, operate, RAIL, ROLE, simulate, SWITCH_CIRCUITS, terminals, VIEW, type SwCircuit, type SwDevice, type SwState, type WireRole } from '../calc/switchWiring';
import { Card, Notice } from '../ui/components';
import { fromCircuit } from '../calc/schematic';
import { uid } from '../core/num';
import { saveSchematic } from '../store/schematics';

const HOW: Record<SwDevice['kind'], string> = { aus: 'Antippen: ein / aus', serie: 'Jede Wippe einzeln antippen', wechsel: 'Antippen: umschalten', kreuz: 'Antippen: umschalten', taster: 'Antippen: drücken', relais: 'schaltet bei jedem Tasterdruck um', lampe: '', melder: 'Antippen: Bewegung erkannt / Zeit abgelaufen', steckdose: 'Die Steckdose hat immer Spannung', kontroll: 'Antippen: ein / aus – die kleine Lampe im Schalter zeigt „an“', dimmer: 'Antippen: ein / aus (Helligkeit stellt das Gerät)' };

function Device({ d, pos, onTap, pilot }: { d: SwDevice; pos: number; onTap: (rocker?: 1 | 2) => void; pilot?: boolean }) {
  const ts = terminals(d), at = (id: string) => ts.find((t) => t.id === id)!;
  if (d.kind === 'lampe') return null;
  const tappable = d.kind !== 'relais' && d.kind !== 'steckdose';
  const lines = contacts(d, pos).map(([a, b]) => ({ a: at(a), b: at(b) }));
  return (
    <g data-sw-device={d.id} data-sw-pos={pos}>
      <rect x={d.x} y={d.y} width={BOX.w} height={BOX.h} rx={8} className={`sw-box ${tappable && d.kind !== 'serie' ? 'tap' : ''}`} onClick={tappable && d.kind !== 'serie' ? () => onTap() : undefined} />
      {d.kind === 'serie' && [1, 2].map((r) => <rect key={r} x={d.x + 4} y={d.y + (r === 1 ? 4 : 32)} width={BOX.w - 8} height={24} rx={5} className="sw-box tap rocker" data-sw-rocker={r} onClick={() => onTap(r as 1 | 2)} />)}
      {d.kind === 'relais' && <><rect x={d.x + 8} y={d.y + 36} width={20} height={16} className="sw-coil" /><line x1={d.x} y1={d.y + 45} x2={d.x + 8} y2={d.y + 45} className="sw-in" /><line x1={d.x + 28} y1={d.y + 45} x2={d.x + BOX.w} y2={d.y + 45} className="sw-in" /></>}
      {d.kind === 'kontroll' && <circle cx={d.x + BOX.w / 2} cy={d.y + BOX.h - 10} r={6} className={`sw-pilot ${pilot ? 'on' : ''}`} data-sw-pilot={pilot ? '1' : '0'} pointerEvents="none" />}
      {d.kind === 'dimmer' && <circle cx={d.x + BOX.w / 2} cy={d.y + 14} r={8} className="sw-knob" pointerEvents="none" />}
      {lines.map((l, i) => <line key={i} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} className="sw-contact" />)}
      {ts.map((t) => <g key={t.id}><circle cx={t.x} cy={t.y} r={4} className="sw-term" /><text x={t.x + (t.x <= d.x ? 7 : t.x >= d.x + BOX.w ? -7 : 8)} y={t.y + (t.y <= d.y ? 13 : 4)} textAnchor={t.x >= d.x + BOX.w ? 'end' : 'start'} className="sw-tname">{t.name}</text></g>)}
      {d.kind === 'steckdose'
        ? <text x={d.x + BOX.w + 10} y={d.y + BOX.h - 4} textAnchor="start" className="sw-label">{d.label}</text>
        : <text x={d.x + BOX.w / 2} y={d.y + BOX.h + 15} textAnchor="middle" className="sw-label">{d.label}</text>}
    </g>
  );
}

export function Diagram({ c, state, onTap, overlay, svgRef }: { c: SwCircuit; state: SwState; onTap: (id: string, rocker?: 1 | 2) => void; overlay?: ReactNode; svgRef?: Ref<SVGSVGElement> }) {
  const sim = simulate(c, state);
  const hot = (role: WireRole, a: string, b: string) => role !== 'N' && role !== 'PE' && (sim.live.has(a) || sim.live.has(b));
  return (
    <svg ref={svgRef} viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="sw-svg" role="img" aria-label={`Schaltbild ${c.title}`} data-sw-svg={c.id}>
      {(['L', 'N', 'PE'] as const).map((r) => <g key={r}><line x1={RAIL.x1} y1={RAIL[r]} x2={RAIL.x2} y2={RAIL[r]} stroke={ROLE[r].color} strokeWidth={3} strokeDasharray={r === 'PE' ? '10 5' : undefined} /><text x={RAIL.x2 + 6} y={RAIL[r] + 5} className="sw-rail">{r}</text></g>)}
      {c.wires.map((w, i) => (
        <g key={i} data-sw-wire={w.role} data-sw-hot={hot(w.role, w.from, w.to) ? '1' : '0'}>
          {hot(w.role, w.from, w.to) && <polyline points={w.pts.map((p) => p.join(',')).join(' ')} className="sw-glow" />}
          <polyline points={w.pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={ROLE[w.role].color} strokeWidth={2.5} strokeDasharray={w.role === 'PE' ? '8 4' : undefined} />
          {(w.dot || w.from === 'L' || w.to === 'N' || w.to === 'PE' || w.from === 'N') && <circle cx={w.from === 'L' || w.dot ? w.pts[0][0] : w.pts[w.pts.length - 1][0]} cy={w.from === 'L' || w.dot ? w.pts[0][1] : w.pts[w.pts.length - 1][1]} r={4} fill={ROLE[w.role].color} />}
          {w.to.endsWith('.A1') && w.pts.length === 3 && <circle cx={w.pts[2][0]} cy={w.pts[2][1]} r={4} fill={ROLE[w.role].color} />}
        </g>
      ))}
      {c.devices.map((d) => d.kind === 'lampe' ? (
        <g key={d.id} data-sw-lamp={d.id} data-sw-on={sim.lamps[d.id] ? '1' : '0'}>
          <circle cx={d.x} cy={d.y} r={18} className={`sw-lamp ${sim.lamps[d.id] ? 'on' : ''}`} />
          <line x1={d.x - 12} y1={d.y - 12} x2={d.x + 12} y2={d.y + 12} className="sw-x" /><line x1={d.x - 12} y1={d.y + 12} x2={d.x + 12} y2={d.y - 12} className="sw-x" />
          <text x={d.x} y={d.y - 26} textAnchor="middle" className="sw-label">{d.label}{sim.lamps[d.id] ? ' – an' : ' – aus'}</text>
        </g>
      ) : <Device key={d.id} d={d} pos={state[d.id] ?? 0} pilot={sim.pilots[d.id]} onTap={(r) => onTap(d.id, r)} />)}
      {overlay}
    </svg>
  );
}

/** Lichtschalter anschließen: die Grundschaltungen als Schaltbild zum Ausprobieren. */
export function ElektroSwitches() {
  const [id, setId] = useState<string | null>(null);
  const [state, setState] = useState<SwState>({});
  const c = SWITCH_CIRCUITS.find((x) => x.id === id);
  const roles = c ? [...new Set(c.wires.map((w) => w.role))] : [];
  return (
    <>
      <Card title="Lichtschalter anschließen: Was soll geschaltet werden?">
        <div className="sw-pick" data-sw-pick>
          {SWITCH_CIRCUITS.map((x) => <button key={x.id} type="button" className={`sw-choice ${id === x.id ? 'on' : ''}`} data-sw-choice={x.id} onClick={() => { setId(x.id); setState(x.start ?? {}); }}><strong>{x.ask}</strong><span>{x.title}</span></button>)}
        </div>
      </Card>
      {c && (
        <Card title={c.title}>
          <div data-sw-card={c.id}>
            <p>{c.what}</p>
            <p className="small muted no-print">Tippe die Schalter im Bild an und sieh, wann die Lampe leuchtet. Dicke gelbe Linien führen gerade Spannung.</p>
            <Diagram c={c} state={state} onTap={(d, r) => setState((s) => operate(c, s, d, r))} />
            <p className="small muted no-print">{[...new Set(c.devices.map((d) => HOW[d.kind]).filter(Boolean))].join(' · ')}</p>
            <h4>Welche Farbe ist was?</h4>
            <ul className="sw-legend" data-sw-legend>{roles.map((r) => <li key={r}><span className="sw-swatch" style={{ background: ROLE[r].color }} /> <strong>{ROLE[r].label}</strong> – {ROLE[r].note}</li>)}</ul>
            <h4>Welche Drähte müssen wohin?</h4>
            <ol data-sw-needs>{c.needs.map((n) => <li key={n}>{n}</li>)}</ol>
            <h4>Häufige Fehler</h4>
            <ul data-sw-traps>{c.traps.map((n) => <li key={n}>{n}</li>)}</ul>
            <Notice kind="warn">
              <strong>Vor dem Öffnen:</strong> Freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit mit einem zweipoligen Spannungsprüfer feststellen.
              Aderfarben sind in bestehenden Anlagen kein Beweis – jeden Draht messen, bevor er angeklemmt wird. Auf dem Schalter gilt der Aufdruck des Herstellers; die Klemmennamen im Bild (L, 1, 2 …) sind nur zur Erklärung.
              Arbeiten an der festen Elektroinstallation gehören in die Hand einer Elektrofachkraft; danach ist die Anlage zu prüfen.
            </Notice>
            <p className="row-actions no-print"><button type="button" className="btn small" data-sw-copy onClick={() => { const n = fromCircuit(c, uid('sp')); saveSchematic(n); window.location.hash = '#/elektro?reiter=schaltplan'; }}>Als eigene Schaltung bearbeiten</button></p>
            <p className="small muted">Das Bild zeigt nur, wie die Schaltung funktioniert. Es prüft keine echte Anlage und ersetzt keine Messung.</p>
          </div>
        </Card>
      )}
    </>
  );
}
