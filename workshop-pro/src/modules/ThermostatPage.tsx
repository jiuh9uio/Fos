import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, CircleHelp, ExternalLink, TriangleAlert } from 'lucide-react';
import { classifyValve, fmtDia, nearestPitch, pitchFromTurns, type ValveMatch } from '../calc/thermostat';
import { VALVE_TYPES, type Mount, type ValveType } from '../data/thermostatValves';
import { Card, Field, Notice, PageHeader, Tabs } from '../ui/components';
import { LabelShortcuts } from './print/LabelShortcuts';
import './thermostat.css';

export const THERMOSTAT_MODULE = 'thermostat';
type View = 'erkennen' | 'alle';

/** Skizze des Ventilanschlusses von der Seite (nicht maßstäblich): Hals mit Gewinde oder Kerben, Stift, Maßlinie. */
export function ValveSketch({ t }: { t: ValveType }) {
  const d = t.dia ? (t.dia.min + t.dia.max) / 2 : 28;
  const w = Math.max(70, Math.min(130, d * 3.4)), cx = 130, x0 = cx - w / 2, x1 = cx + w / 2;
  const neckTop = 92, neckBot = 160, pinH = t.pinOut ? 46 : 22;
  const thread = t.mount === 'gewinde';
  const kindText = thread ? (t.thread ?? 'Gewinde') : t.mount === 'beides' ? (t.threadAlt ? `Klemm oder ${t.threadAlt.thread}` : 'Bauweise unbekannt') : 'Klemm';
  const lines: number[] = [];
  if (thread) { const step = t.pitch && t.pitch < 1.2 ? 6 : t.pitch && t.pitch > 1.7 ? 11 : 8; for (let y = neckTop + 6; y < neckBot - 4; y += step) lines.push(y); }
  return (
    <svg className="valve-sketch" viewBox="0 0 260 230" role="img" aria-label={`Skizze ${t.name}`} data-valve-sketch={t.id}>
      {/* Ventilkörper mit Rohranschlüssen */}
      <rect x="40" y="160" width="180" height="40" rx="8" className="vs-body" />
      <rect x="8" y="170" width="34" height="20" className="vs-body" />
      <rect x="218" y="170" width="34" height="20" className="vs-body" />
      {/* Anschluss-Hals */}
      <rect x={x0} y={neckTop} width={w} height={neckBot - neckTop} rx="3" className="vs-neck" />
      {lines.map((y) => <line key={y} x1={x0} y1={y + 4} x2={x1} y2={y} className="vs-thread" />)}
      {t.notches && [0.2, 0.4, 0.6, 0.8].map((f) => <rect key={f} x={x0 + w * f - 3} y={neckTop} width="6" height="12" className="vs-notch" />)}
      {/* Stift */}
      <rect x={cx - 4} y={neckTop - pinH} width="8" height={pinH} rx="2" className="vs-pin" />
      {/* Maßlinie Durchmesser */}
      <line x1={x0} y1="72" x2={x0} y2={neckTop - 2} className="vs-ext" /><line x1={x1} y1="72" x2={x1} y2={neckTop - 2} className="vs-ext" />
      <line x1={x0} y1="78" x2={x1} y2="78" className="vs-dim" markerStart="url(#vs-a)" markerEnd="url(#vs-a)" />
      <text x={cx} y={t.pinOut ? 30 : 66} className="vs-label" textAnchor="middle">{t.dia ? `Ø ca. ${fmtDia(t.dia)} mm` : 'Ø nicht bekannt'}</text>
      {/* Bezeichnung */}
      <text x={Math.min(x1 + 8, 196)} y={neckTop + 34} className="vs-small">{kindText}</text>
      {t.notches && <text x={x1 + 8} y={neckTop + 50} className="vs-small">Kerben</text>}
      {t.pinOut && <text x={cx + 10} y={neckTop - pinH + 12} className="vs-small">Stift weit heraus</text>}
      <defs><marker id="vs-a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="vs-arrow" /></marker></defs>
      <text x="130" y="224" className="vs-small" textAnchor="middle">Skizze, nicht maßstäblich</text>
    </svg>
  );
}

