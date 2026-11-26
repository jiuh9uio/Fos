import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, FolderPlus, Footprints, Plus, Trash2 } from 'lucide-react';
import { listTotal } from '../calc/shopping';
import { removePhotosOf } from '../store/files';
import { addRoom, addRoomRange, addRoomTask, openTasks, removeRoom, removeRoomTask, ROOM_KINDS, ROOM_STATUS, toggleRoomTask, updateRoom, useRooms, openDefects, type HotelRoom, type Priority, type RoomStatus } from '../store/rooms';
import { useShopping } from '../store/shopping';
import { Card, Notice, NumField, PageHeader, SelectField, Stat } from '../ui/components';
import { Photos } from '../ui/Photos';
import { guideForDefect } from '../data/defects';
import { createProject, updateProject } from '../store/projects';
import { uid } from '../core/num';
import { reward } from '../ui/reward';

export const ROOMS_MODULE = 'raeume';
const money = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const STATUS_BADGE: Record<RoomStatus, string> = { ok: 'good', mangel: 'bad', arbeit: 'warn', gesperrt: 'bad' };
const PLAN_LINKS = [{ to: '/boden', label: 'Boden planen' }, { to: '/trockenbau', label: 'Trockenbau' }, { to: '/moebelbau', label: 'Möbel / Einbauten' }, { to: '/anleitungen', label: 'Arbeitsanleitungen' }, { to: '/diagnose', label: 'Störung eingrenzen' }];

