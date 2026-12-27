import { MonitorSmartphone as TiMonitorSmartphone, Plug as TiPlug, Router as TiRouter, ShieldCheck as TiShield, Radar as TiRadar, Smartphone as TiPhone, Eye as TiEye, Gauge as TiGauge, Cpu as TiCpu, Users as TiUsers, Wifi as TiWifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Copy, Printer, RefreshCw, Router, Search, Wifi, WifiOff } from 'lucide-react';
import { DEVICE_KINDS, guessDevice, stripLocalDomain, type DeviceKind } from '../calc/net/devicekind';
import { EVENT_KIND, dbText, kbitText, lineSummary, providerText } from '../calc/net/line';
import { minutesText, outageReport, outageStats, weeklyOutage } from '../calc/net/outageStats';
import { mbit, outageDuration, uptimeText, wifiProblem, wifiQrText } from '../calc/net/wifi';
import { guestNet, smartState, smartValues, wlanKind } from '../calc/net/fritzExtra';
import { browserOnline, fritzLinkStore, nameDevice, netApi, type FritzWlanNet, type Res, type SmartDevice, type FritzLast, type RemoteView, setRules, setWifi, useNet, type FritzInfo, type FritzSettings, type BoxEvent, type BoxEventKind, type LineData, type NetOutage, type NetScan, type NetStatus, type NetUsage, type NetDevice } from '../store/net';
import { useRooms } from '../store/rooms';
import { Card, Field, Notice, PageHeader, Stat, Tabs } from '../ui/components';
import { QrCode } from '../ui/QrCode';
import { reward } from '../ui/reward';
import { Spark } from '../ui/Spark';
import { RestartTimerCard } from '../ui/RestartTimer';
import { startRestart } from '../store/netRestart';
import { useStore } from '../store/storage';
import { parseRemoteLink, remoteHost } from '../calc/net/remote';
import { SecurityTab } from './SecurityTab';
import { NetAnalysisTab } from './NetAnalysisTab';
import { MobileTab, OverviewTab, WatchTab } from './NetCenterTabs';
import { HardwareTab } from './HardwareTab';

export const INTERNET_MODULE = 'internet';
type Tab = 'verbindung' | 'box' | 'geraete' | 'wlan' | 'smarthome' | 'sicherheit' | 'analyse' | 'mobil' | 'ueberwachung' | 'uebersicht' | 'hardware';
const fmt = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const DesktopOnly = ({ what }: { what: string }) => <Notice>{what} gibt es nur im Windows-Programm am Rechner im Haus – ein Tablet oder Browser darf das Hausnetz nicht durchsuchen bzw. die FRITZ!Box nicht direkt ansprechen.</Notice>;

/** Adresse im Druckmodul: fertig ausgefülltes QR-Etikett (Band) – Text im Code, zwei Zeilen daneben. */
const qrLabelLink = (band: 12 | 18 | 24, text: string, line2: string, line3: string) =>
  `/drucken?vorlage=lib-qr-frei-band${band}&feld.text=${encodeURIComponent(text)}&feld.zeile2=${encodeURIComponent(line2)}&feld.zeile3=${encodeURIComponent(line3)}`;

function OutageCard({ outages, api }: { outages: NetOutage[]; api: boolean }) {
  const [days, setDays] = useState<7 | 30 | 90>(30), [copied, setCopied] = useState(false);
  const now = Date.now();
  const st = outageStats(outages, now, days), weeks = weeklyOutage(outages, now, 8), maxW = Math.max(1, ...weeks.map((w) => w.minutes));
  const report = outageReport(outages, now, days);
  return (
    <Card title="Ausfallprotokoll">
      {!api ? <DesktopOnly what="Das Ausfallprotokoll (Prüfung jede Minute, auch im Hintergrund)" /> : outages.length === 0 ? <p className="muted">Bisher kein Ausfall aufgezeichnet. Geprüft wird jede Minute, solange das Windows-Programm läuft; ein Ausfall erscheint hier, sobald er vorbei ist.</p> : (
        <div data-outage-stats>
          <div className="variants no-print" role="group" aria-label="Zeitraum">{([7, 30, 90] as const).map((d) => <button key={d} type="button" className={`btn ${days === d ? 'active' : ''}`} aria-pressed={days === d} data-outage-days={d} onClick={() => setDays(d)}>{d} Tage</button>)}</div>
          <div className="stats">
            <Stat primary label="Ausfälle" value={st.count} sub={`in ${days} Tagen`} />
            <Stat label="Zusammen ohne Internet" value={minutesText(st.totalMin)} />
            <Stat label="Längster Ausfall" value={minutesText(st.longestMin)} />
            <Stat label="Erreichbar" value={`${(st.availability ?? 100).toLocaleString('de-DE', { maximumFractionDigits: 2 })} %`} sub="nur solange das Programm lief" />
          </div>
          <div className="outage-weeks" data-outage-weeks aria-label="Ausfallminuten je Woche">
            {weeks.map((w) => <div key={w.start} title={`Woche ab ${w.start.split('-').reverse().join('.')}: ${minutesText(w.minutes)}`}><i style={{ height: `${Math.max(2, (w.minutes / maxW) * 100)}%` }} className={w.minutes ? 'has' : ''} /><span className="small muted">{w.start.slice(8, 10)}.{w.start.slice(5, 7)}.</span></div>)}
          </div>
          <p className="small muted">Ausfallminuten je Woche (Wochenbeginn unten).</p>
          <div className="table-wrap"><table className="list">
            <thead><tr><th>Beginn</th><th>Ende</th><th>Dauer</th></tr></thead>
            <tbody>{outages.map((o) => <tr key={o.id}><td>{fmt(o.startedAt)}</td><td>{o.endedAt ? `${fmt(o.endedAt)}${o.uncertain ? ' (Ende unbekannt – Programm war aus)' : ''}` : <strong>läuft noch</strong>}</td><td>{outageDuration(o.startedAt, o.endedAt ?? new Date().toISOString())}</td></tr>)}</tbody>
          </table></div>
          <details className="advanced" data-outage-report>
            <summary>Auswertung für den Anbieter (Text zum Kopieren)</summary>
            <textarea readOnly rows={Math.min(14, report.split('\n').length + 1)} value={report} aria-label="Auswertung für den Anbieter" />
            <p className="row-actions"><button type="button" className="btn small" onClick={() => { void navigator.clipboard?.writeText(report).then(() => setCopied(true)).catch(() => undefined); }}><Copy size={14} /> {copied ? 'Kopiert' : 'Kopieren'}</button></p>
            <p className="small muted">Nur aufgezeichnete Ausfälle; ersetzt keine Messung des Anbieters.</p>
          </details>
        </div>
      )}
    </Card>
  );
}

