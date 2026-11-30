import { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Pause, Play, Plug, Radar, Send, Unplug } from 'lucide-react';
import { Card, Field, Notice } from '../ui/components';
import { serialApi, type SerialPortLike } from '../ui/obdLink';
import { asHex, asText, BAUD_RATES, BAUD_SEARCH, bestBaud, logFile, SERIAL_DEFAULTS, shortForm, splitLines, timeOf, toSend, type LogLine, type SerialSettings } from '../ui/serialMonitor';

interface PortInfo { id: string; name: string }
interface SerialDesk { serialPorts?: () => Promise<PortInfo[]>; serialWant?: (id: string) => Promise<boolean> }
const desk = (): SerialDesk | null => (window as unknown as { workshopDesktop?: SerialDesk }).workshopDesktop ?? null;
const MAX_LINES = 5000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Serielle Schnittstelle (RS-232 / COM) mitlesen: verbinden, anzeigen als Text oder Hex, Mitschnitt speichern, optional senden. */
export function SerialMonitor({ port: testPort, searchMs = 1500 }: { port?: SerialPortLike; searchMs?: number }) {
  const [set, setSet] = useState<SerialSettings>(SERIAL_DEFAULTS);
  const [state, setState] = useState<'aus' | 'verbinde' | 'an' | 'suche'>('aus');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [lines, setLines] = useState<LogLine[]>([]);
  const [view, setView] = useState<'text' | 'hex'>('text');
  const [paused, setPaused] = useState(false);
  const [ports, setPorts] = useState<PortInfo[] | null>(null);
  const [want, setWant] = useState('');
  const [allowSend, setAllowSend] = useState(false);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'text' | 'hex'>('text');
  const [ending, setEnding] = useState<'' | 'cr' | 'lf' | 'crlf'>('crlf');
  const [dtr, setDtr] = useState(true);
  const [count, setCount] = useState(0);
  const port = useRef<SerialPortLike | null>(null), reader = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null), pending = useRef<number[]>([]), pausedRef = useRef(false), flush = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), box = useRef<HTMLDivElement | null>(null);
  const api = serialApi();
  pausedRef.current = paused;

  const push = (l: LogLine[]) => { if (l.length) setLines((x) => [...x, ...l].slice(-MAX_LINES)); };
  const closeAll = async () => {
    clearTimeout(flush.current);
    try { await reader.current?.cancel(); } catch { /* egal */ }
    try { reader.current?.releaseLock(); } catch { /* egal */ }
    reader.current = null;
    try { await port.current?.close(); } catch { /* egal */ }
  };
  useEffect(() => () => { void closeAll(); }, []);
  useEffect(() => { if (!paused && box.current) box.current.scrollTop = box.current.scrollHeight; }, [lines, paused]);

  /** Anschluss wählen: im Windows-Programm über die eigene Liste, im Browser über dessen Auswahlfenster. */
  const pick = async (): Promise<SerialPortLike> => {
    if (testPort) return testPort;
    const d = desk();
    if (d?.serialWant) await d.serialWant(want || '?');
    try { return await api!.requestPort(); } catch (e) {
      const list = (await d?.serialPorts?.().catch(() => [])) ?? [];
      setPorts(list);
      throw new Error(list.length ? 'Bitte den Anschluss auswählen und erneut verbinden.' : d ? 'Kein serieller Anschluss gefunden. Ist der Treiber installiert bzw. der Adapter eingesteckt?' : e instanceof Error ? e.message : String(e));
    }
  };
  const readLoop = async (p: SerialPortLike) => {
    const r = p.readable!.getReader(); reader.current = r;
    try {
      for (;;) {
        const { value, done } = await r.read();
        if (done) break;
        if (!value?.length) continue;
        setCount((c) => c + value.length);
        if (pausedRef.current) continue;
        const now = Date.now(), s = splitLines(pending.current, value);
        pending.current = s.pending;
        push(s.lines.map((bytes) => ({ t: now, dir: 'rx' as const, bytes })));
        // Rest ohne Zeilenende nach kurzer Pause trotzdem zeigen (Geräte, die keine Zeilen senden)
        clearTimeout(flush.current);
        if (pending.current.length) flush.current = setTimeout(() => { const rest = pending.current; pending.current = []; push([{ t: Date.now(), dir: 'rx', bytes: rest }]); }, 300);
      }
    } catch (e) { if (reader.current) setError(`Verbindung unterbrochen: ${e instanceof Error ? e.message : String(e)}`); }
    finally { try { r.releaseLock(); } catch { /* egal */ } if (reader.current === r) { reader.current = null; setState('aus'); } }
  };
  const connect = async (override?: Partial<SerialSettings>) => {
    const s = { ...set, ...override };
    setError(''); if (!override) setInfo(''); setState('verbinde');
    try {
      const p = port.current && override ? port.current : await pick();
      port.current = p;
      await p.open(s);
      await p.setSignals?.({ dataTerminalReady: dtr, requestToSend: dtr }).catch(() => undefined);
      pending.current = []; setCount(0);
      setState('an');
      void readLoop(p);
    } catch (e) { setState('aus'); setError(e instanceof Error ? e.message : String(e)); }
  };
  const disconnect = async () => { const r = reader.current; reader.current = null; try { await r?.cancel(); } catch { /* egal */ } await closeAll(); setState('aus'); };

  /** Geschwindigkeit suchen: je Geschwindigkeit kurz mithören und den Anteil lesbarer Zeichen vergleichen. */
  const search = async () => {
    setError(''); setInfo(''); setState('suche');
    try {
      const p = await pick(); port.current = p;
      const samples: { baud: number; bytes: number[] }[] = [];
      for (const baud of BAUD_SEARCH) {
        setInfo(`Höre mit ${baud} Baud …`);
        await p.open({ ...set, baudRate: baud });
        const r = p.readable!.getReader(), bytes: number[] = [], end = Date.now() + searchMs;
        while (Date.now() < end && bytes.length < 400) {
          const x = await Promise.race([r.read(), wait(Math.max(10, end - Date.now())).then(() => null)]);
          if (!x || x.done) break;
          if (x.value) bytes.push(...x.value);
        }
        try { await r.cancel(); } catch { /* egal */ } try { r.releaseLock(); } catch { /* egal */ }
        await p.close();
        samples.push({ baud, bytes });
        if (bytes.length >= 16 && bestBaud([{ baud, bytes }])) break;
      }
      const best = bestBaud(samples), any = samples.some((x) => x.bytes.length > 0);
      if (!best) { setState('aus'); setInfo(''); setError(any ? 'Es kommen Daten an, aber bei keiner Geschwindigkeit als lesbarer Text – das Gerät spricht vermutlich ein Binärprotokoll oder nutzt andere Einstellungen (7 Datenbits, Parität). Von Hand verbinden und die Hex-Ansicht nutzen.' : 'Es kommen keine Daten an. Sendet das Gerät von selbst? Sonst: Kabel prüfen (Nullmodem oder 1:1), richtigen Anschluss wählen.'); return; }
      setSet((x) => ({ ...x, baudRate: best.baud }));
      setInfo(`Gefunden: ${best.baud} Baud (${Math.round(best.score * 100)} % lesbare Zeichen).`);
      await connect({ baudRate: best.baud });
    } catch (e) { setState('aus'); setInfo(''); setError(e instanceof Error ? e.message : String(e)); }
  };
  const send = async () => {
    const bytes = toSend(input, mode, ending), p = port.current;
    if (!bytes || !p?.writable) { setError(mode === 'hex' ? 'Keine gültigen Hex-Bytes (z. B. 02 41 0D).' : 'Nichts zu senden oder Zeichen außerhalb des 8-Bit-Bereichs.'); return; }
    setError('');
    const w = p.writable.getWriter();
    try { await w.write(new Uint8Array(bytes)); push([{ t: Date.now(), dir: 'tx', bytes }]); setInput(''); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { w.releaseLock(); }
  };
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + logFile(lines, set)], { type: 'text/plain' }));
    a.download = `facilityos-seriell-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.txt`;
    a.click(); URL.revokeObjectURL(a.href);
  };
  const off = state !== 'aus';
  const sel = <K extends keyof SerialSettings>(label: string, k: K, opts: { value: SerialSettings[K]; label: string }[]) => (
    <Field label={label}><select aria-label={label} disabled={off} value={String(set[k])} onChange={(e) => setSet((x) => ({ ...x, [k]: opts.find((o) => String(o.value) === e.target.value)!.value }))}>{opts.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}</select></Field>
  );

  return (
    <div data-serial>
      <Notice kind="warn">Nur an echte RS-232-Anschlüsse (9-poliger Stecker, „COM“) oder passende USB-Adapter. <strong>Nicht</strong> direkt an RS-485, an Platinen-Stiftleisten mit 3,3/5-V-Pegeln oder an unbekannte Buchsen anschließen – dafür braucht es den jeweiligen Wandler. Mitlesen ist ungefährlich; gesendete Befehle können Einstellungen eines Geräts verändern.</Notice>
      <Card title="Verbindung" actions={state === 'an' ? <button type="button" className="btn small" onClick={() => void disconnect()}><Unplug size={15} /> Trennen</button> : undefined}>
        {!api && !testPort ? <Notice kind="warn">Der Zugriff auf serielle Anschlüsse geht nur im Windows-Programm von FacilityOS (oder in Chrome/Edge am PC).</Notice> : (
          <>
            <div className="form-grid">
              {sel('Geschwindigkeit (Baud)', 'baudRate', BAUD_RATES.map((b) => ({ value: b, label: String(b) })))}
              {sel('Datenbits', 'dataBits', [{ value: 8, label: '8' }, { value: 7, label: '7' }])}
              {sel('Parität', 'parity', [{ value: 'none', label: 'keine (N)' }, { value: 'even', label: 'gerade (E)' }, { value: 'odd', label: 'ungerade (O)' }])}
              {sel('Stoppbits', 'stopBits', [{ value: 1, label: '1' }, { value: 2, label: '2' }])}
              {sel('Flusskontrolle', 'flowControl', [{ value: 'none', label: 'keine' }, { value: 'hardware', label: 'Hardware (RTS/CTS)' }])}
              {ports && ports.length > 0 && <Field label="Anschluss"><select aria-label="Anschluss" disabled={off} value={want} onChange={(e) => setWant(e.target.value)}><option value="">– bitte wählen –</option>{ports.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
            </div>
            <label className="check"><input type="checkbox" disabled={off} checked={dtr} onChange={(e) => setDtr(e.target.checked)} /> Signale DTR und RTS setzen (manche Geräte senden erst dann)</label>
            <p className="row-actions">
              {state !== 'an' && <button type="button" className="btn primary" data-serial-connect disabled={off} onClick={() => void connect()}><Plug size={16} /> {state === 'verbinde' ? 'Verbinde …' : `Verbinden (${shortForm(set)})`}</button>}
              {state !== 'an' && <button type="button" className="btn" data-serial-search disabled={off} onClick={() => void search()}><Radar size={16} /> {state === 'suche' ? 'Suche …' : 'Geschwindigkeit suchen'}</button>}
              {state === 'an' && <span className="small" data-serial-on>Verbunden mit {shortForm(set)} · {count.toLocaleString('de-DE')} Bytes empfangen</span>}
            </p>
            {info && <p className="small" data-serial-info>{info}</p>}
            <p className="small muted">Die meisten Geräte nutzen 9600 8N1. „Geschwindigkeit suchen“ hört bei den üblichen Geschwindigkeiten kurz mit und nimmt die, bei der lesbarer Text ankommt – das klappt nur, wenn das Gerät von selbst sendet (z. B. beim Einschalten).</p>
          </>
        )}
        {error && <Notice kind="error">{error}</Notice>}
      </Card>
      <Card title="Mitschnitt" actions={<span className="row-actions">
        <button type="button" className="btn small" onClick={() => setView(view === 'text' ? 'hex' : 'text')} data-serial-view>{view === 'text' ? 'Hex-Ansicht' : 'Text-Ansicht'}</button>
        <button type="button" className="btn small" onClick={() => setPaused(!paused)}>{paused ? <><Play size={15} /> Weiter</> : <><Pause size={15} /> Anhalten</>}</button>
        <button type="button" className="btn small" disabled={lines.length === 0} onClick={() => setLines([])}><Eraser size={15} /> Leeren</button>
        <button type="button" className="btn small" disabled={lines.length === 0} onClick={save}><Download size={15} /> Speichern</button>
      </span>}>
        <div className="serial-log mono" ref={box} data-serial-log>
          {lines.length === 0 ? <p className="muted">Noch nichts empfangen.</p> : lines.map((l, k) => <div key={k} className={`serial-line ${l.dir}`}><span className="serial-time">{timeOf(l.t)}</span><span className="serial-dir">{l.dir === 'rx' ? '←' : '→'}</span><span className="serial-data">{view === 'text' ? asText(l.bytes) || '␤' : asHex(l.bytes)}</span></div>)}
        </div>
        <p className="small muted">← empfangen · → gesendet. Nicht druckbare Zeichen erscheinen im Text als „·“ – dann zeigt die Hex-Ansicht die echten Bytes. Sieht alles nach Zeichensalat aus, stimmt meist die Geschwindigkeit nicht.</p>
      </Card>
      {state === 'an' && (
        <Card title="Senden (optional)">
          <label className="check"><input type="checkbox" checked={allowSend} onChange={(e) => setAllowSend(e.target.checked)} /> Senden erlauben – ich weiß, welche Befehle dieses Gerät versteht</label>
          {allowSend && (
            <div className="serial-send">
              <select aria-label="Art der Eingabe" value={mode} onChange={(e) => setMode(e.target.value as 'text' | 'hex')}><option value="text">Text</option><option value="hex">Hex-Bytes</option></select>
              <input type="text" aria-label="Zu sendende Daten" className="mono" value={input} placeholder={mode === 'hex' ? '02 41 0D' : 'Befehl'} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void send(); }} />
              {mode === 'text' && <select aria-label="Zeilenende" value={ending} onChange={(e) => setEnding(e.target.value as typeof ending)}><option value="crlf">+ CR LF</option><option value="cr">+ CR</option><option value="lf">+ LF</option><option value="">ohne</option></select>}
              <button type="button" className="btn primary" data-serial-send onClick={() => void send()}><Send size={16} /> Senden</button>
            </div>
          )}
        </Card>
      )}
      <details className="advanced">
        <summary>Wenn nichts ankommt</summary>
        <ul className="small">
          <li><strong>Kabel:</strong> Zwischen zwei Geräten mit gleichem Stecker braucht es meist ein Nullmodem-Kabel (Sende- und Empfangsleitung gekreuzt), sonst ein 1:1-Kabel. Im Zweifel beide probieren.</li>
          <li><strong>Einstellungen:</strong> Geschwindigkeit, Datenbits, Parität und Stoppbits müssen zum Gerät passen – sie stehen in der Anleitung oder auf dem Servicestecker.</li>
          <li><strong>Gerät sendet nicht von selbst:</strong> Viele Geräte antworten nur auf Anfragen ihres Serviceprogramms. Dann bleibt der Mitschnitt leer, bis man den passenden Befehl kennt.</li>
          <li><strong>Zeichensalat:</strong> falsche Geschwindigkeit – oder ein Binärprotokoll, das sich nur mit der Hersteller-Software deuten lässt.</li>
        </ul>
      </details>
    </div>
  );
}
