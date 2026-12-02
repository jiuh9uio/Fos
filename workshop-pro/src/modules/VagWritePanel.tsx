import { useState } from 'react';
import { CircleCheck, CircleX, FlaskConical, PenLine, RotateCcw } from 'lucide-react';
import { asHex, byteDiff, hex3, hexBytes, writeBlocked, type CodingModule } from '../calc/vagCoding';
import { Field, Notice } from '../ui/components';
import { runPrechecks, writeCoding, type Precheck, type Send, type WriteResult } from '../ui/vagWrite';

/**
 * Codierung eines Steuergeräts ändern – experimentell. Freigegeben wird das Schreiben erst, wenn alle Vorab-Tests
 * an genau diesem Steuergerät bestanden sind (zuletzt: unveränderte Codierung zurückschreiben und rücklesen).
 */
export function VagWritePanel({ module: m, send, vitals, restore, onClose }: {
  module: CodingModule; send: Send;
  /** Bordspannung und Drehzahl frisch lesen (über normales OBD2) */ vitals: () => Promise<{ volt: number | null; rpm: number | null }>;
  /** Adapter wieder auf normales OBD2 stellen */ restore: () => Promise<void>; onClose: () => void;
}) {
  const blocked = writeBlocked(m);
  const backup = hexBytes(m.coding ?? '') ?? [];
  const [ack, setAck] = useState([false, false, false]);
  const [pre, setPre] = useState<Precheck[] | null>(null);
  const [busy, setBusy] = useState('');
  const [text, setText] = useState(m.coding ?? '');
  const [word, setWord] = useState('');
  const [result, setResult] = useState<WriteResult | null>(null);
  const [error, setError] = useState('');
  const [current, setCurrent] = useState(backup);
  const ready = !!pre && pre.length === 5 && pre.every((p) => p.ok);
  const next = hexBytes(text);
  const diff = next && next.length === current.length ? byteDiff(current, next) : [];
  const run = async (what: string, fn: () => Promise<void>) => { setBusy(what); setError(''); try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { await restore().catch(() => undefined); setBusy(''); } };
  const tests = () => run('tests', async () => { setResult(null); const v = await vitals(); setPre(await runPrechecks(send, m.tx, backup, v.volt, v.rpm)); });
  const write = (value: number[]) => run('schreiben', async () => {
    const r = await writeCoding(send, m.tx, current, value);
    setResult(r); setWord('');
    if (r.now) { setCurrent(r.now); setText(asHex(r.now)); }
    if (r.status === 'unklar') setPre(null);
  });
  if (blocked) return <div className="vag-write" data-vag-write={hex3(m.tx)} data-vag-blocked><Notice kind="warn">{blocked} Die Codierung lässt sich lesen und sichern.</Notice><p className="row-actions"><button type="button" className="btn ghost" onClick={onClose}>Schließen</button></p></div>;
  return (
    <div className="vag-write" data-vag-write={hex3(m.tx)}>
      <h3 className="sub-h">Codierung ändern: {m.name} <span className="badge bad">experimentell</span></h3>
      <Notice kind="error">
        <strong>Hohes Risiko – bitte ganz lesen.</strong> Eine falsche Codierung kann Funktionen des Fahrzeugs abschalten oder stören (Licht, Fensterheber, Assistenten, im schlimmsten Fall sicherheitsrelevante Systeme) und die Betriebserlaubnis oder Garantie berühren. FacilityOS weiß <strong>nicht</strong>, was die einzelnen Bytes bedeuten – du trägst den neuen Wert selbst ein und bist dafür verantwortlich. Das Schreiben über einen ELM327-Adapter ist an keinem echten Fahrzeug erprobt. Bei Airbag, Bremse, Lenkung und Motorsteuerung: nicht codieren, Fachwerkstatt.
      </Notice>
      {['Ich habe die Sicherung dieser Codierung zusätzlich als Datei gespeichert.', 'Fahrzeug steht, Zündung an, Motor aus, Batterie geladen (am besten Ladegerät angeschlossen).', 'Ich ändere nur Werte, die ich aus einer verlässlichen Quelle für genau dieses Steuergerät habe, und handle auf eigene Verantwortung.'].map((t, k) => (
        <label key={k} className="check"><input type="checkbox" checked={ack[k]} onChange={(e) => setAck((a) => a.map((x, j) => (j === k ? e.target.checked : x)))} /> {t}</label>
      ))}
      <p className="row-actions">
        <button type="button" className="btn primary" data-vag-tests disabled={!!busy || !ack.every(Boolean) || backup.length === 0} onClick={() => void tests()}><FlaskConical size={16} /> {busy === 'tests' ? 'Teste …' : 'Vorab-Tests starten'}</button>
        <button type="button" className="btn ghost" disabled={!!busy} onClick={onClose}>Schließen</button>
      </p>
      <p className="small muted">Die ersten Tests lesen nur. Der letzte ist bereits ein <strong>Schreibvorgang</strong>: Er schreibt die unveränderte Codierung zurück und liest sie wieder aus – nur wenn das Steuergerät das annimmt, wird das Ändern freigegeben. Dieser Ablauf ist an keinem Fahrzeug erprobt.</p>
      {pre && <ul className="plain-list obd-findings" data-vag-prechecks>{pre.map((p) => <li key={p.key} className={`obd-finding ${p.ok ? 'ok' : 'bad'}`} data-precheck={p.key} data-ok={String(p.ok)}>{p.ok ? <CircleCheck size={20} /> : <CircleX size={20} />}<div><strong>{p.title}</strong><div className="small">{p.text}</div></div></li>)}</ul>}
      {pre && !ready && <Notice kind="warn">Nicht alle Tests bestanden – das Ändern bleibt gesperrt. Am Fahrzeug wurde nichts verändert.</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {ready && (
        <div data-vag-edit>
          <Field label={`Neue Codierung (${current.length} Byte, hexadezimal)`} help="Muss genauso lang sein wie die bisherige. Leerzeichen sind erlaubt.">
            <textarea aria-label="Neue Codierung" className="mono" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          {!next ? <Notice kind="warn">Keine gültige Hex-Kette (nur 0–9 und A–F, je Byte zwei Zeichen).</Notice>
            : next.length !== current.length ? <Notice kind="warn">Länge passt nicht: {next.length} statt {current.length} Byte.</Notice>
              : diff.length === 0 ? <p className="small muted">Noch keine Änderung gegenüber dem Stand im Fahrzeug.</p>
                : <p className="small" data-vag-diff>Geändert {diff.length === 1 ? 'wird 1 Byte' : `werden ${diff.length} Bytes`}: {diff.map((d) => `Byte ${d.index} ${d.from.toString(16).toUpperCase().padStart(2, '0')} → ${d.to.toString(16).toUpperCase().padStart(2, '0')}`).join(' · ')}</p>}
          <Field label="Zur Bestätigung das Wort SCHREIBEN eintippen"><input type="text" aria-label="Bestätigung" value={word} autoComplete="off" onChange={(e) => setWord(e.target.value)} /></Field>
          <p className="row-actions">
            <button type="button" className="btn primary" data-vag-write-go disabled={!!busy || !next || next.length !== current.length || diff.length === 0 || word.trim() !== 'SCHREIBEN'} onClick={() => next && void write(next)}><PenLine size={16} /> {busy === 'schreiben' ? 'Schreibe …' : 'Codierung schreiben'}</button>
            <button type="button" className="btn" data-vag-restore disabled={!!busy || asHex(current) === asHex(backup)} onClick={() => void write(backup)}><RotateCcw size={16} /> Sicherung zurückschreiben</button>
          </p>
        </div>
      )}
      {result && <div data-vag-result={result.status}><Notice kind={result.status === 'bestaetigt' ? 'ok' : result.status === 'unklar' ? 'error' : 'warn'}>{result.text}{result.status === 'bestaetigt' ? ' Zündung einmal aus- und einschalten und die Funktion am Fahrzeug prüfen. Passt etwas nicht: „Sicherung zurückschreiben“.' : ''}</Notice></div>}
      <p className="small muted">Sicherung (Ausgangszustand): <span className="mono">{m.coding}</span></p>
    </div>
  );
}
