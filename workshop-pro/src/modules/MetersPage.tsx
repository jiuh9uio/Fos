import { List as TiList, Plus as TiPlus, Route as TiRoute } from 'lucide-react';
import { PhoneLink } from '../ui/DesktopCards';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Download, Droplet, Droplets, Flame, Fuel, Gauge, Heater, ListChecks, Plus, Repeat, RotateCcw, SkipForward, Trash2, Zap, type LucideIcon } from 'lucide-react';
import {
  anomaly, checkReading, compareYear, daysBetween, defaultUnit, fmtDate, intervals, kindLabel, lastCompleteMonth, METER_KINDS, monthLong, monthly, monthShort, nextDue,
  prevYearMonth, READ_INTERVALS, readingsCsv, sortReadings, todayIso, type MeterKind, type MonthAmount, type PlausiIssue, type ReadInterval, type Reading, yearly } from '../calc/meters';
import { fmt } from '../core/num';
import { readJson, writeJson } from '../store/storage';
import { addMeter, addReading, DEFAULT_FACTOR, dueMeters, removeMeter, removeReading, setFactor, updateMeter, useMeters, type Meter } from '../store/meters';
import { useRooms, type HotelRoom } from '../store/rooms';
import { Card, Field, Notice, NumInput, PageHeader, SelectField, Stat, Tabs } from '../ui/components';
import { Photos } from '../ui/Photos';
import { reward } from '../ui/reward';
import { isWaterMeter, LeakCard } from './LeakCard';
import { leakResult } from '../calc/leak';
import { lastLeakTest, useLeak } from '../store/leak';
import './meters.css';

export const METER_MODULE = 'zaehler';
const ROUND_KEY = 'wp.draft.zaehler-runde';
type View = 'liste' | 'runde' | 'neu';
const KIND_ICON: Record<MeterKind, LucideIcon> = { strom: Zap, wasser_kalt: Droplet, wasser_warm: Droplets, gas: Flame, waerme: Heater, oel: Fuel, sonstiges: Gauge };
const UNIT_CHOICES = ['kWh', 'MWh', 'm³', 'Liter'];

const num = (v: number, unit: string, d = 2) => `${fmt(v, d)}${unit ? ` ${unit}` : ''}`;
const placeOf = (m: Meter, rooms: HotelRoom[]) => rooms.find((r) => r.id === m.roomId)?.name ?? '';
const lastReading = (m: Meter): Reading | undefined => sortReadings(m.readings).at(-1);

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const exportCsv = (meters: Meter[], rooms: HotelRoom[], name: string) =>
  download(name, readingsCsv(meters.map((m) => ({ name: m.name, number: m.number, kind: m.kind, unit: m.unit, place: placeOf(m, rooms), readings: m.readings }))));