function Connection() {
  const api = netApi();
  const [st, setSt] = useState<NetStatus | null>(null), [busy, setBusy] = useState(false), [outages, setOutages] = useState<NetOutage[]>([]);
  const check = async () => {
    setBusy(true);
    try { const r = api ? await api.status() : { value: await browserOnline() }; if (r.value) setSt(r.value); } finally { setBusy(false); }
    if (api) { const o = await api.outages(); setOutages(o.value?.outages ?? []); }
  };
  useEffect(() => {
    void check();
    // Ohne Windows-Programm (Tablet): jede Minute prüfen, solange die Seite offen ist.
    if (api) return;
    const t = window.setInterval(() => { if (document.visibilityState !== 'hidden') void check(); }, 60_000);
    return () => window.clearInterval(t);
  /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return (
    <>
      <Card title="Internetverbindung" actions={<button className="btn" disabled={busy} onClick={check}><RefreshCw size={16} /> {busy ? 'Prüfe …' : 'Jetzt prüfen'}</button>}>
        {st ? (
          <div className={`net-state ${st.online ? 'ok' : 'bad'}`} data-online={st.online}>
            {st.online ? <Wifi size={40} aria-hidden /> : <WifiOff size={40} aria-hidden />}
            <div><strong>{st.online ? 'Internet ist da' : 'Kein Internet'}</strong><span className="muted small">{st.online ? `Antwort nach ${st.ms} ms` : st.error} · geprüft {fmt(st.checkedAt)}{st.addresses.length ? ` · dieser Rechner: ${st.addresses.join(', ')}` : ''}</span></div>
          </div>
        ) : <p className="muted">Prüfe …</p>}
        <p className="muted small">{api ? 'Geprüft wird gegen zwei unabhängige Adressen; online, wenn eine antwortet. Es werden keine Daten übermittelt.' : 'Auf dem Tablet bzw. im Browser: Prüfung jede Minute, solange diese Seite offen ist (eine kleine Anfrage an einen öffentlichen Server, ohne eigene Daten).'}</p>
      </Card>
      <RestartTimerCard />
      <OutageCard outages={outages} api={!!api} />
      {api ? <details className="advanced" data-net-expert><summary>Für Fachleute: FRITZ!Box verbinden und Fernzugriff</summary><FritzCard /><RemoteCard /></details> : <FritzViaPc />}
    </>
  );
}

function FritzCard() {
  const api = netApi()!;
  const [s, setS] = useState<FritzSettings | null>(null), [pw, setPw] = useState(''), [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [info, setInfoRaw] = useState<FritzInfo | null>(null), [usage, setUsage] = useState<NetUsage | null>(null), [busy, setBusy] = useState('');
  const [last, setLast] = useState<FritzLast | null>(null), [upd, setUpd] = useState<{ available: boolean; version: string } | null>(null);
  useEffect(() => { void api.fritzGet().then((r) => r.value && setS(r.value)); void api.fritzLast?.().then((r) => r.value && setLast(r.value)); }, [api]);
  const setInfo = (v: FritzInfo) => { setInfoRaw(v); setLast({ model: v.model, version: v.version, uptimeSec: v.uptimeSec, connection: v.connection, readAt: new Date().toISOString() }); };
  if (!s) return null;
  const run = async <T,>(label: string, fn: () => Promise<{ value?: T; error?: string }>, ok?: (v: T) => void) => {
    setBusy(label); setMsg(null);
    try { const r = await fn(); if (r.error) setMsg({ kind: 'error', text: r.error }); else if (r.value !== undefined) ok?.(r.value); } finally { setBusy(''); }
  };
  return (
    <Card title="FRITZ!Box" actions={<Router size={20} aria-hidden />}>
      <div className="form-grid">
        <label className="check"><input type="checkbox" checked={s.enabled} onChange={(e) => setS({ ...s, enabled: e.target.checked })} /> FRITZ!Box steuern</label>
        <Field label="Adresse im Hausnetz"><input type="text" value={s.host} placeholder="192.168.178.1" onChange={(e) => setS({ ...s, host: e.target.value })} /></Field>
        <Field label="Benutzername" help="Benutzer der FRITZ!Box mit dem Recht „FRITZ!Box Einstellungen“"><input type="text" value={s.user} autoComplete="off" onChange={(e) => setS({ ...s, user: e.target.value })} /></Field>
        <Field label="Kennwort" help={s.hasPassword ? 'gespeichert – leer lassen, um es zu behalten' : 'wird verschlüsselt auf diesem Rechner gespeichert'}><input type="password" value={pw} autoComplete="new-password" onChange={(e) => setPw(e.target.value)} /></Field>
      </div>
      <label className="check"><input type="checkbox" checked={s.auto} onChange={(e) => setS({ ...s, auto: e.target.checked })} /> Bei Ausfall automatisch helfen: nach <input type="number" className="inline-num" min={2} max={60} value={s.autoAfterMin} onChange={(e) => setS({ ...s, autoAfterMin: Number(e.target.value) })} /> Minuten Verbindung neu aufbauen, falls nötig danach einmal neu starten (höchstens 2 Neustarts in 24 Stunden)</label>
      <div className="row-actions">
        <button className="btn primary" disabled={!!busy} onClick={() => run('save', () => api.fritzSave({ ...s, password: pw }), (v) => { setS(v); setPw(''); setMsg({ kind: 'ok', text: 'Gespeichert.' }); reward('done', 'FRITZ!Box gespeichert'); })}>Speichern</button>
        {s.enabled && s.hasPassword && <>
          <button className="btn" disabled={!!busy} onClick={() => run('info', api.fritzInfo, (v) => { setInfo(v); void api.fritzUpdate?.().then((r) => setUpd(r.value ?? null)).catch(() => setUpd(null)); })}>{busy === 'info' ? 'Frage ab …' : 'Verbindung testen'}</button>
          <button className="btn" disabled={!!busy} onClick={() => run('usage', api.fritzUsage, setUsage)}>Datendurchsatz</button>
          <button className="btn" disabled={!!busy} onClick={() => { if (confirm('Internetverbindung trennen? Die FRITZ!Box baut sie von selbst neu auf (meist unter einer Minute).')) void run('reconnect', () => api.fritzAction('reconnect'), () => { setMsg({ kind: 'ok', text: 'Die Verbindung wird neu aufgebaut – der Neustart-Timer läuft.' }); startRestart('reconnect'); }); }}>Verbindung neu aufbauen</button>
          <button className="btn danger" disabled={!!busy} onClick={() => { if (confirm('FRITZ!Box neu starten? Internet, WLAN und Telefon fallen dabei einige Minuten aus.')) void run('reboot', () => api.fritzAction('reboot'), () => { setMsg({ kind: 'ok', text: 'Die FRITZ!Box startet neu – der Neustart-Timer läuft.' }); startRestart('reboot'); }); }}>Neu starten</button>
        </>}
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {!info && last && <div className="stats" data-fritz-last><Stat label="FRITZ!Box" value={last.model || '–'} sub={`zuletzt gelesen ${fmt(last.readAt)}`} />{last.version && <Stat label="FRITZ!OS" value={last.version} />}</div>}
      {info && <div className="stats"><Stat primary label="Modell" value={info.model || '–'} sub={info.version ? `FRITZ!OS ${info.version}` : undefined} /><Stat label="Internet" value={info.connection === 'Connected' ? 'verbunden' : info.connection || '–'} sub={info.externalIp ? `öffentliche Adresse ${info.externalIp}` : undefined} />{info.uptimeSec !== null && <Stat label="Läuft seit" value={uptimeText(info.uptimeSec)} />}{upd && <span data-fritz-update><Stat label="FRITZ!OS-Update" value={upd.available ? 'neue Version da' : 'aktuell'} sub={upd.available ? `${upd.version ? `Version ${upd.version} – ` : ''}einspielen in der Box unter System → Update` : 'laut FRITZ!Box'} /></span>}</div>}
      {usage && <div className="stats"><Stat primary label="Empfangen" value={mbit(usage.downBps)} sub={usage.maxDownBps ? `von höchstens ${mbit(usage.maxDownBps)}` : undefined} /><Stat label="Senden" value={mbit(usage.upBps)} sub={usage.maxUpBps ? `von höchstens ${mbit(usage.maxUpBps)}` : undefined} /></div>}
      <p className="muted small">Steuerung über die TR-064-Schnittstelle der FRITZ!Box (an der Box unter Heimnetz → Netzwerk → Netzwerkeinstellungen „Zugriff für Anwendungen zulassen“). Nach AVMs Beschreibung umgesetzt und nur gegen eine nachgebaute Box getestet – ob dein Modell alle Aktionen annimmt, zeigt erst der Versuch.</p>
    </Card>
  );
}

/** Am Rechner: Fernbedienung im Hausnetz ein-/ausschalten, Link und QR-Code fürs iPad */
function RemoteCard() {
  const api = netApi()!;
  const [v, setV] = useState<RemoteView | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { void api.remoteGet?.().then((r) => r.value && setV(r.value)); }, [api]);
  if (!api.remoteGet || !api.remoteSave || !v) return null;
  const save = async (o: { enabled: boolean; newToken?: boolean }) => {
    setBusy(true); setErr('');
    try { const r = await api.remoteSave!({ ...o, port: v.port }); if (r.error) setErr(r.error); else if (r.value) setV(r.value); } finally { setBusy(false); }
  };
  return (
    <Card title="FRITZ!Box vom iPad oder Handy" actions={<Router size={20} aria-hidden />}>
      <p>So startest du die FRITZ!Box auch dann vom iPad neu, wenn das Internet weg ist: Das iPad fragt <strong>diesen Rechner</strong> im Hausnetz, und der Rechner spricht mit der FRITZ!Box – dafür braucht es kein Internet.</p>
      <label className="check"><input type="checkbox" data-remote-toggle checked={v.enabled} disabled={busy} onChange={(e) => void save({ enabled: e.target.checked })} /> Fernbedienung im Hausnetz einschalten</label>
      {err && <Notice kind="error">{err}</Notice>}
      {v.error && <Notice kind="error">{v.error}</Notice>}
      {v.enabled && v.running && v.urls.length > 0 && <div data-remote-urls>
        <p className="small">Mit der Kamera des iPads den Code scannen oder den Link dort in F.O.S unter Internet → Verbindung einfügen. Danach in Safari „Teilen → Zum Home-Bildschirm“.</p>
        {v.urls.map((u) => <div key={u} className="remote-url"><QrCode text={u} className="qr" /><div><code className="small">{u}</code><p className="row-actions"><button type="button" className="btn small" onClick={() => void navigator.clipboard?.writeText(u)}><Copy size={14} /> Link kopieren</button></p></div></div>)}
      </div>}
      {v.enabled && v.running && v.urls.length === 0 && <Notice kind="warn">Dieser Rechner hat gerade keine Adresse im Hausnetz – ist er mit LAN oder WLAN verbunden?</Notice>}
      {v.enabled && <p className="row-actions"><button type="button" className="btn small ghost" disabled={busy} data-remote-newtoken onClick={() => { if (confirm('Neuen Zugangscode erzeugen? Der alte Link auf iPad und Handy funktioniert danach nicht mehr.')) void save({ enabled: true, newToken: true }); }}>Neuen Zugangscode (alter Link wird ungültig)</button></p>}
      <p className="muted small">Erreichbar nur aus dem Hausnetz und nur mit dem geheimen Code im Link; das FRITZ!Box-Kennwort bleibt auf diesem Rechner. Höchstens eine Aktion pro Minute. Fragt Windows beim ersten Einschalten nach dem Netzwerkzugriff, „Private Netzwerke“ erlauben. Der Rechner muss laufen und F.O.S geöffnet sein. Anschluss {v.port}.</p>
    </Card>
  );
}

/** Auf dem iPad/Handy: gespeicherter Link zur Fernbedienung des Rechners (bleibt auch ohne Internet erhalten) */
function FritzViaPc() {
  const { url } = useStore(fritzLinkStore);
  const [draft, setDraft] = useState(''), [err, setErr] = useState('');
  const take = () => { const ok = parseRemoteLink(draft); if (!ok) { setErr('Das ist kein Fernbedienungs-Link aus dem Hausnetz. Er sieht so aus: http://192.168.178.20:47780/f/… – am Rechner unter Internet → Verbindung kopieren.'); return; } fritzLinkStore.set({ url: ok }); setDraft(''); setErr(''); };
  return (
    <Card title="FRITZ!Box" actions={<Router size={20} aria-hidden />}>
      {url ? <>
        <p>Neustart und Verbindung laufen über den Rechner <strong>{remoteHost(url)}</strong> im Hausnetz – das geht auch, wenn das Internet weg ist.</p>
        <p className="row-actions"><a className="btn primary" href={url} target="_blank" rel="noreferrer noopener" data-fritz-remote>FRITZ!Box über den Rechner steuern</a></p>
        <p className="small muted">Funktioniert, solange der Rechner läuft, F.O.S dort offen ist und dieses Gerät im selben WLAN ist. Der Link bleibt hier gespeichert.</p>
        <p className="row-actions"><button type="button" className="btn small ghost" onClick={() => { if (confirm('Gespeicherten Link entfernen?')) fritzLinkStore.set({ url: '' }); }}>Link entfernen</button></p>
      </> : <>
        <p>Ein Tablet darf die FRITZ!Box nicht selbst ansprechen – der Rechner im Haus aber schon. Am Rechner unter <strong>Internet → Verbindung</strong> „Fernbedienung im Hausnetz“ einschalten, dann den QR-Code mit der Kamera scannen oder den Link hier einfügen:</p>
        <div className="row-actions"><input type="url" aria-label="Link vom Rechner" placeholder="http://192.168.178.20:47780/f/…" value={draft} onChange={(e) => setDraft(e.target.value)} /><button type="button" className="btn primary" data-fritz-link-save onClick={take}>Speichern</button></div>
        {err && <Notice kind="error">{err}</Notice>}
      </>}
      <details className="advanced">
        <summary>Ohne Rechner: direkt an der FRITZ!Box</summary>
        <p className="small">Im selben WLAN geht auch die Oberfläche der FRITZ!Box selbst (ohne Internet): <a href="http://fritz.box" target="_blank" rel="noreferrer noopener">http://fritz.box</a> öffnen, mit dem FRITZ!Box-Kennwort anmelden, dann unter System → Sicherung → Neustart (je nach FRITZ!OS-Version etwas anders benannt).</p>
      </details>
    </Card>
  );
}

export function Devices() {
  const api = netApi();
  const { names, rules } = useNet();
  const rooms = useRooms();
  const [scan, setScan] = useState<NetScan | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [q, setQ] = useState('');
  const [show, setShow] = useState<'alle' | 'unbekannt' | 'gesperrt' | 'gast'>('alle'), [blocking, setBlocking] = useState(''), [msg, setMsg] = useState('');
  if (!api) return <Card title="Geräte im Netz"><DesktopOnly what="Die Gerätesuche im Hausnetz" /></Card>;
  const go = async () => { setBusy(true); setErr(''); try { const r = await api.scan(); if (r.error) setErr(r.error); else { setScan(r.value!); reward('done', `${r.value!.devices.length} Geräte gefunden`); } } finally { setBusy(false); } };
  const offlineNamed = scan ? Object.entries(names).filter(([mac, n]) => n.name && !scan.devices.some((d) => d.mac === mac)).map(([mac]): NetDevice => ({ ip: '', mac, hostname: '', online: false, self: false, randomMac: false, gateway: false, blocked: null, box: null })) : [];
  const all = scan ? [...scan.devices, ...offlineNamed] : [];
  const needle = q.trim().toLowerCase();
  const rowsAll = all.map((d) => {
    const sv = names[d.mac];
    const guess = guessDevice({ names: [d.hostname, d.box?.name ?? '', sv?.name ?? ''], kind: sv?.kind, randomMac: d.randomMac, self: d.self, gateway: d.gateway }, rules);
    return { d, sv, guess };
  });
  const unknown = rowsAll.filter(({ d, sv }) => d.online && !d.self && !d.gateway && !sv?.name), blockedN = rowsAll.filter(({ d }) => d.blocked).length, guestN = rowsAll.filter(({ d }) => d.box?.guest).length;
  /** Internetzugang eines Geräts an der FRITZ!Box sperren oder freigeben. */
  const block = async (d: NetDevice, on: boolean, label: string) => {
    if (!api.fritzBlock) return;
    if (on && !confirm(`„${label}“ (${d.ip}) den Internetzugang sperren?\n\nDie FRITZ!Box lässt dieses Gerät dann nicht mehr ins Internet. Im Hausnetz bleibt es sichtbar, bis es das WLAN verlässt – wer das WLAN-Kennwort kennt, kann sich mit einem anderen Gerät wieder anmelden. Dauerhaft hilft nur ein neues WLAN-Kennwort.\n\nDie Sperre lässt sich hier jederzeit wieder aufheben.`)) return;
    setBlocking(d.mac); setErr(''); setMsg('');
    try {
      const r = await api.fritzBlock(d.ip, on);
      if (r.error) setErr(r.error);
      else { setScan((sc) => (sc ? { ...sc, devices: sc.devices.map((x) => (x.mac === d.mac ? { ...x, blocked: r.value!.blocked } : x)) } : sc)); setMsg(r.value!.blocked ? `„${label}“ ist gesperrt.` : `„${label}“ ist wieder freigegeben.`); }
    } finally { setBlocking(''); }
  };
  /** Weckruf über die FRITZ!Box – ob das Gerät wirklich startet, kann das Programm nicht sehen. */
  const wake = async (d: NetDevice, label: string) => {
    if (!api.fritzWake) return;
    setBlocking(d.mac); setErr(''); setMsg('');
    try { const r = await api.fritzWake(d.mac); if (r.error) setErr(r.error); else setMsg(`Weckruf an „${label}“ gesendet. Ob das Gerät startet, zeigt „Neu suchen“ in etwa einer Minute.`); } finally { setBlocking(''); }
  };
  const rows = rowsAll.filter(({ d, sv }) => show === 'alle' || (show === 'unbekannt' ? d.online && !d.self && !d.gateway && !sv?.name : show === 'gesperrt' ? !!d.blocked : !!d.box?.guest)).filter(({ d, sv, guess }) => !needle || [d.ip, d.mac, d.hostname, d.box?.name, sv?.name, guess.label].join(' ').toLowerCase().includes(needle));
  return (
    <Card title="Geräte im Netz" actions={<button className="btn primary" disabled={busy} onClick={go}><Search size={16} /> {busy ? 'Suche … (etwa 10 Sekunden)' : scan ? 'Neu suchen' : 'Geräte suchen'}</button>}>
      {err && <Notice kind="error">{err}</Notice>}
      {!scan ? <p className="muted">Der Rechner spricht jede Adresse seines Netzes einmal an und liest danach die Nachbartabelle des Betriebssystems. Es wird kein Datenverkehr mitgelesen; gespeichert werden nur Namen, die du vergibst.</p> : (
        <>
          <p className="muted small">Netz {scan.networks.join(', ')} · {scan.devices.length} Geräte erreichbar · gesucht {fmt(scan.scannedAt)}{scan.gateway ? ` · Router ${scan.gateway}` : ''}</p>
          {scan.note && <Notice>{scan.note}</Notice>}
          {scan.boxNote && <Notice kind="warn">{scan.boxNote}</Notice>}
          <input type="search" value={q} placeholder="Gerät suchen (Name, Adresse, Art) …" aria-label="Gerät suchen" onChange={(e) => setQ(e.target.value)} style={{ marginBottom: '0.7rem' }} />
          {msg && <Notice kind="ok">{msg}</Notice>}
          <div className="tabs no-print" role="tablist" data-net-filter>
            {([['alle', `Alle (${rowsAll.length})`], ['unbekannt', `Noch nicht benannt (${unknown.length})`], ['gesperrt', `Gesperrt (${blockedN})`], ['gast', `Gastnetz (${guestN})`]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={show === id} className={show === id ? 'active' : ''} onClick={() => setShow(id)}>{label}</button>)}
          </div>
          {show === 'unbekannt' && <p className="small muted">Aufräumen: Jedes Gerät, das du kennst, bekommt einen eigenen Namen – dann verschwindet es aus dieser Liste. Was übrig bleibt, ansehen: Art, Name und Verbindung geben einen Hinweis. Handys und Tablets melden sich oft mit einer zufälligen Adresse und ohne klaren Namen; das allein ist nicht verdächtig.</p>}
          <div className="table-wrap"><table className="list net-table">
            <thead><tr><th>Gerät</th><th>Art (Vermutung)</th><th>Adresse</th><th>Eigener Name</th><th>Raum</th><th>Internet</th></tr></thead>
            <tbody>{rows.map(({ d, sv, guess }) => (
              <tr key={d.mac} className={d.online ? '' : 'off'} data-device={d.mac}>
                <td><strong>{sv?.name || stripLocalDomain(d.box?.name || d.hostname) || '(ohne Namen)'}</strong>{d.self && <span className="badge">dieser Rechner</span>}{d.gateway && <span className="badge">Router</span>}{!d.online && <span className="badge bad">nicht erreichbar</span>}{d.box?.guest && <span className="badge">Gastnetz</span>}<span className="muted small">{[d.box?.link, d.box?.speedMbit ? `${d.box.speedMbit} Mbit/s` : ''].filter(Boolean).join(' · ')}</span></td>
                <td><select value={sv?.kind ?? ''} aria-label={`Art von ${d.mac}`} onChange={(e) => nameDevice(d.mac, sv?.name ?? '', e.target.value, sv?.room)}><option value="">{guess.basis === 'set' ? 'automatisch' : `automatisch: ${guess.label}`}</option>{(Object.keys(DEVICE_KINDS) as DeviceKind[]).map((k) => <option key={k} value={k}>{DEVICE_KINDS[k]}</option>)}</select>{guess.basis !== 'set' && guess.reason && <div className="small muted" data-guess-reason>{guess.reason}</div>}</td>
                <td className="mono small">{d.ip || '–'}<br />{d.mac}{d.randomMac && <span className="muted"> (zufällig)</span>}{d.ip && !d.self && <><br /><Link className="btn small" data-device-qr={d.mac} title="Etikett mit QR-Code: öffnet die Seite des Geräts (z. B. Drucker, Router) im Browser" to={qrLabelLink(24, `http://${d.ip}`, sv?.name || stripLocalDomain(d.box?.name || d.hostname) || d.ip, d.ip)}><Printer size={13} /> Verwaltungs-QR</Link></>}</td>
                <td><input type="text" value={sv?.name ?? ''} placeholder="z. B. Drucker Rezeption" aria-label={`Name für ${d.mac}`} onChange={(e) => nameDevice(d.mac, e.target.value, sv?.kind ?? '', sv?.room)} /></td>
                <td><select value={sv?.room ?? ''} aria-label={`Raum für ${d.mac}`} onChange={(e) => nameDevice(d.mac, sv?.name ?? '', sv?.kind ?? '', e.target.value || undefined)}><option value="">–</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></td>
                <td data-block-cell>{!d.online && api.fritzWake && !d.randomMac ? <button className="btn small" data-wake={d.mac} title="Weckruf (Wake on LAN) über die FRITZ!Box senden – klappt nur bei Geräten am Kabel, bei denen das Aufwecken eingeschaltet ist" disabled={blocking === d.mac} onClick={() => void wake(d, sv?.name || stripLocalDomain(d.box?.name || d.hostname) || d.mac)}>Aufwecken</button> : !d.online || d.self || d.gateway || !d.ip ? <span className="muted small">–</span> : !scan.canBlock || !api.fritzBlock ? <span className="muted small" title="Sperren geht nur mit verbundener FRITZ!Box">–</span> : d.blocked
                  ? <><span className="badge bad">gesperrt</span> <button className="btn small" data-unblock={d.mac} disabled={blocking === d.mac} onClick={() => void block(d, false, sv?.name || stripLocalDomain(d.box?.name || d.hostname) || d.ip)}>Freigeben</button></>
                  : <button className="btn small danger" data-block={d.mac} disabled={blocking === d.mac} onClick={() => void block(d, true, sv?.name || stripLocalDomain(d.box?.name || d.hostname) || d.ip)}>{blocking === d.mac ? 'Sperre …' : 'Sperren'}</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {!scan.canBlock && <p className="small muted">Sperren einzelner Geräte geht über die FRITZ!Box: unter „Verbindung“ die Box verbinden („FRITZ!Box steuern“), dann erscheint hier je Gerät ein Knopf.</p>}
          <details className="advanced" data-net-cleanup>
            <summary>Unbefugte dauerhaft aussperren – so geht es richtig</summary>
            <ol className="small">
              <li><strong>Sperren</strong> (Knopf in der Liste): Die FRITZ!Box lässt das Gerät nicht mehr ins Internet. Das wirkt sofort, hält aber niemanden auf, der das WLAN-Kennwort kennt und ein anderes Gerät nimmt.</li>
              <li><strong>WLAN-Kennwort ändern</strong> (FRITZ!Box → WLAN → Sicherheit): der einzige Weg, der wirklich alle Unbefugten entfernt. Danach müssen sich alle eigenen Geräte neu anmelden.</li>
              <li><strong>Gästen nur das Gastnetz geben</strong> (FRITZ!Box → WLAN → Gastzugang): Gäste kommen ins Internet, aber nicht an Drucker, Kasse und Rechner im Hausnetz.</li>
              <li><strong>Nur bekannte Geräte zulassen</strong> (FRITZ!Box → WLAN → Sicherheit → „WLAN-Zugang auf die bekannten WLAN-Geräte beschränken“): Neue Geräte kommen dann gar nicht mehr hinein, bis du sie freigibst.</li>
              <li><strong>WPS ausschalten</strong>, wenn es nicht gebraucht wird, und das Kennwort der FRITZ!Box-Oberfläche ändern, falls es Dritten bekannt sein könnte.</li>
            </ol>
            <p className="small muted">Das Programm liest keinen Datenverkehr mit. Es zeigt nur, welche Geräte im Netz angemeldet sind, und schaltet die Sperre an deiner eigenen FRITZ!Box.</p>
          </details>
          <details className="advanced">
            <summary>Eigene Regeln zur Einordnung ({rules.length})</summary>
            <p className="muted small">Enthält der Name eines Geräts den Text, gilt die gewählte Art – z. B. „kasse“ → Computer.</p>
            {rules.map((r, i) => (
              <div key={i} className="door-row">
                <input type="text" value={r.contains} aria-label="Name enthält" onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, contains: e.target.value } : x)))} />
                <select value={r.kind} aria-label="Art" onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, kind: e.target.value as DeviceKind } : x)))}>{(Object.keys(DEVICE_KINDS) as DeviceKind[]).map((k) => <option key={k} value={k}>{DEVICE_KINDS[k]}</option>)}</select>
                <button className="btn small ghost" onClick={() => setRules(rules.filter((_, k) => k !== i))}>Entfernen</button>
              </div>
            ))}
            <button className="btn small" onClick={() => setRules([...rules, { contains: '', kind: 'printer' }])}>Regel hinzufügen</button>
          </details>
          <p className="muted small">Sichtbar ist nur das Netz, in dem dieser Rechner hängt; ein getrenntes Gäste-WLAN, abgeschottete und schlafende Geräte fehlen. Handys verwenden oft wechselnde Geräteadressen. Geräteadressen können personenbezogene Daten sein – ob die Übersicht im Betrieb genutzt werden darf, ist nicht rechtlich geprüft.</p>
        </>
      )}
    </Card>
  );
}

