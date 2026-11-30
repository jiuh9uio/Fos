import { useEffect, useRef, useState } from 'react';
import { Activity, Car, Eraser, Plug, Printer, Search, Unplug } from 'lucide-react';
import { adapterError, BRANDS, brandFromVin, classifyDtc, isCanProtocol, noData, parseDtcs, parseStatus, parseVin, parseVoltage, PIDS, pidValue, supportedPids, voltageHint, type Status } from '../calc/obd';
import { dtcInfo } from '../calc/obdCodes';
import { fmt } from '../core/num';
import { Card, Field, Notice, PageHeader, Stat } from '../ui/components';
import { ObdLink, serialApi, type SerialPortLike } from '../ui/obdLink';
import { searchUrl } from '../store/references';

interface PortInfo { id: string; name: string }
interface SerialDesk { serialPorts?: () => Promise<PortInfo[]>; serialWant?: (id: string) => Promise<boolean> }
const desk = (): SerialDesk | null => (window as unknown as { workshopDesktop?: SerialDesk }).workshopDesktop ?? null;
interface Codes { stored: string[]; pending: string[]; permanent: string[] }

/** Ein Fehlercode mit Bedeutung, Einordnung, erstem Prüfschritt und Websuche (mit Marke). */
export function CodeRow({ code, brand, kind }: { code: string; brand: string; kind?: string }) {
  const info = dtcInfo(code), cls = classifyDtc(code);
  return (
    <li className="obd-code" data-dtc={code}>
      <div><strong className="mono obd-code-id">{code}</strong>{kind && <span className="badge">{kind}</span>}{cls && <span className="small muted"> {cls.system} · {cls.origin}</span>}</div>
      {info ? <><div>{info.text}</div>{info.hint && <div className="small muted">Zuerst prüfen: {info.hint}</div>}</>
        : <div className="small">{cls ? (cls.origin === 'herstellerspezifisch' ? 'Herstellerspezifischer Code – die Bedeutung ist je Marke verschieden und steht nicht in der Datenbank.' : `Genormter Code, nicht in der Datenbank.${cls.area ? ` Bereich: ${cls.area}.` : ''}`) : 'Kein gültiger OBD2-Code.'}</div>}
      {cls && <a className="btn small ghost no-print" href={searchUrl(`${code} ${brand} Fehlercode Bedeutung Ursache`.replace(/\s+/g, ' '), 'web')} target="_blank" rel="noreferrer noopener"><Search size={14} /> Im Web suchen{brand ? ` (${brand})` : ''}</a>}
    </li>
  );
}

