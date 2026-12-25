import { ArrowLeftRight as TiArrowLeftRight, Printer as TiPrinter, Snowflake as TiSnowflake, Thermometer as TiThermometer } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { identOf } from '../store/ident';
import { Check, Download, FileUp, Minus, Plus, Printer, Snowflake, Thermometer, TriangleAlert, Upload } from 'lucide-react';
import {
  ACTIONS, coolCsv, dayOf, dayState, fmtAt, fmtDay, fmtTemp, isLate, limitText, LIMIT_NOTE, localStamp, monthSheet, openToday, parseTemp, UNIT_KINDS, verdict, VERDICT_TEXT,
  type CoolEntry, type CoolUnit, type UnitKind,
  entryVerdict,
} from '../calc/coolLog';
import { addAction, addEntry, coolFile, deviceName, importCoolFile, removeUnit, saveUnit, setDeviceName, setStartPref, startPref, useCool, voidEntry } from '../store/coolLog';
import { useSettings } from '../store/settings';
import { Card, Field, Notice, PageHeader, SelectField, Tabs, type TabDef } from '../ui/components';
import { LabelShortcuts } from './print/LabelShortcuts';
import { BackfillSheet } from './cool/BackfillSheet';
import './coollog.css';

export const COOL_MODULE = 'kuehlprotokoll';
type View = 'heute' | 'geraete' | 'bogen' | 'nachtragen' | 'uebertragen';
const VIEWS: TabDef<View>[] = [{ id: 'heute', hint: 'Temperaturen eintragen', icon: TiThermometer, label: 'Heute messen' }, { id: 'geraete', hint: 'Kühlschränke und Truhen anlegen', icon: TiSnowflake, label: 'Kühlgeräte' }, { id: 'bogen', hint: 'Liste für die Kontrolle', icon: TiPrinter, label: 'Monatsbogen & Druck' }, { id: 'nachtragen', hint: 'Vergessene Messungen aus Papierbögen eintragen', icon: TiThermometer, label: 'Nachtragen' }, { id: 'uebertragen', hint: 'Daten zwischen zwei Geräten', icon: TiArrowLeftRight, label: 'Tablet ↔ Rechner' }];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const badE = (u: CoolUnit, e: CoolEntry) => { const v = entryVerdict(u, e); return v === 'warm' || v === 'kalt'; };
const bad = (u: CoolUnit, t: number) => { const v = verdict(u, t); return v === 'warm' || v === 'kalt'; };

/** Kühlprotokoll fürs Hygieneamt: Temperaturen der Kühlgeräte täglich erfassen – fürs Tablet gebaut. */
export default function CoolLogPage() {
  const db = useCool();
  const [params, setParams] = useSearchParams();
  // Ohne Geräte beginnt die Seite beim Anlegen – und bleibt dort, bis man selbst wechselt (sonst spränge sie nach dem ersten Gerät weg)
  const [start] = useState<View>(db.units.length ? 'heute' : 'geraete');
  const view = (VIEWS.some((v) => v.id === params.get('ansicht')) ? params.get('ansicht') : params.get('geraet') && db.units.length ? 'heute' : start) as View;
  const go = (v: View) => setParams(new URLSearchParams({ ansicht: v }));
  return (
    <div className="coollog">
      <PageHeader moduleId={COOL_MODULE} title="Kühlprotokoll" subtitle="Temperaturen der Kühlgeräte täglich eintragen – für die Lebensmittelüberwachung, auch am Tablet" />
      <Tabs menu="Was möchtest du machen?" tone="bau" value={view} onChange={go} tabs={VIEWS} />
      {view === 'heute' && <Today onSetup={() => go('geraete')} focusId={params.get('geraet')} />}
      {view === 'geraete' && <Units onDone={() => go('heute')} />}
      {view === 'geraete' && <LabelShortcuts cat="Sanitär, Heizung & Kühlung" sub="armaturen" only={['kuehl']} title="Kühlgeräte beschriften" />}
      {view === 'bogen' && <Sheet />}
      {view === 'nachtragen' && <BackfillSheet />}
      {view === 'uebertragen' && <Transfer />}
    </div>
  );
}