/** WLAN-Etikett für ein einzelnes Gerät, z. B. WiFi Direct am Drucker: Name und Passwort stehen im Handbuch bzw. am Gerät – der Nutzer trägt sie ein. */
function DeviceWifiLabel() {
  const [f, setF] = useState({ title: 'Drucker WiFi Direct', ssid: '', password: '', open: false, band: 24 as 18 | 24 });
  const w = { ssid: f.ssid, password: f.password, note: '', open: f.open };
  const problem = wifiProblem(w);
  return (
    <Card title="WLAN-Etikett für ein Gerät (z. B. WiFi Direct am Drucker)" className="no-print">
      <p className="small">Viele Drucker bauen ein eigenes WLAN auf („WiFi Direct“). Name und Passwort dafür stehen im Handbuch oder im Menü des Druckers. Hier eintragen – das Etikett bekommt einen QR-Code, mit dem das Handy sich direkt verbindet, und klebt am Gerät.</p>
      <div className="form-grid">
        <Field label="Beschriftung"><input type="text" aria-label="Beschriftung" value={f.title} maxLength={40} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="WLAN-Name des Geräts" help="Bei WiFi Direct beginnt er oft mit „DIRECT-“. Genau so eintragen, wie das Gerät ihn anzeigt."><input type="text" aria-label="WLAN-Name des Geräts" value={f.ssid} maxLength={32} onChange={(e) => setF({ ...f, ssid: e.target.value })} /></Field>
        <Field label="Passwort"><input type="text" aria-label="Passwort des Geräts" value={f.password} maxLength={63} disabled={f.open} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Field label="Bandbreite"><select aria-label="Bandbreite" value={f.band} onChange={(e) => setF({ ...f, band: Number(e.target.value) as 18 | 24 })}><option value={24}>24 mm (größerer Code)</option><option value={18}>18 mm</option></select></Field>
      </div>
      <label className="check"><input type="checkbox" checked={f.open} onChange={(e) => setF({ ...f, open: e.target.checked })} /> Ohne Passwort</label>
      {problem ? <Notice>{problem}</Notice> : <p className="row-actions"><Link className="btn primary" data-device-wifi-label to={qrLabelLink(f.band, wifiQrText(w), f.title.trim() || f.ssid, f.open ? f.ssid : `${f.ssid} · ${f.password}`)}><Printer size={16} /> Etikett drucken</Link></p>}
      <p className="muted small">Das Programm stellt am Drucker selbst nichts ein – das geht nur am Gerät. Bei WiFi Direct druckt das Handy meist direkt, hat dann aber kein Internet. Der QR-Code wurde nicht mit echten Handys und Druckern geprüft.</p>
    </Card>
  );
}

