/**
 * Eigene Lichtschaltungen bauen: Geräte und Drähte als Daten. Die Drahtführung im Bild wird aus den Klemmen berechnet,
 * die Durchgangsrechnung ist dieselbe wie bei den fertigen Schaltungen (calc/switchWiring) – Veranschaulichung, keine Prüfung.
 */
import { RAIL, terminals, type DeviceKind, type SwCircuit, type SwDevice, type SwWire, type WireRole } from './switchWiring';

export interface SchWire { from: string; to: string; role: WireRole }
export interface Schematic { id: string; name: string; devices: SwDevice[]; wires: SchWire[] }

export const PALETTE: { kind: DeviceKind; label: string }[] = [
  { kind: 'aus', label: 'Ausschalter' }, { kind: 'serie', label: 'Serienschalter' }, { kind: 'wechsel', label: 'Wechselschalter' }, { kind: 'kreuz', label: 'Kreuzschalter' },
  { kind: 'taster', label: 'Taster' }, { kind: 'relais', label: 'Stromstoßschalter' }, { kind: 'melder', label: 'Bewegungsmelder' }, { kind: 'kontroll', label: 'Kontrollschalter' },
  { kind: 'dimmer', label: 'Dimmer' }, { kind: 'steckdose', label: 'Steckdose' }, { kind: 'lampe', label: 'Lampe' },
];
const PREFIX: Record<DeviceKind, string> = { aus: 'S', serie: 'S', wechsel: 'S', kreuz: 'S', taster: 'T', relais: 'K', melder: 'B', kontroll: 'S', dimmer: 'S', steckdose: 'X', lampe: 'E' };
export const RAILS = ['L', 'N', 'PE'] as const;
const isRail = (t: string): t is (typeof RAILS)[number] => (RAILS as readonly string[]).includes(t);

/** Nächste freie Kennung (S1, S2 …, E1 …). */
export function nextId(devs: SwDevice[], kind: DeviceKind): string {
  const p = PREFIX[kind];
  let n = 1; while (devs.some((d) => d.id === `${p}${n}`)) n++;
  return `${p}${n}`;
}
/** Gerät hinzufügen: auf das Raster zwischen den Schienen, neben die vorhandenen Geräte. */
export function addDevice(s: Schematic, kind: DeviceKind): Schematic {
  const id = nextId(s.devices, kind), k = s.devices.length;
  const x = 60 + (k % 6) * 105, y = kind === 'lampe' ? 230 : 130 + Math.floor(k / 6) * 110;
  const label = PALETTE.find((p) => p.kind === kind)!.label;
  return { ...s, devices: [...s.devices, { id, kind, label: `${label} ${id}`, x: kind === 'lampe' ? x + 30 : x, y: Math.min(y, 300) }] };
}
export function moveDevice(s: Schematic, id: string, x: number, y: number): Schematic {
  const snap = (v: number) => Math.round(v / 10) * 10;
  return { ...s, devices: s.devices.map((d) => (d.id === id ? { ...d, x: Math.max(20, Math.min(640, snap(x))), y: Math.max(90, Math.min(330, snap(y))) } : d)) };
}
export function removeDevice(s: Schematic, id: string): Schematic {
  const mine = (t: string) => t.startsWith(`${id}.`);
  return { ...s, devices: s.devices.filter((d) => d.id !== id), wires: s.wires.filter((w) => !mine(w.from) && !mine(w.to)) };
}
/** Draht zwischen zwei Klemmen (oder Klemme und Schiene). Doppelte und Draht auf sich selbst werden abgelehnt. */
export function connect(s: Schematic, a: string, b: string, role?: WireRole): Schematic | { error: string } {
  if (a === b) return { error: 'Ein Draht braucht zwei verschiedene Klemmen.' };
  if (isRail(a) && isRail(b)) return { error: 'Zwei Schienen direkt verbinden ist ein Kurzschluss – das baut der Editor nicht.' };
  const [from, to] = isRail(a) ? [b, a] : [a, b];
  if (s.wires.some((w) => (w.from === from && w.to === to) || (w.from === to && w.to === from))) return { error: 'Diese beiden Klemmen sind schon verbunden.' };
  const r: WireRole = role ?? (isRail(to) ? to : 'geschaltet');
  return { ...s, wires: [...s.wires, { from, to, role: r }] };
}
export const removeWire = (s: Schematic, i: number): Schematic => ({ ...s, wires: s.wires.filter((_, k) => k !== i) });

