import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Play, Trash2, X } from 'lucide-react';
import { durationText, LEAK_GOOD_MINUTES, LEAK_MIN_MINUTES, leakResult, litres, type LeakPoint } from '../calc/leak';
import { fmt } from '../core/num';
import { cardPoints, useEmergency } from '../store/emergency';
import { cancelLeakTest, finishLeakTest, removeLeakTest, startLeakTest, useLeak, type LeakTest } from '../store/leak';
import type { Meter } from '../store/meters';
import { Card, Field, Notice, NumInput } from '../ui/components';

export const isWaterMeter = (m: Pick<Meter, 'kind'>) => m.kind === 'wasser_kalt' || m.kind === 'wasser_warm';
const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const amount = (v: number, unit: string) => {
  const l = litres(v, unit);
  return l !== null ? `${fmt(l, 1)} Liter` : `${fmt(v, 3)}${unit ? ` ${unit}` : ''}`;
};

/** Text zum Ergebnis einer abgeschlossenen Prüfung. */
function Result({ meter, start, end }: { meter: Meter; start: LeakPoint; end: LeakPoint }) {
  const em = useEmergency();
  const r = leakResult(start, end);
  const tap = cardPoints(em).find((p) => p.point.kind === 'wasser')?.point.place;
  const price = meter.price;
  if (r.verdict === 'dicht') {
    return (
      <Notice kind="ok">
        <strong>Kein Wasser geflossen.</strong> In {durationText(r.minutes)} hat sich der Zähler nicht bewegt – in dieser Zeit kein Hinweis auf ein Leck.
        {r.minutes < LEAK_GOOD_MINUTES && <> Die Prüfung war kurz: Sehr kleine Lecks (tropfender Hahn) zeigt der Zähler erst nach längerer Zeit. Am sichersten über Nacht wiederholen.</>}
      </Notice>
    );
  }
  if (r.verdict !== 'fluss') return null;
  return (
    <Notice kind="warn">
      <span data-leak-alarm>
        <strong>Achtung – es ist Wasser geflossen:</strong> {amount(r.diff, meter.unit)} in {durationText(r.minutes)}.
        {r.perDay !== null && <> Hochgerechnet wären das {amount(r.perDay, meter.unit)} am Tag{price !== undefined ? ` (etwa ${(r.perDay * price).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € am Tag mit deinem Preis)` : ''}.</>}
      </span>
      <br />Wenn wirklich niemand Wasser benutzt hat, ist irgendwo etwas undicht. Häufig: laufender WC-Spülkasten, tropfender Hahn, Sicherheitsventil am Warmwasserspeicher – oder ein undichtes Rohr.
      <br /><strong>Was jetzt?</strong> Siehst du Wasser an Wand, Decke oder Boden: Haupthahn zudrehen und einen Sanitär-Fachbetrieb rufen. {tap ? <>Haupthahn laut deiner Notfallkarte: <strong>{tap}</strong>. </> : <>Wo der Haupthahn ist, kannst du in der <Link to="/notfall">Notfallkarte</Link> eintragen. </>}
      Siehst du nichts: WC-Spülkästen und Hähne ansehen, dann die Prüfung wiederholen.
    </Notice>
  );
}

