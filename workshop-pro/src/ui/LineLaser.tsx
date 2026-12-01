import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bluetooth, BluetoothOff, Eraser, Plus, Radio, Send, Trash2 } from 'lucide-react';
import { Card, Field, Notice } from './components';
import { cancelLineSearch, chooseLineDevice, clearLineLog, connectLine, disconnectLine, fullUuid, LABELS, lineState, lineStore, lineSupported, onLine, parseHex, removeCommand, runCommand, saveCommand, sendLine, shortUuid, toHex, useLineSetup, validUuid, type LineState } from './lineLaserLink';

export function useLine(): LineState {
  const [s, setS] = useState(lineState());
  useEffect(() => onLine(setS), []);
  return s;
}
const time = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour12: false }) + '.' + String(t % 1000).padStart(3, '0');

function Picker({ s }: { s: LineState }) {
  if (s.status !== 'suche') return null;
  return (
    <div className="laser-pick" data-line-picker>
      <p className="small">{s.message}</p>
      {s.choices.length === 0 ? <p className="small muted"><Radio size={14} aria-hidden /> Suche läuft …</p> : (
        <ul className="laser-devs">{s.choices.map((d) => <li key={d.id}><button type="button" className="laser-dev" onClick={() => chooseLineDevice(d.id)}><Bluetooth size={15} aria-hidden /><span><b>{d.name || 'Gerät ohne Namen'}</b><span className="small muted"> · {d.fresh ? 'gerade aufgetaucht' : `Kennung …${d.id.replace(/[^0-9A-Za-z]/g, '').slice(-5)}`}</span></span></button></li>)}</ul>
      )}
      <button type="button" className="btn small ghost" onClick={() => cancelLineSearch()}>Suche abbrechen</button>
    </div>
  );
}

/** Knopfleiste für die Module: verbinden und die angelernten Befehle auslösen. Ohne angelernte Befehle führt sie zur Einrichtung. */
export function LineLaserBar({ hint }: { hint?: string }) {
  const s = useLine(), setup = useLineSetup();
  if (!setup.enabled) return null;
  return (
    <div className="line-bar no-print" data-line-bar>
      <strong className="small">Kreuzlinienlaser</strong>
      {hint && <span className="small muted">{hint}</span>}
      {s.status !== 'verbunden' ? (
        lineSupported() ? <button type="button" className="btn small" data-line-connect disabled={s.status === 'suche'} onClick={() => void connectLine()}><Bluetooth size={15} /> {s.status === 'suche' ? 'Suche …' : 'Verbinden'}</button> : <span className="small muted">Bluetooth nur im Windows-Programm</span>
      ) : (
        <>
          <span className="badge good">{s.name}</span>
          {setup.commands.map((c) => <button key={c.id} type="button" className="btn small" data-line-cmd={c.id} onClick={() => void runCommand(c)}>{c.label}</button>)}
          <button type="button" className="btn small ghost" onClick={() => disconnectLine()}><BluetoothOff size={15} /> Trennen</button>
        </>
      )}
      {setup.commands.length === 0 && <Link className="small" to="/laser?reiter=linie">Befehle einrichten</Link>}
      <Picker s={s} />
      {s.status === 'fehler' && <span className="small bad-mark">{s.message}</span>}
    </div>
  );
}

