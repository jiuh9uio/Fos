import { useEffect, useRef, useState } from 'react';
import { Activity, ShieldAlert, CircleAlert, CircleCheck, CircleHelp, CircleX, Download, Eraser, Plug, Printer, Save, ScanSearch, Search, Trash2, Unplug } from 'lucide-react';
import { adapterError, BRANDS, brandFromVin, classifyDtc, COUNTER_PIDS, ecuCount, freezeDtc, freezeValue, infoText, isCanProtocol, noData, parseDtcs, parseStatus, parseVin, parseVoltage, PIDS, pidValue, supportedPids, type PidDef } from '../calc/obd';
import { dtcInfo } from '../calc/obdCodes';
import { answers, asHex, asText, backupFile, codingDiff, hex3, parseRead, RESTORE_COMMANDS, scanAddresses, targetCommands, VAG_BRANDS, writeBlocked, type CodingBackup, type CodingModule } from '../calc/vagCoding';
import { emissionCheck, healthFindings, logCsv, overallLevel, usedCarFindings, type Finding, type Level, type Snapshot } from '../calc/obdReport';
import { fmtDateTime } from '../core/date';
import { fmt, uid } from '../core/num';
import { removeReport, removeVehicle, saveCoding, saveReport, updateVehicle, useGarage } from '../store/garage';
import { searchUrl } from '../store/references';
import { Card, Field, Notice, NumInput, PageHeader, Stat, Tabs } from '../ui/components';
import { ObdLink, serialApi, type SerialPortLike } from '../ui/obdLink';
import { VagWritePanel } from './VagWritePanel';
import { Spark } from '../ui/Spark';

interface PortInfo { id: string; name: string }
interface SerialDesk { serialPorts?: () => Promise<PortInfo[]>; serialWant?: (id: string) => Promise<boolean> }
const desk = (): SerialDesk | null => (window as unknown as { workshopDesktop?: SerialDesk }).workshopDesktop ?? null;
type Tab = 'check' | 'fehler' | 'live' | 'abgas' | 'gebraucht' | 'codierung' | 'garage';
const pidOf = (id: string) => PIDS.find((p) => p.pid === id)!;
const LIVE = PIDS.filter((p) => !COUNTER_PIDS.includes(p.pid));
const FREEZE = ['0C', '0D', '05', '04', '0F', '11', '0B', '06', '07'];
const HISTORY = 120;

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
const ICON: Record<Level, typeof CircleCheck> = { ok: CircleCheck, warn: CircleAlert, bad: CircleX, info: CircleHelp };
function Findings({ list }: { list: Finding[] }) {
  return <ul className="plain-list obd-findings">{list.map((f) => { const I = ICON[f.level]; return <li key={f.key} className={`obd-finding ${f.level}`} data-finding={f.key} data-level={f.level}><I size={20} /><div><strong>{f.title}</strong>{f.text && <div className="small">{f.text}</div>}</div></li>; })}</ul>;
}
const VERDICT: Record<Level, string> = { ok: 'Alles in Ordnung', warn: 'Auffälligkeiten', bad: 'Fehler vorhanden', info: '' };