function TypeCard({ t, match }: { t: ValveType; match?: ValveMatch }) {
  return (
    <article className="valve-card" data-valve={t.id}>
      <ValveSketch t={t} />
      <div className="valve-info">
        <h3>{t.name}</h3>
        <p className="valve-need" data-valve-need><b>Was du brauchst:</b> {t.need}</p>
        {t.parts.length > 0 && <p className="small"><b>Adapter laut Quellen:</b> {t.parts.join(' · ')}</p>}
        <p className="small"><b>Erkennen:</b> {t.look}</p>
        <p className="small"><b>Hersteller:</b> {t.makers.join(', ')}</p>
        {t.closing && <p className="small"><b>Schließmaß:</b> {t.closing}</p>}
        {match && match.why.length > 0 && <p className="small valve-why"><Check size={14} aria-hidden /> {match.why.join(' · ')}</p>}
        {t.note && <p className="small muted">{t.note}</p>}
        {t.conflict && <p className="small valve-conflict"><TriangleAlert size={14} aria-hidden /> {t.conflict}</p>}
        <p className="small muted">Quellen: {t.sources.map((s, i) => <span key={s.url}>{i > 0 && ' · '}<a href={s.url} target="_blank" rel="noreferrer">{s.label} <ExternalLink size={11} aria-hidden /></a></span>)}</p>
      </div>
    </article>
  );
}

function Choice<T extends string>({ value, onChange, options, name }: { value: T | ''; onChange: (v: T | '') => void; options: [T, string][]; name: string }) {
  return (
    <div className="row-actions" role="group" aria-label={name}>
      {options.map(([v, label]) => <button key={v} type="button" className={`choice-btn ${value === v ? 'on' : ''}`} aria-pressed={value === v} data-choice={`${name}:${v}`} onClick={() => onChange(value === v ? '' : v)}>{label}</button>)}
    </div>
  );
}

function Identify() {
  const [mount, setMount] = useState<Mount | ''>('');
  const [dia, setDia] = useState('');
  const [turns, setTurns] = useState('');
  const [pin, setPin] = useState<'ja' | 'nein' | ''>('');
  const [brand, setBrand] = useState('');
  const d = dia.trim() ? Number(dia.replace(',', '.')) : null;
  const diaBad = d !== null && !(Number.isFinite(d) && d > 0);
  const turnsBad = turns.trim() !== '' && !(Number(turns.replace(',', '.')) > 0);
  const tp = turns.trim() && !turnsBad ? pitchFromTurns(Number(turns.replace(',', '.'))) : null;
  const pitch = tp === null ? null : nearestPitch(tp);
  const matches = classifyValve({ mount: mount || null, dia: d !== null && Number.isFinite(d) ? d : null, pitch, pinOut: pin ? pin === 'ja' : null, brand });
  const any = !!(mount || d !== null || pitch !== null || pin || brand.trim());
  const top = matches.slice(0, 3);
  const unsure = top.length > 1 && top[0].score - top[1].score < 2;
  return (
    <>
      <Notice>So kommst du an den Anschluss: Thermostatkopf ganz aufdrehen, dann die Überwurfmutter oder Klemmschraube lösen und den Kopf abziehen. Das Ventil bleibt dabei dicht – es läuft kein Wasser aus.</Notice>
      <Card title="1. Hat der Anschluss ein Gewinde?">
        <Choice name="bauweise" value={mount} onChange={(v) => { setMount(v); if (v !== 'gewinde') setTurns(''); if (v !== 'klemm') setPin(''); }} options={[['gewinde', 'Ja – Außengewinde, Kopf wird aufgeschraubt'], ['klemm', 'Nein – glatter Hals, Kopf wird geklemmt']]} />
      </Card>
      <Card title="2. Wie dick ist der Anschluss?">
        <Field label="Außendurchmesser in mm" help="Mit Schieblehre außen messen, beim Gewinde über die Spitzen. Auf 1 mm genau reicht.">
          <input type="text" inputMode="decimal" aria-label="Durchmesser in mm" placeholder="z. B. 30" value={dia} onChange={(e) => setDia(e.target.value)} />
        </Field>
        {diaBad && <p className="small bad-text" data-th-error="dia">Bitte eine Zahl eingeben, z. B. 30.</p>}
        <div className="row-actions">{[20, 23, 26, 28, 30, 32, 34].map((v) => <button key={v} type="button" className={`choice-btn small ${dia === String(v) ? 'on' : ''}`} data-dia={v} onClick={() => setDia(String(v))}>{v} mm</button>)}</div>
      </Card>
      {mount !== 'klemm' && (
        <Card title="3. Wie fein ist das Gewinde? (freiwillig)">
          <Field label="Gewindegänge auf 1 cm" help="Lineal anlegen und die Gewindespitzen auf 10 mm zählen.">
            <input type="text" inputMode="decimal" aria-label="Gewindegänge auf 1 cm" placeholder="z. B. 7" value={turns} onChange={(e) => setTurns(e.target.value)} />
          </Field>
          {turnsBad && <p className="small bad-text" data-th-error="turns">Bitte eine Zahl eingeben, z. B. 7.</p>}
          <div className="row-actions"><button type="button" className={`choice-btn small ${turns === '7' ? 'on' : ''}`} onClick={() => setTurns('7')}>knapp 7 Gänge (normal)</button><button type="button" className={`choice-btn small ${turns === '10' ? 'on' : ''}`} onClick={() => setTurns('10')}>etwa 10 Gänge (fein)</button></div>
          {tp !== null && <p className="small" data-pitch>Steigung ca. {String(tp).replace('.', ',')} mm{pitch !== null ? ` → ${String(pitch).replace('.', ',')} mm` : ' – passt zu keinem üblichen Maß, bitte nachzählen'}</p>}
        </Card>
      )}
      {mount === 'klemm' && (
        <Card title="3. Steht der Stift weit heraus?">
          <Choice name="stift" value={pin} onChange={setPin} options={[['ja', 'Ja, deutlich (mehrere Millimeter über dem Rand)'], ['nein', 'Nein, kaum']]} />
        </Card>
      )}
      <Card title="4. Was steht auf dem Ventil? (freiwillig)">
        <Field label="Aufdruck / Hersteller"><input type="text" aria-label="Aufdruck auf dem Ventil" placeholder="z. B. Danfoss RA, Heimeier, Herz" value={brand} onChange={(e) => setBrand(e.target.value)} /></Field>
        <div className="row-actions">{['Heimeier', 'Oventrop', 'Danfoss', 'Herz', 'Honeywell', 'Comap', 'Giacomini', 'Ista'].map((b) => <button key={b} type="button" className={`choice-btn small ${brand === b ? 'on' : ''}`} onClick={() => setBrand(brand === b ? '' : b)}>{b}</button>)}</div>
      </Card>
      <Card title="Ergebnis">
        {!any ? <p className="muted"><CircleHelp size={16} aria-hidden /> Beantworte oben, was du siehst – das Ergebnis erscheint sofort.</p>
          : !top.length ? <Notice kind="warn"><span data-valve-none>Keine bekannte Bauweise passt zu diesen Angaben. Bitte Durchmesser nachmessen oder ein Foto vom Ventil beim Fachhandel zeigen.</span></Notice>
          : <>
            {unsure && <Notice kind="warn">Noch nicht eindeutig – mehrere Bauweisen kommen in Frage. Ergänze den Durchmesser, die Gewindegänge oder den Aufdruck.</Notice>}
            <div className="valve-list" data-valve-result>{top.map((m) => <TypeCard key={m.type.id} t={m.type} match={m} />)}</div>
          </>}
        <p className="small muted">Maße sind Circa-Werte aus Hersteller- und Händlerangaben, nicht selbst nachgemessen. Vor dem Kauf eines Adapters den Kopf-Hersteller und das Ventil prüfen.</p>
      </Card>
    </>
  );
}