/** Einrichtung: verbinden, Dienste ansehen, mitschneiden, Bytes probieren, Befehle speichern. */
export function LineLaserPanel() {
  const s = useLine(), setup = useLineSetup();
  const writable = s.services.flatMap((sv) => sv.chars.filter((c) => c.props.includes('write') || c.props.includes('writeWithoutResponse')).map((c) => ({ service: sv.uuid, char: c.uuid })));
  const [target, setTarget] = useState(''), [hex, setHex] = useState(''), [label, setLabel] = useState(''), [uuid, setUuid] = useState(''), [err, setErr] = useState('');
  const tg = writable.find((w) => `${w.service}|${w.char}` === target) ?? writable[0];
  const bytes = parseHex(hex);
  const send = async () => { setErr(''); if (!tg) { setErr('Kein beschreibbares Merkmal verbunden.'); return; } if (!bytes) { setErr('Keine gültigen Hex-Bytes (z. B. A5 01 01).'); return; } await sendLine(tg.service, tg.char, bytes, 'Probe'); };
  const keep = () => { if (!tg || !bytes || !label.trim()) { setErr('Zum Speichern: Bytes eintragen und einen Namen vergeben.'); return; } saveCommand({ label: label.trim(), service: tg.service, char: tg.char, hex: toHex(bytes) }); setLabel(''); setErr(''); };
  return (
    <>
      <Notice kind="warn">Für diese Laser ist kein Protokoll veröffentlicht. FacilityOS rät deshalb keine Befehle. Hier verbindest du den Laser, siehst, was er über Bluetooth anbietet und meldet, und lernst Befehle an, die nachweislich wirken. Erst angelernte Befehle erscheinen als Knöpfe in den Modulen.</Notice>
      <Card title="1 · Verbinden" actions={s.status === 'verbunden' ? <button type="button" className="btn small" onClick={() => disconnectLine()}><BluetoothOff size={15} /> Trennen</button> : undefined}>
        {!lineSupported() ? <Notice kind="warn">Bluetooth geht nur im Windows-Programm von FacilityOS (oder in Chrome/Edge am PC).</Notice> : s.status !== 'verbunden' ? (
          <>
            <ol className="small"><li>Laser einschalten und am Laser Bluetooth aktivieren (wie für die Hersteller-App).</li><li>Die Hersteller-App auf dem Handy schließen – der Laser verbindet sich nur mit einem Gerät.</li><li>„Laser suchen“ drücken und den Laser in der Liste wählen.</li></ol>
            <p><button type="button" className="btn primary" data-line-connect disabled={s.status === 'suche'} onClick={() => void connectLine()}><Bluetooth size={16} /> {s.status === 'suche' ? 'Suche …' : 'Laser suchen'}</button></p>
            <Picker s={s} />
          </>
        ) : <p data-line-on><span className="badge good">{s.name}</span> {s.message}</p>}
        {s.status !== 'verbunden' && s.status !== 'suche' && s.message && <Notice kind={s.status === 'fehler' ? 'error' : 'info'}>{s.message}</Notice>}
        <label className="check"><input type="checkbox" checked={setup.enabled} onChange={(e) => lineStore.set((x) => ({ ...x, enabled: e.target.checked }))} /> Kreuzlinienlaser-Leiste in den Modulen anzeigen</label>
      </Card>

      {s.status === 'verbunden' && (
        <Card title="2 · Was der Laser anbietet">
          {s.services.length === 0 ? <p className="muted">Keine Dienste sichtbar.</p> : (
            <div className="table-wrap"><table className="list" data-line-services>
              <thead><tr><th>Dienst</th><th>Merkmal</th><th>kann</th></tr></thead>
              <tbody>{s.services.flatMap((sv) => (sv.chars.length ? sv.chars : [{ uuid: '', props: [] }]).map((c, k) => <tr key={sv.uuid + c.uuid}><td className="mono">{k === 0 ? shortUuid(sv.uuid) : ''}</td><td className="mono">{c.uuid ? shortUuid(c.uuid) : '–'}</td><td className="small">{c.props.map((p) => ({ read: 'lesen', write: 'schreiben', writeWithoutResponse: 'schreiben (ohne Antwort)', notify: 'melden', indicate: 'melden (bestätigt)' } as Record<string, string>)[p]).join(', ') || '–'}</td></tr>))}</tbody>
            </table></div>
          )}
          <p className="small muted">„melden“ = der Laser schickt von sich aus Daten (erscheinen im Mitschnitt). „schreiben“ = dorthin lassen sich Befehle senden.</p>
        </Card>
      )}

      <Card title="3 · Mitschnitt" actions={<button type="button" className="btn small" disabled={s.log.length === 0} onClick={() => clearLineLog()}><Eraser size={15} /> Leeren</button>}>
        <div className="serial-log mono" data-line-log>{s.log.length === 0 ? <p className="muted">Noch nichts. Nach dem Verbinden am Laser Tasten drücken (Linie an/aus, Helligkeit) – was er meldet, erscheint hier.</p> : s.log.map((l, k) => <div key={k} className={`serial-line ${l.dir === 'tx' ? 'tx' : 'rx'}`}><span className="serial-time">{time(l.t)}</span><span className="serial-dir">{l.dir === 'rx' ? '←' : l.dir === 'tx' ? '→' : '·'}</span><span className="serial-data">{l.char ? `[${l.char}] ` : ''}{l.text}{l.dir === 'rx' && <button type="button" className="btn small ghost line-use" onClick={() => setHex(l.text)}>übernehmen</button>}</span></div>)}</div>
        <p className="small muted">Tipp: Viele Geräte melden beim Tastendruck dieselben Bytes, die sie auch als Befehl annehmen. Eine gemeldete Zeile mit „übernehmen“ in das Sendefeld holen und probeweise zurückschicken.</p>
      </Card>

      {s.status === 'verbunden' && (
        <Card title="4 · Bytes probieren und als Befehl speichern">
          {writable.length === 0 ? <Notice kind="warn">Der Laser bietet in den erkannten Diensten kein beschreibbares Merkmal an.</Notice> : (
            <>
              <div className="form-grid">
                <Field label="Merkmal zum Senden"><select aria-label="Merkmal zum Senden" value={tg ? `${tg.service}|${tg.char}` : ''} onChange={(e) => setTarget(e.target.value)}>{writable.map((w) => <option key={w.service + w.char} value={`${w.service}|${w.char}`}>{shortUuid(w.char)} (Dienst {shortUuid(w.service)})</option>)}</select></Field>
                <Field label="Bytes (hexadezimal)"><input type="text" className="mono" aria-label="Bytes" value={hex} placeholder="A5 01 01" onChange={(e) => setHex(e.target.value)} /></Field>
                <Field label="Name des Befehls" help="z. B. aus der Liste – frei wählbar"><input type="text" aria-label="Name des Befehls" list="line-labels" value={label} onChange={(e) => setLabel(e.target.value)} /><datalist id="line-labels">{LABELS.map((l) => <option key={l} value={l} />)}</datalist></Field>
              </div>
              <p className="row-actions"><button type="button" className="btn primary" data-line-send onClick={() => void send()}><Send size={16} /> Probeweise senden</button><button type="button" className="btn" data-line-keep onClick={keep}><Plus size={16} /> Als Befehl speichern</button></p>
              <p className="small muted">Nur speichern, was am Laser sichtbar gewirkt hat. Unbekannte Bytes können im ungünstigen Fall eine Einstellung des Lasers verändern – dann den Laser aus- und einschalten.</p>
            </>
          )}
          {err && <Notice kind="error">{err}</Notice>}
        </Card>
      )}

      <Card title="Angelernte Befehle">
        {setup.commands.length === 0 ? <p className="muted">Noch keine. Sobald ein Befehl gespeichert ist, erscheint er als Knopf – hier und in den Modulen.</p> : (
          <ul className="plain-list" data-line-commands>{setup.commands.map((c) => <li key={c.id}><span className="grow"><strong>{c.label}</strong><br /><span className="small muted mono">{c.hex} → {shortUuid(c.char)}</span></span><button type="button" className="btn small" disabled={s.status !== 'verbunden'} onClick={() => void runCommand(c)}>Auslösen</button><button type="button" className="btn icon ghost" aria-label={`Befehl ${c.label} löschen`} onClick={() => removeCommand(c.id)}><Trash2 size={16} /></button></li>)}</ul>
        )}
      </Card>

      <details className="advanced">
        <summary>Laser wird verbunden, zeigt aber keine Dienste</summary>
        <p className="small">Dann nutzt er eine Dienst-Kennung, die nicht in der Liste der üblichen steht. Mit der kostenlosen Handy-App „nRF Connect“ den Laser verbinden, die lange Kennung des unbekannten Dienstes ablesen und hier eintragen – danach neu verbinden.</p>
        <div className="door-row"><input type="text" className="mono" aria-label="Dienst-Kennung" value={uuid} placeholder="0000xxxx-0000-1000-8000-00805f9b34fb oder FFE0" onChange={(e) => setUuid(e.target.value)} /><button type="button" className="btn small" disabled={!validUuid(uuid)} onClick={() => { lineStore.set((x) => ({ ...x, extraServices: [...new Set([...x.extraServices, fullUuid(uuid)])] })); setUuid(''); }}>Hinzufügen</button></div>
        {setup.extraServices.length > 0 && <ul className="plain-list">{setup.extraServices.map((u) => <li key={u}><span className="mono grow">{u}</span><button type="button" className="btn icon ghost" aria-label="Kennung entfernen" onClick={() => lineStore.set((x) => ({ ...x, extraServices: x.extraServices.filter((y) => y !== u) }))}><Trash2 size={16} /></button></li>)}</ul>}
      </details>
    </>
  );
}