function RoomDetail({ room }: { room: HotelRoom }) {
  const navigate = useNavigate();
  const lists = useShopping().filter((l) => l.roomId === room.id);
  const [task, setTask] = useState('');
  const [prio, setPrio] = useState<Priority>('normal');
  const totals = lists.map((l) => listTotal(l.items));
  const sum = totals.reduce((a, t) => a + t.total, 0), missing = totals.reduce((a, t) => a + t.missing, 0);
  const open = openTasks(room);
  return (
    <>
      <p className="no-print"><Link className="btn small" to="/raeume"><ArrowLeft size={14} /> Alle Räume</Link></p>
      <Card title={room.name} actions={<span className={`badge ${STATUS_BADGE[room.status]}`}>{ROOM_STATUS[room.status]}</span>}>
        <div className="form-grid">
          <label className="field"><span className="field-label">Bezeichnung</span><input type="text" value={room.name} onChange={(e) => updateRoom(room.id, { name: e.target.value })} /></label>
          <label className="field"><span className="field-label">Etage / Bereich</span><input type="text" value={room.area} placeholder="z. B. 1. OG" onChange={(e) => updateRoom(room.id, { area: e.target.value })} /></label>
          <SelectField label="Art" value={room.kind} onChange={(v) => updateRoom(room.id, { kind: v })} options={[...new Set([...ROOM_KINDS, room.kind])].map((k) => ({ value: k, label: k }))} />
          <SelectField<RoomStatus> label="Zustand" value={room.status} onChange={(v) => updateRoom(room.id, { status: v })} options={(Object.keys(ROOM_STATUS) as RoomStatus[]).map((k) => ({ value: k, label: ROOM_STATUS[k] }))} />
        </div>
        <label className="field"><span className="field-label">Notiz</span><textarea rows={2} value={room.note} placeholder="Ausstattung, Besonderheiten, letzte Renovierung …" onChange={(e) => updateRoom(room.id, { note: e.target.value })} /></label>
      </Card>

      <Card title={`Aufgaben und Mängel (${open.length} offen)`}>
        <div className="choice-row no-print" role="group" aria-label="Dringlichkeit" style={{ marginBottom: '0.6rem' }}>
          <button type="button" className={`choice-btn ${prio === 'normal' ? 'on' : ''}`} aria-pressed={prio === 'normal'} onClick={() => setPrio('normal')}>Normal</button>
          <button type="button" className={`choice-btn urgent ${prio === 'dringend' ? 'on' : ''}`} aria-pressed={prio === 'dringend'} onClick={() => setPrio('dringend')}>Dringend</button>
        </div>
        <form className="savebar no-print" onSubmit={(e) => { e.preventDefault(); addRoomTask(room.id, task, prio); setTask(''); }}>
          <input type="text" value={task} placeholder="z. B. Silikonfuge Dusche erneuern" aria-label="Neue Aufgabe oder neuer Mangel" onChange={(e) => setTask(e.target.value)} />
          <button className="btn primary" type="submit" disabled={!task.trim()}><Plus size={16} /> Hinzufügen</button>
        </form>
        {room.tasks.length === 0 ? <p className="muted">Nichts offen.</p> : (
          <ul className="shop-list">
            {[...room.tasks].sort((a, b) => Number(a.done) - Number(b.done)).map((t) => (
              <li key={t.id} data-task={t.id} className={t.done ? 'got' : ''} onClick={() => toggleRoomTask(room.id, t.id)}>
                <input type="checkbox" checked={t.done} aria-label={`${t.title} erledigt`} onChange={() => toggleRoomTask(room.id, t.id)} onClick={(e) => e.stopPropagation()} />
                <span className="grow"><strong>{t.title}</strong>{t.priority === 'dringend' && !t.done && <span className="badge bad">dringend</span>}<span className="muted small">{t.done && t.doneAt ? `erledigt am ${new Date(t.doneAt).toLocaleDateString('de-DE')}` : `seit ${new Date(t.createdAt).toLocaleDateString('de-DE')}`}</span></span>
                {!t.done && guideForDefect(t.title) && <Link className="btn small no-print" to={`/anleitungen?id=${guideForDefect(t.title)}`} onClick={(e) => e.stopPropagation()}><BookOpen size={14} /> Anleitung</Link>}
                <button className="btn icon ghost no-print" aria-label={`${t.title} löschen`} onClick={(e) => { e.stopPropagation(); removeRoomTask(room.id, t.id); }}><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="variants no-print"><span className="muted small">Direkt planen:</span>{PLAN_LINKS.map((l) => <Link key={l.to} className="btn small" to={l.to}>{l.label}</Link>)}</div>
      </Card>

      <Card title="Material und Kosten" actions={<Link className="btn small no-print" to="/einkauf">Einkaufszettel öffnen</Link>}>
        {lists.length === 0 ? <p className="muted">Noch keine Einkaufsliste zugeordnet. Eine Liste aus Boden, Trockenbau oder Möbelbau auf den Einkaufszettel legen und dort diesem Raum zuordnen.</p> : (
          <>
            <ul className="plain-list">
              {lists.map((l, i) => <li key={l.id}><span><strong>{l.title}</strong> <span className="muted small">{l.source} · {l.items.length} Positionen</span></span><span>{totals[i].total > 0 ? money(totals[i].total) : '–'}{totals[i].missing > 0 && <span className="muted small"> · {totals[i].missing} ohne Preis</span>}</span></li>)}
            </ul>
            <div className="stats">
              <Stat primary label="Materialkosten" value={money(sum)} sub={missing > 0 ? `${missing} Positionen noch ohne Preis` : 'alle Positionen bepreist'} />
            </div>
          </>
        )}
      </Card>

      <Card title="Fotos"><Photos owner={`raum:${room.id}`} /></Card>

      <p className="no-print"><button className="btn danger" onClick={async () => { if (confirm(`„${room.name}“ mit Aufgaben und Fotos löschen?`)) { await removePhotosOf(`raum:${room.id}`).catch(() => {}); removeRoom(room.id); navigate('/raeume'); } }}><Trash2 size={16} /> Raum löschen</button></p>
    </>
  );
}

export default function RoomsPage() {
  const rooms = useRooms();
  const [params] = useSearchParams();
  const room = rooms.find((r) => r.id === params.get('id'));
  const toDefects = params.get('ansicht') === 'maengel';
  useEffect(() => { if (toDefects) setTimeout(() => document.querySelector('.maengel-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 60); }, [toDefects]);
  const [name, setName] = useState(''), [area, setArea] = useState(''), [kind, setKind] = useState<string>('Gästezimmer');
  const [prefix, setPrefix] = useState('Zimmer'), [from, setFrom] = useState(101), [to, setTo] = useState(110);
  const [filter, setFilter] = useState<'alle' | RoomStatus>('alle'), [areaFilter, setAreaFilter] = useState('alle');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const areas = useMemo(() => [...new Set(rooms.map((r) => r.area).filter(Boolean))].sort(), [rooms]);
  const defects = openDefects(rooms);
  const navigate = useNavigate();
  const shown = rooms.filter((r) => (filter === 'alle' || r.status === filter) && (areaFilter === 'alle' || r.area === areaFilter));
  const count = (s: RoomStatus) => rooms.filter((r) => r.status === s).length;
  const safe = (fn: () => string) => { try { setMsg({ kind: 'ok', text: fn() }); } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); } };
  return (
    <>
      <PageHeader moduleId={ROOMS_MODULE} title="Räume & Mängel" subtitle="Zimmer und Bereiche des Hotels: Zustand, Mängel, Material, Kosten und Fotos" />
      {room ? <RoomDetail key={room.id} room={room} /> : (
        <>
          {rooms.length > 0 && (
            <Card>
              <div className="stats">
                <Stat primary label="Räume" value={rooms.length} sub={`${count('ok')} in Ordnung`} />
                <Stat label="Mit Mangel" value={count('mangel')} />
                <Stat label="In Arbeit" value={count('arbeit')} />
                <Stat label="Gesperrt" value={count('gesperrt')} />
                <Stat label="Offene Aufgaben" value={rooms.reduce((a, r) => a + openTasks(r).length, 0)} />
              </div>
            </Card>
          )}
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
          {rooms.length > 0 && (
            <Card className="maengel-card" title={`Offene Mängel (${defects.length})`} actions={<Link className="btn primary no-print" to="/rundgang"><Footprints size={16} /> Rundgang</Link>}>
              {defects.length === 0 ? <p className="muted">Alles erledigt.</p> : (
                <ul className="shop-list defect-list">
                  {defects.map(({ room: r, task: t }) => (
                    <li key={t.id} data-defect-row={t.id} className={t.priority === 'dringend' ? 'urgent' : ''}>
                      <input type="checkbox" checked={false} aria-label={`${t.title} in ${r.name} erledigt`} onChange={() => { toggleRoomTask(r.id, t.id); reward('done', 'Erledigt'); }} />
                      <span className="grow"><strong>{t.title}</strong><span className="muted small"><Link to={`/raeume?id=${r.id}`}>{r.name}</Link>{r.area ? ` · ${r.area}` : ''} · seit {new Date(t.createdAt).toLocaleDateString('de-DE')}</span></span>
                      {t.priority === 'dringend' && <span className="badge bad">dringend</span>}
                      {guideForDefect(t.title) && <Link className="btn small no-print" to={`/anleitungen?id=${guideForDefect(t.title)}`}><BookOpen size={14} /> Anleitung</Link>}
                      <button className="btn small no-print" onClick={() => { const p = createProject(`${r.name}: ${t.title}`); updateProject(p.id, { status: 'auftrag', notes: `Aus der Mängelliste – ${r.name}${r.area ? `, ${r.area}` : ''}.`, tasks: [{ id: uid('auf'), title: t.title, status: 'offen', due: '', who: '' }] }); navigate(`/projekte?id=${p.id}`); }}><FolderPlus size={14} /> Als Projekt</button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          {rooms.length > 0 && (
            <Card title="Übersicht">
              <div className="variants no-print">
                <button className={`btn small ${filter === 'alle' ? 'active' : ''}`} onClick={() => setFilter('alle')}>Alle</button>
                {(Object.keys(ROOM_STATUS) as RoomStatus[]).map((k) => <button key={k} className={`btn small ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{ROOM_STATUS[k]} ({count(k)})</button>)}
                {areas.length > 1 && <select value={areaFilter} aria-label="Etage / Bereich filtern" onChange={(e) => setAreaFilter(e.target.value)}><option value="alle">Alle Bereiche</option>{areas.map((a) => <option key={a} value={a}>{a}</option>)}</select>}
              </div>
              {shown.length === 0 ? <p className="muted">Kein Raum mit diesem Filter.</p> : (
                <div className="tiles room-tiles">
                  {shown.map((r) => (
                    <Link key={r.id} to={`/raeume?id=${r.id}`} className={`tile room-${r.status}`} data-room-tile={r.name}>
                      <strong>{r.name}</strong>
                      <span className="muted small">{[r.area, r.kind].filter(Boolean).join(' · ')}</span>
                      <span><span className={`badge ${STATUS_BADGE[r.status]}`}>{ROOM_STATUS[r.status]}</span>{openTasks(r).length > 0 && <span className="badge">{openTasks(r).length} offen</span>}</span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          )}
          <Card title="Raum anlegen" className="no-print">
            <div className="form-grid">
              <label className="field"><span className="field-label">Bezeichnung</span><input type="text" value={name} placeholder="z. B. Frühstücksraum" onChange={(e) => setName(e.target.value)} /></label>
              <label className="field"><span className="field-label">Etage / Bereich</span><input type="text" value={area} placeholder="z. B. EG" onChange={(e) => setArea(e.target.value)} /></label>
              <SelectField label="Art" value={kind} onChange={setKind} options={ROOM_KINDS.map((k) => ({ value: k, label: k }))} />
            </div>
            <button className="btn primary" disabled={!name.trim()} onClick={() => safe(() => { const r = addRoom(name, area, kind); setName(''); return `„${r.name}“ angelegt.`; })}><Plus size={16} /> Raum anlegen</button>
            <details className="advanced">
              <summary>Mehrere Zimmer mit Nummern auf einmal anlegen</summary>
              <div className="form-grid">
                <label className="field"><span className="field-label">Vorsatz</span><input type="text" value={prefix} onChange={(e) => setPrefix(e.target.value)} /></label>
                <NumField label="von Nummer" value={from} onChange={setFrom} />
                <NumField label="bis Nummer" value={to} onChange={setTo} />
              </div>
              <p className="muted small">Etage / Bereich und Art werden von oben übernommen.</p>
              <button className="btn" onClick={() => safe(() => { const r = addRoomRange(prefix, from, to, area, kind); return `${r.added} Räume angelegt${r.skipped ? `, ${r.skipped} gab es schon` : ''}.`; })}><Plus size={16} /> {prefix} {from}–{to} anlegen</button>
            </details>
          </Card>
          <p className="muted small">Geräte, Wartungen, Störungen an Geräten und Prüffristen stehen in <Link to="/inventar">Inventar & Wartung</Link>.</p>
        </>
      )}
    </>
  );
}
