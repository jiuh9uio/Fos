import { sketchStore } from '../store/sketches';
import { RoomDeviceAdd } from './rooms/RoomDeviceAdd';
import { KeyBoardSheet } from './rooms/KeyBoardSheet';
import { AlertTriangle as TiAlertTriangle, DoorOpen as TiDoorOpen, KeyRound as TiKey, Layers as TiLayers, ListChecks as TiListChecks, Plus as TiPlus, Tag as TiTag } from 'lucide-react';
import { PhoneLink } from '../ui/DesktopCards';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, QrCode as QrIcon, FolderPlus, Footprints, Layers, Map as MapIcon, Plus, Trash2, Wrench } from 'lucide-react';
import { addFloor, groupByFloor, moveFloor, removeFloor, renameFloor, roomsViewStore, setFloorUse, useFloors, useRoomsView, type Floor } from '../store/floors';
import BuildingView from './BuildingView';
import { listTotal } from '../calc/shopping';
import { allOpenIssues, assetsInRoom, openIssues, setAssetRoom, useAssetDb, type Asset, type AssetIssue } from '../store/assets';
import { removePhotosOf } from '../store/files';
import { addRoom, addRoomRange, addRoomTask, openTasks, linkRoomTaskProject, removeRoom, removeRoomTask, addRoomKind, defaultRoomKind, moveRoomKindFirst, removeRoomKind, renameRoomKind, useRoomKinds, ROOM_STATUS, toggleRoomTask, updateRoom, useRooms, openDefects, type HotelRoom, type Priority, type RoomStatus } from '../store/rooms';
import { useShopping } from '../store/shopping';
import { Card, Notice, NumField, PageHeader, SelectField, Stat, Areas } from '../ui/components';
import { LabelShortcuts } from './print/LabelShortcuts';
import { Photos } from '../ui/Photos';
import { guideForDefect } from '../data/defects';
import { createProject, updateProject, useProjects } from '../store/projects';
import { circuitsOfRoom, useDistribution } from '../store/distribution';
import { ROOM_WORK_GROUPS, workUrl } from '../data/roomWorks';
import { sketchOfRoom, useSketches } from '../store/sketches';
import { roomArea, roomPerimeter } from '../calc/sketch';
import { Plan3D } from '../ui/Plan3D';
import { PROJECT_STATUS } from '../store/projects';
import { updateSettings, useSettings } from '../store/settings';
import { identOf, roomUrl } from '../store/ident';
import { bandLabelPath, quickLabelPath } from '../print/quickLabel';
import { QrCode } from '../ui/QrCode';
import { money, uid } from '../core/num';
import { reward } from '../ui/reward';
import { fmtDate } from '../core/date';

export const ROOMS_MODULE = 'raeume';
const STATUS_BADGE: Record<RoomStatus, string> = { ok: 'good', mangel: 'bad', arbeit: 'warn', gesperrt: 'bad' };
const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? fmtDate(iso) : iso || '–');

/** Offene Störung an einem Gerät, wie sie in den Mängellisten erscheint (Bearbeiten im Inventar). */
function AssetIssueRow({ issue, room }: { issue: AssetIssue; room?: HotelRoom }) {
  const { asset: a, log: l } = issue;
  return (
    <li data-asset-issue={l.id}>
      <Wrench size={16} aria-hidden />
      <span className="grow"><strong>Gerät: {a.name}</strong> – {l.text}<span className="muted small">{room && <><Link to={`/raeume?id=${room.id}`}>{room.name}</Link>{room.area ? ` · ${room.area}` : ''} · </>}{a.code} · seit {day(l.date)}</span></span>
      <Link className="btn small no-print" to={`/inventar?id=${a.id}`}>Im Inventar öffnen</Link>
    </li>
  );
}

