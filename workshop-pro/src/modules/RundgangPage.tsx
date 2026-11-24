import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, Footprints, Plus, RotateCcw } from 'lucide-react';
import { DEFECTS, guideForDefect } from '../data/defects';
import { readJson, writeJson } from '../store/storage';
import { addRoomTask, checkRoom, floorRank, openTasks, roundOrder, toggleRoomTask, useRooms, type Priority } from '../store/rooms';
import { Card, PageHeader, Stat } from '../ui/components';
import { Photos } from '../ui/Photos';
import { reward } from '../ui/reward';

export const ROUND_MODULE = 'rundgang';
const KEY = 'wp.draft.rundgang';
interface RoundState { area: string; index: number; running: boolean; results: Record<string, 'ok' | 'mangel'>; startedAt: string }
const EMPTY: RoundState = { area: 'alle', index: 0, running: false, results: {}, startedAt: '' };
const GROUPS = [...new Set(DEFECTS.map((d) => d.group))];
const ago = (iso?: string) => {
  if (!iso) return 'noch nie angesehen';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return days <= 0 ? 'heute angesehen' : days === 1 ? 'gestern angesehen' : `vor ${days} Tagen angesehen`;
};

/** Rundgang fürs Tablet: Raum für Raum ansehen, mit einem Tipp „in Ordnung“ oder Mangel melden. */
export default function RundgangPage() {
  const rooms = useRooms();
  const [st, setSt] = useState<RoundState>(() => ({ ...EMPTY, ...readJson<Partial<RoundState>>(KEY, {}) }));
  const save = (p: Partial<RoundState>) => setSt((s) => { const n = { ...s, ...p }; writeJson(KEY, n); return n; });
  const areas = useMemo(() => [...new Set(rooms.map((r) => r.area).filter(Boolean))].sort((a, b) => floorRank(a) - floorRank(b) || a.localeCompare(b, 'de', { numeric: true })), [rooms]);
  const order = useMemo(() => roundOrder(rooms, st.area), [rooms, st.area]);
  const [showDefects, setShowDefects] = useState(false);
  const [text, setText] = useState('');
  const [prio, setPrio] = useState<Priority>('normal');

  if (rooms.length === 0) {
    return (
      <>
        <PageHeader moduleId={ROUND_MODULE} title="Rundgang" subtitle="Raum für Raum durchgehen und Mängel direkt erfassen" />
        <Card><p>Für den Rundgang zuerst die Zimmer und Bereiche anlegen – z. B. „Zimmer 101–120“ auf einmal.</p><Link className="btn primary" to="/raeume">Räume anlegen</Link></Card>
      </>
    );
  }

  const done = st.running && st.index >= order.length;
  const room = st.running && !done ? order[st.index] : undefined;

  if (!st.running || done) {
    const ok = Object.values(st.results).filter((r) => r === 'ok').length, bad = Object.values(st.results).filter((r) => r === 'mangel').length;
    return (
      <>
        <PageHeader moduleId={ROUND_MODULE} title="Rundgang" subtitle="Raum für Raum durchgehen und Mängel direkt erfassen" />
        {done && (
          <Card title="Rundgang fertig">
            <div className="stats">
              <Stat primary label="Angesehen" value={order.length} />
              <Stat label="In Ordnung" value={ok} />
              <Stat label="Mit Mangel" value={bad} />
            </div>
            <div className="variants"><Link className="btn primary" to="/raeume?ansicht=maengel">Mängelliste öffnen</Link><button className="btn" onClick={() => save({ running: false, index: 0, results: {} })}>Neuer Rundgang</button></div>
          </Card>
        )}
        {!done && (
          <Card>
            <div className="field">
              <span className="field-label">Welcher Bereich?</span>
              <div className="choice-row" role="group" aria-label="Bereich">
                {['alle', ...areas].map((a) => <button key={a} type="button" className={`choice-btn ${st.area === a ? 'on' : ''}`} aria-pressed={st.area === a} onClick={() => save({ area: a, index: 0, results: {} })}>{a === 'alle' ? `Alle Räume (${rooms.length})` : `${a} (${rooms.filter((r) => r.area === a).length})`}</button>)}
              </div>
            </div>
            <p className="muted small">Reihenfolge nach Bereich und Zimmernummer. Der Fortschritt bleibt gespeichert – du kannst jederzeit unterbrechen.</p>
            <button className="btn primary big-btn" onClick={() => { save({ running: true, index: st.index < order.length ? st.index : 0, startedAt: st.index > 0 ? st.startedAt : new Date().toISOString() }); reward('tick'); }}>
              <Footprints size={22} /> {st.index > 0 && st.index < order.length ? `Weiter bei ${order[st.index].name}` : 'Rundgang starten'}
            </button>
            {st.index > 0 && <button className="btn ghost" onClick={() => save({ index: 0, results: {} })}><RotateCcw size={16} /> Von vorn</button>}
          </Card>
        )}
      </>
    );
  }

  const r = room!, open = openTasks(r);
  const next = (result: 'ok' | 'mangel') => {
    checkRoom(r.id);
    const last = st.index + 1 >= order.length;
    reward(last ? 'big' : result === 'ok' ? 'done' : 'tick', last ? 'Rundgang geschafft!' : result === 'ok' ? `${r.name}: in Ordnung` : undefined);
    save({ index: st.index + 1, results: { ...st.results, [r.id]: result } });
    setShowDefects(false); setText(''); setPrio('normal');
    window.scrollTo({ top: 0 });
  };
  const add = (title: string) => { addRoomTask(r.id, title, prio); setText(''); setPrio('normal'); reward('tick', `Mangel notiert: ${title}`); };

  return (
    <div className="round" data-round-room={r.name}>
      <div className="round-top no-print">
        <button className="btn ghost" onClick={() => save({ running: false })}><ArrowLeft size={16} /> Pause</button>
        <div className="round-progress" aria-label={`Raum ${st.index + 1} von ${order.length}`}><span style={{ width: `${(st.index / order.length) * 100}%` }} /><b>Raum {st.index + 1} von {order.length}</b></div>
        {st.index > 0 && <button className="btn ghost" onClick={() => save({ index: st.index - 1 })}>Zurück</button>}
      </div>
      <Card>
        <div className="round-head">
          <div><h2>{r.name}</h2><p className="muted">{[r.area, r.kind].filter(Boolean).join(' · ')} · {ago(r.lastCheck)}</p></div>
          <Link className="btn small" to={`/raeume?id=${r.id}`}>Raum öffnen</Link>
        </div>
        {r.note && <p className="small">{r.note}</p>}
        {open.length > 0 && (
          <>
            <h3 className="sub-h">Offen in diesem Raum ({open.length})</h3>
            <ul className="shop-list">
              {open.map((t) => (
                <li key={t.id} onClick={() => { toggleRoomTask(r.id, t.id); reward('done', 'Erledigt'); }}>
                  <input type="checkbox" checked={false} aria-label={`${t.title} erledigt`} onChange={() => {}} />
                  <span className="grow"><strong>{t.title}</strong>{t.priority === 'dringend' && <span className="badge bad">dringend</span>}</span>
                  {guideForDefect(t.title) && <Link className="btn small" to={`/anleitungen?id=${guideForDefect(t.title)}`} onClick={(e) => e.stopPropagation()}><BookOpen size={14} /> Anleitung</Link>}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="round-actions">
          <button className="btn primary big-btn" onClick={() => next(open.length ? 'mangel' : 'ok')}>{open.length ? <><ArrowRight size={22} /> Weiter zum nächsten Raum</> : <><Check size={22} /> Alles in Ordnung</>}</button>
          <button className={`btn big-btn ${showDefects ? 'active' : ''}`} onClick={() => setShowDefects((v) => !v)}><Plus size={22} /> Mangel melden</button>
        </div>
      </Card>

      {showDefects && (
        <Card title="Was ist los?">
          <div className="choice-row" role="group" aria-label="Dringlichkeit">
            <button type="button" className={`choice-btn ${prio === 'normal' ? 'on' : ''}`} aria-pressed={prio === 'normal'} onClick={() => setPrio('normal')}>Normal</button>
            <button type="button" className={`choice-btn urgent ${prio === 'dringend' ? 'on' : ''}`} aria-pressed={prio === 'dringend'} onClick={() => setPrio('dringend')}>Dringend</button>
          </div>
          <form className="quick-add" onSubmit={(e) => { e.preventDefault(); if (text.trim()) add(text.trim()); }}>
            <Plus size={20} aria-hidden />
            <input type="text" value={text} placeholder="Selbst beschreiben, z. B. Duschvorhang eingerissen" aria-label="Mangel beschreiben" onChange={(e) => setText(e.target.value)} />
            <button className="btn primary" type="submit" disabled={!text.trim()}>Notieren</button>
          </form>
          {GROUPS.map((g) => (
            <div key={g}>
              <h3 className="sub-h">{g}</h3>
              <div className="defect-grid">
                {DEFECTS.filter((d) => d.group === g).map((d) => <button key={d.id} type="button" className="defect-btn" data-defect={d.id} onClick={() => add(d.title)}>{d.title}</button>)}
              </div>
            </div>
          ))}
          <p className="small"><Link to="/diagnose">Ursache unklar? Fehlersuche öffnen</Link> – Fragen beantworten, dann den Mangel beim Raum notieren.</p>
          <h3 className="sub-h">Foto</h3>
          <Photos owner={`raum:${r.id}`} />
        </Card>
      )}
    </div>
  );
}