function All() {
  const [rare, setRare] = useState(false);
  const list = VALVE_TYPES.filter((t) => rare || t.common);
  return (
    <>
      <p className="muted">Die häufigsten Anschlüsse zuerst. Fast alle Thermostatköpfe haben M30 × 1,5 – für alles andere gibt es Adapter.</p>
      <div className="valve-list">{list.map((t) => <TypeCard key={t.id} t={t} />)}</div>
      <button type="button" className="btn" data-valve-rare onClick={() => setRare(!rare)}>{rare ? 'Nur die häufigen zeigen' : `Alle ${VALVE_TYPES.length} Bauweisen zeigen (auch seltene)`}</button>
    </>
  );
}

/** Thermostatventile: Anschluss erkennen, alle Bauweisen mit Skizze, passender Adapter. */
export default function ThermostatPage() {
  const [p, setP] = useSearchParams();
  const view: View = p.get('ansicht') === 'alle' ? 'alle' : 'erkennen';
  return (
    <div className="thermostat">
      <PageHeader moduleId={THERMOSTAT_MODULE} title="Thermostatventile" subtitle="Welcher Anschluss ist am Heizkörper? Welcher Thermostatkopf und welcher Adapter passt?" />
      <Tabs<View> value={view} onChange={(v) => setP(new URLSearchParams({ ansicht: v }))} tabs={[{ id: 'erkennen', label: 'Ventil erkennen' }, { id: 'alle', label: 'Alle Bauweisen' }]} />
      {view === 'erkennen' ? <Identify /> : <All />}
      <LabelShortcuts cat="Sanitär, Heizung & Kühlung" sub="armaturen" only={['ventil']} title="Ventile beschriften" />
    </div>
  );
}