/** Geräte aus „Werkstatt & Lager“, die diesem Raum zugeordnet sind, samt offener Störungen. */
function RoomAssets({ room }: { room: HotelRoom }) {
  const all = useAssetDb().assets;
  const own = assetsInRoom(all, room.id);
  const free = all.filter((a) => !a.roomId);
  const issues = allOpenIssues(own);
  return (
    <Card title={`Geräte in diesem Raum (${own.length})`} className="room-assets">
      {own.length === 0 ? <p className="muted">Noch kein Gerät aus dem Inventar zugeordnet (z. B. Klimagerät, Minibar, Heizkörper-Thermostat).</p> : (
        <ul className="plain-list">
          {own.map((a: Asset) => {
            const n = openIssues(a).length;
            return (
              <li key={a.id} data-room-asset={a.id}>
                <Link className="grow" to={`/inventar?id=${a.id}`}><strong>{a.code} · {a.name}</strong><br /><span className="small muted">{[a.category, a.manufacturer, a.model].filter(Boolean).join(' · ')}</span></Link>
                {n > 0 && <span className="badge bad">{n} offene Störung{n === 1 ? '' : 'en'}</span>}
                <button className="btn small ghost no-print" onClick={() => setAssetRoom(a.id, null)}>Aus Raum entfernen</button>
              </li>
            );
          })}
        </ul>
      )}
      {issues.length > 0 && (
        <>
          <h3>Offene Störungen an diesen Geräten</h3>
          <ul className="shop-list defect-list">{issues.map((i) => <AssetIssueRow key={i.log.id} issue={i} />)}</ul>
          <p className="muted small">Behoben? Im Inventar beim Gerät auf „Behoben“ tippen.</p>
        </>
      )}
      {free.length > 0 && (
        <label className="field no-print">
          <span className="field-label">Gerät aus dem Inventar zuordnen</span>
          <select value="" aria-label="Gerät diesem Raum zuordnen" onChange={(e) => { if (e.target.value) setAssetRoom(e.target.value, room.id); }}>
            <option value="">– Gerät wählen –</option>
            {free.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
          </select>
        </label>
      )}
      <RoomDeviceAdd room={room} />
    </Card>
  );
}

/** Etage wählen (aus der Etagenliste) – ein alter, frei eingetippter Bereich bleibt wählbar. */
function FloorSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const floors = useFloors();
  const known = floors.some((f) => f.name === value);
  return (
    <label className="field"><span className="field-label">Etage</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">– keine –</option>
        {floors.map((f) => <option key={f.id} value={f.name}>{f.name}{f.use ? ` – ${f.use}` : ''}</option>)}
        {value && !known && <option value={value}>{value}</option>}
      </select>
    </label>
  );
}

/** Etagen des Hauses: Reihenfolge, Name, Nutzung. */
function FloorsCard() {
  const floors = useFloors();
  const rooms = useRooms();
  const [name, setName] = useState(''), [use, setUse] = useState(''), [err, setErr] = useState<string | null>(null);
  const count = (f: Floor) => rooms.filter((r) => r.area === f.name).length;
  return (
    <details className="card advanced no-print floors-card">
      <summary><strong>Etagen verwalten</strong> <span className="muted small">({floors.length}, unten → oben)</span></summary>
      <ul className="plain-list">
        {floors.map((f, i) => (
          <li key={f.id} data-floor-row={f.name}>
            <input type="text" aria-label="Name der Etage" defaultValue={f.name} onBlur={(e) => { if (!renameFloor(f.id, e.target.value)) e.target.value = f.name; }} />
            <input type="text" aria-label={`Nutzung ${f.name}`} value={f.use} placeholder="Nutzung, z. B. Hotelzimmer" onChange={(e) => setFloorUse(f.id, e.target.value)} />
            <span className="muted small">{count(f)} Räume</span>
            <button className="btn icon ghost" aria-label={`${f.name} nach unten`} disabled={i === 0} onClick={() => moveFloor(f.id, -1)}><ArrowDown size={16} /></button>
            <button className="btn icon ghost" aria-label={`${f.name} nach oben`} disabled={i === floors.length - 1} onClick={() => moveFloor(f.id, 1)}><ArrowUp size={16} /></button>
            <button className="btn icon ghost" aria-label={`${f.name} entfernen`} disabled={count(f) > 0} title={count(f) > 0 ? 'Erst die Räume einer anderen Etage zuordnen' : undefined} onClick={() => { const drawn = (sketchStore.get()[f.id]?.rooms.length ?? 0) > 0; if (drawn && !confirm(`Zur Etage „${f.name}“ gibt es eine Grundriss-Zeichnung. Sie wird mit der Etage gelöscht. Fortfahren?`)) return; if (removeFloor(f.id) && sketchStore.get()[f.id]) sketchStore.set((all) => { const { [f.id]: _gone, ...rest } = all; return rest; }); }}><Trash2 size={16} /></button>
          </li>
        ))}
      </ul>
      <div className="form-grid">
        <label className="field"><span className="field-label">Neue Etage</span><input type="text" value={name} placeholder="z. B. Dachgeschoss" onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span className="field-label">Nutzung</span><input type="text" value={use} placeholder="z. B. Lager" onChange={(e) => setUse(e.target.value)} /></label>
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      <button className="btn" disabled={!name.trim()} onClick={() => { try { addFloor(name, use); setName(''); setUse(''); setErr(null); } catch (e) { setErr((e as Error).message); } }}><Plus size={16} /> Etage hinzufügen</button>
      <p className="muted small">Umbenennen nimmt die Räume der Etage mit. Neue Etagen kommen oben dazu – mit den Pfeilen an die richtige Stelle schieben.</p>
    </details>
  );
}

