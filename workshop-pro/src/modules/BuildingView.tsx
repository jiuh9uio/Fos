import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ClipboardList, DoorOpen, Footprints, Map as MapIcon, Pencil, Printer, Wrench } from 'lucide-react';
import { floorSummary, roomLevel, roomSummaries, type FloorSummary, type RoomSummary } from '../calc/building';
import { centroid, roomArea, sketchBounds } from '../calc/sketch';
import { todayStr } from '../calc/recurrence';
import { fmt } from '../core/num';
import { useAssetDb } from '../store/assets';
import { roomsViewStore, useFloors, useRoomsView, type Floor } from '../store/floors';
import { dueToday, usePlan } from '../store/plan';
import { ROOM_STATUS, useRooms, type HotelRoom } from '../store/rooms';
import { useSketches } from '../store/sketches';

const LEVEL_TEXT = { gut: 'alles in Ordnung', achtung: 'etwas zu tun', schlecht: 'Mangel oder Störung', leer: 'noch keine Räume' } as const;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function Chip({ icon, n, one, many, tone }: { icon: React.ReactNode; n: number; one: string; many: string; tone?: 'bad' | 'warn' }) {
  if (!n) return null;
  return <span className={`bv-chip ${tone ?? ''}`}>{icon}{n} {n === 1 ? one : many}</span>;
}

/** Schematischer Grundriss einer Etage, Räume nach Zustand eingefärbt; Antippen öffnet die Raumakte. */
export function FloorMap({ floor, rooms, sums }: { floor: Floor; rooms: HotelRoom[]; sums: Map<string, RoomSummary> }) {
  const navigate = useNavigate();
  const sk = useSketches()[floor.id]?.rooms ?? [];
  const b = sketchBounds(sk);
  if (!b || !sk.length) return null;
  const pad = Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.04 + 200, w = b.x1 - b.x0 + 2 * pad, h = b.y1 - b.y0 + 2 * pad, font = Math.max(w, h * 1.4) * 0.022;
  return (
    <svg className="bv-map" viewBox={`${b.x0 - pad} ${b.y0 - pad} ${w} ${h}`} role="img" aria-label={`Grundriss ${floor.name}`} data-floor-map={floor.id}>
      {sk.map((s) => {
        const room = rooms.find((r) => r.id === s.roomId), sum = room ? sums.get(room.id) : undefined, c = centroid(s.pts);
        const level = room ? roomLevel(room, sum) : 'frei';
        const info = sum ? [sum.devices ? `${sum.devices} ${sum.devices === 1 ? 'Gerät' : 'Geräte'}` : '', sum.openTasks + sum.issues ? `${sum.openTasks + sum.issues} offen` : ''].filter(Boolean).join(' · ') : '';
        const open = () => { if (room) navigate(`/raeume?id=${room.id}`); };
        return (
          <g key={s.id} className={`bv-room ${level}${room ? ' link' : ''}`} data-map-room={room?.id ?? ''} role={room ? 'link' : undefined} tabIndex={room ? 0 : undefined} aria-label={room ? `${room.name}: ${ROOM_STATUS[room.status]}` : undefined} onClick={open} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}>
            <polygon points={s.pts.map((p) => `${p.x},${p.y}`).join(' ')} />
            <text x={c.x} y={c.y - font * 0.25} fontSize={font} textAnchor="middle" className="bv-name">{room?.name ?? s.name}</text>
            <text x={c.x} y={c.y + font * 0.95} fontSize={font * 0.72} textAnchor="middle" className="bv-sub">{fmt(roomArea(s.pts) / 1e6, 1)} m²{info ? ` · ${info}` : ''}</text>
          </g>
        );
      })}
    </svg>
  );
}