function WifiCard() {
  const { wifi } = useNet();
  const problem = wifiProblem(wifi);
  return (
    <>
      <FritzWlanCard />
      <DeviceWifiLabel />
      <Card title="Gäste-WLAN-Aushang" className="no-print">
        <div className="form-grid">
          <Field label="WLAN-Name (SSID)"><input type="text" value={wifi.ssid} maxLength={32} onChange={(e) => setWifi({ ...wifi, ssid: e.target.value })} /></Field>
          <Field label="Passwort"><input type="text" value={wifi.password} maxLength={63} disabled={wifi.open} onChange={(e) => setWifi({ ...wifi, password: e.target.value })} /></Field>
          <Field label="Hinweis auf dem Aushang"><input type="text" value={wifi.note} maxLength={200} placeholder="z. B. Viel Spaß im Schützenhaus!" onChange={(e) => setWifi({ ...wifi, note: e.target.value })} /></Field>
        </div>
        <label className="check"><input type="checkbox" checked={wifi.open} onChange={(e) => setWifi({ ...wifi, open: e.target.checked })} /> Offenes Netz ohne Passwort</label>
        {problem ? <Notice>{problem}</Notice> : <p className="row-actions"><button className="btn primary" onClick={() => window.print()}><Printer size={16} /> Aushang drucken</button><Link className="btn" data-wifi-label to={qrLabelLink(24, wifiQrText(wifi), wifi.ssid, wifi.open ? 'offenes Netz' : `Passwort: ${wifi.password}`)}><Printer size={16} /> Als Etikett drucken (24 mm Band)</Link></p>}
        <p className="muted small">Nur für das Gäste-WLAN gedacht: Das Passwort liegt unverschlüsselt auf diesem Gerät und in der Datensicherung. WPA/WPA2/WPA3 oder offen, kein WPA-Enterprise. Der QR-Code wurde nicht mit echten Handys getestet.</p>
      </Card>
      {!problem && (
        <div className="wifi-poster" data-wifi-poster>
          <h2>WLAN</h2>
          <QrCode text={wifiQrText(wifi)} className="qr wifi-qr" />
          <p className="wifi-line"><span>Netz</span><strong>{wifi.ssid}</strong></p>
          {!wifi.open && <p className="wifi-line"><span>Passwort</span><strong className="mono">{wifi.password}</strong></p>}
          <p className="muted">Kamera auf den Code richten und verbinden.</p>
          {wifi.note && <p>{wifi.note}</p>}
        </div>
      )}
    </>
  );
}