/**
 * Im Raum arbeiten: Grundriss, laufende Projekte und „Was willst du hier machen?“. Jede Arbeit ist ein eigenes
 * Projekt mit eigenen Rechner-Ständen – nichts vermischt sich mit anderen Räumen.
 */
function RoomWork({ room }: { room: HotelRoom }) {
  const projects = useProjects().filter((p) => p.hotelRoomId === room.id);
  const circuits = circuitsOfRoom(useDistribution().boards, room.id);
  const floors = useFloors();
  useSketches();
  const sk = sketchOfRoom(room.id);
  const floor = floors.find((f) => f.name === room.area);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card title="Arbeiten in diesem Raum" className="room-work">
      <div className="rw-plan" data-room-plan>
        {sk ? <span><MapIcon size={15} aria-hidden /> Grundriss: <strong>{(roomArea(sk.room.pts) / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 })} m²</strong>, Umfang {(roomPerimeter(sk.room.pts) / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} m, {sk.room.pts.length} Wände – neue Projekte übernehmen ihn.</span>
          : <span className="muted small">Noch kein Grundriss. Einmal zeichnen, dann rechnen alle Projekte in diesem Raum mit den echten Maßen.</span>}
        <Link className="btn small" to={`/grundriss${floor ? `?etage=${floor.id}` : ''}`}>{sk ? 'Grundriss ändern' : 'Grundriss zeichnen'}</Link>
      </div>
      {sk && <Plan3D rooms={[{ pts: sk.room.pts, height: sk.room.height, name: room.name }]} small label={`${room.name} in 3D`} />}
      {circuits.length > 0 && (
        <>
          <h3 className="sub-h">Stromkreise für diesen Raum ({circuits.length})</h3>
          <ul className="plain-list" data-room-circuits>
            {circuits.map(({ board, circuit: c }) => (
              <li key={c.id}><Link className="linklike grow" to="/elektro?reiter=verteiler"><strong>{[c.nr, c.name].filter(Boolean).join(' · ') || 'Stromkreis'}</strong><br /><span className="muted small">{board.name} · {c.characteristic}{Number.isFinite(c.rated) ? c.rated : '?'} A{c.rcd ? ` · ${c.rcd}` : ''}</span></Link></li>
            ))}
          </ul>
          <p className="small muted">So steht es in deiner Planung. Ob die Beschriftung im Verteiler stimmt, zeigt nur die Messung: vor Arbeiten immer Spannungsfreiheit feststellen.</p>
        </>
      )}
      {projects.length > 0 && (
        <>
          <h3 className="sub-h">Projekte hier ({projects.length})</h3>
          <ul className="plain-list" data-room-projects>
            {projects.map((p) => {
              const next = (p.tasks ?? []).find((t) => t.status !== 'erledigt');
              return (
                <li key={p.id}>
                  <span className="grow"><strong>{p.name}</strong><span className="muted small">{p.status ? PROJECT_STATUS[p.status] : 'Projekt'}{next ? ` · als Nächstes: ${next.title}` : ' · alles erledigt'}</span></span>
                  <Link className="btn small" to={`/projekte?id=${p.id}`} onClick={() => updateSettings({ activeProjectId: p.id })}>Öffnen</Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <h3 className="sub-h">Was willst du hier machen?</h3>
      <p className="muted small">Jede Arbeit wird ein eigenes Projekt in „{room.name}“ – mit eigenen Werten in den Rechnern, Schritt für Schritt geführt.</p>
      <div className="rw-groups">
        {ROOM_WORK_GROUPS.map((g) => (
          <section key={g.id} className={`rw-group ${open === g.id ? 'open' : ''}`}>
            <button type="button" className="rw-head" aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? null : g.id)}><strong>{g.title}</strong><span className="muted small">{g.items.length}</span></button>
            {open === g.id && (
              <ul className="rw-items">
                {g.items.map((w) => <li key={w.id}><Link to={workUrl(room.id, w)} data-room-work={w.id}><strong>{w.label}</strong><span className="muted small">{w.text}</span></Link></li>)}
              </ul>
            )}
          </section>
        ))}
      </div>
    </Card>
  );
}

/** Raumarten selbst pflegen: umbenennen (auch bei allen Räumen dieser Art), ergänzen, entfernen, Vorgabe festlegen. */
function RoomKindsCard() {
  const kinds = useRoomKinds();
  const rooms = useRooms();
  const [draft, setDraft] = useState<Record<string, string>>({}), [fresh, setFresh] = useState(''), [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const safe = (fn: () => string) => { try { setMsg({ kind: 'ok', text: fn() }); } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); } };
  const count = (k: string) => rooms.filter((r) => r.kind === k).length;
  return (
    <Card title="Raumarten" className="no-print">
      <p className="muted small">Das ist die Auswahl bei „Art“ – sie steht auch auf Türschildern und QR-Etiketten. Umbenennen ändert die Art gleich bei allen Räumen mit, z. B. „Gästezimmer“ → „Hotelzimmer“. Die oberste Art ist die Vorgabe für neue Räume.</p>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <div className="kind-list">
        {kinds.map((k, i) => {
          const v = draft[k] ?? k, n = count(k), changed = v.trim() !== k;
          return (
            <div key={k} className="kind-row" data-room-kind={k}>
              <input type="text" value={v} maxLength={40} aria-label={`Raumart ${k}`} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && changed) safe(() => { const hit = renameRoomKind(k, v); setDraft(({ [k]: _x, ...d }) => d); return `„${k}“ heißt jetzt „${v.trim()}“${hit ? ` – bei ${hit === 1 ? 'einem Raum' : `${hit} Räumen`} geändert` : ''}.`; }); }} />
              <span className="muted small kind-count">{n === 0 ? 'kein Raum' : n === 1 ? '1 Raum' : `${n} Räume`}{i === 0 ? ' · Vorgabe' : ''}</span>
              {changed && <button className="btn small primary" data-room-kind-save={k} onClick={() => safe(() => { const hit = renameRoomKind(k, v); setDraft(({ [k]: _x, ...d }) => d); return `„${k}“ heißt jetzt „${v.trim()}“${hit ? ` – bei ${hit === 1 ? 'einem Raum' : `${hit} Räumen`} geändert` : ''}.`; })}>Umbenennen</button>}
              {i === 0 && !changed && <span aria-hidden />}
              {i > 0 && !changed && <button className="btn small ghost" data-room-kind-first={k} title="Als Vorgabe für neue Räume" onClick={() => { moveRoomKindFirst(k); setMsg({ kind: 'ok', text: `Neue Räume bekommen jetzt die Art „${k}“.` }); }}>Als Vorgabe</button>}
              <button className="btn icon ghost" aria-label={`Raumart ${k} entfernen`} data-room-kind-del={k} disabled={n > 0} title={n > 0 ? 'Wird noch verwendet – erst umbenennen oder den Räumen eine andere Art geben' : 'Aus der Liste entfernen'} onClick={() => safe(() => { removeRoomKind(k); return `„${k}“ ist aus der Liste entfernt.`; })}><Trash2 size={16} /></button>
            </div>
          );
        })}
      </div>
      <div className="row-actions">
        <input type="text" value={fresh} maxLength={40} placeholder="Neue Raumart, z. B. Ferienwohnung" aria-label="Neue Raumart" onChange={(e) => setFresh(e.target.value)} />
        <button className="btn" data-room-kind-add disabled={!fresh.trim()} onClick={() => safe(() => { const n = addRoomKind(fresh); setFresh(''); return `„${n}“ ist dazugekommen.`; })}><Plus size={16} /> Hinzufügen</button>
      </div>
    </Card>
  );
}

