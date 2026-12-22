import { COARSE_THREADS } from '../data/threadData';
import { fmt } from '../core/num';
import { coreDrill, GEAR_JOBS, GEAR_METALS, GEAR_SOURCE, suggestGear, targetFor, type GearJob, type GearMetal, type Target } from '../calc/gearAdvisor';
import { createStore, useStore } from '../store/storage';
import { Card, Notice, NumField, Stat } from '../ui/components';
import { useState } from 'react';

/** Höchstdrehzahl je Gang der eigenen Maschine (aus der Betriebsanleitung); bleibt gespeichert */
export const gearStore = createStore<{ gears: (number | null)[] }>('wp.gears', { gears: [null, null, null, null] }, (raw) => {
  const g = (raw as { gears?: unknown })?.gears;
  return { gears: [0, 1, 2, 3].map((i) => (Array.isArray(g) && typeof g[i] === 'number' && g[i] > 0 ? (g[i] as number) : null)) };
});

const rpm = (n: number) => `${fmt(Math.round(n / 10) * 10, 0)} 1/min`;
function Advice({ title, d, t, gears }: { title: string; d: number; t: Target | null; gears: (number | null)[] }) {
  if (!t) return <Notice kind="warn">Für diese Kombination ist kein Richtwert hinterlegt – bitte die Drehzahl laut Werkzeughersteller nehmen.</Notice>;
  const a = suggestGear(gears, t);
  return (
    <div className="gear-advice" data-gear-advice>
      <h3 className="sub-h">{title}</h3>
      <div className="stats">
        <Stat label="Soll-Drehzahl" value={`${rpm(t.rpmMin)} – ${rpm(t.rpmMax)}`} sub={`Ø ${fmt(d, 1)} mm · Schnittgeschwindigkeit ${t.vc.min}–${t.vc.max} m/min (Richtwert)`} />
        {a.kind === 'gang' ? <Stat primary label="Vorschlag" value={`Gang ${a.gear}`} sub={`Höchstdrehzahl dieses Gangs ${rpm(a.gearMax!)}`} /> : <Stat label="Vorschlag" value="Gänge eintragen" sub="siehe oben: Höchstdrehzahl je Gang" />}
      </div>
      {a.kind === 'keine-angaben' && <p className="muted small" data-gear-none>Welcher Gang passt, hängt von deiner Maschine ab. Trage oben ein, wie schnell jeder Gang maximal dreht (steht in der Betriebsanleitung) – dann schlage ich dir einen Gang vor. Bis dahin gilt: je größer das Werkzeug, desto niedriger der Gang.</p>}
      {a.tooSlow && <Notice kind="warn">Selbst der schnellste Gang erreicht die Soll-Drehzahl nicht ({rpm(t.rpmMin)}). Es geht trotzdem, braucht aber länger – oder ein kleineres Werkzeug nehmen.</Notice>}
      {a.tooFast && <Notice>Schon der kleinste Gang ist schneller als nötig: den Abzug nur leicht drücken, damit die Drehzahl niedrig bleibt.</Notice>}
    </div>
  );
}