export default function ObdPage({ port: testPort }: { port?: SerialPortLike }) {
  const link = useRef<ObdLink | null>(null);
  const [state, setState] = useState<'aus' | 'verbinde' | 'an'>('aus');
  const [tab, setTab] = useState<Tab>('check');
  const [error, setError] = useState('');
  const [info, setInfo] = useState({ adapter: '', baud: 0, protocol: '', vin: null as string | null, volt: null as number | null, ecus: 0, calib: null as string | null, ecuName: null as string | null });
  const [can, setCan] = useState(true);
  const [brand, setBrand] = useState('');
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [freeze, setFreeze] = useState<{ code: string | null; values: { def: PidDef; v: number }[] } | null>(null);
  const [busy, setBusy] = useState('');
  const [live, setLive] = useState(false);
  const [vals, setVals] = useState<Record<string, number | null>>({});
  const [hist, setHist] = useState<Record<string, (number | null)[]>>({});
  const [chosen, setChosen] = useState<string[]>(['0C', '05', '04', '0D']);
  const [avail, setAvail] = useState<string[]>([]);
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [lookup, setLookup] = useState('');
  const [tacho, setTacho] = useState(NaN);
  const [savedAt, setSavedAt] = useState('');
  const [coding, setCoding] = useState<CodingBackup | null>(null);
  const [progress, setProgress] = useState('');
  const [anyBrand, setAnyBrand] = useState(false);
  const [can11, setCan11] = useState(false);
  const [editTx, setEditTx] = useState<number | null>(null);
  const liveRef = useRef(false), log = useRef<{ t: number; v: (number | null)[] }[]>([]), logCols = useRef<PidDef[]>([]);
  const garage = useGarage();
  const api = serialApi();
  useEffect(() => () => { liveRef.current = false; void link.current?.disconnect(); }, []);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  /** Alles lesen, was der genormte Teil hergibt – Grundlage für alle Reiter. */
  const scan = async (l: ObdLink, isCan: boolean, sup: string[], base: { vin: string | null; volt: number | null; ecus: number }, b: string) => {
    const get = async (svc: '03' | '07' | '0A') => { const r = await l.send(svc, 8000); const e = adapterError(r); if (e) throw new Error(e); return parseDtcs(r, svc, isCan); };
    const stored = await get('03'), pending = await get('07'), permanent = await get('0A');
    const status = parseStatus(await l.send('0101'));
    const num = async (id: string) => (sup.includes(id) ? pidValue(await l.send('01' + id), pidOf(id)) : null);
    const rpm = await num('0C');
    const volt = parseVoltage(await l.send('ATRV', 2500)) ?? base.volt;
    const s: Snapshot = { vin: base.vin, brand: b, volt, running: typeof rpm === 'number' && rpm > 300, ecus: base.ecus, status, stored, pending, permanent,
      distMil: await num('21'), distClear: await num('31'), warmups: await num('30'), minClear: await num('4E'), minMil: await num('4D'), odo: await num('A6') };
    setSnap(s); setSavedAt('');
    if (stored.length) {
      const code = freezeDtc(await l.send('020200'));
      const values: { def: PidDef; v: number }[] = [];
      if (code) for (const id of FREEZE) { if (!sup.includes(id)) continue; const v = freezeValue(await l.send(`02${id}00`), pidOf(id)); if (v !== null) values.push({ def: pidOf(id), v }); }
      setFreeze({ code, values });
    } else setFreeze(null);
    return s;
  };

  const connect = async () => {
    setError(''); setState('verbinde'); setSnap(null); setFreeze(null); setVals({}); setHist({});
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
      for (const base of [0x20, 0x40, 0x60, 0x80, 0xa0]) { if (!sup.includes(base.toString(16).toUpperCase().padStart(2, '0'))) break; sup.push(...supportedPids(await l.send('01' + base.toString(16).toUpperCase().padStart(2, '0')), base)); }
      setAvail(sup);
      const dpn = await l.send('ATDPN', 2500);
      const isCan = isCanProtocol(dpn);
      setCan11(/[68]\s*>?\s*$/.test(dpn.replace(/[\r\n>]/g, '').trim())); // 11-Bit-CAN (Protokoll 6 oder 8)
      setCan(isCan);
      const protocol = (await l.send('ATDP', 2500)).replace(/[>\r\n]+/g, ' ').replace(/^AUTO,\s*/i, '').trim();
      const vin = parseVin(await l.send('0902', 8000));
      const calib = infoText(await l.send('0904', 6000), '04'), ecuName = infoText(await l.send('090A', 6000), '0A');
      const base = { vin, volt, ecus: ecuCount(first) };
      setInfo({ adapter: l.adapter, baud: l.baud, protocol, calib, ecuName, ...base });
      const b = brandFromVin(vin) ?? brand; setBrand(b);
      await scan(l, isCan, sup, base, b);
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
  const rescan = async () => {
    const l = link.current; if (!l) return;
    setBusy('lesen'); setError('');
    try { await scan(l, can, avail, info, brand); } catch (e) { fail(e); } finally { setBusy(''); }
  };
  const clear = async () => {
    const l = link.current; if (!l) return;
    if (!window.confirm('Fehlerspeicher wirklich löschen?\n\n• Die Ursache bleibt bestehen – der Fehler kommt wieder.\n• Die Prüfbereitschaft (Readiness) wird zurückgesetzt: Bis die Überwachungen nach einigen Fahrten wieder abgeschlossen sind, kann die Abgasuntersuchung daran scheitern.\n• Die gespeicherten Umgebungsdaten zum Fehler gehen verloren.\n\nZündung an, Motor aus.')) return;
    setBusy('loeschen'); setError('');
    try { const r = await l.send('04', 8000); const e = adapterError(r); if (e) throw new Error(e); if (!/44/.test(r)) throw new Error('Das Fahrzeug hat das Löschen nicht bestätigt (Zündung an, Motor aus?).'); await scan(l, can, avail, info, brand); } catch (e) { fail(e); } finally { setBusy(''); }
  };
  /** VW-Konzern: Steuergeräte suchen und ihre Codierung lesen – es wird nichts geschrieben. */
  const backupCoding = async () => {
    const l = link.current; if (!l) return;
    if (!window.confirm('Codierung der Steuergeräte auslesen und sichern?\n\n• Es wird nur gelesen, nichts verändert.\n• Die App fragt dafür rund 150 Adressen im Fahrzeug ab – das dauert ein bis zwei Minuten. Dabei können kurz Warnleuchten aufblinken.\n• Zündung an, Motor aus, Fahrzeug steht. Batterie sollte geladen sein.\n• Nur für Fahrzeuge des VW-Konzerns (etwa ab 2009). Auf eigene Verantwortung.')) return;
    setBusy('codierung'); setError(''); setCoding(null);
    const ask = async (did: string, t = 4000) => parseRead(await l.send('22' + did, t), did);
    try {
      await l.send('ATAT0', 1500); await l.send('ATST19', 1500);
      const list = scanAddresses(), found: { tx: number; rx: number }[] = [];
      for (let k = 0; k < list.length; k++) {
        const a = list[k];
        if (k % 5 === 0) setProgress(`Suche Steuergeräte … ${Math.round((k / list.length) * 100)} % (${found.length} gefunden)`);
        for (const c of targetCommands(a.tx, a.rx)) await l.send(c, 1500);
        if (answers(await ask('F197', 2500))) found.push(a);
      }
      await l.send('ATAT1', 1500); await l.send('ATSTFF', 1500);
      const modules: CodingModule[] = [];
      for (let k = 0; k < found.length; k++) {
        const a = found[k];
        setProgress(`Lese Steuergerät ${k + 1} von ${found.length} …`);
        for (const c of targetCommands(a.tx, a.rx)) await l.send(c, 1500);
        const txt = async (did: string) => { const r = await ask(did); return r.kind === 'ok' ? asText(r.data) : ''; };
        const name = await txt('F197'), part = await txt('F187'), software = await txt('F189'), hardware = await txt('F191');
        const c = await ask('0600', 6000);
        modules.push({ tx: a.tx, name: name || `Steuergerät 0x${hex3(a.tx)}`, part, software, hardware, coding: c.kind === 'ok' && c.data.length ? asHex(c.data) : null, note: c.kind === 'nein' ? c.text : c.kind === 'stumm' ? 'keine Antwort auf die Codierungs-Abfrage' : c.data.length ? '' : 'leer' });
      }
      const b: CodingBackup = { id: uid('cod'), date: new Date().toISOString(), vin: info.vin ?? '', modules };
      setCoding(b);
      if (modules.length) saveCoding(b, brand);
      else setError('Kein Steuergerät hat auf diese Art geantwortet – das Fahrzeug nutzt vermutlich ein älteres oder anderes Protokoll.');
    } catch (e) { fail(e); } finally {
      for (const c of RESTORE_COMMANDS) { try { await l.send(c, 1500); } catch { /* Adapter weg */ } }
      setBusy(''); setProgress('');
    }
  };
  const download = (b: CodingBackup) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([backupFile(b, brand)], { type: 'application/json' }));
    a.download = `facilityos-codierung-${b.vin || 'fahrzeug'}-${b.date.slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(a.href);
  };
  const isVag = VAG_BRANDS.includes(brand);
  const prevCoding = coding ? garage.find((v) => v.vin && v.vin === coding.vin)?.codings?.find((c) => c.id !== coding.id) : undefined;
  const livePids = LIVE.filter((p) => avail.includes(p.pid));
  const shown = livePids.filter((p) => chosen.includes(p.pid));
  const toggleLive = async () => {
    if (live) { liveRef.current = false; setLive(false); return; }
    const l = link.current; if (!l || shown.length === 0) return;
    liveRef.current = true; setLive(true); setError('');
    const cols = shown, t0 = Date.now();
    log.current = []; logCols.current = cols; setHist({});
    try {
      while (liveRef.current && link.current === l) {
        const row: (number | null)[] = [];
        for (const p of cols) { if (!liveRef.current) break; const v = pidValue(await l.send('01' + p.pid, 3000), p); row.push(v); setVals((x) => ({ ...x, [p.pid]: v })); setHist((h) => ({ ...h, [p.pid]: [...(h[p.pid] ?? []), v].slice(-HISTORY) })); }
        if (row.length === cols.length) { log.current.push({ t: (Date.now() - t0) / 1000, v: row }); if (log.current.length > 20000) log.current.shift(); }
        await new Promise((r) => setTimeout(r, 150)); // Luft zwischen den Runden – Adapter und Oberfläche bleiben bedienbar
      }
    } catch (e) { fail(e); liveRef.current = false; setLive(false); }
  };
  const exportLog = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + logCsv(logCols.current, log.current)], { type: 'text/csv' }));
    a.download = `facilityos-fahrzeug-messreihe-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`;
    a.click(); URL.revokeObjectURL(a.href);
  };
  const lookupCode = lookup.trim().toUpperCase();
  const s = snap ? { ...snap, brand } : null;
  const health = s ? healthFindings(s) : [], level = overallLevel(health);
  const emission = s ? emissionCheck(s) : null;
  const codes = s ? [...s.stored.map((c) => [c, 'gespeichert'] as const), ...s.pending.filter((c) => !s.stored.includes(c)).map((c) => [c, 'anstehend'] as const), ...s.permanent.filter((c) => !s.stored.includes(c) && !s.pending.includes(c)).map((c) => [c, 'dauerhaft'] as const)] : [];
  const tachoKm = Number.isFinite(tacho) ? tacho : null;
  const scanBtn = <button type="button" className="btn small primary no-print" data-obd-read disabled={!!busy || live} onClick={() => void rescan()}><ScanSearch size={15} /> {busy === 'lesen' ? 'Lese …' : 'Erneut prüfen'}</button>;

  return (
    <>
      <PageHeader moduleId="obd" title="Fahrzeug-Diagnose (OBD2)" subtitle="Gesundheits-Check, Fehlerspeicher, Live-Daten, Abgas- und Gebrauchtwagen-Check, Garage – mit ELM327-Adapter am USB-Anschluss" />
      <Card title="Adapter" className="no-print" actions={state === 'an' ? <button type="button" className="btn small" onClick={() => void disconnect()}><Unplug size={15} /> Trennen</button> : undefined}>
        {!api && !testPort ? <Notice kind="warn">Der Zugriff auf den USB-Anschluss geht nur im Windows-Programm von FacilityOS (oder in Chrome/Edge am PC). Fehlercodes nachschlagen und die Garage funktionieren trotzdem.</Notice> : state !== 'an' ? (
          <>
            <ol className="small">
              <li>Adapter in die OBD2-Buchse stecken (meist links unter dem Lenkrad) und per USB mit dem PC verbinden.</li>
              <li>Zündung einschalten (Stufe 2) – der Motor muss nicht laufen.</li>
              <li>„Verbinden und prüfen“ drücken.</li>
            </ol>
            <p className="small muted">Gedacht für <strong>USB-Adapter</strong> (ELM327 mit USB-Kabel). Ein Bluetooth-Adapter der klassischen Art geht auch, wenn du ihn vorher in Windows koppelst – Windows legt dafür einen COM-Anschluss an, den du hier auswählst. Reine Bluetooth-LE-Adapter (viele „für iPhone“) werden nicht unterstützt.</p>
            <p><button type="button" className="btn primary" data-obd-connect disabled={state === 'verbinde'} onClick={() => void connect()}><Plug size={16} /> {state === 'verbinde' ? 'Verbinde und lese … (bis zu 30 Sekunden)' : 'Verbinden und prüfen'}</button></p>
            {ports.length > 1 && <Field label="Anschluss des Adapters" help="Danach noch einmal „Verbinden und prüfen“ drücken."><select aria-label="Anschluss des Adapters" defaultValue="" onChange={(e) => { void desk()?.serialWant?.(e.target.value); }}><option value="">– automatisch –</option>{ports.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
          </>
        ) : <p className="small" data-obd-adapter>{info.adapter} · {info.protocol || 'Protokoll unbekannt'} · {info.baud} Baud</p>}
        {error && <Notice kind="error">{error}</Notice>}
        <Field label="Marke" help="Für die Websuche nach herstellerspezifischen Codes. Wird aus der Fahrgestellnummer erkannt, wenn das Fahrzeug sie meldet.">
          <select aria-label="Marke" value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">– keine Angabe –</option>{BRANDS.map((b) => <option key={b}>{b}</option>)}</select>
        </Field>
      </Card>

      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'check', label: 'Gesundheits-Check' }, { id: 'fehler', label: `Fehlerspeicher${codes.length ? ` (${codes.length})` : ''}` }, { id: 'live', label: 'Live-Daten' }, { id: 'abgas', label: 'Abgas-Check' }, { id: 'gebraucht', label: 'Gebrauchtwagen-Check' }, { id: 'codierung', label: 'Codierung' }, { id: 'garage', label: `Garage${garage.length ? ` (${garage.length})` : ''}` }]} />
      {!s && tab !== 'garage' && tab !== 'fehler' && <Card><p className="muted">Erst den Adapter verbinden – dann liest die App das Fahrzeug einmal vollständig aus und füllt alle Reiter.</p></Card>}

      {s && tab === 'check' && (
        <Card title="Gesundheits-Check" actions={<span className="row-actions no-print">{scanBtn}<button type="button" className="btn small" onClick={() => window.print()}><Printer size={15} /> Drucken</button></span>}>
          <div className="stats" data-obd-connected>
            <Stat primary label="Ergebnis" value={VERDICT[level]} sub={`${health.filter((f) => f.level === 'bad').length} Fehler · ${health.filter((f) => f.level === 'warn').length} Hinweise`} />
            <Stat label="Fahrzeug" value={brand || 'verbunden'} sub={s.vin ? `FIN ${s.vin}` : 'Fahrgestellnummer nicht gemeldet'} />
            <Stat label="Motorkontrollleuchte" value={s.status ? (s.status.mil ? 'AN' : 'aus') : '–'} sub={s.status ? `${s.status.count} Fehler gemeldet · ${s.status.diesel ? 'Diesel' : 'Benziner'}` : undefined} />
            {s.volt !== null && <Stat label="Bordspannung" value={`${fmt(s.volt, 1)} V`} sub={s.running ? 'Motor läuft' : 'Motor aus'} />}
          </div>
          <div className={`obd-verdict ${level}`} data-obd-level={level}>{VERDICT[level]}</div>
          <Findings list={health} />
          {(info.ecuName || info.calib) && <p className="small muted">{info.ecuName ? `Steuergerät: ${info.ecuName}` : ''}{info.ecuName && info.calib ? ' · ' : ''}{info.calib ? `Softwarestand (Kalibrierkennung): ${info.calib}` : ''}</p>}
          <div className="row-actions no-print">
            <Field label="Kilometerstand (für den Bericht)"><NumInput allowEmpty ariaLabel="Kilometerstand" unit="km" value={tacho} placeholder="laut Tacho" onChange={setTacho} /></Field>
            <button type="button" className="btn" data-obd-save disabled={!!savedAt} onClick={() => { const v = saveReport(s, tachoKm); setSavedAt(v.name); }}><Save size={16} /> {savedAt ? `In der Garage gespeichert (${savedAt})` : 'Bericht in der Garage speichern'}</button>
          </div>
        </Card>
      )}

      {tab === 'fehler' && (
        <>
          {s && (
            <Card title="Fehlerspeicher" actions={scanBtn}>
              {codes.length === 0 ? <Notice kind="ok">Keine Fehlercodes gespeichert.</Notice> : <ul className="plain-list obd-codes">{codes.map(([c, k]) => <CodeRow key={c + k} code={c} kind={k} brand={brand} />)}</ul>}
              <p className="small muted">Gespeichert = bestätigter Fehler · anstehend = einmal aufgetreten, noch nicht bestätigt · dauerhaft = lässt sich nicht löschen, verschwindet erst nach erfolgreicher Eigenprüfung des Fahrzeugs.</p>
              {freeze && (
                <details className="advanced" data-obd-freeze open>
                  <summary>Umgebungsdaten zum Fehlerzeitpunkt{freeze.code ? ` (${freeze.code})` : ''}</summary>
                  {freeze.values.length ? <div className="stats">{freeze.values.map(({ def, v }) => <Stat key={def.pid} label={def.label} value={`${fmt(v, def.digits)} ${def.unit}`} />)}</div> : <p className="muted small">Das Fahrzeug hat zu diesem Fehler keine Umgebungsdaten gespeichert.</p>}
                  <p className="small muted">So lief der Motor in dem Moment, als der Fehler gespeichert wurde – hilft beim Eingrenzen (kalt oder warm, Leerlauf oder Last).</p>
                </details>
              )}
              {codes.length > 0 && <p className="no-print"><button type="button" className="btn small" data-obd-clear disabled={!!busy || live} onClick={() => void clear()}><Eraser size={15} /> {busy === 'loeschen' ? 'Lösche …' : 'Fehlerspeicher löschen'}</button> <span className="small muted">Erst die Ursache beheben – sonst kommt der Fehler wieder.</span></p>}
            </Card>
          )}
          <Card title="Fehlercode nachschlagen" className="no-print">
            <Field label="Code" help="Fünf Zeichen, z. B. P0420. Funktioniert auch ohne Adapter.">
              <input type="text" aria-label="Fehlercode" value={lookup} maxLength={5} placeholder="P0420" onChange={(e) => setLookup(e.target.value)} />
            </Field>
            {lookupCode.length === 5 && <ul className="plain-list obd-codes"><CodeRow code={lookupCode} brand={brand} /></ul>}
          </Card>
        </>
      )}

      {s && tab === 'live' && (
        <Card title="Live-Daten" className="no-print" actions={<span className="row-actions"><button type="button" className="btn small primary" data-obd-live disabled={!!busy || shown.length === 0} onClick={() => void toggleLive()}><Activity size={15} /> {live ? 'Anhalten' : 'Starten'}</button><button type="button" className="btn small" data-obd-export disabled={live || log.current.length === 0} onClick={exportLog}><Download size={15} /> Messreihe (CSV)</button></span>}>
          {livePids.length === 0 ? <p className="muted">Das Fahrzeug meldet keine der hinterlegten Messwerte.</p> : (
            <>
              <p className="small muted">Werte auswählen (weniger Werte = schnellere Anzeige). Angeboten wird nur, was dieses Fahrzeug unterstützt.</p>
              <div className="obd-chips" data-obd-pids>{livePids.map((p) => <label key={p.pid} className={`obd-chip ${chosen.includes(p.pid) ? "on" : ""}`}><input type="checkbox" disabled={live} checked={chosen.includes(p.pid)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, p.pid] : c.filter((x) => x !== p.pid)))} /> {p.label}</label>)}</div>
              <div className="obd-live">{shown.map((p) => (
                <div key={p.pid} className="obd-gauge" data-live={p.pid}>
                  <span className="small muted">{p.label}</span>
                  <strong>{typeof vals[p.pid] === 'number' ? `${fmt(vals[p.pid] as number, p.digits)} ${p.unit}` : '–'}</strong>
                  <Spark values={hist[p.pid] ?? []} label={`Verlauf ${p.label}`} height={40} />
                </div>
              ))}</div>
            </>
          )}
          <p className="small muted">Die Messreihe läuft mit und lässt sich nach dem Anhalten als Tabelle speichern (für Excel). Nicht während der Fahrt bedienen – Beifahrer mitnehmen.</p>
        </Card>
      )}

      {s && emission && tab === 'abgas' && (
        <Card title="Abgas-Check vor der Hauptuntersuchung" actions={scanBtn}>
          <div className={`obd-verdict ${emission.ready === null ? 'info' : emission.ready ? 'ok' : 'bad'}`} data-obd-emission={String(emission.ready)}>{emission.ready === null ? 'Nicht feststellbar' : emission.ready ? 'Bereit für die Abgasuntersuchung' : 'Noch nicht bereit'}</div>
          {emission.reasons.length > 0 && <ul>{emission.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
          {s.status && s.status.monitors.length > 0 && (
            <div data-obd-monitors>
              <h3 className="sub-h">Prüfbereitschaft: {s.status.monitors.filter((m) => m.ready).length} von {s.status.monitors.length} bereit</h3>
              <ul className="plain-list">{s.status.monitors.map((m) => <li key={m.name}><span>{m.name}</span><span className={m.ready ? 'ok-mark' : 'bad-mark'}>{m.ready ? 'bereit' : 'noch nicht abgeschlossen'}</span></li>)}</ul>
            </div>
          )}
          <p className="small muted">Bei der Abgasuntersuchung wird die Prüfbereitschaft über dieselbe Buchse gelesen. Offene Eigenprüfungen schließen nach einigen Fahrten mit kaltem Start, Stadt- und Überlandanteil ab. Die App misst keine Abgaswerte – die Messung am Endrohr macht die Prüfstelle.</p>
        </Card>
      )}

      {s && tab === 'gebraucht' && (
        <Card title="Gebrauchtwagen-Check" actions={<span className="row-actions no-print">{scanBtn}<button type="button" className="btn small" onClick={() => window.print()}><Printer size={15} /> Drucken</button></span>}>
          <Field label="Kilometerstand laut Tacho" help="Wird mit dem Stand im Steuergerät verglichen, wenn das Fahrzeug ihn meldet."><NumInput allowEmpty ariaLabel="Kilometerstand laut Tacho" unit="km" value={tacho} onChange={setTacho} /></Field>
          <Findings list={usedCarFindings(s, tachoKm)} />
          <p className="small muted">Der Check zeigt nur, was der genormte Teil hergibt: ob der Fehlerspeicher kurz vor der Besichtigung gelöscht wurde, ob Fehler anstehen und – bei neueren Fahrzeugen – den Kilometerstand im Motorsteuergerät. Ein Abgleich aller Steuergeräte untereinander geht nur mit dem Diagnosegerät des Herstellers. Kein Ersatz für eine Probefahrt und einen Blick in Serviceheft und HU-Berichte.</p>
        </Card>
      )}

      {s && tab === 'codierung' && (
        <Card title="Codierung sichern und ändern (VW-Konzern)">
          <Notice kind="warn"><strong>Risikohinweis.</strong> Diese Funktion geht über das genormte OBD2 hinaus und spricht die Steuergeräte direkt an. Das Sichern <strong>liest nur</strong>. Auf eigene Verantwortung: nur bei stehendem Fahrzeug, Zündung an, Motor aus, mit geladener Batterie. Während der Abfrage können kurz Warnleuchten aufblinken. Am echten Fahrzeug ist diese Funktion noch nicht erprobt; mit sehr billigen Adapter-Nachbauten kann sie unvollständige Ergebnisse liefern.</Notice>
          {!can11 ? <Notice kind="error">Dieses Fahrzeug nutzt nicht den üblichen CAN-Bus mit kurzen Adressen – die Codierung lässt sich so nicht lesen.</Notice> : !isVag && !anyBrand ? (
            <>
              <p>Die Sicherung funktioniert nur bei Fahrzeugen des VW-Konzerns (VW, Audi, Seat/Cupra, Škoda, etwa ab 2009).{brand ? ` Erkannt wurde: ${brand}.` : ' Die Marke wurde nicht erkannt.'}</p>
              <label className="check"><input type="checkbox" checked={anyBrand} onChange={(e) => setAnyBrand(e.target.checked)} /> Es ist ein Fahrzeug des VW-Konzerns – trotzdem versuchen</label>
            </>
          ) : (
            <p className="no-print"><button type="button" className="btn primary" data-obd-coding disabled={!!busy || live} onClick={() => void backupCoding()}><ShieldAlert size={16} /> {busy === 'codierung' ? 'Lese …' : 'Steuergeräte suchen und Codierung sichern'}</button> {progress && <span className="small" data-obd-progress>{progress}</span>}</p>
          )}
          {coding && coding.modules.length > 0 && (
            <div data-obd-coding-result>
              <Notice kind="ok">{coding.modules.length} Steuergeräte gefunden, {coding.modules.filter((m) => m.coding).length} Codierungen gesichert – in der Garage beim Fahrzeug abgelegt.</Notice>
              {prevCoding && (() => { const d = codingDiff(coding, prevCoding); return d.length ? <Notice kind="warn">Gegenüber der vorigen Sicherung vom {fmtDateTime(prevCoding.date)} geändert: {d.map((x) => `${x.name} (${x.change === 'geaendert' ? 'Codierung anders' : x.change === 'neu' ? 'neu' : 'fehlt jetzt'})`).join(', ')}.</Notice> : <p className="small muted">Unverändert gegenüber der vorigen Sicherung vom {fmtDateTime(prevCoding.date)}.</p>; })()}
              <div className="table-wrap"><table className="list">
                <thead><tr><th>Steuergerät</th><th>Teilenummer</th><th>Software</th><th>Codierung</th></tr></thead>
                <tbody>{coding.modules.map((m) => <tr key={m.tx} data-module={hex3(m.tx)}><td><strong>{m.name}</strong><div className="small muted">Adresse 0x{hex3(m.tx)}</div></td><td className="mono">{m.part || '–'}</td><td className="mono">{m.software || '–'}{m.hardware ? ` / HW ${m.hardware}` : ''}</td><td className="mono obd-coding">{m.coding ?? <span className="muted">nicht lesbar{m.note ? ` – ${m.note}` : ''}</span>}{m.coding && <div className="no-print">{writeBlocked(m) ? <span className="small muted" data-vag-locked={hex3(m.tx)}>Ändern gesperrt (Sicherheit/Antrieb)</span> : <button type="button" className="btn small ghost" data-vag-edit-start={hex3(m.tx)} disabled={!!busy || live} onClick={() => setEditTx(m.tx)}>Ändern (experimentell) …</button>}</div>}</td></tr>)}</tbody>
              </table></div>
              {(() => { const em = coding.modules.find((x) => x.tx === editTx && x.coding); const l = link.current; return em && l ? (
                <VagWritePanel key={em.tx} module={em} send={(c, t) => l.send(c, t)} onClose={() => setEditTx(null)}
                  restore={async () => { for (const c of ['ATR1', 'ATCAF1', ...RESTORE_COMMANDS]) await l.send(c, 1500); }}
                  vitals={async () => { for (const c of RESTORE_COMMANDS) await l.send(c, 1500); const volt = parseVoltage(await l.send('ATRV', 2500)); const rpm = avail.includes('0C') ? pidValue(await l.send('010C', 3000), pidOf('0C')) : null; return { volt, rpm }; }} />
              ) : null; })()}
              <p className="row-actions no-print"><button type="button" className="btn" onClick={() => download(coding)}><Download size={16} /> Sicherung als Datei speichern</button><button type="button" className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken</button></p>
            </div>
          )}
          <details className="advanced">
            <summary>Was geht – und was nicht?</summary>
            <p className="small"><strong>Sichern</strong> ist der sichere Teil: Es wird nur gelesen. Vor einem Werkstattbesuch, einem Steuergerätetausch oder bevor jemand codiert, hast du den Ausgangszustand schwarz auf weiß; beim nächsten Sichern zeigt die App, was sich geändert hat.</p>
            <p className="small"><strong>Ändern</strong> ist experimentell und je Steuergerät erst nach bestandenen Vorab-Tests möglich. Viele Steuergeräte verlangen einen Werkstattcode und eine Freischaltung, deren Ablauf nicht offen dokumentiert ist – dort scheitert schon die Probe, und es bleibt beim Sichern. FacilityOS kennt die Bedeutung der einzelnen Bits nicht und bietet deshalb keine fertigen Schalter („Komfortblinken an“) an; du trägst den neuen Wert selbst ein.</p>
          </details>
        </Card>
      )}

      {tab === 'garage' && (
        <Card title="Garage – gespeicherte Fahrzeuge und Berichte">
          {garage.length === 0 ? <p className="muted">Noch keine Berichte. Nach einem Gesundheits-Check „Bericht in der Garage speichern“ drücken.</p> : garage.map((v) => (
            <details key={v.id} className="advanced obd-vehicle" data-vehicle={v.id} open={garage.length === 1}>
              <summary><strong>{v.name}</strong>{v.plate ? ` · ${v.plate}` : ''} <span className="small muted">{v.vin ? `FIN ${v.vin} · ` : ''}{v.reports.length} Bericht{v.reports.length === 1 ? '' : 'e'}</span></summary>
              <div className="form-grid no-print">
                <Field label="Name"><input type="text" aria-label={`Name ${v.name}`} value={v.name} onChange={(e) => updateVehicle(v.id, { name: e.target.value })} /></Field>
                <Field label="Kennzeichen"><input type="text" aria-label={`Kennzeichen ${v.name}`} value={v.plate} onChange={(e) => updateVehicle(v.id, { plate: e.target.value })} /></Field>
              </div>
              <ul className="plain-list">{v.reports.map((r) => { const f = healthFindings(r.snapshot), lv = overallLevel(f), all = [...new Set([...r.snapshot.stored, ...r.snapshot.permanent, ...r.snapshot.pending])]; return (
                <li key={r.id} data-report={r.id}>
                  <span className="grow"><strong>{fmtDateTime(r.date)}</strong>{r.km !== null ? ` · ${Math.round(r.km).toLocaleString('de-DE')} km` : ''}<br /><span className="small muted">{all.length ? `Codes: ${all.join(', ')}` : 'keine Fehlercodes'}{r.snapshot.volt !== null ? ` · ${fmt(r.snapshot.volt, 1)} V` : ''}</span></span>
                  <span className={`badge ${lv === 'ok' ? 'good' : lv === 'bad' ? 'bad' : ''}`}>{VERDICT[lv]}</span>
                  <button type="button" className="btn icon ghost no-print" aria-label="Bericht löschen" onClick={() => removeReport(v.id, r.id)}><Trash2 size={16} /></button>
                </li>
              ); })}</ul>
              {v.codings?.length ? <p className="small" data-garage-codings>Codierungs-Sicherungen: {v.codings.map((c) => <button key={c.id} type="button" className="btn small ghost" onClick={() => download(c)}><Download size={14} /> {fmtDateTime(c.date)} ({c.modules.filter((m) => m.coding).length} Steuergeräte)</button>)}</p> : null}
              <p className="no-print"><button type="button" className="btn small ghost" onClick={() => { if (window.confirm(`„${v.name}“ mit allen Berichten löschen?`)) removeVehicle(v.id); }}><Trash2 size={15} /> Fahrzeug löschen</button></p>
            </details>
          ))}
          <p className="small muted">So siehst du über die Zeit, welche Fehler wiederkommen. Wartungstermine und Kosten des Fahrzeugs führst du unter „Inventar &amp; Wartung“.</p>
        </Card>
      )}

      <Notice>Gelesen wird der genormte Teil der Motor- und Abgasdiagnose (OBD2). Nicht möglich sind Steuergeräte für ABS, Airbag oder Komfort, Service-Rückstellung, Codieren, Batterie anlernen und Partikelfilter-Regeneration – dafür braucht es die herstellereigenen Protokolle. Die Datenbank enthält verbreitete genormte Codes; Hinweise und Schwellen sind Faustwerte der Werkstattpraxis, keine Diagnose. Arbeiten an Bremsen, Lenkung, Airbag und Hochvolt-Anlagen gehören in die Fachwerkstatt.</Notice>
    </>
  );
}