/** Rohrbruch-Melder: geführte Leck-Prüfung am Wasserzähler in drei Schritten. */
export function LeakCard({ meter }: { meter: Meter }) {
  const db = useLeak();
  const running = db.running[meter.id];
  const tests = db.done.filter((t) => t.meterId === meter.id).reverse();
  const [value, setValue] = useState<number>(NaN);
  const [error, setError] = useState('');
  const [fresh, setFresh] = useState<LeakTest | null>(null);
  const unit = meter.unit || 'Einheit';

  const start = () => {
    if (!Number.isFinite(value) || value < 0) { setError('Bitte zuerst den Zählerstand eintippen.'); return; }
    startLeakTest(meter.id, value); setValue(NaN); setError(''); setFresh(null);
  };
  const finish = () => {
    if (!running) return;
    if (!Number.isFinite(value) || value < 0) { setError('Bitte den Zählerstand von jetzt eintippen.'); return; }
    const r = leakResult(running, { at: new Date().toISOString(), value });
    if (r.verdict === 'ungueltig') { setError('Der neue Stand ist kleiner als der Stand vom Start. Ein Wasserzähler läuft nicht rückwärts – bitte noch einmal ablesen.'); return; }
    if (r.verdict === 'zu_kurz') { setError(`Die Prüfung läuft erst ${r.minutes} Minuten. Bitte mindestens ${LEAK_MIN_MINUTES} Minuten warten – besser ${LEAK_GOOD_MINUTES / 60} Stunden oder über Nacht.`); return; }
    setFresh(finishLeakTest(meter.id, value)); setValue(NaN); setError('');
  };

  return (
    <Card title="Rohrbruch-Melder (Leck-Prüfung)">
      <div data-leak-card>
        <p className="muted small"><Droplets size={14} aria-hidden /> So findest du heraus, ob irgendwo unbemerkt Wasser läuft: Zählerstand notieren, eine Weile kein Wasser benutzen, wieder ablesen. Bewegt sich der Zähler trotzdem, ist etwas undicht.</p>
        {!running ? (
          <>
            <ol className="leak-steps">
              <li>Alle Wasserhähne zu. Waschmaschine und Spülmaschine laufen nicht. Niemand spült oder duscht.</li>
              <li>Zählerstand ablesen – <strong>mit allen Stellen hinter dem Komma</strong> (die roten Ziffern oder kleinen Zeiger).</li>
              <li>Hier eintippen und „Prüfung starten" drücken. Später wiederkommen.</li>
            </ol>
            <div className="leak-row">
              <Field label={`Zählerstand jetzt (${unit})`} help="z. B. 1234,567"><NumInput value={value} onChange={setValue} allowEmpty ariaLabel="Zählerstand zum Start der Leck-Prüfung" unit={meter.unit} /></Field>
              <button type="button" className="btn primary" data-leak-start onClick={start}><Play size={16} /> Prüfung starten</button>
            </div>
          </>
        ) : (
          <>
            <Notice kind="info"><strong>Prüfung läuft</strong> seit {when(running.at)} – Start bei {fmt(running.value, 3)} {meter.unit}. Bitte bis zum zweiten Ablesen kein Wasser benutzen. Am besten {LEAK_GOOD_MINUTES / 60} Stunden warten oder über Nacht.</Notice>
            <div className="leak-row">
              <Field label={`Zählerstand jetzt (${unit})`} help="wieder mit allen Stellen hinter dem Komma"><NumInput value={value} onChange={setValue} allowEmpty ariaLabel="Zählerstand zum Ende der Leck-Prüfung" unit={meter.unit} /></Field>
              <button type="button" className="btn primary" data-leak-finish onClick={finish}>Ergebnis zeigen</button>
              <button type="button" className="btn ghost" data-leak-cancel onClick={() => { cancelLeakTest(meter.id); setError(''); }}><X size={16} /> Abbrechen</button>
            </div>
          </>
        )}
        {error && <Notice kind="warn"><span data-leak-error>{error}</span></Notice>}
        {fresh && <div data-leak-result><Result meter={meter} start={fresh.start} end={fresh.end} /></div>}
        {tests.length > 0 && (
          <>
            <h3 className="sub-h">Bisherige Prüfungen</h3>
            <div className="table-wrap">
              <table className="list" data-leak-history>
                <thead><tr><th>Wann</th><th>Dauer</th><th>Geflossen</th><th>Ergebnis</th><th aria-label="Aktionen" /></tr></thead>
                <tbody>{tests.map((t) => {
                  const r = leakResult(t.start, t.end);
                  return (
                    <tr key={t.id}>
                      <td>{when(t.end.at)}</td><td>{durationText(r.minutes)}</td><td>{amount(r.diff, meter.unit)}</td>
                      <td>{r.verdict === 'fluss' ? <span className="badge bad">Wasser geflossen</span> : <span className="badge good">dicht</span>}</td>
                      <td><button type="button" className="btn small ghost" aria-label="Prüfung löschen" onClick={() => { removeLeakTest(t.id); if (fresh?.id === t.id) setFresh(null); }}><Trash2 size={14} /></button></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          </>
        )}
        <p className="muted small">Wichtig: Das Programm kann keine Leitung überwachen – es sieht nur, was du abliest. Es schlägt also nicht von selbst Alarm, wenn nachts ein Rohr platzt. Dafür gibt es Wassermelder und Leckageschutz-Geräte zum Einbauen. Die Wartezeiten ({LEAK_MIN_MINUTES} Minuten mindestens, {LEAK_GOOD_MINUTES / 60} Stunden empfohlen) sind eine eigene Festlegung, kein Normwert.</p>
      </div>
    </Card>
  );
}