/** „Welcher Gang?“ für Akkuschrauber mit Gängen – Metall: Bohren, Stufenbohrer, Bohrkrone, Gewinde schneiden. */
export function GearAdvisor() {
  const { gears } = useStore(gearStore);
  const [job, setJob] = useState<GearJob>('bohren'), [metal, setMetal] = useState<GearMetal>('stahl'), [d, setD] = useState(8), [ti, setTi] = useState(COARSE_THREADS.findIndex((x) => x.d === 8));
  const [gearsOpen, setGearsOpen] = useState(() => gears.every((g) => g === null));
  const th = COARSE_THREADS[ti] ?? COARSE_THREADS[0];
  const core = coreDrill(th.d, th.p, th.drill);
  const setGear = (i: number, v: number) => gearStore.set((s) => ({ gears: s.gears.map((x, k) => (k === i ? (v > 0 ? v : null) : x)) }));
  return (
    <Card title="Akkuschrauber mit Gängen: Welcher Gang?">
      <p className="muted">Für Metall: sag, was du machst – du bekommst die passende Drehzahl und einen Gang für deine Maschine.</p>
      <div className="field"><span className="field-label">Was machst du?</span>
        <div className="choice-row" role="group" aria-label="Arbeit">{GEAR_JOBS.map((j) => <button key={j.id} type="button" data-gear-job={j.id} className={`choice-btn ${job === j.id ? 'on' : ''}`} aria-pressed={job === j.id} onClick={() => setJob(j.id)}>{j.label}<span className="small muted"> – {j.sub}</span></button>)}</div>
      </div>
      <div className="field" style={{ marginTop: '0.6rem' }}><span className="field-label">In welches Metall?</span>
        <div className="choice-row" role="group" aria-label="Metall">{GEAR_METALS.map((m) => <button key={m.id} type="button" data-gear-metal={m.id} className={`choice-btn ${metal === m.id ? 'on' : ''}`} aria-pressed={metal === m.id} onClick={() => setMetal(m.id)}>{m.label}</button>)}</div>
      </div>
      <div className="form-grid" style={{ marginTop: '0.6rem' }}>
        {job === 'gewinde'
          ? <label className="field"><span className="field-label">Welches Gewinde?</span><select aria-label="Gewinde" data-gear-thread value={ti} onChange={(e) => setTi(Number(e.target.value))}>{COARSE_THREADS.filter((x) => x.d >= 3 && x.d <= 20).map((x) => <option key={x.d} value={COARSE_THREADS.indexOf(x)}>M{x.d} (Steigung {fmt(x.p, 2)})</option>)}</select></label>
          : <NumField label={job === 'krone' ? 'Durchmesser der Bohrkrone' : job === 'stufen' ? 'Größter Durchmesser der Stufe' : 'Durchmesser des Lochs'} unit="mm" value={d} onChange={setD} />}
      </div>
      <details className="advanced" open={gearsOpen} onToggle={(e) => setGearsOpen(e.currentTarget.open)}>
        <summary>Meine Maschine: wie schnell dreht jeder Gang? ({gears.filter((g) => g !== null).length} von 4 eingetragen)</summary>
        <p className="muted small">Höchstdrehzahl je Gang aus der Betriebsanleitung deines Geräts (leer lassen, was du nicht weißt). Wird auf diesem Gerät gespeichert.</p>
        <div className="form-grid">{gears.map((g, i) => <NumField key={i} label={`Gang ${i + 1}`} unit="1/min" allowEmpty value={g ?? NaN} onChange={(v) => setGear(i, v)} />)}</div>
      </details>
      {job === 'gewinde' ? (
        <>
          <Advice title={`1. Kernloch bohren: Ø ${fmt(core, 1)} mm (Spiralbohrer)`} d={core} t={targetFor('bohren', metal, core)} gears={gears} />
          <Advice title={`2. Gewinde M${th.d} schneiden`} d={th.d} t={targetFor('gewinde', metal, th.d)} gears={gears} />
          <Notice>Gewindebohrer reißen leicht ab. Möglichst im kleinsten Gang und mit Gefühl arbeiten, Schneidöl nehmen, nach jeder halben bis ganzen Umdrehung kurz zurückdrehen (Späne brechen). Hat dein Gerät eine einstellbare Kupplung, die niedrig einstellen. Der Kernlochwert ist ein Tabellenwert (DIN 336, nicht gegen die Norm geprüft).</Notice>
        </>
      ) : <Advice title={`Gang für Ø ${fmt(d, 1)} mm`} d={d} t={targetFor(job, metal, d)} gears={gears} />}
      <Notice>Richtwerte: {GEAR_SOURCE}. Die Angaben des Werkzeugherstellers und der Betriebsanleitung gehen vor. Gang nur im Stillstand wechseln. Werkstück fest einspannen; bei großen Durchmessern immer in niedrigem Gang. Keine geprüfte Sicherheitsaussage.</Notice>
    </Card>
  );
}