export default function ObdPage({ port: testPort }: { port?: SerialPortLike }) {
  const link = useRef<ObdLink | null>(null);
  const [state, setState] = useState<'aus' | 'verbinde' | 'an'>('aus');
  const [error, setError] = useState('');
  const [info, setInfo] = useState<{ adapter: string; baud: number; protocol: string; vin: string | null; volt: number | null }>({ adapter: '', baud: 0, protocol: '', vin: null, volt: null });
  const [can, setCan] = useState(true);
  const [brand, setBrand] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [codes, setCodes] = useState<Codes | null>(null);
  const [busy, setBusy] = useState('');
  const [live, setLive] = useState(false);
  const [vals, setVals] = useState<Record<string, number | null>>({});
  const [avail, setAvail] = useState<string[]>([]);
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [lookup, setLookup] = useState('');
  const liveRef = useRef(false);
  const api = serialApi();
  useEffect(() => () => { liveRef.current = false; void link.current?.disconnect(); }, []);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
  const connect = async () => {
    setError(''); setState('verbinde'); setCodes(null); setStatus(null); setVals({});
    try {
      const port = testPort ?? await api!.requestPort();
      const l = new ObdLink(port);
      await l.connect();
      link.current = l;
      const volt = parseVoltage(await l.send('ATRV', 2500));
      const first = await l.send('0100', 15000);
      const err = adapterError(first);
      if (err || noData(first)) { await l.disconnect(); link.current = null; throw new Error(err ?? 'Das Fahrzeug antwortet nicht – Zündung einschalten (Stufe 2) und erneut verbinden.'); }
      const sup = [...supportedPids(first, 0)];
      if (sup.includes('20')) { const b = await l.send('0120'); sup.push(...supportedPids(b, 0x20)); if (sup.includes('40')) sup.push(...supportedPids(await l.send('0140'), 0x40)); }
      setAvail(sup);
      const isCan = isCanProtocol(await l.send('ATDPN', 2500));
      setCan(isCan);
      const protocol = (await l.send('ATDP', 2500)).replace(/[>\r\n]+/g, ' ').replace(/^AUTO,\s*/i, '').trim();
      const vin = parseVin(await l.send('0902', 8000));
      setInfo({ adapter: l.adapter, baud: l.baud, protocol, vin, volt });
      const b = brandFromVin(vin); if (b) setBrand(b);
      setStatus(parseStatus(await l.send('0101')));
      setState('an');
    } catch (e) {
      setState('aus');
      const list = await desk()?.serialPorts?.().catch(() => []) ?? [];
      setPorts(list);
      const msg = e instanceof Error ? e.message : String(e);
      setError(/No port selected|NotFoundError/i.test(msg) ? (list.length ? 'Mehrere Anschlüsse gefunden – bitte unten den Adapter wählen.' : 'Kein Anschluss gefunden – Adapter per USB einstecken (Treiber installiert?) und erneut versuchen.') : msg);
    }
  };
  const disconnect = async () => { liveRef.current = false; setLive(false); await link.current?.disconnect(); link.current = null; setState('aus'); };
  const read = async () => {
    const l = link.current; if (!l) return;
    setBusy('lesen'); setError('');
    try {
      const get = async (svc: '03' | '07' | '0A') => { const r = await l.send(svc, 8000); const e = adapterError(r); if (e) throw new Error(e); return parseDtcs(r, svc, can); };
      const stored = await get('03'), pending = await get('07'), permanent = await get('0A');
      setCodes({ stored, pending, permanent });
      setStatus(parseStatus(await l.send('0101')));
    } catch (e) { fail(e); } finally { setBusy(''); }
  };
  const clear = async () => {
    const l = link.current; if (!l) return;
    if (!window.confirm('Fehlerspeicher wirklich löschen?\n\n• Die Ursache bleibt bestehen – der Fehler kommt wieder.\n• Die Prüfbereitschaft wird zurückgesetzt: direkt danach keine Abgasuntersuchung möglich.\n• Die gespeicherten Umgebungsdaten zum Fehler gehen verloren.\n\nZündung an, Motor aus.')) return;
    setBusy('loeschen'); setError('');
    try { const r = await l.send('04', 8000); const e = adapterError(r); if (e) throw new Error(e); if (!/44/.test(r)) throw new Error('Das Fahrzeug hat das Löschen nicht bestätigt (Zündung an, Motor aus?).'); await read(); } catch (e) { fail(e); } finally { setBusy(''); }
  };
  const livePids = PIDS.filter((p) => avail.includes(p.pid));
  const toggleLive = async () => {
    if (live) { liveRef.current = false; setLive(false); return; }
    const l = link.current; if (!l) return;
    liveRef.current = true; setLive(true); setError('');
    try {
      while (liveRef.current && link.current === l) {
        for (const p of livePids) { if (!liveRef.current) break; const v = pidValue(await l.send('01' + p.pid, 3000), p); setVals((x) => ({ ...x, [p.pid]: v })); }
        await new Promise((r) => setTimeout(r, 150)); // Luft zwischen den Runden – Adapter und Oberfläche bleiben bedienbar
      }
    } catch (e) { fail(e); liveRef.current = false; setLive(false); }
  };
  const lookupCode = lookup.trim().toUpperCase();
  const rpm = vals['0C'];
  const all = codes ? [...codes.stored.map((c) => [c, 'gespeichert'] as const), ...codes.pending.filter((c) => !codes.stored.includes(c)).map((c) => [c, 'anstehend'] as const), ...codes.permanent.filter((c) => !codes.stored.includes(c) && !codes.pending.includes(c)).map((c) => [c, 'dauerhaft'] as const)] : [];

  return (
    <>
      <PageHeader moduleId="obd" title="Fahrzeug-Diagnose (OBD2)" subtitle="Fehlerspeicher lesen und verstehen, Live-Werte, Prüfbereitschaft – mit ELM327-Adapter am USB-Anschluss" />
      <Card title="1 · Adapter verbinden" actions={state === 'an' ? <button type="button" className="btn small" onClick={() => void disconnect()}><Unplug size={15} /> Trennen</button> : undefined}>
        {!api && !testPort ? <Notice kind="warn">Der Zugriff auf den USB-Anschluss geht nur im Windows-Programm von Workshop Pro (oder in Chrome/Edge am PC). Fehlercodes nachschlagen funktioniert unten trotzdem.</Notice> : state !== 'an' ? (
          <>
            <ol className="small">
              <li>Adapter in die OBD2-Buchse stecken (meist links unter dem Lenkrad) und per USB mit dem PC verbinden.</li>
              <li>Zündung einschalten (Stufe 2) – der Motor muss nicht laufen.</li>
              <li>„Adapter verbinden“ drücken.</li>
            </ol>
            <p><button type="button" className="btn primary" data-obd-connect disabled={state === 'verbinde'} onClick={() => void connect()}><Plug size={16} /> {state === 'verbinde' ? 'Verbinde … (bis zu 20 Sekunden)' : 'Adapter verbinden'}</button></p>
            {ports.length > 1 && <Field label="Anschluss des Adapters" help="Danach noch einmal „Adapter verbinden“ drücken."><select aria-label="Anschluss des Adapters" defaultValue="" onChange={(e) => { void desk()?.serialWant?.(e.target.value); }}><option value="">– automatisch –</option>{ports.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
          </>
        ) : (
          <div className="stats" data-obd-connected>
            <Stat primary label="Fahrzeug" value={brand || 'verbunden'} sub={info.vin ? `FIN ${info.vin}` : 'Fahrgestellnummer nicht gemeldet'} />
            <Stat label="Motorkontrollleuchte" value={status ? (status.mil ? 'AN' : 'aus') : '–'} sub={status ? `${status.count} Fehler gemeldet · ${status.diesel ? 'Diesel' : 'Benziner'}` : undefined} primary={!!status?.mil} />
            {info.volt !== null && <Stat label="Bordspannung" value={`${fmt(info.volt, 1)} V`} sub={voltageHint(info.volt, typeof rpm === 'number' && rpm > 300).text} />}
            <Stat label="Adapter" value={info.adapter} sub={`${info.protocol || 'Protokoll unbekannt'} · ${info.baud} Baud`} />
          </div>
        )}
        {error && <Notice kind="error">{error}</Notice>}
        <Field label="Marke" help="Für die Websuche nach herstellerspezifischen Codes. Wird aus der Fahrgestellnummer erkannt, wenn das Fahrzeug sie meldet.">
          <select aria-label="Marke" value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">– keine Angabe –</option>{BRANDS.map((b) => <option key={b}>{b}</option>)}</select>
        </Field>
      </Card>

      {state === 'an' && (
        <>
          <Card title="2 · Fehlerspeicher" actions={<span className="row-actions no-print"><button type="button" className="btn small primary" data-obd-read disabled={!!busy || live} onClick={() => void read()}><Car size={15} /> {busy === 'lesen' ? 'Lese …' : 'Fehlerspeicher lesen'}</button>{codes && <button type="button" className="btn small" onClick={() => window.print()}><Printer size={15} /> Drucken</button>}</span>}>
            {!codes ? <p className="muted">Noch nicht gelesen.</p> : all.length === 0 ? <Notice kind="ok">Keine Fehlercodes gespeichert.</Notice> : <ul className="plain-list obd-codes">{all.map(([c, k]) => <CodeRow key={c + k} code={c} kind={k} brand={brand} />)}</ul>}
            {codes && <p className="small muted">Gespeichert = bestätigter Fehler · anstehend = einmal aufgetreten, noch nicht bestätigt · dauerhaft = lässt sich nicht löschen, verschwindet erst nach erfolgreicher Eigenprüfung des Fahrzeugs.</p>}
            {status && status.monitors.length > 0 && (
              <details className="advanced" data-obd-monitors>
                <summary>Prüfbereitschaft (wichtig vor der Abgasuntersuchung): {status.monitors.filter((m) => m.ready).length} von {status.monitors.length} bereit</summary>
                <ul className="plain-list">{status.monitors.map((m) => <li key={m.name}><span>{m.name}</span><span className={m.ready ? 'ok-mark' : 'bad-mark'}>{m.ready ? 'bereit' : 'noch nicht abgeschlossen'}</span></li>)}</ul>
                <p className="small muted">Nach dem Löschen oder Abklemmen der Batterie sind die Prüfungen offen; sie schließen erst nach einigen Fahrten ab.</p>
              </details>
            )}
            {codes && all.length > 0 && <p className="no-print"><button type="button" className="btn small" data-obd-clear disabled={!!busy || live} onClick={() => void clear()}><Eraser size={15} /> {busy === 'loeschen' ? 'Lösche …' : 'Fehlerspeicher löschen'}</button> <span className="small muted">Erst die Ursache beheben – sonst kommt der Fehler wieder.</span></p>}
          </Card>
          <Card title="3 · Live-Werte" className="no-print" actions={<button type="button" className="btn small" data-obd-live disabled={!!busy || livePids.length === 0} onClick={() => void toggleLive()}><Activity size={15} /> {live ? 'Anhalten' : 'Starten'}</button>}>
            {livePids.length === 0 ? <p className="muted">Das Fahrzeug meldet keine der hinterlegten Messwerte.</p> : (
              <div className="stats obd-live">{livePids.map((p) => <Stat key={p.pid} label={p.label} value={typeof vals[p.pid] === 'number' ? `${fmt(vals[p.pid] as number, p.digits)} ${p.unit}` : '–'} />)}</div>
            )}
            <p className="small muted">Es werden nur Werte angezeigt, die dieses Fahrzeug unterstützt. Nicht während der Fahrt bedienen.</p>
          </Card>
        </>
      )}

      <Card title="Fehlercode nachschlagen" className="no-print">
        <Field label="Code" help="Fünf Zeichen, z. B. P0420. Funktioniert auch ohne Adapter.">
          <input type="text" aria-label="Fehlercode" value={lookup} maxLength={5} placeholder="P0420" onChange={(e) => setLookup(e.target.value)} />
        </Field>
        {lookupCode.length === 5 && <ul className="plain-list obd-codes"><CodeRow code={lookupCode} brand={brand} /></ul>}
      </Card>
      <Notice>Gelesen wird der genormte Teil der Motor- und Abgasdiagnose (OBD2). Steuergeräte für ABS, Airbag oder Komfort, Service-Rückstellung und Codierung brauchen das Diagnosegerät des Herstellers. Die Datenbank enthält verbreitete genormte Codes; die Hinweise sind übliche erste Prüfschritte, keine Diagnose. Arbeiten an Bremsen, Lenkung, Airbag und Hochvolt-Anlagen gehören in die Fachwerkstatt.</Notice>
    </>
  );
}
