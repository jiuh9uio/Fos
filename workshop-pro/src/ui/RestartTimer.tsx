import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RotateCw, Timer, Trash2 } from 'lucide-react';
import { CHECK_EVERY_SEC, durText, estimate, mmss, progress, QUALITY_TEXT, RESTART_KINDS, type RestartKind, type RestartRun } from '../calc/net/restart';
import { netApi } from '../store/net';
import { activeRun, checkOnce, removeSample, startRestart, stopRestart, useRestart } from '../store/netRestart';
import { Card, Notice, Stat } from './components';

const deviceLabel = () => (netApi() ? 'Rechner' : 'Tablet / Browser');
const kindOf = (k: RestartKind) => RESTART_KINDS.find((x) => x.id === k)!;

/** Sekundentakt für die Anzeige, solange ein Timer läuft. */
function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [on]);
  return now;
}

/**
 * Läuft immer mit (im Rahmen der App): prüft während eines Timers alle 5 Sekunden das Internet – auch wenn man
 * zwischendurch eine andere Seite öffnet. Außerhalb der Internet-Seite erscheint eine schmale Leiste mit dem Fortschritt.
 */
export function RestartRunner() {
  const db = useRestart();
  const run = activeRun(db);
  const running = !!run && !run.done;
  const busy = useRef(false);
  useEffect(() => {
    if (!running) return;
    const go = () => {
      if (busy.current) return;
      busy.current = true;
      void checkOnce(undefined, deviceLabel()).finally(() => { busy.current = false; });
    };
    const first = window.setTimeout(go, 3000);
    const t = window.setInterval(go, CHECK_EVERY_SEC * 1000);
    return () => { window.clearTimeout(first); window.clearInterval(t); };
  }, [running, run?.startedAt]);
  const now = useNow(running);
  const loc = useLocation();
  if (!run || loc.pathname === '/internet') return null;
  if (run.done) {
    if (run.done.reason !== 'wieder-da') return null;
    return (
      <div className="update-banner no-print" role="status" data-restart-banner="fertig">
        <Timer size={18} aria-hidden /><span><strong>Das Internet ist wieder da</strong> – nach {durText(run.done.sec)}.</span>
        <button type="button" className="btn small ghost" onClick={stopRestart}>Ausblenden</button>
      </div>
    );
  }
  const est = estimate(run.kind, db.samples).sec, p = progress(run, now, est);
  return (
    <div className="update-banner warn no-print rt-banner" role="status" data-restart-banner="laeuft">
      <Timer size={18} aria-hidden />
      <span><strong>{kindOf(run.kind).doing} …</strong> {p.late ? `läuft seit ${mmss(p.elapsed)}` : `noch etwa ${mmss(p.left)}`}</span>
      <span className="rt-bar small" aria-hidden><span style={{ width: `${p.share * 100}%` }} /></span>
      <Link className="btn small" to="/internet">Ansehen</Link>
    </div>
  );
}

function Running({ run, est, n }: { run: RestartRun; est: number; n: number }) {
  const now = useNow(true);
  const p = progress(run, now, est);
  const status = run.lastOnline === null ? 'erste Prüfung gleich …' : run.lastOnline ? 'Internet ist gerade erreichbar' : 'Internet ist gerade weg';
  return (
    <div className={`rt-box${p.veryLate ? ' warn' : ''}`} role="status" aria-live="polite" data-restart-run={run.kind}>
      <div className="rt-top"><b>{kindOf(run.kind).doing} …</b><span className="rt-time" data-restart-left>{p.late ? `läuft seit ${mmss(p.elapsed)}` : `noch etwa ${mmss(p.left)}`}</span></div>
      <div className="rt-bar" role="progressbar" aria-label="Fortschritt" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.share * 100)}><span style={{ width: `${p.share * 100}%` }} /></div>
      <div className="rt-dots" aria-hidden>{run.sawOffline ? <span className="rt-dot off">war weg</span> : <span className="rt-dot">noch nicht weg</span>}<span className={`rt-dot ${run.lastOnline ? 'on' : run.lastOnline === false ? 'off' : ''}`}>{status}</span></div>
      <small className="muted">
        {p.veryLate ? 'Das dauert deutlich länger als üblich. Bitte am Router nachsehen (Lampen) – oder es liegt eine Störung beim Anbieter vor.'
          : p.late ? 'Gleich geschafft – es dauert etwas länger als geschätzt.'
          : `Geschätzt ${durText(est)} (${n ? `Durchschnitt aus ${n} ${n === 1 ? 'Messung' : 'Messungen'}` : 'erste grobe Schätzung'}). Geprüft wird alle ${CHECK_EVERY_SEC} Sekunden; diese Seite bitte offen lassen.`}
      </small>
      <div><button type="button" className="btn small ghost" onClick={stopRestart} data-restart-stop>Timer abbrechen</button></div>
    </div>
  );
}