/** Zeichenpunkt einer Klemme oder Schiene. */
export function pointOf(devs: SwDevice[], t: string, near: number): [number, number] | null {
  if (isRail(t)) return [near, RAIL[t]];
  const d = devs.find((x) => t.startsWith(`${x.id}.`));
  const term = d && terminals(d).find((x) => x.id === t);
  return term ? [term.x, term.y] : null;
}
/** Rechtwinklige Drahtführung: erst waagerecht bis zur Mitte, dann senkrecht, dann waagerecht. Zur Schiene: senkrecht. */
export function route(devs: SwDevice[], w: SchWire): [number, number][] {
  const a = pointOf(devs, w.from, 0);
  if (!a) return [];
  if (isRail(w.to)) return [a, [a[0], RAIL[w.to]]];
  const b = pointOf(devs, w.to, a[0]);
  if (!b) return [];
  const mx = Math.round((a[0] + b[0]) / 2);
  return a[1] === b[1] ? [a, b] : [a, [mx, a[1]], [mx, b[1]], b];
}
/** Für Bild und Durchgangsrechnung als normale Schaltung. Drähte mit verschwundener Klemme fallen weg. */
export function toCircuit(s: Schematic): SwCircuit {
  const wires: SwWire[] = s.wires.map((w) => ({ ...w, pts: route(s.devices, w) })).filter((w) => w.pts.length >= 2);
  return { id: s.id, title: s.name, ask: '', what: '', devices: s.devices, wires, needs: [], traps: [] };
}
/** Fertige Schaltung als Vorlage übernehmen (Geräte und Drähte, ohne Zwischenpunkte). */
export function fromCircuit(c: SwCircuit, id: string): Schematic {
  return { id, name: `${c.title} (eigene Kopie)`, devices: c.devices.map((d) => ({ ...d })), wires: c.wires.map((w) => ({ from: w.from, to: w.to, role: w.role })) };
}
/** Hinweise zum Aufbau – ohne Urteil über eine echte Anlage. */
export function schematicHints(s: Schematic): string[] {
  const out: string[] = [], c = toCircuit(s);
  const lamps = s.devices.filter((d) => d.kind === 'lampe');
  for (const l of lamps) {
    if (!s.wires.some((w) => w.from === `${l.id}.PE` && w.to === 'PE')) out.push(`${l.id}: Schutzleiter PE fehlt.`);
    if (!s.wires.some((w) => (w.from === `${l.id}.N` || w.to === `${l.id}.N`))) out.push(`${l.id}: Neutralleiter N fehlt.`);
  }
  if (s.wires.some((w) => w.role === 'PE' && w.to !== 'PE' && w.from !== 'PE')) out.push('Ein grün-gelber Schutzleiter wird für etwas anderes benutzt – PE darf nur Schutzleiter sein.');
  if (s.wires.some((w) => w.to === 'N' && /^(S|T|B|K)\d+\.(1|2|3|4)$/.test(w.from))) out.push('Ein Schalterabgang liegt auf dem Neutralleiter – geschaltet wird immer der Außenleiter L.');
  if (!s.devices.some((d) => d.kind !== 'lampe' && d.kind !== 'steckdose') && lamps.length) out.push('Noch kein Schalter – die Lampe hätte Dauerlicht.');
  if (c.wires.length !== s.wires.length) out.push('Ein Draht führt zu einer Klemme, die es nicht mehr gibt.');
  return out;
}