/** QR-Code am Raum: davor stehen, scannen – der Raum mit Mängelliste öffnet sich. */
function RoomQr({ room }: { room: HotelRoom }) {
  const settings = useSettings();
  const web = roomUrl(room.id, settings.appUrl);
  return (
    <Card title="QR-Code am Raum" className="no-print" actions={<QrIcon size={18} aria-hidden />}>
      <div className="room-qr" data-room-qr={room.id}>
        <div className="room-qr-code" aria-label={`QR-Code für ${room.name}`}><QrCode text={identOf('raum', room.id)} sizeMm={26} /></div>
        <div>
          <p>Etikett an die Tür oder den Rahmen kleben. Wer davorsteht und mit <strong>„Scannen“</strong> in FacilityOS den Code liest, sieht Zustand und offene Mängel – „Öffnen“ zeigt diesen Raum mit der ganzen Liste.</p>
          <p className="row-actions">
            <Link className="btn primary" to={quickLabelPath('raum', [room.id])} data-room-qr-print><QrIcon size={16} /> QR-Etikett drucken</Link>
            <Link className="btn" to={bandLabelPath('raum-kurz', 12, [room.id])} data-room-qr-12 title="Für den P-touch mit 12-mm-Band">Auf 12-mm-Band</Link>
            {web && <Link className="btn" to={quickLabelPath('raum-web', [room.id])} data-room-qr-web>Für die Handy-Kamera drucken</Link>}
          </p>
          <p className="small muted" data-room-qr-12-hint>12-mm-Band: nur der Name (z. B. „Zimmer 111“) und ein kurzer QR-Code mit größeren Kästchen. Mit „Scannen“ in FacilityOS aus etwa 5–10 cm lesen.</p>
          <p className="small muted">{web ? 'Handy-Kamera: Der Code enthält die Internetadresse – jede Kamera-App öffnet den Raum im Browser. Zu sehen ist, was in diesem Browser gespeichert ist.' : 'Im Windows-Programm gibt es keine Internetadresse – der Code wird mit „Scannen“ in FacilityOS gelesen (Kamera am Tablet oder Handscanner).'} Der Code enthält nur die feste Kennung des Raums – Umbenennen macht das Etikett nicht ungültig.</p>
        </div>
      </div>
    </Card>
  );
}