function Today({ onSetup, focusId }: { onSetup: () => void; focusId?: string | null }) {
  const db = useCool();
  // per QR-Code am Gerät geöffnet: Eingabe für dieses Gerät gleich aufklappen
  const [open, setOpen] = useState<string | null>(focusId && db.units.some((u) => u.id === focusId && u.active) ? focusId : null);
  const [msg, setMsg] = useState('');
  const now = localStamp(), day = dayOf(now);
  const active = db.units.filter((u) => u.active);
  const missing = openToday(db.units, db.entries, now);
  if (!active.length) return (
    <Card title="Noch keine Kühlgeräte">
      <p>Zuerst die Kühlgeräte anlegen – Kühlschrank, Kühlzelle, Tiefkühler, Theke. Danach wird hier jeden Tag gemessen.</p>
      <button className="btn primary big-btn" onClick={onSetup}><Plus size={18} /> Kühlgeräte anlegen</button>
    </Card>
  );
  return (
    <>
      {missing.length ? <Notice kind="warn"><span data-cool-open>Heute noch offen: {missing.map((m) => `${m.unit.name} (${m.slot})`).join(', ')}</span></Notice> : <Notice kind="ok"><span data-cool-open>Alles gemessen für heute.</span></Notice>}
      {msg && <Notice kind="ok"><span data-cool-msg>{msg}</span></Notice>}
      <div className="cool-grid">
        {active.map((u) => {
          const st = dayState(u, db.entries, day);
          return (
            <div key={u.id} className={`cool-tile ${st.done ? 'done' : ''} ${st.last && badE(u, st.last) ? 'alarm' : ''}`} data-cool-unit={u.id}>
              <div className="cool-tile-head">
                {u.kind === 'tiefkuehl' ? <Snowflake size={22} aria-hidden /> : <Thermometer size={22} aria-hidden />}
                <span><strong>{u.name}</strong><span className="small muted">{u.location ? `${u.location} · ` : ''}{limitText(u)}</span></span>
              </div>
              <div className="cool-slots">
                {st.slots.map((s) => (
                  <span key={s.label} className={`cool-slot ${s.entry ? (badE(u, s.entry) ? 'bad' : 'ok') : ''}`}>
                    <span className="small">{s.label}</span>
                    <b>{s.entry ? fmtTemp(s.entry.temp) : 'offen'}</b>
                    {s.entry && <span className="small muted">{s.entry.at.slice(11)} · {s.entry.by}</span>}
                  </span>
                ))}
              </div>
              {st.missingAction && <p className="small cool-warn"><TriangleAlert size={14} /> Abweichung ohne Maßnahme – bitte nachtragen.</p>}
              {open === u.id
                ? <EntryForm unit={u} onClose={() => setOpen(null)} onSaved={(e) => { setOpen(null); setMsg(`${u.name}: ${fmtTemp(e.temp)} gespeichert (${e.at.slice(11)} Uhr, ${e.by}).`); }} />
                : <button className="btn primary big-btn" data-cool-measure={u.id} onClick={() => { setOpen(u.id); setMsg(''); }}><Thermometer size={18} /> Temperatur eintragen</button>}
            </div>
          );
        })}
      </div>
      <TodayList day={day} />
    </>
  );
}