function Done({ run }: { run: RestartRun }) {
  const d = run.done!;
  const text = d.reason === 'wieder-da' ? <><b>Das Internet ist wieder da.</b> Es hat {durText(d.sec)} gedauert – als Messwert gespeichert, die nächste Schätzung wird genauer.</>
    : d.reason === 'nie-weg' ? <><b>Das Internet war die ganze Zeit erreichbar.</b> Von diesem Gerät aus war keine Unterbrechung zu sehen (z. B. Neustart noch nicht ausgelöst, sehr kurz, oder das Gerät ist aufs Mobilnetz ausgewichen). Deshalb wurde kein Messwert gespeichert.</>
    : <><b>Nach {durText(d.sec)} ist das Internet immer noch weg.</b> Der Timer hat aufgegeben; kein Messwert gespeichert. Am Router die Lampen prüfen und beim Anbieter nach einer Störung fragen.</>;
  return <div className={`rt-box ${d.reason === 'aufgegeben' ? 'warn' : 'ok'}`} role="status" data-restart-done={d.reason}>{text} <button type="button" className="btn small ghost" onClick={stopRestart}>Ausblenden</button></div>;
}

/** Karte auf der Internet-Seite: Timer starten, Fortschritt, Messwerte und Schätzung. */
export function RestartTimerCard() {
  const db = useRestart();
  const run = activeRun(db);
  const [list, setList] = useState(false);
  const desktop = !!netApi();
  return (
    <Card title="Neustart-Timer" actions={<Timer size={20} aria-hidden />}>
      {run && !run.done && <Running run={run} est={estimate(run.kind, db.samples).sec} n={estimate(run.kind, db.samples).n} />}
      {run?.done && <Done run={run} />}
      {(!run || run.done) && (
        <>
          <p>Startest du den Router oder die Internetverbindung neu, zeigt der Timer, wie lange es noch etwa dauert, und meldet, sobald das Internet wieder da ist. Jede Messung macht die Schätzung genauer.</p>
          <div className="rt-start">
            {RESTART_KINDS.map((k) => (
              <button key={k.id} type="button" className="btn rt-go" onClick={() => startRestart(k.id)} data-restart-start={k.id}>
                <RotateCw size={18} aria-hidden /> <span><strong>Ich starte jetzt: {k.label}</strong><small className="muted">{k.hint}</small></span>
              </button>
            ))}
          </div>
          <p className="muted small">{desktop ? 'Über „Verbindung neu aufbauen“ und „Neu starten“ bei der FRITZ!Box startet der Timer von selbst.' : 'So geht’s: erst hier tippen, dann den Router neu starten (z. B. Stecker ziehen, 10 Sekunden warten, wieder einstecken). Diese Seite offen lassen – auf dem Tablet prüft der Timer nur, solange die App im Vordergrund ist. Hat das Tablet eine SIM-Karte, Mobilfunk solange ausschalten, sonst sieht es keine Unterbrechung.'}</p>
        </>
      )}
      <div className="stats" data-restart-stats>
        {RESTART_KINDS.map((k) => {
          const e = estimate(k.id, db.samples);
          return (
            <div key={k.id} data-restart-estimate={k.id}><Stat label={k.label} value={`etwa ${durText(e.sec)}`} sub={e.n ? `Durchschnitt aus ${e.n} ${e.n === 1 ? 'Messung' : 'Messungen'} · ${QUALITY_TEXT[e.quality]}${e.n >= 2 ? ` · ${durText(e.min!)} bis ${durText(e.max!)}` : ''}` : QUALITY_TEXT.startwert} /></div>
          );
        })}
      </div>
      {db.samples.length > 0 && <button type="button" className="btn small ghost" onClick={() => setList(!list)} data-restart-list-toggle>{list ? 'Messwerte ausblenden' : `Alle Messwerte (${db.samples.length})`}</button>}
      {list && (
        <div className="table-wrap"><table className="list" data-restart-list>
          <thead><tr><th>Wann</th><th>Was</th><th>Dauer</th><th>Gerät</th><th /></tr></thead>
          <tbody>{[...db.samples].reverse().map((s) => (
            <tr key={s.id}>
              <td>{new Date(s.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}</td><td>{kindOf(s.kind).label}</td><td>{durText(s.sec)}</td><td>{s.device ?? '–'}</td>
              <td><button type="button" className="btn small ghost" aria-label="Messwert löschen" title="Falscher Messwert? Löschen." onClick={() => { if (confirm('Diesen Messwert löschen? Er zählt dann nicht mehr zur Schätzung.')) removeSample(s.id); }}><Trash2 size={14} /></button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {db.samples.length === 0 && !run && <Notice>Noch keine Messung. Die erste Schätzung ({durText(estimate('reconnect', []).sec)} bzw. {durText(estimate('reboot', []).sec)}) ist grob; nach dem ersten Neustart rechnet der Timer mit deinen eigenen Werten.</Notice>}
      <p className="muted small">Gemessen wird vom Start bis zur ersten erfolgreichen Prüfung (alle {CHECK_EVERY_SEC} Sekunden – also auf etwa {CHECK_EVERY_SEC} Sekunden genau). Für die Schätzung zählen die letzten 20 Messungen; ab 5 Messungen ohne den schnellsten und langsamsten Wert. Jedes Gerät sammelt eigene Werte.</p>
    </Card>
  );
}