const fileSafe = (s: string) => s.replace(/[^\wäöüÄÖÜß-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'zaehler';

/** Zählerstände: Zähler anlegen, ablesen (auch als Runde), Verbrauch auswerten. */
export default function MetersPage() {
  const db = useMeters();
  const rooms = useRooms();
  const [params, setParams] = useSearchParams();
  const view = (['liste', 'runde', 'neu'].includes(params.get('ansicht') ?? '') ? params.get('ansicht') : 'liste') as View;
  const selected = db.meters.find((m) => m.id === params.get('id'));
  const go = (p: { ansicht?: View; id?: string }) => {
    const n = new URLSearchParams();
    if (p.ansicht && p.ansicht !== 'liste') n.set('ansicht', p.ansicht);
    if (p.id) n.set('id', p.id);
    setParams(n);
    window.scrollTo?.({ top: 0 });
  };

  return (
    <div className="meters">
      <PageHeader moduleId={METER_MODULE} title="Zählerstände" subtitle="Strom, Wasser, Gas, Wärme und Öl ablesen – Verbrauch je Monat und Auffälliges auf einen Blick">
        {db.meters.some((m) => m.readings.length > 0) && (
          <button className="btn" onClick={() => exportCsv(db.meters, rooms, `zaehlerstaende-${todayIso()}.csv`)}><Download size={16} /> CSV exportieren</button>
        )}
      </PageHeader>
      <PhoneLink />
      <Tabs<View> menu="Was möchtest du machen?" tone="betrieb" value={view} onChange={(v) => go({ ansicht: v })} tabs={[{ id: 'liste', hint: 'Alle Zähler ansehen und ablesen', icon: TiList, label: 'Zähler' }, { id: 'runde', hint: 'Der Reihe nach alle Zähler ablesen', icon: TiRoute, label: 'Ablese-Runde' }, { id: 'neu', hint: 'Einen Zähler hinzufügen', icon: TiPlus, label: 'Neuer Zähler' }]} />
      {view === 'neu' && <NewMeter rooms={rooms} onDone={(id) => go({ id })} />}
      {view === 'runde' && <Round meters={db.meters} rooms={rooms} onOpen={(id) => go({ id })} />}
      {view === 'liste' && (selected
        ? <MeterDetail key={selected.id} meter={selected} rooms={rooms} factor={db.factor} onBack={() => go({})} />
        : <MeterList meters={db.meters} rooms={rooms} factor={db.factor} onOpen={(id) => go({ id })} onNew={() => go({ ansicht: 'neu' })} onRound={() => go({ ansicht: 'runde' })} />)}
    </div>
  );
}

/* ───────── Übersicht ───────── */

function MeterList({ meters, rooms, factor, onOpen, onNew, onRound }: { meters: Meter[]; rooms: HotelRoom[]; factor: number; onOpen: (id: string) => void; onNew: () => void; onRound: () => void }) {
  const due = dueMeters(meters);
  const leak = useLeak();
  if (meters.length === 0) {
    return (
      <Card>
        <p>Noch keine Zähler angelegt. Lege zuerst die Zähler an, die du regelmäßig abliest – z. B. „Hauptzähler Strom“ im Technikraum.</p>
        <button className="btn primary big-btn" onClick={onNew}><Plus size={22} /> Ersten Zähler anlegen</button>
      </Card>
    );
  }
  const c = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  const sorted = [...meters].sort((a, b) => c.compare(a.name, b.name));
  return (
    <>
      {due.length > 0 && (
        <Notice kind="warn">
          <strong>{due.length === 1 ? '1 Zähler ist zum Ablesen fällig' : `${due.length} Zähler sind zum Ablesen fällig`}</strong>: {due.map((d) => d.meter.name).join(', ')}
          <div className="variants"><button className="btn primary" onClick={onRound}><ListChecks size={16} /> Ablese-Runde starten</button></div>
        </Notice>
      )}
      <div className="meter-grid">
        {sorted.map((m) => {
          const Icon = KIND_ICON[m.kind];
          const last = lastReading(m);
          const d = nextDue(m.readings, m.interval, todayIso());
          const an = anomaly(intervals(m.readings), factor);
          const place = placeOf(m, rooms);
          return (
            <button key={m.id} type="button" className={`meter-tile kind-${m.kind}`} data-meter={m.name} onClick={() => onOpen(m.id)}>
              <span className="meter-tile-icon" aria-hidden><Icon size={24} /></span>
              <span className="meter-tile-body">
                <strong>{m.name}</strong>
                <span className="muted small">{[kindLabel(m.kind), m.number && `Nr. ${m.number}`, place].filter(Boolean).join(' · ')}</span>
                <span className="small">{last ? <>Zuletzt {num(last.value, m.unit, 3)} am {fmtDate(last.date)}</> : 'Noch nicht abgelesen'}</span>
                <span>
                  {d && d.overdueDays >= 0 && <span className="badge warn">fällig{d.overdueDays > 0 ? ` seit ${d.overdueDays} Tg.` : ''}</span>}
                  {d && d.overdueDays < 0 && <span className="badge">nächste am {fmtDate(d.due)}</span>}
                  {an?.flag === 'hoch' && <span className="badge bad">auffällig hoch</span>}
                  {an?.flag === 'niedrig' && <span className="badge warn">auffällig niedrig</span>}
                  {leak.running[m.id] && <span className="badge">Leck-Prüfung läuft</span>}
                  {(() => { const t = lastLeakTest(leak, m.id); return t && leakResult(t.start, t.end).verdict === 'fluss' ? <span className="badge bad" data-leak-badge>Leck-Verdacht</span> : null; })()}
                </span>
              </span>
              <ArrowRight size={20} aria-hidden className="meter-tile-go" />
            </button>
          );
        })}
      </div>
      <div className="variants">
        <button className="btn primary big-btn" onClick={onRound}><ListChecks size={22} /> Ablese-Runde</button>
        <button className="btn big-btn" onClick={onNew}><Plus size={22} /> Weiterer Zähler</button>
      </div>
      <FactorCard factor={factor} />
    </>
  );
}

function FactorCard({ factor }: { factor: number }) {
  const presets = [1.25, 1.5, 2, 3];
  const [custom, setCustom] = useState(factor);
  return (
    <Card title="Wann ist ein Verbrauch auffällig?">
      <p className="small">Verglichen wird nur mit dem bisherigen Verbrauch <strong>desselben Zählers</strong>: Liegt der Verbrauch pro Tag seit der letzten Ablesung beim gewählten Vielfachen des eigenen Durchschnitts (oder entsprechend darunter), wird er markiert.</p>
      <div className="choice-row" role="group" aria-label="Faktor für auffällig">
        {presets.map((p) => <button key={p} type="button" className={`choice-btn ${factor === p ? 'on' : ''}`} aria-pressed={factor === p} onClick={() => { setFactor(p); setCustom(p); reward('tick'); }}>{fmt(p, 2)}-fach</button>)}
      </div>
      <div className="meter-factor-own">
        <Field label="Eigener Faktor" help="Zahl größer als 1, z. B. 1,8">
          <NumInput value={custom} onChange={setCustom} ariaLabel="Eigener Faktor" unit="-fach" />
        </Field>
        <button className="btn" disabled={!(custom > 1) || custom === factor} onClick={() => { setFactor(custom); reward('tick', 'Faktor übernommen'); }}>Übernehmen</button>
      </div>
      <p className="muted small">Startwert {fmt(DEFAULT_FACTOR, 2)}-fach ist eine <strong>eigene Festlegung</strong> dieser App, kein Richt- oder Normwert. Aktuell: {fmt(factor, 2)}-fach.</p>
    </Card>
  );
}

/* ───────── Zähler anlegen / bearbeiten ───────── */

interface MeterDraft { name: string; kind: MeterKind; unit: string; number: string; roomId: string; note: string; interval: ReadInterval; price: number }
const draftOf = (m?: Meter): MeterDraft => ({ name: m?.name ?? '', kind: m?.kind ?? 'strom', unit: m?.unit ?? defaultUnit('strom'), number: m?.number ?? '', roomId: m?.roomId ?? '', note: m?.note ?? '', interval: m?.interval ?? 'keins', price: m?.price ?? NaN });

function MeterForm({ initial, rooms, submitLabel, onSubmit }: { initial?: Meter; rooms: HotelRoom[]; submitLabel: string; onSubmit: (d: MeterDraft) => void }) {
  const [d, setD] = useState<MeterDraft>(() => draftOf(initial));
  const [error, setError] = useState('');
  const set = (p: Partial<MeterDraft>) => setD((x) => ({ ...x, ...p }));
  const c = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  return (
    <form className="meter-form" onSubmit={(e) => {
      e.preventDefault();
      try { setError(''); onSubmit(d); } catch (err) { setError((err as Error).message); }
    }}>
      <div className="field">
        <span className="field-label">Was wird gezählt?</span>
        <div className="meter-kinds" role="group" aria-label="Art des Zählers">
          {METER_KINDS.map((k) => {
            const Icon = KIND_ICON[k.id];
            return (
              <button key={k.id} type="button" className={`choice-btn meter-kind kind-${k.id} ${d.kind === k.id ? 'on' : ''}`} aria-pressed={d.kind === k.id}
                onClick={() => set({ kind: k.id, unit: k.unit || (d.kind === 'sonstiges' ? d.unit : '') })}>
                <Icon size={26} aria-hidden /><span>{k.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <Field label="Name des Zählers" help="So erkennst du ihn wieder, z. B. „Hauptzähler Strom“ oder „Wasser Küche“.">
        <input type="text" value={d.name} placeholder={`z. B. Hauptzähler ${kindLabel(d.kind)}`} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <div className="field">
        <span className="field-label">Einheit</span>
        <div className="choice-row" role="group" aria-label="Einheit">
          {UNIT_CHOICES.map((u) => <button key={u} type="button" className={`choice-btn ${d.unit === u ? 'on' : ''}`} aria-pressed={d.unit === u} onClick={() => set({ unit: u })}>{u}</button>)}
        </div>
        <input type="text" value={d.unit} aria-label="Einheit selbst eingeben" placeholder="oder selbst eingeben, z. B. Stunden" onChange={(e) => set({ unit: e.target.value })} />
        <span className="field-help">Aus der Art vorbelegt – steht auf dem Zähler etwas anderes, hier ändern.</span>
      </div>
      <div className="form-grid">
        <Field label="Zählernummer (optional)" help="Steht meist auf dem Typenschild.">
          <input type="text" value={d.number} onChange={(e) => set({ number: e.target.value })} />
        </Field>
        {rooms.length > 0 ? (
          <SelectField label="Ort / Raum (optional)" value={d.roomId} onChange={(v) => set({ roomId: v })}
            options={[{ value: '', label: '– kein Raum –' }, ...[...rooms].sort((a, b) => c.compare(a.name, b.name)).map((r) => ({ value: r.id, label: r.area ? `${r.name} (${r.area})` : r.name }))]} />
        ) : (
          <div className="field"><span className="field-label">Ort / Raum (optional)</span><span className="muted small">Noch keine Räume angelegt. <Link to="/raeume">Räume anlegen</Link></span></div>
        )}
      </div>
      <div className="field">
        <span className="field-label">Wie oft ablesen?</span>
        <div className="choice-row" role="group" aria-label="Ableseintervall">
          {READ_INTERVALS.map((iv) => <button key={iv.id} type="button" className={`choice-btn ${d.interval === iv.id ? 'on' : ''}`} aria-pressed={d.interval === iv.id} onClick={() => set({ interval: iv.id })}>{iv.label}</button>)}
        </div>
        <span className="field-help">Deine eigene Festlegung. Mit Frist erscheint der Zähler auf der Startseite, sobald er fällig ist.</span>
      </div>
      <div className="form-grid">
        <Field label="Preis pro Einheit (optional)" help={d.kind === 'gas' ? 'Achtung bei Gas: Abgerechnet wird je kWh, gezählt wird in m³. Hier den Preis je m³ eintragen = Preis je kWh × Brennwert × Zustandszahl (beide stehen auf deiner Rechnung).' : 'Nur wenn du Kosten sehen willst – Preis aus deiner Abrechnung eintragen.'}>
          <NumInput value={d.price} onChange={(v) => set({ price: v })} allowEmpty ariaLabel="Preis pro Einheit" unit={`€${d.unit ? ` / ${d.unit}` : ''}`} />
        </Field>
        <Field label="Notiz (optional)">
          <input type="text" value={d.note} placeholder="z. B. hinter der Tür links, Taschenlampe nötig" onChange={(e) => set({ note: e.target.value })} />
        </Field>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      <button className="btn primary big-btn" type="submit" disabled={!d.name.trim()}><Check size={22} /> {submitLabel}</button>
    </form>
  );
}
const toMeterInput = (d: MeterDraft) => ({ name: d.name, kind: d.kind, unit: d.unit, number: d.number, roomId: d.roomId || undefined, note: d.note, interval: d.interval, price: Number.isFinite(d.price) && d.price >= 0 ? d.price : undefined });

function NewMeter({ rooms, onDone }: { rooms: HotelRoom[]; onDone: (id: string) => void }) {
  return (
    <Card title="Neuen Zähler anlegen">
      <MeterForm rooms={rooms} submitLabel="Zähler anlegen" onSubmit={(d) => {
        const m = addMeter(toMeterInput(d));
        reward('done', `Zähler „${m.name}“ angelegt`);
        onDone(m.id);
      }} />
    </Card>
  );
}

/* ───────── Ablesung (Eingabe + Plausibilität) ───────── */

interface ReadingDraft { date: string; value: number; note: string; swap: boolean; oldEnd: number; rollover?: number }
const emptyReading = (): ReadingDraft => ({ date: todayIso(), value: NaN, note: '', swap: false, oldEnd: NaN });
/** Umfang des Zählwerks aus der Stellenzahl des letzten Stands (Vorkommastellen), z. B. 99 950 → 100 000 */
const rolloverOf = (prev: number) => 10 ** String(Math.floor(Math.max(1, prev))).length;
// gesperrt: Zukunft, unplausibler Endstand, kleinerer Stand ohne Wechsel/Überlauf, rückdatierter Stand größer als ein späterer
const blocking = (issues: PlausiIssue[], d: ReadingDraft) => !Number.isFinite(d.value) || d.value < 0 || issues.some((i) => i.kind === 'zukunft' || i.kind === 'endstand_kleiner' || i.kind === 'groesser_als_spaeter' || (i.kind === 'kleiner' && !d.swap && !d.rollover));
const issuesOf = (m: Meter, d: ReadingDraft) => (Number.isFinite(d.value) ? checkReading(m.readings, d.date, d.value, { swap: d.swap, oldEnd: Number.isFinite(d.oldEnd) ? d.oldEnd : undefined, today: todayIso() }) : []);

function saveReading(m: Meter, d: ReadingDraft): string {
  const r = addReading(m.id, { date: d.date, value: d.value, note: d.note, swap: d.swap, oldEnd: Number.isFinite(d.oldEnd) ? d.oldEnd : undefined, rollover: d.rollover });
  const ivs = intervals([...m.readings, r]);
  const iv = ivs.find((x) => x.to.id === r.id);
  if (!iv) return `${m.name}: erster Stand gespeichert – ab der nächsten Ablesung siehst du den Verbrauch.`;
  if (iv.amount === null) return `${m.name}: Stand gespeichert${d.swap ? ' (Zählerwechsel)' : ''}.`;
  return `${m.name}: ${num(iv.amount, m.unit)} seit ${fmtDate(iv.from.date)}${iv.days > 0 ? ` (${num(iv.perDay as number, m.unit)} pro Tag)` : ''}`;
}

function PlausiNotices({ meter, issues, d, set, onCorrect }: { meter: Meter; issues: PlausiIssue[]; d: ReadingDraft; set: (p: Partial<ReadingDraft>) => void; onCorrect: () => void }) {
  return (
    <>
      {issues.map((i) => {
        if (i.kind === 'kleiner' && d.rollover) return <Notice key={i.kind}>Zählerüberlauf: Das Zählwerk ist nach {num(d.rollover - 1, meter.unit, 0)} wieder bei 0 angefangen – Verbrauch = {num(d.rollover - i.prev.value + (Number.isFinite(d.value) ? d.value : 0), meter.unit, 3)}. <button type="button" className="btn small ghost" onClick={() => set({ rollover: undefined })}>Doch kein Überlauf</button></Notice>;
        if (i.kind === 'kleiner' && !d.swap) return (
          <Notice key={i.kind} kind="warn">
            Der Stand ist <strong>kleiner</strong> als bei der Ablesung vom {fmtDate(i.prev.date)} ({num(i.prev.value, meter.unit, 3)}). Ein Zähler läuft nicht rückwärts – wurde er getauscht?
            <div className="variants">
              <button type="button" className="btn primary" onClick={() => set({ swap: true })}><Repeat size={16} /> Ja, Zählerwechsel</button>
              <button type="button" className="btn" data-rollover onClick={() => set({ rollover: rolloverOf(i.prev.value) })}>Zählwerk übergelaufen ({num(rolloverOf(i.prev.value) - 1, meter.unit, 0)} → 0)</button>
              <button type="button" className="btn" onClick={onCorrect}>Nein, Eingabe korrigieren</button>
            </div>
          </Notice>
        );
        if (i.kind === 'groesser_als_spaeter') return <Notice key={i.kind} kind="error">Der Stand ist größer als bei der späteren Ablesung vom {fmtDate(i.next.date)} ({num(i.next.value, meter.unit, 3)}) – so kann es nicht sein. Datum und Zahl bitte korrigieren.</Notice>;
        if (i.kind === 'zukunft') return <Notice key={i.kind} kind="error">Das Datum liegt in der Zukunft.</Notice>;
        if (i.kind === 'endstand_kleiner') return <Notice key={i.kind} kind="error">Der Endstand des alten Zählers ist kleiner als die letzte Ablesung ({num(i.prev.value, meter.unit, 3)}).</Notice>;
        return null;
      })}
      {d.swap && (
        <Notice kind="info">
          <strong>Zählerwechsel:</strong> Die Zahl oben ist der Anfangsstand des <em>neuen</em> Zählers. Über den Wechsel wird kein negativer Verbrauch gerechnet.
          <Field label="Letzter Stand des alten Zählers (optional)" help="Wenn abgelesen: Dann zählt der Verbrauch bis zum Wechsel noch mit.">
            <NumInput value={d.oldEnd} onChange={(v) => set({ oldEnd: v })} allowEmpty ariaLabel="Endstand alter Zähler" unit={meter.unit} />
          </Field>
          <button type="button" className="btn ghost" onClick={() => set({ swap: false, oldEnd: NaN })}>Doch kein Zählerwechsel</button>
        </Notice>
      )}
    </>
  );
}

function ReadingForm({ meter }: { meter: Meter }) {
  const [d, setD] = useState<ReadingDraft>(emptyReading);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const set = (p: Partial<ReadingDraft>) => setD((x) => ({ ...x, ...p }));
  const issues = issuesOf(meter, d);
  const last = lastReading(meter);
  return (
    <Card title="Ablesung erfassen">
      <form className="meter-read" onSubmit={(e) => {
        e.preventDefault();
        if (blocking(issues, d)) return;
        try {
          const text = saveReading(meter, d);
          setMsg(text); setError('');
          reward('done', text);
          setD(emptyReading());
        } catch (err) { setError((err as Error).message); }
      }}>
        <div className="meter-read-grid">
          <Field label="Zählerstand" help={last ? `Zuletzt ${num(last.value, meter.unit, 3)} am ${fmtDate(last.date)}` : 'Erste Ablesung dieses Zählers'}>
            <span className="meter-big-num"><NumInput value={d.value} onChange={(v) => { set({ value: v }); setMsg(''); }} allowEmpty ariaLabel="Zählerstand" unit={meter.unit} placeholder="0" /></span>
          </Field>
          <Field label="Datum">
            <input type="date" value={d.date} max={todayIso()} onChange={(e) => set({ date: e.target.value || todayIso() })} />
          </Field>
        </div>
        <PlausiNotices meter={meter} issues={issues} d={d} set={set} onCorrect={() => set({ value: NaN })} />
        <Field label="Notiz (optional)">
          <input type="text" value={d.note} placeholder="z. B. geschätzt, Display schlecht lesbar" onChange={(e) => set({ note: e.target.value })} />
        </Field>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="variants">
          <button className="btn primary big-btn" type="submit" disabled={blocking(issues, d)}><Check size={22} /> Stand speichern</button>
          {!d.swap && meter.readings.length > 0 && <button type="button" className="btn ghost" onClick={() => set({ swap: true })}><Repeat size={16} /> Zähler wurde getauscht</button>}
        </div>
        {msg && <Notice kind="ok"><span role="status">{msg}</span></Notice>}
      </form>
      <details className="meter-photos">
        <summary>Foto vom Zähler (optional)</summary>
        <Photos owner={`zaehler:${meter.id}`} />
      </details>
    </Card>
  );
}

/* ───────── Auswertung ───────── */

function MeterBars({ months, unit }: { months: MonthAmount[]; unit: string }) {
  const shown = months.slice(-12);
  const byMonth = new Map(months.map((m) => [m.month, m]));
  if (shown.length === 0) return <p className="muted small">Für den Monatsverlauf braucht es mindestens zwei Ablesungen.</p>;
  const prevs = shown.map((m) => byMonth.get(prevYearMonth(m.month)));
  const max = Math.max(...shown.map((m) => m.amount), ...prevs.map((p) => p?.amount ?? 0)) || 1;
  const W = 300, H = 140, top = 14, bottom = 20, ch = H - top - bottom, slot = W / Math.max(shown.length, 6), bw = slot * 0.6;
  const y = (v: number) => top + ch - (v / max) * ch;
  return (
    <svg className="meter-bars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Monatsverbrauch der letzten ${shown.length} Monate`}>
      <line x1={0} x2={W} y1={top + ch} y2={top + ch} className="meter-bars-axis" />
      {shown.map((m, i) => {
        const x = i * slot + (slot - bw) / 2, p = prevs[i];
        return (
          <g key={m.month} data-month={m.month}>
            <rect x={x} y={y(m.amount)} width={bw} height={Math.max(0.5, top + ch - y(m.amount))} rx={2.5} className={`meter-bar ${m.complete ? '' : 'partial'}`}>
              <title>{`${monthLong(m.month)}: ${num(m.amount, unit)}${m.complete ? '' : ` (nur ${m.days} von ${m.daysInMonth} Tagen abgelesen)`}${p ? ` · Vorjahr ${num(p.amount, unit)}` : ''}`}</title>
            </rect>
            {p && <line x1={x - 2} x2={x + bw + 2} y1={y(p.amount)} y2={y(p.amount)} className="meter-prev" />}
            <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="meter-bars-label">{monthShort(m.month)}</text>
          </g>
        );
      })}
      <text x={0} y={9} className="meter-bars-label">{num(max, unit, 0)}</text>
    </svg>
  );
}

function Evaluation({ meter, factor }: { meter: Meter; factor: number }) {
  const ivs = useMemo(() => intervals(meter.readings), [meter.readings]);
  const months = useMemo(() => monthly(ivs), [ivs]);
  const known = ivs.filter((iv) => iv.amount !== null);
  const lastIv = known.at(-1);
  const an = anomaly(ivs, factor);
  const full = lastCompleteMonth(months);
  const cmp = full ? compareYear(months, full.month) : null;
  const total = known.reduce((a, iv) => a + (iv.amount as number), 0);
  const knownDays = known.reduce((a, iv) => a + iv.days, 0);
  const u = meter.unit;
  const price = meter.price;
  const years = yearly(months);
  if (meter.readings.length < 2) {
    return <Card title="Auswertung"><p className="muted">{meter.readings.length === 0 ? 'Noch keine Ablesung. Trage oben den aktuellen Stand ein.' : 'Ein Stand ist erfasst. Ab der nächsten Ablesung siehst du hier den Verbrauch.'}</p></Card>;
  }
  return (
    <Card title="Auswertung">
      <div className="stats">
        <Stat primary label="Verbrauch seit vorletzter Ablesung" value={lastIv ? num(lastIv.amount as number, u) : '–'} sub={lastIv ? `${fmtDate(lastIv.from.date)} – ${fmtDate(lastIv.to.date)}, ${lastIv.days} Tage` : 'nicht bestimmbar'} />
        <Stat label="Pro Tag" value={lastIv?.perDay != null ? num(lastIv.perDay, u) : '–'} sub={knownDays > 0 ? `Ø gesamt ${num(total / knownDays, u)} pro Tag` : undefined} />
        <Stat label={full ? `Monat ${monthLong(full.month)}` : 'Letzter voller Monat'} value={full ? num(full.amount, u) : '–'}
          sub={cmp ? `Vorjahr ${num(cmp.previous.amount, u)}${cmp.pct !== null ? ` (${cmp.pct >= 0 ? '+' : ''}${fmt(cmp.pct, 1)} %)` : ''}` : full ? 'kein Vorjahresmonat erfasst' : 'noch kein Monat ganz abgelesen'} />
        <Stat label="Erfasster Verbrauch gesamt" value={num(total, u)} sub={`über ${knownDays} Tage`} />
        {price !== undefined && lastIv && <Stat label="Kosten letzter Zeitraum" value={`${fmt((lastIv.amount as number) * price, 2)} €`} sub={`mit deinem Preis ${fmt(price, 4)} € / ${u || 'Einheit'}`} />}
      </div>
      {an?.flag === 'hoch' && <Notice kind="warn"><strong>Auffällig hoch:</strong> {num(an.latest.perDay as number, u)} pro Tag – {Number.isFinite(an.ratio) ? `das ${fmt(an.ratio, 2)}-fache` : 'vorher gab es keinen Verbrauch,'} {an.basis === 'vorjahr' ? 'desselben Zeitraums im Vorjahr' : 'des bisherigen Durchschnitts dieses Zählers'} ({num(an.avgPerDay, u)} pro Tag). Grenze: {fmt(factor, 2)}-fach (eigene Festlegung). Mögliche Gründe: Leck, Gerät läuft durch, mehr Belegung.{isWaterMeter(meter) ? ' Ob Wasser unbemerkt läuft, zeigt die Leck-Prüfung weiter unten.' : ''}</Notice>}
      {an?.flag === 'niedrig' && <Notice kind="warn"><strong>Auffällig niedrig:</strong> {num(an.latest.perDay as number, u)} pro Tag – nur {fmt(an.ratio * 100, 0)} % {an.basis === 'vorjahr' ? 'desselben Zeitraums im Vorjahr' : 'des bisherigen Durchschnitts'} ({num(an.avgPerDay, u)} pro Tag). Läuft der Zähler noch? Ablesefehler?</Notice>}
      {an && !an.flag && <Notice kind="ok">Im Rahmen der eigenen Historie (Faktor {fmt(factor, 2)}, eigene Festlegung).</Notice>}
      {an && <p className="muted small" data-meter-basis={an.basis}>{an.basis === 'vorjahr' ? 'Verglichen mit derselben Jahreszeit im Vorjahr – so fallen Heizperiode und Sommer nicht als „auffällig“ auf.' : 'Verglichen mit dem Durchschnitt aller früheren Ablesungen. Liegt erst ein Jahr Ablesungen vor, wird mit derselben Jahreszeit verglichen – bis dahin kann die Heizperiode als „hoch“ auffallen.'}</p>}
      {!an && <p className="muted small">Ob ein Verbrauch auffällig ist, zeigt sich ab drei Ablesungen – verglichen wird nur mit diesem Zähler.</p>}
      <h3 className="sub-h">Verbrauch je Monat</h3>
      <MeterBars months={months} unit={u} />
      <p className="muted small">Verbrauch zwischen zwei Ablesungen wird gleichmäßig auf die Tage verteilt. Heller Balken = Monat nur teilweise abgelesen, Strich = gleicher Monat im Vorjahr.</p>
      <details className="meter-details">
        <summary>Monatswerte als Tabelle</summary>
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Monat</th><th>Verbrauch</th><th>Vorjahr</th><th>abgelesen</th></tr></thead>
            <tbody>{[...months].reverse().map((m) => {
              const p = months.find((x) => x.month === prevYearMonth(m.month));
              return <tr key={m.month}><td>{monthLong(m.month)}</td><td>{num(m.amount, u)}</td><td>{p ? num(p.amount, u) : '–'}</td><td>{m.complete ? 'ganz' : `${m.days} von ${m.daysInMonth} Tagen`}</td></tr>;
            })}</tbody>
          </table>
        </div>
      </details>
      <h3 className="sub-h">Verbrauch je Jahr</h3>
      <div className="table-wrap">
        <table className="list" data-meter-years>
          <thead><tr><th>Jahr</th><th>Verbrauch</th><th>zum Vorjahr</th>{price !== undefined && <th>Kosten</th>}<th>abgelesen</th></tr></thead>
          <tbody>{[...years].reverse().map((y) => {
            const p = years.find((x) => Number(x.year) === Number(y.year) - 1);
            const both = y.complete && p?.complete && p.amount > 0;
            const pct = both ? ((y.amount - p.amount) / p.amount) * 100 : null;
            return <tr key={y.year} data-meter-year={y.year}><td>{y.year}</td><td>{num(y.amount, u)}</td><td>{pct !== null ? `${pct >= 0 ? '+' : ''}${fmt(pct, 1)} %` : '–'}</td>{price !== undefined && <td>{(y.amount * price).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</td>}<td>{y.complete ? 'ganzes Jahr' : `${y.days} von ${y.daysInYear} Tagen`}</td></tr>;
          })}</tbody>
        </table>
      </div>
      <p className="muted small">Der Vergleich zum Vorjahr erscheint nur, wenn beide Jahre vollständig abgelesen sind – sonst wäre er irreführend.{price !== undefined ? ' Kosten mit deinem heutigen Preis gerechnet, auch für frühere Jahre.' : ''}</p>
      <h3 className="sub-h">Zwischen den Ablesungen</h3>
      <div className="table-wrap">
        <table className="list meter-iv">
          <thead><tr><th>Zeitraum</th><th>Tage</th><th>Verbrauch</th><th>pro Tag</th></tr></thead>
          <tbody>{[...ivs].reverse().map((iv) => (
            <tr key={iv.to.id} className={an?.flag && iv === an.latest ? 'current' : ''}>
              <td>{fmtDate(iv.from.date)} – {fmtDate(iv.to.date)}{iv.swap && <span className="badge">Zählerwechsel</span>}</td>
              <td>{iv.days}</td>
              <td>{iv.amount !== null ? num(iv.amount, u) : <span className="muted">{iv.invalid ? 'unstimmig' : 'unbekannt'}</span>}</td>
              <td>{iv.perDay !== null ? num(iv.perDay, u) : '–'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Card>
  );
}

/* ───────── Detail ───────── */

function MeterDetail({ meter, rooms, factor, onBack }: { meter: Meter; rooms: HotelRoom[]; factor: number; onBack: () => void }) {
  const [edit, setEdit] = useState(false);
  const Icon = KIND_ICON[meter.kind];
  const place = placeOf(meter, rooms);
  const due = nextDue(meter.readings, meter.interval, todayIso());
  const rs = sortReadings(meter.readings).reverse();
  return (
    <>
      <div className="variants"><button className="btn ghost" onClick={onBack}><ArrowLeft size={16} /> Alle Zähler</button></div>
      <Card>
        <div className="meter-head">
          <span className={`meter-tile-icon kind-${meter.kind}`} aria-hidden><Icon size={28} /></span>
          <div>
            <h2>{meter.name}</h2>
            <p className="muted small">{[kindLabel(meter.kind), meter.unit, meter.number && `Nr. ${meter.number}`, place].filter(Boolean).join(' · ')}</p>
            {meter.note && <p className="small">{meter.note}</p>}
            {due && <p className="small">{due.overdueDays >= 0 ? <span className="badge warn">Ablesung fällig{due.overdueDays > 0 ? ` seit ${due.overdueDays} Tagen` : ''}</span> : <>Nächste Ablesung am {fmtDate(due.due)}</>}</p>}
          </div>
        </div>
      </Card>
      <ReadingForm meter={meter} />
      <Evaluation meter={meter} factor={factor} />
      {isWaterMeter(meter) && <LeakCard meter={meter} />}
      {rs.length > 0 && (
        <Card title={`Ablesungen (${rs.length})`} actions={<button className="btn small" onClick={() => exportCsv([meter], rooms, `zaehler-${fileSafe(meter.name)}-${todayIso()}.csv`)}><Download size={14} /> CSV</button>}>
          <div className="table-wrap">
            <table className="list">
              <thead><tr><th>Datum</th><th>Stand</th><th>Notiz</th><th aria-label="Aktionen" /></tr></thead>
              <tbody>{rs.map((r) => (
                <tr key={r.id} data-reading={r.id}>
                  <td>{fmtDate(r.date)}</td>
                  <td>{num(r.value, meter.unit, 3)}{r.swap && <span className="badge">neuer Zähler{typeof r.oldEnd === 'number' ? `, alter bis ${fmt(r.oldEnd, 3)}` : ''}</span>}</td>
                  <td className="small">{r.note}</td>
                  <td><button className="btn icon ghost" aria-label={`Ablesung vom ${fmtDate(r.date)} löschen`} onClick={() => { if (confirm(`Ablesung vom ${fmtDate(r.date)} löschen?`)) removeReading(meter.id, r.id); }}><Trash2 size={15} /></button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      )}
      <Card title="Zähler bearbeiten" actions={<button className="btn small" onClick={() => setEdit((v) => !v)}>{edit ? 'Schließen' : 'Bearbeiten'}</button>}>
        {edit ? (
          <MeterForm initial={meter} rooms={rooms} submitLabel="Änderungen speichern" onSubmit={(d) => {
            const name = d.name.trim();
            if (!name) throw new Error('Bitte einen Namen eingeben.');
            const p = toMeterInput(d);
            updateMeter(meter.id, { ...p, name, unit: p.unit.trim(), number: p.number.trim(), note: p.note.trim() });
            setEdit(false);
            reward('done', 'Zähler gespeichert');
          }} />
        ) : (
          <div className="variants">
            <span className="muted small grow">Name, Einheit, Raum, Ableseintervall und Preis ändern.</span>
            <button className="btn danger ghost" onClick={() => { if (confirm(`Zähler „${meter.name}“ mit allen ${meter.readings.length} Ablesungen löschen?`)) { removeMeter(meter.id); onBack(); } }}><Trash2 size={16} /> Zähler löschen</button>
          </div>
        )}
      </Card>
    </>
  );
}

/* ───────── Ablese-Runde ───────── */

interface RoundState { running: boolean; ids: string[]; index: number; results: Record<string, 'erfasst' | 'uebersprungen'>; startedAt: string; onlyDue: boolean }
const EMPTY_ROUND: RoundState = { running: false, ids: [], index: 0, results: {}, startedAt: '', onlyDue: false };
function loadRound(): RoundState {
  const r = readJson<Partial<RoundState>>(ROUND_KEY, {});
  return { ...EMPTY_ROUND, ...r, ids: Array.isArray(r.ids) ? r.ids.filter((x) => typeof x === 'string') : [], results: r.results && typeof r.results === 'object' ? r.results : {}, index: typeof r.index === 'number' && r.index >= 0 ? r.index : 0 };
}

function Round({ meters, rooms, onOpen }: { meters: Meter[]; rooms: HotelRoom[]; onOpen: (id: string) => void }) {
  const [st, setSt] = useState<RoundState>(loadRound);
  const save = (p: Partial<RoundState>) => setSt((s) => { const n = { ...s, ...p }; writeJson(ROUND_KEY, n); return n; });
  const c = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  const ordered = [...meters].sort((a, b) => c.compare(placeOf(a, rooms), placeOf(b, rooms)) || c.compare(a.name, b.name));
  const dueIds = new Set(dueMeters(meters).map((d) => d.meter.id));
  const pick = (onlyDue: boolean) => ordered.filter((m) => !onlyDue || dueIds.has(m.id)).map((m) => m.id);
  // Zähler, die während einer Runde gelöscht wurden, fallen heraus
  const ids = st.ids.filter((id) => meters.some((m) => m.id === id));

  if (meters.length === 0) {
    return <Card><p>Für die Ablese-Runde zuerst die Zähler anlegen.</p><Link className="btn primary" to="/zaehler?ansicht=neu">Zähler anlegen</Link></Card>;
  }
  const done = st.running && st.index >= ids.length;
  if (!st.running || done) {
    const n = (k: 'erfasst' | 'uebersprungen') => Object.values(st.results).filter((r) => r === k).length;
    if (done) {
      return (
        <Card title="Ablese-Runde fertig">
          <div className="stats">
            <Stat primary label="Abgelesen" value={n('erfasst')} />
            <Stat label="Übersprungen" value={n('uebersprungen')} />
            <Stat label="Zähler in der Runde" value={ids.length} />
          </div>
          <div className="variants">
            <button className="btn primary" onClick={() => save({ ...EMPTY_ROUND })}><RotateCcw size={16} /> Neue Runde</button>
            {ids[0] && <button className="btn" onClick={() => onOpen(ids[0])}>Auswertung ansehen</button>}
          </div>
        </Card>
      );
    }
    const paused = st.ids.length > 0 && st.index > 0 && st.index < ids.length;
    const next = paused ? meters.find((m) => m.id === ids[st.index]) : undefined;
    return (
      <Card>
        {!paused && (
          <div className="field">
            <span className="field-label">Welche Zähler?</span>
            <div className="choice-row" role="group" aria-label="Zähler für die Runde">
              <button type="button" className={`choice-btn ${!st.onlyDue ? 'on' : ''}`} aria-pressed={!st.onlyDue} onClick={() => save({ onlyDue: false })}>Alle Zähler ({meters.length})</button>
              <button type="button" className={`choice-btn ${st.onlyDue ? 'on' : ''}`} aria-pressed={st.onlyDue} disabled={dueIds.size === 0} onClick={() => save({ onlyDue: true })}>Nur fällige ({dueIds.size})</button>
            </div>
          </div>
        )}
        <p className="muted small">Zähler für Zähler: Stand eintippen, „Speichern &amp; weiter“. Reihenfolge nach Raum und Name. Der Fortschritt bleibt gespeichert – du kannst jederzeit unterbrechen.</p>
        <button className="btn primary big-btn" onClick={() => {
          if (paused) save({ running: true });
          else {
            const list = pick(st.onlyDue && dueIds.size > 0);
            save({ running: true, ids: list, index: 0, results: {}, startedAt: new Date().toISOString() });
          }
          reward('tick');
        }}>
          <ListChecks size={22} /> {paused && next ? `Weiter bei ${next.name}` : 'Ablese-Runde starten'}
        </button>
        {paused && <button className="btn ghost" onClick={() => save({ ...EMPTY_ROUND, onlyDue: st.onlyDue })}><RotateCcw size={16} /> Von vorn</button>}
      </Card>
    );
  }

  const meter = meters.find((m) => m.id === ids[st.index])!;
  const step = (result: 'erfasst' | 'uebersprungen', text?: string) => {
    const last = st.index + 1 >= ids.length;
    reward(last ? 'big' : result === 'erfasst' ? 'done' : 'tick', last ? 'Ablese-Runde geschafft!' : text);
    save({ index: st.index + 1, results: { ...st.results, [meter.id]: result } });
    window.scrollTo?.({ top: 0 });
  };
  return (
    <div className="round" data-round-meter={meter.name}>
      <div className="round-top no-print">
        <button className="btn ghost" onClick={() => save({ running: false })}><ArrowLeft size={16} /> Pause</button>
        <div className="round-progress" aria-label={`Zähler ${st.index + 1} von ${ids.length}`}><span style={{ width: `${(st.index / ids.length) * 100}%` }} /><b>Zähler {st.index + 1} von {ids.length}</b></div>
        {st.index > 0 && <button className="btn ghost" onClick={() => save({ index: st.index - 1 })}>Zurück</button>}
      </div>
      <RoundStep key={meter.id} meter={meter} place={placeOf(meter, rooms)} onSaved={(t) => step('erfasst', t)} onSkip={() => step('uebersprungen')} />
    </div>
  );
}

function RoundStep({ meter, place, onSaved, onSkip }: { meter: Meter; place: string; onSaved: (text: string) => void; onSkip: () => void }) {
  const [d, setD] = useState<ReadingDraft>(emptyReading);
  const [error, setError] = useState('');
  const set = (p: Partial<ReadingDraft>) => setD((x) => ({ ...x, ...p }));
  const issues = issuesOf(meter, d);
  const last = lastReading(meter);
  const Icon = KIND_ICON[meter.kind];
  const today = todayIso();
  const already = last?.date === today;
  return (
    <Card>
      <div className="round-head">
        <div>
          <h2>{meter.name}</h2>
          <p className="muted">{[kindLabel(meter.kind), meter.number && `Nr. ${meter.number}`, place].filter(Boolean).join(' · ')}</p>
        </div>
        <span className={`meter-tile-icon kind-${meter.kind}`} aria-hidden><Icon size={30} /></span>
      </div>
      {meter.note && <p className="small">{meter.note}</p>}
      <p className="small">{last ? <>Letzter Stand: <strong>{num(last.value, meter.unit, 3)}</strong> am {fmtDate(last.date)} ({daysBetween(last.date, today)} Tage her)</> : 'Erste Ablesung dieses Zählers.'}</p>
      {already && <Notice kind="info">Heute wurde dieser Zähler schon abgelesen – du kannst ihn überspringen.</Notice>}
      <form onSubmit={(e) => {
        e.preventDefault();
        if (blocking(issues, d)) return;
        try { onSaved(saveReading(meter, d)); } catch (err) { setError((err as Error).message); }
      }}>
        <label className="meter-round-input">
          <span className="field-label">Stand ablesen</span>
          <span className="meter-big-num xl"><NumInput value={d.value} onChange={(v) => set({ value: v })} allowEmpty ariaLabel="Zählerstand" unit={meter.unit} placeholder="0" /></span>
        </label>
        <PlausiNotices meter={meter} issues={issues} d={d} set={set} onCorrect={() => set({ value: NaN })} />
        <details className="meter-details">
          <summary>Datum, Notiz, Foto, Zählerwechsel</summary>
          <div className="form-grid">
            <Field label="Datum"><input type="date" value={d.date} max={today} onChange={(e) => set({ date: e.target.value || today })} /></Field>
            <Field label="Notiz (optional)"><input type="text" value={d.note} onChange={(e) => set({ note: e.target.value })} /></Field>
          </div>
          {!d.swap && meter.readings.length > 0 && <button type="button" className="btn ghost" onClick={() => set({ swap: true })}><Repeat size={16} /> Zähler wurde getauscht</button>}
          <Photos owner={`zaehler:${meter.id}`} />
        </details>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="round-actions">
          <button className="btn primary big-btn" type="submit" disabled={blocking(issues, d)}><Check size={22} /> Speichern &amp; weiter</button>
          <button className="btn big-btn" type="button" onClick={onSkip}><SkipForward size={22} /> Überspringen</button>
        </div>
      </form>
    </Card>
  );
}