function EntryForm({ unit, onClose, onSaved }: { unit: CoolUnit; onClose: () => void; onSaved: (e: CoolEntry) => void }) {
  const db = useCool();
  const [raw, setRaw] = useState(unit.kind === 'tiefkuehl' ? '-' : '');
  const [by, setBy] = useState(db.lastBy);
  const [action, setAction] = useState('');
  const [note, setNote] = useState('');
  const [late, setLate] = useState(false);
  const [at, setAt] = useState(localStamp());
  const [err, setErr] = useState('');
  const temp = parseTemp(raw);
  const v = temp === null ? null : verdict(unit, temp);
  const step = (d: number) => { const t = temp ?? (unit.kind === 'tiefkuehl' ? -18 : 4); setRaw(String(Math.round((t + d) * 10) / 10).replace('.', ',')); setErr(''); };
  const save = () => {
    try {
      if (temp !== null && bad(unit, temp) && !action.trim()) throw new Error('Die Temperatur liegt außerhalb des Grenzwerts. Bitte eintragen, was du gemacht hast (Maßnahme).');
      onSaved(addEntry({ unitId: unit.id, temp: raw, by, action, note, at: late ? at : undefined }));
    } catch (e) { setErr(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.'); }
  };
  return (
    <div className="cool-entry" data-cool-entry>
      <div className="cool-temp-row">
        <button type="button" className="btn big-btn" aria-label="0,5 Grad weniger" onClick={() => step(-0.5)}><Minus size={22} /></button>
        <label className="cool-temp"><input type="text" inputMode="decimal" autoFocus aria-label="Temperatur in °C" placeholder={unit.kind === 'tiefkuehl' ? '−18' : '4,5'} value={raw} onChange={(e) => { setRaw(e.target.value); setErr(''); }} /><span>°C</span></label>
        <button type="button" className="btn big-btn" aria-label="0,5 Grad mehr" onClick={() => step(0.5)}><Plus size={22} /></button>
      </div>
      {v && <p className={`cool-verdict ${v}`} data-cool-verdict={v}>{v === 'ok' ? <Check size={16} /> : <TriangleAlert size={16} />} {VERDICT_TEXT[v]} <span className="muted small">({limitText(unit)})</span></p>}
      <Field label="Dein Kürzel"><input type="text" value={by} placeholder="z. B. MK" aria-label="Kürzel" onChange={(e) => { setBy(e.target.value); setErr(''); }} /></Field>
      {temp !== null && bad(unit, temp) && (
        <div className="cool-actions" data-cool-actions>
          <p className="field-label">Was hast du gemacht? (Pflicht bei Abweichung)</p>
          <div className="row-actions">{ACTIONS.map((a) => <button key={a} type="button" className={`choice-btn ${action === a ? 'on' : ''}`} onClick={() => setAction(a)}>{a}</button>)}</div>
          <input type="text" value={action} aria-label="Maßnahme" placeholder="oder eigene Maßnahme eintippen" onChange={(e) => setAction(e.target.value)} />
        </div>
      )}
      <Field label="Bemerkung (freiwillig)"><input type="text" value={note} aria-label="Bemerkung" placeholder="z. B. Lieferung eingeräumt" onChange={(e) => setNote(e.target.value)} /></Field>
      <label className="check"><input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} /> Messung von früher nachtragen</label>
      {late && <Field label="Gemessen am" help="Wird im Protokoll als „nachgetragen“ gekennzeichnet."><input type="datetime-local" aria-label="Messzeitpunkt" value={at} max={localStamp()} onChange={(e) => setAt(e.target.value)} /></Field>}
      {err && <Notice kind="error">{err}</Notice>}
      <div className="row-actions"><button className="btn primary big-btn" data-cool-save onClick={save}><Check size={18} /> Speichern</button><button className="btn ghost" onClick={onClose}>Abbrechen</button></div>
    </div>
  );
}

/** Heutige Einträge mit „Maßnahme nachtragen“ und „Streichen“ (kein Löschen). */
function TodayList({ day }: { day: string }) {
  const db = useCool();
  const list = db.entries.filter((e) => dayOf(e.at) === day).sort((a, b) => b.at.localeCompare(a.at));
  if (!list.length) return null;
  return (
    <Card title="Heute eingetragen">
      <ul className="cool-list">{list.map((e) => <EntryRow key={e.id} e={e} unit={db.units.find((u) => u.id === e.unitId)} />)}</ul>
    </Card>
  );
}
function EntryRow({ e, unit }: { e: CoolEntry; unit?: CoolUnit }) {
  const db = useCool();
  const [mode, setMode] = useState<'' | 'void' | 'action'>('');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const dev = unit ? badE(unit, e) : false;
  const run = () => { try { if (mode === 'void') voidEntry(e.id, text, db.lastBy); else addAction(e.id, text, db.lastBy); setMode(''); setText(''); setErr(''); } catch (x) { setErr(x instanceof Error ? x.message : 'Fehler'); } };
  return (
    <li className={e.voided ? 'voided' : dev ? 'bad' : ''} data-cool-row={e.id}>
      <span><b>{unit?.name ?? '?'}</b> {fmtTemp(e.temp)} · {e.at.slice(11)} Uhr · {e.by}{isLate(e) ? ' · nachgetragen' : ''}{e.device ? ` · ${e.device}` : ''}</span>
      {e.action && <span className="small">Maßnahme: {e.action}</span>}
      {e.note && <span className="small muted">{e.note}</span>}
      {e.voided && <span className="small">Gestrichen: {e.voided.reason}{e.voided.by ? ` (${e.voided.by})` : ''}</span>}
      {!e.voided && !mode && <span className="row-actions">{dev && <button className="btn small" onClick={() => setMode('action')}>Maßnahme nachtragen</button>}<button className="btn small ghost" data-cool-void={e.id} onClick={() => setMode('void')}>Streichen</button></span>}
      {mode && (
        <span className="row-actions">
          <input type="text" autoFocus value={text} aria-label={mode === 'void' ? 'Grund für das Streichen' : 'Maßnahme'} placeholder={mode === 'void' ? 'Grund, z. B. Tippfehler – richtig 4,5 °C' : 'Was wurde gemacht?'} onChange={(x) => setText(x.target.value)} />
          <button className="btn small primary" onClick={run}>{mode === 'void' ? 'Streichen' : 'Speichern'}</button><button className="btn small ghost" onClick={() => { setMode(''); setErr(''); }}>Abbrechen</button>
        </span>
      )}
      {err && <Notice kind="error">{err}</Notice>}
    </li>
  );
}

function Units({ onDone }: { onDone: () => void }) {
  const db = useCool();
  const blank = { name: '', kind: 'kuehlschrank' as UnitKind, max: '7', min: '', checks: 2 as 1 | 2 | 3, location: '' };
  const [f, setF] = useState(blank);
  const [edit, setEdit] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const kindInfo = UNIT_KINDS.find((k) => k.id === f.kind)!;
  const pickKind = (kind: UnitKind) => { const k = UNIT_KINDS.find((x) => x.id === kind)!; setF({ ...f, kind, max: k.max === null ? '' : String(k.max), min: '' }); };
  const save = () => {
    const max = f.max.trim() ? parseTemp(f.max) : null, min = f.min.trim() ? parseTemp(f.min) : null;
    if (!f.name.trim()) return setErr('Bitte einen Namen eintragen, z. B. „Kühlschrank Küche“.');
    if ((f.max.trim() && max === null) || (f.min.trim() && min === null)) return setErr('Grenzwert bitte als Zahl, z. B. 7 oder −18.');
    if (max !== null && min !== null && min >= max) return setErr('Der Mindestwert muss kälter sein als der Höchstwert.');
    const old = db.units.find((u) => u.id === edit);
    saveUnit({ id: edit ?? undefined, name: f.name, kind: f.kind, max, min, checks: f.checks, location: f.location.trim(), active: old?.active ?? true });
    setInfo(`„${f.name.trim()}“ gespeichert.`); setF(blank); setEdit(null); setErr('');
  };
  return (
    <>
      <Card title={edit ? 'Kühlgerät ändern' : 'Kühlgerät anlegen'}>
        <div className="form-grid">
          <Field label="Name"><input type="text" value={f.name} aria-label="Name des Kühlgeräts" placeholder="z. B. Kühlschrank Küche" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <SelectField<UnitKind> label="Art" value={f.kind} onChange={pickKind} options={UNIT_KINDS.map((k) => ({ value: k.id, label: k.label }))} help={kindInfo.hint} />
          <Field label="Höchstens (°C)" help="Wärmer = Abweichung"><input type="text" inputMode="decimal" aria-label="Höchsttemperatur" value={f.max} placeholder="z. B. 7" onChange={(e) => setF({ ...f, max: e.target.value })} /></Field>
          <Field label="Mindestens (°C, freiwillig)" help="Kälter = Abweichung, z. B. damit Getränke nicht gefrieren"><input type="text" inputMode="decimal" aria-label="Mindesttemperatur" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} /></Field>
          <SelectField<string> label="Messen pro Tag" value={String(f.checks)} onChange={(v) => setF({ ...f, checks: Number(v) as 1 | 2 | 3 })} options={[{ value: '1', label: '1-mal' }, { value: '2', label: '2-mal (morgens und abends)' }, { value: '3', label: '3-mal (morgens, mittags, abends)' }]} />
          <Field label="Standort (freiwillig)"><input type="text" value={f.location} placeholder="z. B. Küche, Keller" onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
        </div>
        <p className="muted small">{LIMIT_NOTE}</p>
        {err && <Notice kind="error">{err}</Notice>}
        {info && <Notice kind="ok">{info}</Notice>}
        <div className="row-actions">
          <button className="btn primary" data-cool-unit-save onClick={save}><Check size={16} /> Speichern</button>
          {edit && <button className="btn ghost" onClick={() => { setEdit(null); setF(blank); }}>Abbrechen</button>}
          {db.units.some((u) => u.active) && <button className="btn" onClick={onDone}>Zu „Heute messen“</button>}
        </div>
      </Card>
      {db.units.length > 0 && (
        <Card title="Meine Kühlgeräte">
          <ul className="cool-list">
            {db.units.map((u) => (
              <li key={u.id} className={u.active ? '' : 'voided'}>
                <span><b>{u.name}</b> · {UNIT_KINDS.find((k) => k.id === u.kind)?.label} · {limitText(u)} · {u.checks}-mal täglich{u.location ? ` · ${u.location}` : ''}{u.active ? '' : ' · stillgelegt'}</span>
                <span className="row-actions">
                  {u.active && <Link className="btn small" data-cool-qr={u.id} to={`/drucken?vorlage=lib-qr-frei-band18&feld.text=${encodeURIComponent(identOf('kuehl', u.id))}&feld.zeile2=${encodeURIComponent(u.name)}&feld.zeile3=${encodeURIComponent('Kühlprotokoll')}`}><Printer size={14} /> QR-Etikett drucken</Link>}
                  <button className="btn small" onClick={() => { setEdit(u.id); setF({ name: u.name, kind: u.kind, max: u.max === null ? '' : String(u.max).replace('.', ','), min: u.min === null ? '' : String(u.min).replace('.', ','), checks: u.checks, location: u.location }); setInfo(''); }}>Ändern</button>
                  {u.active
                    ? <button className="btn small ghost" onClick={() => { if (confirm(`„${u.name}“ entfernen? Hat es schon Messungen, wird es nur stillgelegt – die Messungen bleiben im Protokoll.`)) setInfo(removeUnit(u.id) === 'stillgelegt' ? `„${u.name}“ stillgelegt – die Messungen bleiben erhalten.` : `„${u.name}“ gelöscht.`); }}>Entfernen</button>
                    : <button className="btn small" onClick={() => saveUnit({ ...u, active: true })}>Wieder aktiv</button>}
                </span>
              </li>
            ))}
          </ul>
          <StartToggle />
        </Card>
      )}
    </>
  );
}