function FloorPanel({ floor, rooms, sums, sum }: { floor: Floor; rooms: HotelRoom[]; sums: Map<string, RoomSummary>; sum: FloorSummary }) {
  const mine = rooms.filter((r) => same(r.area, floor.name));
  const sk = useSketches()[floor.id]?.rooms ?? [];
  const drawn = new Set(sk.map((s) => s.roomId).filter(Boolean));
  const rest = mine.filter((r) => !drawn.has(r.id));
  return (
    <section className="bv-panel" data-floor-panel={floor.id}>
      <header className="bv-panel-head">
        <div><h3>{floor.name}</h3><span className="muted small">{floor.use || 'ohne Nutzungsangabe'} · {sum.rooms} {sum.rooms === 1 ? 'Raum' : 'Räume'}{sum.devices ? ` · ${sum.devices} ${sum.devices === 1 ? 'Gerät' : 'Geräte'}` : ''}</span></div>
        <span className="row-actions no-print">
          <Link className="btn small" to={`/grundriss?etage=${floor.id}`}><Pencil size={14} /> {sk.length ? 'Grundriss bearbeiten' : 'Grundriss zeichnen'}</Link>
          {mine.length > 0 && <Link className="btn small" to="/rundgang"><Footprints size={14} /> Rundgang</Link>}
          <button type="button" className="btn small" onClick={() => window.print()}><Printer size={14} /> Drucken</button>
        </span>
      </header>
      {sk.length > 0 && <>
        <FloorMap floor={floor} rooms={rooms} sums={sums} />
        <p className="bv-legend small muted"><span className="dot gut" /> in Ordnung <span className="dot achtung" /> etwas zu tun <span className="dot schlecht" /> Mangel / Störung <span className="dot frei" /> noch keiner Raumakte zugeordnet · Raum antippen öffnet die Raumakte</p>
      </>}
      {sk.length === 0 && mine.length > 0 && <p className="muted small">Für diese Etage gibt es noch keinen Grundriss – die Räume stehen unten als Karten.</p>}
      {rest.length > 0 && (
        <>
          {sk.length > 0 && <p className="small muted">Noch nicht eingezeichnet:</p>}
          <div className="tiles room-tiles">
            {rest.map((r) => { const s = sums.get(r.id), n = (s?.openTasks ?? 0) + (s?.issues ?? 0); return (
              <Link key={r.id} to={`/raeume?id=${r.id}`} className={`tile room-${r.status}`} data-room-tile={r.name}>
                <strong>{r.name}</strong><span className="muted small">{r.kind}</span>
                <span><span className={`badge ${r.status === 'ok' ? 'good' : r.status === 'arbeit' ? 'warn' : 'bad'}`}>{ROOM_STATUS[r.status]}</span>{n > 0 && <span className="badge">{n} offen</span>}</span>
              </Link>); })}
          </div>
        </>
      )}
      {mine.length === 0 && <p className="muted">Noch keine Räume auf dieser Etage – unten bei „Raum anlegen“ diese Etage wählen.</p>}
    </section>
  );
}

/** Gebäudeansicht: Geschosse übereinander mit Kennzahlen; gewähltes Geschoss mit Grundriss und Räumen. */
export default function BuildingView() {
  const floors = useFloors(), rooms = useRooms(), { assets } = useAssetDb(), plan = usePlan(), pref = useRoomsView();
  const today = todayStr();
  const sums = useMemo(() => roomSummaries(rooms, assets, dueToday(plan, today).map((d) => ({ roomId: d.task.roomId })), today), [rooms, assets, plan, today]);
  const top = [...floors].reverse(); // Liste ist unten → oben; gezeigt wird das Haus von oben nach unten
  const sel = floors.find((f) => f.id === pref.floorId) ?? floors.find((f) => rooms.some((r) => same(r.area, f.name))) ?? floors[0];
  if (!floors.length) return <p className="muted">Noch keine Etagen angelegt – unten unter „Etagen des Hauses“.</p>;
  return (
    <div className="bv" data-building>
      <div className="bv-house" role="list" aria-label="Geschosse des Gebäudes">
        <div className="bv-roof" aria-hidden />
        {top.map((f) => {
          const s = floorSummary(f.name, rooms, sums), on = sel?.id === f.id;
          return (
            <button key={f.id} type="button" role="listitem" className={`bv-floor ${s.level}${on ? ' on' : ''}`} aria-pressed={on} data-building-floor={f.id} title={LEVEL_TEXT[s.level]} onClick={() => roomsViewStore.set((v) => ({ ...v, floorId: f.id }))}>
              <span className="bv-lamp" aria-hidden />
              <span className="bv-title"><strong>{f.name}</strong><span className="muted small">{f.use}</span></span>
              <span className="bv-chips">
                <span className="bv-chip"><DoorOpen size={14} />{s.rooms} {s.rooms === 1 ? 'Raum' : 'Räume'}</span>
                <Chip icon={<ClipboardList size={14} />} n={s.openTasks} one="Aufgabe" many="Aufgaben" tone={s.urgent ? 'bad' : 'warn'} />
                <Chip icon={<AlertTriangle size={14} />} n={s.issues} one="Störung" many="Störungen" tone="bad" />
                <Chip icon={<Wrench size={14} />} n={s.maintenance + s.planDue} one="Wartung/Prüfung fällig" many="Wartungen/Prüfungen fällig" tone="warn" />
                {s.status.gesperrt > 0 && <span className="bv-chip bad">{s.status.gesperrt} gesperrt</span>}
              </span>
              <MapIcon size={16} className="bv-go" aria-hidden />
            </button>
          );
        })}
        <div className="bv-ground" aria-hidden />
      </div>
      {sel && <FloorPanel floor={sel} rooms={rooms} sums={sums} sum={floorSummary(sel.name, rooms, sums)} />}
    </div>
  );
}