/** Was das Programm bewusst nicht schaltet bzw. wofür AVM keine Schnittstelle beschreibt. */
function BoxOnly() {
  return (
    <details className="advanced" data-box-only>
      <summary>Was nur in der FRITZ!Box selbst geht</summary>
      <p className="small">Für diese Einstellungen beschreibt AVM keine Schnittstelle, die das Programm nutzen könnte: DNS-Filterlisten für Heim- und Gastnetz, Smart Check, Smart-Home-Routinen, Überlastschaltung der Steckdosen, „Einfacher Modus“ am FRITZ!Fon.</p>
      <p className="small">Bewusst nicht im Programm, obwohl es technisch ginge: Heim-WLAN abschalten (dann wären auch dieser Rechner und die Kasse ohne Netz), WLAN-Kennwörter ändern, FRITZ!OS-Update einspielen.</p>
      <p className="small">Dafür im Browser <span className="mono">http://fritz.box</span> öffnen oder die MyFRITZ!App nehmen.</p>
    </details>
  );
}

/** WLAN-Netze der FRITZ!Box; das Gastnetz ein-/ausschalten und für den Aushang übernehmen. */
function FritzWlanCard() {
  const api = netApi();
  const { wifi } = useNet();
  const [nets, setNets] = useState<FritzWlanNet[] | null>(null), [busy, setBusy] = useState(''), [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  if (!api?.fritzWlan) return null;
  const run = async <T,>(label: string, fn: () => Promise<Res<T>>, ok: (v: T) => void) => {
    setBusy(label); setMsg(null);
    try { const r = await fn(); if (r.error) setMsg({ kind: 'error', text: r.error }); else if (r.value !== undefined) ok(r.value); } finally { setBusy(''); }
  };
  const g = nets ? guestNet(nets) : null;
  return (
    <Card title="WLAN der FRITZ!Box" className="no-print" actions={<button className="btn" data-wlan-read disabled={!!busy} onClick={() => void run('read', api.fritzWlan!, (v) => setNets(v.nets))}><RefreshCw size={16} /> {busy === 'read' ? 'Lese …' : nets ? 'Neu lesen' : 'WLAN lesen'}</button>}>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {!nets ? <p className="muted">Zeigt, welche WLAN-Netze die FRITZ!Box hat, ob sie an sind und wie viele Geräte gerade verbunden sind. Das Gastnetz lässt sich hier ein- und ausschalten.</p> : (
        <>
          <div className="table-wrap"><table className="list">
            <thead><tr><th>Netz</th><th>Art</th><th>Zustand</th><th>Geräte</th></tr></thead>
            <tbody>{nets.map((n) => (
              <tr key={n.index} data-wlan-net={n.index}>
                <td><strong>{n.ssid || '(ohne Namen)'}</strong>{n.channel ? <span className="muted small"> · Kanal {n.channel}</span> : null}</td>
                <td>{wlanKind(n)}</td>
                <td>{n.enabled ? <span className="badge good">an</span> : <span className="badge">aus</span>}</td>
                <td>{n.clients ?? '–'}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {g ? (
            <div className="row-actions" data-guest>
              <button className={`btn ${g.enabled ? 'danger' : 'primary'}`} data-guest-toggle disabled={!!busy} onClick={() => {
                if (g.enabled && !confirm('Gast-WLAN ausschalten?\n\nAlle Gäste verlieren sofort das Internet.')) return;
                void run('guest', () => api.fritzGuest!(!g.enabled), (v) => { setNets(v.nets); const now = guestNet(v.nets); setMsg({ kind: 'ok', text: now ? (now.enabled ? 'Das Gast-WLAN ist an.' : 'Das Gast-WLAN ist aus.') : 'Geschaltet.' }); });
              }}>{busy === 'guest' ? 'Schalte …' : g.enabled ? 'Gast-WLAN ausschalten' : 'Gast-WLAN einschalten'}</button>
              {api.fritzGuestKey && <button className="btn" data-guest-take disabled={!!busy} onClick={() => void run('key', api.fritzGuestKey!, (k) => { setWifi({ ...wifi, ssid: k.ssid, password: k.password, open: k.open }); setMsg({ kind: 'ok', text: 'Name und Passwort des Gastnetzes stehen jetzt im Aushang unten.' }); })}>Name und Passwort für den Aushang übernehmen</button>}
            </div>
          ) : <Notice>Die FRITZ!Box kennzeichnet kein Gastnetz über die Schnittstelle. Das Gast-WLAN dann in der Oberfläche der Box unter WLAN → Gastzugang schalten.</Notice>}
          <p className="muted small">Das Heim-WLAN schaltet das Programm absichtlich nicht ab: Sonst wären auch dieser Rechner, die Kasse und alle eigenen Geräte sofort ohne Netz.</p>
        </>
      )}
      <BoxOnly />
    </Card>
  );
}

/** Smart-Home-Geräte der FRITZ!Box: Steckdosen schalten, Leistung, Energie und Temperatur ablesen. */
function SmartHome() {
  const api = netApi();
  const [list, setList] = useState<SmartDevice[] | null>(null), [readAt, setReadAt] = useState(''), [busy, setBusy] = useState(''), [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  if (!api) return <Card title="Steckdosen & Smart Home"><DesktopOnly what="Das Schalten von Steckdosen über die FRITZ!Box" /></Card>;
  if (!api.fritzSmart || !api.fritzSwitch) return <Card title="Steckdosen & Smart Home"><Notice>Dafür ist das Windows-Programm zu alt – bitte das Programm aktualisieren.</Notice></Card>;
  const run = async <T,>(label: string, fn: () => Promise<Res<T>>, ok: (v: T) => void) => {
    setBusy(label); setMsg(null);
    try { const r = await fn(); if (r.error) setMsg({ kind: 'error', text: r.error }); else if (r.value !== undefined) ok(r.value); } finally { setBusy(''); }
  };
  const read = () => void run('read', api.fritzSmart!, (v) => { setList(v.devices); setReadAt(v.readAt); });
  const sw = (d: SmartDevice, on: boolean) => {
    const name = d.name || d.ain;
    if (!on && !confirm(`„${name}“ ausschalten?\n\nAlles, was an dieser Steckdose hängt, ist dann ohne Strom – zum Beispiel Kühlschrank, Pumpe oder Rechner. Vorher prüfen, ob das in Ordnung ist.`)) return;
    void run(d.ain, () => api.fritzSwitch!(d.ain, on), (v) => { setList((l) => l?.map((x) => (x.ain === v.ain ? v : x)) ?? null); setMsg({ kind: 'ok', text: `„${v.name || v.ain}“ ist ${v.on === true ? 'an' : v.on === false ? 'aus' : 'geschaltet – den Zustand bitte am Gerät prüfen'}.` }); });
  };
  return (
    <Card title="Steckdosen & Smart Home" actions={<button className="btn primary" data-smart-read disabled={!!busy} onClick={read}><RefreshCw size={16} /> {busy === 'read' ? 'Lese …' : list ? 'Neu lesen' : 'Geräte lesen'}</button>}>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {!list ? <p className="muted">Liest die Smart-Home-Geräte der FRITZ!Box (zum Beispiel Steckdosen wie FRITZ!Smart Energy 200/210, Thermostate, Sensoren): Name, an oder aus, aktuelle Leistung, bisher verbrauchte Energie und Temperatur. Steckdosen lassen sich hier ein- und ausschalten. Der FRITZ!Box-Benutzer braucht dafür das Recht „Smart Home“.</p>
        : list.length === 0 ? <p className="muted">Die FRITZ!Box meldet keine Smart-Home-Geräte.</p> : (
          <div className="smart-list">{list.map((d) => {
            const st = smartState(d), vals = smartValues(d);
            return (
              <div key={d.ain} className={`smart-item ${st.tone}`} data-smart={d.ain}>
                <div className="smart-head"><strong>{d.name || d.ain}</strong><span className={`badge ${st.tone === 'ok' ? 'good' : ''}`} data-smart-state>{st.text}</span>{d.switchable && d.auto && <span className="badge" title="Die FRITZ!Box schaltet diese Steckdose nach Zeitplan oder Regel – sie kann sie später wieder umschalten.">Automatik</span>}{d.locked && <span className="badge warn" title="An der FRITZ!Box ist für dieses Gerät eine Schaltsperre eingestellt.">Sperre</span>}</div>
                <div className="muted small">{[d.product, d.ain].filter(Boolean).join(' · ')}</div>
                {vals.length > 0 && <div data-smart-values>{vals.join(' · ')}</div>}
                {d.switchable && d.present && (
                  <div className="row-actions">
                    {d.on !== true && <button className="btn small primary" data-smart-on={d.ain} disabled={!!busy} onClick={() => sw(d, true)}>{busy === d.ain ? 'Schalte …' : 'Einschalten'}</button>}
                    {d.on !== false && <button className="btn small" data-smart-off={d.ain} disabled={!!busy} onClick={() => sw(d, false)}>{busy === d.ain ? 'Schalte …' : 'Ausschalten'}</button>}
                  </div>
                )}
              </div>
            );
          })}</div>
        )}
      {readAt && <p className="muted small">Gelesen {fmt(readAt)}. Werte so, wie die FRITZ!Box sie meldet – kein geeichter Zähler. Für neue Werte „Neu lesen“.</p>}
      <p className="muted small">Steuerung über die TR-064-Schnittstelle der FRITZ!Box nach AVMs Beschreibung; nur gegen eine nachgebaute Box getestet, nicht an einer echten.</p>
      <BoxOnly />
    </Card>
  );
}

type EvFilter = 'wichtig' | 'alle';
/** Ereignisprotokoll und Leitungswerte der FRITZ!Box. */
export function BoxTab() {
  const api = netApi();
  const [log, setLog] = useState<BoxEvent[] | null>(null), [readAt, setReadAt] = useState<string | null>(null);
  const [line, setLine] = useState<LineData | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<EvFilter>('wichtig'), [copied, setCopied] = useState(false);
  const load = async (fresh: boolean) => {
    if (!api) return;
    setBusy(true); setErr('');
    try {
      const l = await api.fritzLog(fresh);
      if (l.value) { setLog(l.value.events); setReadAt(l.value.readAt); if (l.value.error) setErr(l.value.error); if (fresh && l.value.added) reward('tick', `${l.value.added} neue Meldung${l.value.added === 1 ? '' : 'en'}`); }
      else if (l.error) setErr(l.error);
      if (fresh) { const r = await api.fritzLine(); if (r.value) setLine(r.value); else if (r.error) setErr((e) => e || r.error!); }
    } finally { setBusy(false); }
  };
  useEffect(() => { void load(false).then(() => load(true)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  if (!api) return <Card title="FRITZ!Box-Meldungen"><DesktopOnly what="Das Ereignisprotokoll und die Leitungswerte der FRITZ!Box" /></Card>;
  const shown = (log ?? []).filter((e) => filter === 'alle' || e.kind !== 'info');
  const counts = (k: BoxEventKind) => (log ?? []).filter((e) => e.kind === k && e.at && Date.now() - Date.parse(e.at) < 7 * 86_400_000).length;
  const sum = line ? lineSummary(line.history) : null;
  return (
    <>
      <Card title="Ereignisse der FRITZ!Box" actions={<button className="btn" disabled={busy} onClick={() => load(true)}><RefreshCw size={16} /> {busy ? 'Lese …' : 'Jetzt lesen'}</button>}>
        {err && <Notice kind="error">{err}</Notice>}
        <div className="stats">
          <Stat primary label="Störungen (7 Tage)" value={counts('stoerung')} />
          <Stat label="Neustarts / Updates" value={counts('neustart')} />
          <Stat label="Anmeldeversuche" value={counts('anmeldung')} />
        </div>
        <div className="choice-row" role="group" aria-label="Filter">
          <button type="button" className={`choice-btn ${filter === 'wichtig' ? 'on' : ''}`} aria-pressed={filter === 'wichtig'} onClick={() => setFilter('wichtig')}>Nur wichtige</button>
          <button type="button" className={`choice-btn ${filter === 'alle' ? 'on' : ''}`} aria-pressed={filter === 'alle'} onClick={() => setFilter('alle')}>Alle Einträge</button>
        </div>
        {log === null ? <p className="muted">Lese …</p> : shown.length === 0 ? <p className="muted">{log.length ? 'Keine Störungen im Protokoll.' : 'Noch nichts gelesen – FRITZ!Box unter „Verbindung“ einrichten.'}</p> : (
          <ul className="box-events">{shown.slice(0, 150).map((e, i) => (
            <li key={`${e.stamp}${i}`} className={`tone-${EVENT_KIND[e.kind].tone}`} data-kind={e.kind}>
              <span className="box-ev-time">{e.stamp || '–'}</span><span className={`badge ${EVENT_KIND[e.kind].tone === 'bad' ? 'bad' : ''}`}>{EVENT_KIND[e.kind].label}</span><span className="grow">{e.text}</span>
            </li>))}
          </ul>
        )}
        <p className="muted small">{readAt ? `Zuletzt gelesen ${fmt(readAt)}. ` : ''}Das Programm liest das Protokoll alle 5 Minuten im Hintergrund und behält ältere Einträge, auch wenn die Box sie schon gelöscht hat. Neue Störungen erscheinen oben als Hinweis. Die Einordnung erfolgt nach Stichworten im Text – der genaue Wortlaut hängt vom FRITZ!OS ab.</p>
      </Card>

      <Card title="Leitung zum Anbieter">
        {!line ? <p className="muted">{busy ? 'Lese …' : 'Noch keine Leitungswerte.'}</p> : (
          <>
            <div className="stats">
              <Stat primary label="Empfangen (Sync)" value={kbitText(line.line.downKbit)} sub={line.line.maxDownKbit ? `möglich: ${kbitText(line.line.maxDownKbit)}` : undefined} />
              <Stat label="Senden (Sync)" value={kbitText(line.line.upKbit)} sub={line.line.maxUpKbit ? `möglich: ${kbitText(line.line.maxUpKbit)}` : undefined} />
              <Stat label="Anschluss" value={line.line.access || '–'} sub={line.line.linkUp === null ? undefined : line.line.linkUp ? 'Leitung steht' : 'Leitung nicht aktiv'} />
            </div>
            {line.line.dsl && (
              <div className="stats">
                <Stat label="Störabstand empf. / senden" value={`${dbText(line.line.snrDown)} / ${dbText(line.line.snrUp)}`} />
                <Stat label="Dämpfung empf. / senden" value={`${dbText(line.line.attDown)} / ${dbText(line.line.attUp)}`} />
                <Stat label="Fehlerzähler CRC / FEC" value={`${line.line.crc ?? '–'} / ${line.line.fec ?? '–'}`} sub="seit letzter Synchronisation" />
              </div>
            )}
            <h3 className="sub-h">Verlauf (Messpunkt alle 15 Minuten, 7 Tage)</h3>
            <div className="spark-grid">
              <div><span className="small muted">Sync empfangen</span><Spark values={line.history.map((h) => h.downKbit)} label="Verlauf Sync-Rate" /></div>
              {line.line.dsl && <div><span className="small muted">Störabstand empfangen</span><Spark values={line.history.map((h) => h.snrDown)} label="Verlauf Störabstand" /></div>}
            </div>
            {sum && sum.samples > 1 && <p className="small">{sum.samples} Messpunkte über {Math.round(sum.hours)} Std.: <strong>{sum.resyncs} Neusynchronisation{sum.resyncs === 1 ? '' : 'en'}</strong>{sum.crcPerHour !== null ? `, im Schnitt ${Math.round(sum.crcPerHour)} CRC-Fehler je Stunde` : ''}.</p>}
            <button className="btn" onClick={() => { void navigator.clipboard?.writeText(providerText(sum!, log ?? [])).then(() => { setCopied(true); reward('tick', 'Kopiert'); }); }}><Copy size={16} /> {copied ? 'Kopiert' : 'Text für die Störungsmeldung kopieren'}</button>
            <p className="muted small">Werte so, wie die FRITZ!Box sie liefert (Störabstand und Dämpfung von AVM in Zehntel dB, hier umgerechnet). Bewertet wird bewusst nicht – ob die Werte für deinen Anschluss gut sind, weiß der Anbieter. Der Verlauf hilft, Abbrüche zu belegen. Bei Kabel- oder Glasfaseranschlüssen liefert die Box meist nur die Geschwindigkeit.</p>
          </>
        )}
      </Card>
    </>
  );
}

/** Internet und Hausnetz – aus dem Schützenhaus-PMS übernommen. */
export default function InternetPage() {
  const [params] = useSearchParams();
  const fromUrl = (): Tab | null => { const t = params.get('tab'); return t === 'box' || t === 'smarthome' || t === 'wlan' || t === 'geraete' || t === 'sicherheit' || t === 'analyse' || t === 'mobil' || t === 'ueberwachung' || t === 'uebersicht' || t === 'hardware' ? t : null; };
  const [tab, setTab] = useState<Tab>(() => fromUrl() ?? 'verbindung');
  useEffect(() => { const t = fromUrl(); if (t) setTab(t); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [params]);
  return (
    <>
      <PageHeader moduleId={INTERNET_MODULE} title="Internet & Hausnetz" subtitle="Verbindung und Ausfälle, FRITZ!Box, Geräte im Netz, Gäste-WLAN, Steckdosen" />
      <Tabs<Tab> menu="Was möchtest du machen?" tone="bau" value={tab} onChange={setTab} tabs={[{ id: 'verbindung', hint: 'Geht das Internet?', icon: TiWifi, label: 'Verbindung' }, { id: 'box', hint: 'Was die FRITZ!Box meldet', icon: TiRouter, label: 'FRITZ!Box-Meldungen' }, { id: 'geraete', hint: 'Wer ist gerade im Netz?', icon: TiMonitorSmartphone, label: 'Geräte im Netz' }, { id: 'wlan', hint: 'Zugang für Gäste', icon: TiUsers, label: 'Gäste-WLAN' }, { id: 'smarthome', hint: 'Steckdosen schalten, Verbrauch sehen', icon: TiPlug, label: 'Steckdosen & Smart Home' }, { id: 'sicherheit', hint: 'Ist mein Netz gut abgesichert?', icon: TiShield, label: 'Sicherheit' }, { id: 'analyse', hint: 'WLAN in Reichweite, neue Geräte, Ping', icon: TiRadar, label: 'WLAN & Diagnose' }, { id: 'mobil', hint: 'SIM-Karte, Verbindungsweg testen', icon: TiPhone, label: 'Mobilfunk' }, { id: 'ueberwachung', hint: 'Router und Server im Blick', icon: TiEye, label: 'Überwachung' }, { id: 'uebersicht', hint: 'Was wurde zuletzt geprüft?', icon: TiGauge, label: 'Sicherheits-Übersicht' }, { id: 'hardware', hint: 'Flipper Zero per USB (nur lesen)', icon: TiCpu, label: 'Hardware-Labor' }]} />
      {tab === 'verbindung' && <Connection />}
      {tab === 'box' && <BoxTab />}
      {tab === 'geraete' && <Devices />}
      {tab === 'wlan' && <WifiCard />}
      {tab === 'smarthome' && <SmartHome />}
      {tab === 'sicherheit' && <SecurityTab />}
      {tab === 'analyse' && <NetAnalysisTab />}
      {tab === 'mobil' && <MobileTab />}
      {tab === 'ueberwachung' && <WatchTab />}
      {tab === 'uebersicht' && <OverviewTab />}
      {tab === 'hardware' && <HardwareTab />}
    </>
  );
}