function RoomDetail({ room }: { room: HotelRoom }) {
  const navigate = useNavigate();
  const kinds = useRoomKinds();
  const lists = useShopping().filter((l) => l.roomId === room.id);
  const [task, setTask] = useState('');
  const [prio, setPrio] = useState<Priority>('normal');
  const totals = lists.map((l) => listTotal(l.items));
  const sum = totals.reduce((a, t) => a + t.total, 0), missing = totals.reduce((a, t) => a + t.missing, 0);
  const open = openTasks(room);
  return (
    <>
      <p className="no-print"><Link className="btn small" to="/raeume"><ArrowLeft size={14} /> Alle Räume</Link></p>
      <Card title={room.name} actions={<span className="row-actions"><Link className="btn small no-print" to={`/drucken?vorlage=std-raum&satz=${room.id}`}>Türschild drucken</Link><span className={`badge ${STATUS_BADGE[room.status]}`}>{ROOM_STATUS[room.status]}</span></span>}>
        <div className="form-grid">
          <label className="field"><span className="field-label">Bezeichnung</span><input type="text" value={room.name} onChange={(e) => updateRoom(room.id, { name: e.target.value })} onBlur={(e) => { const n = e.target.value.trim(); if (!n) { alert('Der Raum braucht einen Namen.'); updateRoom(room.id, { name: 'Raum ohne Namen' }); } else if (n !== e.target.value) updateRoom(room.id, { name: n }); }} /></label>
          <FloorSelect value={room.area} onChange={(area) => updateRoom(room.id, { area })} />
          <SelectField label="Art" value={room.kind} onChange={(v) => updateRoom(room.id, { kind: v })} options={[...new Set([...kinds, room.kind])].map((k) => ({ value: k, label: k }))} />
          <SelectField<RoomStatus> label="Zustand" value={room.status} onChange={(v) => updateRoom(room.id, { status: v })} options={(Object.keys(ROOM_STATUS) as RoomStatus[]).map((k) => ({ value: k, label: ROOM_STATUS[k] }))} />
        </div>
        <label className="field"><span className="field-label">Notiz</span><textarea rows={2} value={room.note} placeholder="Ausstattung, Besonderheiten, letzte Renovierung …" onChange={(e) => updateRoom(room.id, { note: e.target.value })} /></label>
      </Card>

      <RoomQr room={room} />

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
                <span className="grow"><strong>{t.title}</strong>{t.priority === 'dringend' && !t.done && <span className="badge bad">dringend</span>}<span className="muted small">{t.done && t.doneAt ? `erledigt am ${fmtDate(t.doneAt)}` : `seit ${fmtDate(t.createdAt)}${t.reportedBy ? ` · gemeldet von ${t.reportedBy}` : ''}`}</span></span>
                {!t.done && guideForDefect(t.title) && <Link className="btn small no-print" to={`/anleitungen?id=${guideForDefect(t.title)}`} onClick={(e) => e.stopPropagation()}><BookOpen size={14} /> Anleitung</Link>}
                <button className="btn icon ghost no-print" aria-label={`${t.title} löschen`} onClick={(e) => { e.stopPropagation(); if (confirm(`„${t.title}“ wirklich löschen? Erledigen geht über das Häkchen.`)) removeRoomTask(room.id, t.id); }}><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <RoomWork room={room} />

      <RoomAssets room={room} />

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
  const [name, setName] = useState(''), [area, setArea] = useState(''), [kindRaw, setKind] = useState<string>(() => defaultRoomKind());
  const kinds = useRoomKinds();
  const kind = kinds.includes(kindRaw) ? kindRaw : kinds[0];
  const [prefix, setPrefix] = useState('Zimmer'), [from, setFrom] = useState(101), [to, setTo] = useState(110);
  const [filter, setFilter] = useState<'alle' | RoomStatus>('alle'), [areaFilter, setAreaFilter] = useState('alle');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const floors = useFloors();
  const areas = useMemo(() => [...new Set(rooms.map((r) => r.area).filter(Boolean))].sort(), [rooms]);
  const defects = openDefects(rooms);
  const allProjects = useProjects();
  // Störungen an Geräten: mit Raum direkt in der Mängelliste, ohne Raum als Hinweis aufs Inventar
  const assetDb = useAssetDb();
  const deviceIssues = allOpenIssues(assetDb.assets);
  const roomOf = (i: AssetIssue) => rooms.find((r) => r.id === i.asset.roomId);
  const inRooms = deviceIssues.filter((i) => roomOf(i));
  const noRoom = deviceIssues.filter((i) => !roomOf(i));
  const total = defects.length + inRooms.length;
  const navigate = useNavigate();
  const { view } = useRoomsView();
  const [q, setQ] = useState('');
  const needle = view === 'liste' ? q.trim().toLowerCase() : '';
  const shown = rooms.filter((r) => (filter === 'alle' || r.status === filter) && (areaFilter === 'alle' || r.area === areaFilter) && (!needle || [r.name, r.area, r.kind].join(' ').toLowerCase().includes(needle)));
  const count = (s: RoomStatus) => rooms.filter((r) => r.status === s).length;
  const safe = (fn: () => string) => { try { setMsg({ kind: 'ok', text: fn() }); } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); } };
  return (
    <>
      <PageHeader moduleId={ROOMS_MODULE} title="Räume & Mängel" subtitle="Zimmer und Bereiche des Hotels: Zustand, Mängel, Material, Kosten und Fotos" />
      <PhoneLink />
      {room ? <RoomDetail key={room.id} room={room} /> : (
        <>
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
          <Areas<'maengel' | 'raeume' | 'neu' | 'etagen' | 'arten' | 'schilder' | 'brett'> key={params.get('ansicht') ?? ''} ask="Was möchtest du machen?" initial={toDefects ? 'maengel' : params.get('ansicht') === 'alle' ? 'raeume' : params.get('ansicht') === 'brett' ? 'brett' : undefined} areas={[
            ...(rooms.length > 0 || deviceIssues.length > 0 ? [{ id: 'maengel' as const, label: `Offene Mängel (${total})`, hint: 'Was kaputt ist und noch gemacht werden muss', icon: TiAlertTriangle, content: <>{(rooms.length > 0 || deviceIssues.length > 0) && (
            <Card className="maengel-card" title={`Offene Mängel (${total})`} actions={rooms.length > 0 ? <Link className="btn primary no-print" to="/rundgang"><Footprints size={16} /> Rundgang</Link> : undefined}>
              {inRooms.length > 0 && <p className="muted small">{defects.length} in Räumen, {inRooms.length} an Geräten in Räumen (mit „Gerät:“ gekennzeichnet, abhaken im Inventar).</p>}
              {total === 0 ? <p className="muted">Alles erledigt.</p> : (
                <ul className="shop-list defect-list">
                  {defects.map(({ room: r, task: t }) => (
                    <li key={t.id} data-defect-row={t.id} className={t.priority === 'dringend' ? 'urgent' : ''}>
                      <input type="checkbox" checked={false} aria-label={`${t.title} in ${r.name} erledigt`} onChange={() => { toggleRoomTask(r.id, t.id); reward('done', 'Erledigt'); }} />
                      <span className="grow"><strong>{t.title}</strong><span className="muted small"><Link to={`/raeume?id=${r.id}`}>{r.name}</Link>{r.area ? ` · ${r.area}` : ''} · seit {fmtDate(t.createdAt)}{t.reportedBy && <span data-defect-by> · gemeldet von {t.reportedBy}</span>}</span></span>
                      {t.priority === 'dringend' && <span className="badge bad">dringend</span>}
                      {guideForDefect(t.title) && <Link className="btn small no-print" to={`/anleitungen?id=${guideForDefect(t.title)}`}><BookOpen size={14} /> Anleitung</Link>}
                      {t.projectId && allProjects.some((p) => p.id === t.projectId) ? <Link className="btn small no-print" data-defect-project="offen" to={`/projekte?id=${t.projectId}`}><FolderPlus size={14} /> Projekt öffnen</Link> : <button className="btn small no-print" data-defect-project="neu" onClick={() => { const p = createProject(`${r.name}: ${t.title}`); updateProject(p.id, { status: 'auftrag', hotelRoomId: r.id, notes: `Aus der Mängelliste – ${r.name}${r.area ? `, ${r.area}` : ''}.`, tasks: [{ id: uid('auf'), title: t.title, status: 'offen', due: '', who: '' }] }); linkRoomTaskProject(r.id, t.id, p.id); navigate(`/projekte?id=${p.id}`); }}><FolderPlus size={14} /> Als Projekt</button>}
                    </li>
                  ))}
                  {inRooms.map((i) => <AssetIssueRow key={i.log.id} issue={i} room={roomOf(i)} />)}
                </ul>
              )}
              {noRoom.length > 0 && (
                <p className="small" data-no-room-issues>
                  Außerdem {noRoom.length === 1 ? '1 offene Störung an einem Gerät' : `${noRoom.length} offene Störungen an Geräten`} ohne Raum:{' '}
                  {noRoom.slice(0, 5).map((i, k) => <span key={i.log.id}>{k > 0 && ', '}<Link to={`/inventar?id=${i.asset.id}`}>Gerät: {i.asset.name}</Link></span>)}{noRoom.length > 5 ? ' …' : ''}
                  <span className="muted"> – im Inventar beim Gerät einen Raum wählen, dann steht die Störung hier in der Liste.</span>
                </p>
              )}
            </Card>
          )}</> }] : []),
            ...(rooms.length > 0 || floors.length > 0 ? [{ id: 'raeume' as const, label: 'Alle Räume', hint: 'Das Haus ansehen und einen Raum öffnen', icon: TiDoorOpen, content: <>{rooms.length > 0 && (
            <Card>
              <div className="stats">
                <Stat primary label="Räume" value={rooms.length} sub={`${count('ok')} in Ordnung`} />
                <Stat label="Mit Mangel" value={count('mangel')} />
                <Stat label="In Arbeit" value={count('arbeit')} />
                <Stat label="Gesperrt" value={count('gesperrt')} />
                <Stat label="Offene Aufgaben" value={rooms.reduce((a, r) => a + openTasks(r).length, 0)} />
              </div>
            </Card>
          )}{(rooms.length > 0 || floors.length > 0) && (
            <Card title="Gebäude & Räume" actions={shown.length > 0 ? <Link className="btn small no-print" to={quickLabelPath('raum', shown.map((r) => r.id))} data-rooms-qr-all><QrIcon size={14} /> QR-Etiketten für {shown.length === 1 ? 'diesen Raum' : `diese ${shown.length} Räume`}</Link> : undefined}>
              {shown.length > 0 && <p className="small no-print" style={{ marginTop: 0 }}><Link to={bandLabelPath('raum-kurz', 12, shown.map((r) => r.id))} data-rooms-qr-12>QR-Etiketten auf 12-mm-Band</Link> <span className="muted">(Code knapp 1 cm – aus der Nähe scannen)</span></p>}
              <div className="variants no-print" role="tablist" aria-label="Darstellung">
                {([['gebaeude', 'Gebäude'], ['karten', 'Karten'], ['liste', 'Liste']] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={view === id} className={`btn small ${view === id ? 'active' : ''}`} data-rooms-view={id} onClick={() => roomsViewStore.set((v) => ({ ...v, view: id }))}>{label}</button>)}
              </div>
              {view === 'gebaeude' && <BuildingView />}
              {view !== 'gebaeude' && <>
              <div className="variants no-print">
                {view === 'liste' && <input type="search" value={q} placeholder="Raum suchen …" aria-label="Raum suchen" onChange={(e) => setQ(e.target.value)} />}
                <button className={`btn small ${filter === 'alle' ? 'active' : ''}`} onClick={() => setFilter('alle')}>Alle</button>
                {(Object.keys(ROOM_STATUS) as RoomStatus[]).map((k) => <button key={k} className={`btn small ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{ROOM_STATUS[k]} ({count(k)})</button>)}
                {areas.length > 1 && <select value={areaFilter} aria-label="Etage / Bereich filtern" onChange={(e) => setAreaFilter(e.target.value)}><option value="alle">Alle Bereiche</option>{areas.map((a) => <option key={a} value={a}>{a}</option>)}</select>}
              </div>
              {shown.length === 0 && (filter !== 'alle' || q.trim()) ? <p className="muted">Kein Raum mit diesem Filter.</p> : view === 'liste' ? (
                <div className="table-wrap"><table className="list room-table" data-room-table><thead><tr><th>Raum</th><th>Etage</th><th>Art</th><th>Zustand</th><th>Offen</th><th>Geräte</th></tr></thead>
                  <tbody>{shown.map((r) => <tr key={r.id}><td><Link to={`/raeume?id=${r.id}`}>{r.name}</Link></td><td>{r.area || '–'}</td><td>{r.kind}</td><td><span className={`badge ${STATUS_BADGE[r.status]}`}>{ROOM_STATUS[r.status]}</span></td><td>{openTasks(r).length || '–'}</td><td>{assetsInRoom(assetDb.assets, r.id).length || '–'}</td></tr>)}</tbody></table></div>
              ) : (
                <div className="floor-groups">
                  {groupByFloor(shown, filter === 'alle' && areaFilter === 'alle' ? floors : floors.filter((f) => shown.some((r) => r.area === f.name))).map((g) => (
                    <section key={g.floor?.id ?? `x-${g.area}`} className="floor-group" data-floor={g.area || 'ohne'}>
                      <header className="floor-head">
                        <h3><Layers size={16} aria-hidden /> {g.area || 'Ohne Etage'}</h3>
                        {g.floor?.use && <span className="muted small">{g.floor.use}</span>}
                        <span className="muted small">{g.rooms.length} {g.rooms.length === 1 ? 'Raum' : 'Räume'}</span>
                        {g.floor && <Link className="btn small ghost no-print" to={`/grundriss?etage=${g.floor.id}`}><MapIcon size={14} /> Grundriss</Link>}
                      </header>
                      {g.rooms.length === 0 ? <p className="muted small">Noch keine Räume auf dieser Etage.</p> : (
                        <div className="tiles room-tiles">
                          {g.rooms.map((r) => (
                            <Link key={r.id} to={`/raeume?id=${r.id}`} className={`tile room-${r.status}`} data-room-tile={r.name}>
                              <strong>{r.name}</strong>
                              <span className="muted small">{r.kind}</span>
                              <span><span className={`badge ${STATUS_BADGE[r.status]}`}>{ROOM_STATUS[r.status]}</span>{openTasks(r).length > 0 && <span className="badge">{openTasks(r).length} offen</span>}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              )}
              </>}
            </Card>
          )}</> }] : []),
            { id: 'neu' as const, label: 'Raum anlegen', hint: 'Ein Zimmer oder mehrere hinzufügen', icon: TiPlus, content: <><Card title="Raum anlegen" className="no-print">
            <div className="form-grid">
              <label className="field"><span className="field-label">Bezeichnung</span><input type="text" value={name} placeholder="z. B. Frühstücksraum" onChange={(e) => setName(e.target.value)} /></label>
              <FloorSelect value={area} onChange={setArea} />
              <SelectField label="Art" value={kind} onChange={setKind} options={kinds.map((k) => ({ value: k, label: k }))} />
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
          </Card></> },
            { id: 'etagen' as const, label: 'Etagen', hint: 'Stockwerke anlegen und ordnen', icon: TiLayers, content: <FloorsCard /> },
            { id: 'arten' as const, label: 'Raumarten', hint: 'z. B. „Gästezimmer“ in „Hotelzimmer“ umbenennen', icon: TiListChecks, content: <RoomKindsCard /> },
            ...(rooms.length > 0 ? [{ id: 'schilder' as const, label: 'Türschilder', hint: 'Räume und Türen beschriften', icon: TiTag, content: <LabelShortcuts cat="Räume & Gebäude" sub="raeume" title="Räume und Türen beschriften" /> }] : []),
            ...(rooms.length > 0 ? [{ id: 'brett' as const, label: 'Schlüsselbrett', hint: 'Bogen mit großen QR-Codes zum Aufhängen', icon: TiKey, content: <KeyBoardSheet /> }] : []),
          ]} />
          <p className="muted small">Geräte, Wartungen, Störungen an Geräten und Prüffristen stehen in <Link to="/inventar">Werkstatt & Lager</Link>.</p>
        </>
      )}
    </>
  );
}