/** Abfrage beim Start der App ein- und ausschalten (gilt für dieses Gerät). */
function StartToggle() {
  const [on, setOn] = useState(() => !startPref().off);
  return <label className="check" data-cool-start-toggle><input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); setStartPref({ off: !e.target.checked }); }} /> Beim Start der App nach offenen Messungen fragen (auf diesem Gerät)</label>;
}

function Sheet() {
  const db = useCool();
  const { company } = useSettings();
  const now = localStamp();
  const [month, setMonth] = useState(now.slice(0, 7));
  const [unitId, setUnitId] = useState('alle');
  const [y, m] = month.split('-').map(Number);
  const units = db.units.filter((u) => (unitId === 'alle' ? u.active || db.entries.some((e) => e.unitId === u.id && e.at.startsWith(month)) : u.id === unitId));
  const monthName = new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  if (!db.units.length) return <Notice>Noch keine Kühlgeräte angelegt.</Notice>;
  return (
    <>
      <Card className="no-print">
        <div className="form-grid">
          <Field label="Monat"><input type="month" aria-label="Monat" value={month} max={now.slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></Field>
          <SelectField<string> label="Gerät" value={unitId} onChange={setUnitId} options={[{ value: 'alle', label: 'Alle Geräte' }, ...db.units.map((u) => ({ value: u.id, label: u.name }))]} />
        </div>
        <div className="row-actions">
          <button className="btn primary" data-cool-print onClick={() => window.print()}><Printer size={16} /> Drucken oder als PDF speichern</button>
          <button className="btn" onClick={() => download(`kuehlprotokoll-${month}.csv`, '﻿' + coolCsv(db.units, db.entries.filter((e) => e.at.startsWith(month))), 'text/csv;charset=utf-8')}><Download size={16} /> CSV für Excel</button>
        </div>
        <p className="muted small">Jedes Gerät steht auf einer eigenen Seite. Gestrichene Einträge bleiben durchgestrichen sichtbar – so verlangt es eine nachvollziehbare Dokumentation.</p>
      </Card>
      {units.map((u) => <MonthTable key={u.id} unit={u} entries={db.entries} y={y} m={m} title={monthName} company={company.name} />)}
    </>
  );
}

function MonthTable({ unit, entries, y, m, title, company }: { unit: CoolUnit; entries: CoolEntry[]; y: number; m: number; title: string; company: string }) {
  const s = useMemo(() => monthSheet(unit, entries, y, m), [unit, entries, y, m]);
  const cell = (e: CoolEntry | null) => e ? <><b className={badE(unit, e) ? 'bad' : ''}>{fmtTemp(e.temp)}</b><span className="small"> {e.at.slice(11)} {e.by}{isLate(e) ? ' (nachgetr.)' : ''}</span></> : <span className="muted">–</span>;
  return (
    <section className="cool-sheet card" data-cool-sheet={unit.id}>
      <header>
        <h2>Kühlprotokoll {title}</h2>
        <p>{company && <><b>{company}</b> · </>}Gerät: <b>{unit.name}</b>{unit.location ? ` (${unit.location})` : ''} · Grenzwert: <b>{limitText(unit)}</b> · {s.count === 1 ? '1 Messung' : `${s.count} Messungen`} · {s.deviations.length === 1 ? '1 Abweichung' : `${s.deviations.length} Abweichungen`}</p>
      </header>
      <div className="table-wrap">
        <table className="list cool-table">
          <thead><tr><th>Tag</th>{s.labels.map((l) => <th key={l}>{l}</th>)}<th>Maßnahme / Bemerkung</th></tr></thead>
          <tbody>
            {s.rows.map((r) => {
              const all = [...r.slots.filter((e): e is CoolEntry => !!e), ...r.extra];
              const notes = all.filter((e) => e.action || e.note || e.voided).map((e) => `${e.at.slice(11)}: ${e.voided ? `gestrichen ${fmtTemp(e.temp)} – ${e.voided.reason}` : [e.action && `Maßnahme: ${e.action}`, e.note].filter(Boolean).join(' · ')}`);
              const more = r.extra.filter((e) => !e.voided);
              return (
                <tr key={r.day}>
                  <td>{fmtDay(r.day).slice(0, 6)} {new Date(`${r.day}T12:00`).toLocaleDateString('de-DE', { weekday: 'short' })}</td>
                  {r.slots.map((e, i) => <td key={i}>{cell(e)}</td>)}
                  <td className="small">{more.length > 0 && <>weitere: {more.map((e) => `${fmtTemp(e.temp)} ${e.at.slice(11)} ${e.by}`).join(', ')}{notes.length ? ' · ' : ''}</>}{notes.join(' · ')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="cool-sign">Kontrolliert: ____________________ Datum: __________ Unterschrift: ____________________</p>
    </section>
  );
}

function Transfer() {
  const db = useCool();
  const file = useRef<HTMLInputElement>(null);
  const [dev, setDev] = useState(deviceName());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = async (f: File) => {
    try {
      const r = importCoolFile(await f.text());
      setMsg({ ok: true, text: `Eingelesen${r.from ? ` von „${r.from}“` : ''}: ${r.newEntries} neue Messungen, ${r.newUnits} neue Geräte${r.voidedNow ? `, ${r.voidedNow} gestrichene` : ''}. Schon vorhandene Einträge wurden nicht doppelt übernommen.` });
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Die Datei konnte nicht gelesen werden.' }); }
  };
  return (
    <Card title="Tablet und Rechner abgleichen">
      <p>F.O.S speichert auf jedem Gerät für sich – ohne Cloud. So kommen die Messungen vom Tablet auf den Rechner (oder umgekehrt):</p>
      <ol>
        <li>Am Tablet: <b>„Übertragungsdatei speichern“</b>.</li>
        <li>Datei auf den Rechner bringen – USB-Stick, gemeinsamer Ordner (z. B. OneDrive) oder per E-Mail an dich selbst.</li>
        <li>Am Rechner: <b>„Datei einlesen“</b>. Neue Messungen kommen dazu, nichts wird überschrieben oder doppelt eingetragen.</li>
      </ol>
      <Field label="Name dieses Geräts" help="Steht an jeder Messung, die hier eingetragen wird – z. B. „Tablet Küche“."><input type="text" value={dev} aria-label="Name dieses Geräts" placeholder="z. B. Tablet Küche" onChange={(e) => setDev(e.target.value)} onBlur={() => setDeviceName(dev)} /></Field>
      <div className="row-actions">
        <button className="btn primary" data-cool-export disabled={!db.units.length} onClick={() => { setDeviceName(dev); download(`kuehlprotokoll-${(dev || 'geraet').replace(/[^\wäöüÄÖÜß-]+/g, '-')}-${localStamp().slice(0, 10)}.json`, coolFile(), 'application/json'); }}><Upload size={16} /> Übertragungsdatei speichern</button>
        <button className="btn" data-cool-import onClick={() => file.current?.click()}><FileUp size={16} /> Datei einlesen</button>
        <input ref={file} type="file" accept=".json,application/json" hidden data-cool-file onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void load(f); }} />
      </div>
      {msg && <Notice kind={msg.ok ? 'ok' : 'error'}><span data-cool-import-msg>{msg.text}</span></Notice>}
      <p className="muted small">Stand hier: {db.units.length} Geräte, {db.entries.length} Messungen{db.entries.length ? `, letzte am ${fmtAt([...db.entries].sort((a, b) => a.at.localeCompare(b.at)).at(-1)!.at)}` : ''}. Die Messungen sind außerdem in der normalen Datensicherung (Einstellungen) enthalten.</p>
    </Card>
  );
}
