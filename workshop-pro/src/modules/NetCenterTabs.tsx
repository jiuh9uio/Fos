import { useEffect, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { addressClass, isMobileName, kvLines, nicName, signalPct, summarizePath, type Nic } from '../calc/net/mobile';
import { netApi, type PathResult, type WatchView } from '../store/net';
import { audit, auditStore, auditText } from '../store/auditLog';
import { secLatest, setLatest, type LatestKey } from '../store/secLatest';
import { securityHistory } from '../store/securityHistory';
import { useStore } from '../store/storage';
import { Card, Notice } from '../ui/components';
import { Spark } from '../ui/Spark';
import { FindingList } from './SecurityTab';

const Old = ({ title }: { title: string }) => <Card title={title}><Notice>Dafür ist das Windows-Programm zu alt (oder du bist im Browser) – bitte die neue Exe laden (Einstellungen → Update).</Notice></Card>;
const LV = { ok: ['In Ordnung', 'sec-ok'], achtung: ['Ansehen', 'sec-warn'], unbekannt: ['Nicht geprüft', 'sec-unk'] } as const;

export function MobileTab() {
  const api = netApi();
  const [nics, setNics] = useState<Nic[] | null>(null), [modem, setModem] = useState<{ items: { name: string; connection: string; signal: string; registerstate: string }[]; interfacesText: string } | null>(null), [merr, setMerr] = useState(''), [busy, setBusy] = useState('');
  const [host, setHost] = useState(''), [port, setPort] = useState('443'), [via, setVia] = useState('auto'), [own, setOwn] = useState(false), [perr, setPerr] = useState(''), [res, setRes] = useState<PathResult | null>(null);
  useEffect(() => { void api?.mobileNics?.().then((r) => r.value && setNics(r.value), () => undefined); }, [api]);
  if (!api?.mobileModem || !api.pathTest) return <Old title="Mobilfunk" />;
  const readModem = async () => {
    setBusy('modem'); setMerr('');
    try {
      const r = await api.mobileModem!();
      if (r.error || !r.value) { setMerr(r.error ?? 'Keine Antwort'); return; }
      setModem(r.value);
      audit('Mobilfunk', `Modem abgefragt: ${r.value.items.length} Schnittstelle(n)`);
      setLatest('mobile', { at: r.value.readAt, level: r.value.items.length ? 'ok' : 'unbekannt', text: r.value.items.length ? `Windows meldet ${r.value.items.length} Mobilfunk-Schnittstelle(n)` : 'Windows meldet kein Mobilfunk-Modem' });
    } finally { setBusy(''); }
  };
  const test = async () => {
    setBusy('path'); setPerr(''); setRes(null);
    try {
      const r = await api.pathTest!({ host, port: Number(port), via, count: 6 });
      if (r.error || !r.value) { setPerr(r.error ?? 'Keine Antwort'); return; }
      setRes(r.value);
      const s = summarizePath(r.value);
      audit('Verbindungstest', `${r.value.host}:${r.value.port} über ${via === 'auto' ? 'Standardweg' : nicName(r.value.nics, via)}: ${r.value.ok}/${r.value.tries} Antworten`);
      setLatest('mobile', { at: r.value.checkedAt, level: s.level === 'ok' ? 'ok' : 'achtung', text: `Test zu ${r.value.host}: ${r.value.ok}/${r.value.tries} Antworten` });
    } finally { setBusy(''); }
  };
  const mbnNames = new Set((modem?.items ?? []).map((i) => i.name));
  return (
    <>
      <Notice>Hier siehst du, <strong>über welche Verbindung</strong> dieser Rechner gerade im Netz ist (WLAN, Kabel, Mobilfunk) – und ob ein Ziel im Internet auch über den anderen Weg erreichbar ist. Es wird nichts umgestellt: Windows entscheidet selbst, welchen Weg es nimmt.</Notice>
      <Card title="Verbindungen dieses Rechners" actions={<Smartphone size={20} aria-hidden />}>
        {!nics ? <p className="muted">Lese …</p> : nics.length === 0 ? <p>Keine aktive Netzwerkverbindung gefunden.</p> : (
          <ul className="sec-list" data-nics>
            {nics.map((n) => { const c = addressClass(n.address), mobile = isMobileName(n.name) || mbnNames.has(n.name); return <li key={n.name + n.address} className="sec-item sec-info" data-nic={n.name}><span className="sec-badge">{mobile ? 'Mobilfunk' : 'Netz'}</span><div><strong>{n.name}</strong><p>{n.address} – {c.text}</p>{mobile && c.kind !== 'oeffentlich' && <p className="sec-todo"><strong>Wichtig:</strong> Mobilfunkanbieter lassen eingehende Verbindungen oft nicht durch (CGNAT, Firewall). Du erreichst dein Firmennetz von unterwegs deshalb über einen Weg, den dein Gerät <em>nach außen</em> aufbaut – z. B. das VPN der FRITZ!Box.</p>}</div></li>; })}
          </ul>
        )}
      </Card>
      <Card title="Mobilfunk-Modem laut Windows">
        <p>Fragt die Mobilfunk-Schnittstelle von Windows ab (Verbindung, Signal, Anmeldung am Netz). Was das Modem meldet, hängt vom Treiber ab – das Programm zeigt nur, was Windows liefert. SIM-Nummer und Kennungen werden nicht abgefragt.</p>
        <button className="btn primary big" data-mobile-read disabled={!!busy} onClick={() => void readModem()}>{busy === 'modem' ? 'Frage Windows …' : 'Mobilfunk abfragen'}</button>
        {merr && <Notice kind="error">{merr}</Notice>}
        {modem && (modem.items.length === 0
          ? <Notice kind="warn">Windows meldet keine Mobilfunk-Schnittstelle. Mögliche Gründe: kein Mobilfunk-Modem im Gerät, Treiber fehlt, keine SIM-Karte eingelegt oder das Modem ist ausgeschaltet. Das Programm installiert keine Treiber.</Notice>
          : modem.items.map((i) => { const sig = signalPct(i.signal); return (
            <div key={i.name} className="sec-item sec-info" data-modem={i.name}><span className="sec-badge">{i.name}</span><div>
              {sig !== null && <p><strong>Signalqualität laut Windows: {sig} %</strong></p>}
              {(['connection', 'signal', 'registerstate'] as const).map((k) => { const lines = kvLines(i[k]); return <details key={k} className="advanced"><summary>{k === 'connection' ? 'Verbindung' : k === 'signal' ? 'Signal' : 'Anmeldung am Mobilfunknetz'}</summary>{lines.length ? <ul>{lines.map((l, j) => <li key={j}>{l.key}: {l.value}</li>)}</ul> : <p className="muted">Windows hat dazu nichts gemeldet.</p>}</details>; })}
            </div></div>); }))}
      </Card>
      <Card title="Ist mein Ziel erreichbar – und über welchen Weg?">
        <p>Baut mehrmals eine Verbindung zu <strong>deinem eigenen</strong> Server oder Router im Internet auf (z. B. der Anschluss deines VPN) und misst die Zeit. So prüfst du, ob dein Firmennetz auch über die SIM-Karte erreichbar ist. Für einen <strong>Test nur über die SIM</strong>: WLAN am Tablet ausschalten und dann testen – dann gibt es nur noch diesen Weg. Gemessen wird der Verbindungsaufbau; das ist kein echter Ping.</p>
        <label className="check"><input type="checkbox" data-path-own checked={own} onChange={(e) => setOwn(e.target.checked)} /> Das ist mein eigenes Ziel (oder ich habe die Erlaubnis).</label>
        <div className="variants">
          <input type="text" aria-label="Ziel" placeholder="z. B. meine-firma.de oder meinname.myfritz.net" data-path-host value={host} onChange={(e) => setHost(e.target.value)} />
          <input type="number" aria-label="Anschluss" data-path-port min={1} max={65535} value={port} onChange={(e) => setPort(e.target.value)} />
          <select aria-label="Weg" data-path-via value={via} onChange={(e) => setVia(e.target.value)}><option value="auto">Windows entscheidet (Standard)</option>{(nics ?? []).map((n) => <option key={n.address} value={n.address}>über {n.name} ({n.address})</option>)}</select>
          <button className="btn primary" data-path-go disabled={!own || !host.trim() || !!busy} onClick={() => void test()}>{busy === 'path' ? 'Teste (bis 30 Sekunden) …' : 'Erreichbarkeit testen'}</button>
        </div>
        {perr && <Notice kind="error">{perr}</Notice>}
        {res && (() => { const s = summarizePath(res); return <FindingList list={[{ id: 'path', title: s.title, level: s.level, text: s.text }]} />; })()}
      </Card>
    </>
  );
}

export function WatchTab() {
  const api = netApi();
  const [v, setV] = useState<WatchView | null>(null), [err, setErr] = useState(''), [f, setF] = useState({ name: '', host: '', port: '443' });
  useEffect(() => { const load = () => void api?.watchGet?.().then((r) => r.value && setV(r.value), () => undefined); load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, [api]);
  if (!api?.watchGet || !api.watchAdd || !api.watchRemove) return <Old title="Überwachung" />;
  const add = async () => { setErr(''); const r = await api.watchAdd!({ name: f.name, host: f.host, port: Number(f.port) }); if (r.error || !r.value) setErr(r.error ?? 'Keine Antwort'); else { setV(r.value); audit('Überwachung', `Ziel hinzugefügt: ${f.name} (${f.host}:${f.port})`); setF({ name: '', host: '', port: '443' }); } };
  const del = async (id: string, name: string) => { const r = await api.watchRemove!(id); if (r.value) { setV(r.value); audit('Überwachung', `Ziel entfernt: ${name}`); } };
  const st = (t: WatchView['targets'][number]) => t.up === true ? ['In Ordnung', 'sec-ok', 'erreichbar'] : t.up === false ? ['Ausfall', 'sec-warn', 'nicht erreichbar'] : ['Noch offen', 'sec-unk', 'noch nicht geprüft'];
  return (
    <>
      <Notice>Dieser Rechner prüft <strong>jede Minute von sich aus</strong>, ob deine Ziele erreichbar sind, und schreibt Ausfälle ins Protokoll. Dabei wird <strong>nichts geöffnet</strong> und nichts von außen bereitgestellt. Ein Ausfall zählt erst nach zwei Fehlschlägen hintereinander. Die Überwachung läuft nur, solange F.O.S auf diesem Rechner läuft. Von unterwegs ansehen: über das VPN der FRITZ!Box (dort einzurichten).</Notice>
      <Card title="Meine Ziele" actions={<Smartphone size={20} aria-hidden />}>
        {v && v.targets.length === 0 && <p className="muted">Noch kein Ziel. Trage z. B. deinen Router oder Server ein.</p>}
        <ul className="sec-list" data-watch-list>
          {v?.targets.map((t) => { const s = st(t); return <li key={t.id} className={`sec-item ${s[1]}`} data-watch={t.id} data-up={String(t.up)}><span className="sec-badge">{s[0]}</span><div><strong>{t.name}</strong><p>{t.host}:{t.port} – {s[2]}{t.since && t.up !== null && t.up !== undefined ? ` seit ${new Date(t.since).toLocaleString('de-DE')}` : ''}</p><button className="btn small ghost" onClick={() => void del(t.id, t.name)}>Entfernen</button></div></li>; })}
        </ul>
        <div className="variants">
          <input type="text" aria-label="Name" placeholder="Name, z. B. Router Büro" data-watch-name value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input type="text" aria-label="Adresse" placeholder="Adresse, z. B. 192.168.178.1" data-watch-host value={f.host} onChange={(e) => setF({ ...f, host: e.target.value })} />
          <input type="number" aria-label="Anschluss" min={1} max={65535} data-watch-port value={f.port} onChange={(e) => setF({ ...f, port: e.target.value })} />
          <button className="btn primary" data-watch-add disabled={!f.name.trim() || !f.host.trim()} onClick={() => void add()}>Hinzufügen</button>
        </div>
        {err && <Notice kind="error">{err}</Notice>}
      </Card>
      <Card title="Protokoll der Ausfälle">
        {!v || v.log.length === 0 ? <p className="muted">Noch nichts aufgezeichnet.</p> : <ul data-watch-log>{v.log.map((e, i) => <li key={i}>{new Date(e.at).toLocaleString('de-DE')} – <strong>{e.name}</strong>: {e.kind === 'down' ? 'nicht mehr erreichbar' : `wieder erreichbar${e.afterSec ? ` (nach ${e.afterSec >= 120 ? Math.round(e.afterSec / 60) + ' Min.' : e.afterSec + ' Sek.'})` : ''}`}</li>)}</ul>}
      </Card>
    </>
  );
}

const LABEL: Record<LatestKey, string> = { box: 'FRITZ!Box', ports: 'Offene Anschlüsse', site: 'Webseite', wifi: 'WLAN in Reichweite', devices: 'Geräte im Netz', mobile: 'Mobilfunk / Verbindung', isolation: 'Trennung der Netze', hardware: 'Hardware-Labor (Flipper)' };
const ORDER: LatestKey[] = ['box', 'wifi', 'devices', 'ports', 'isolation', 'mobile', 'hardware', 'site'];
const ageDays = (at: string) => Math.floor((Date.now() - Date.parse(at)) / 86_400_000);

export function OverviewTab() {
  const api = netApi();
  const latest = useStore(secLatest), runs = useStore(securityHistory).runs.filter((r) => r.kind === 'box'), log = useStore(auditStore).entries;
  const [online, setOnline] = useState<boolean | null>(null), [watch, setWatch] = useState<WatchView | null>(null);
  useEffect(() => { void api?.status?.().then((r) => setOnline(r.value ? r.value.online : null), () => undefined); void api?.watchGet?.().then((r) => r.value && setWatch(r.value), () => undefined); }, [api]);
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([auditText()], { type: 'text/plain;charset=utf-8' })); a.download = `Pruefprotokoll-${new Date().toISOString().slice(0, 10)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const down = watch?.targets.filter((t) => t.up === false) ?? [];
  return (
    <>
      <Notice>Das ist <strong>kein Gesamturteil</strong>, sondern eine Übersicht: Was wurde zuletzt geprüft, und was ist dabei aufgefallen? „In Ordnung“ heißt nur „bei dem, was geprüft wurde, nichts aufgefallen“.</Notice>
      <Card title="Jetzt">
        <div className="stats" data-overview-now>
          <div className={`sec-item ${online === null ? 'sec-unk' : online ? 'sec-ok' : 'sec-warn'}`}><span className="sec-badge">{online === null ? 'Unbekannt' : online ? 'Online' : 'Offline'}</span><div><strong>Internet</strong></div></div>
          <div className={`sec-item ${!watch || !watch.targets.length ? 'sec-unk' : down.length ? 'sec-warn' : 'sec-ok'}`}><span className="sec-badge">{!watch || !watch.targets.length ? 'Keine Ziele' : down.length ? 'Ausfall' : 'Alle da'}</span><div><strong>Überwachung</strong><p>{!watch || !watch.targets.length ? 'Noch keine Ziele eingetragen.' : down.length ? `${down.map((d) => d.name).join(', ')} nicht erreichbar` : `${watch.targets.length} Ziel(e) erreichbar`}</p></div></div>
        </div>
      </Card>
      <Card title="Letzte Prüfungen">
        <ul className="sec-list" data-overview-latest>
          {ORDER.map((k) => { const l = latest[k]; const d = l ? ageDays(l.at) : null; return (
            <li key={k} className={`sec-item ${l ? LV[l.level][1] : 'sec-unk'}`} data-latest={k}><span className="sec-badge">{l ? LV[l.level][0] : 'Noch nie'}</span><div><strong>{LABEL[k]}</strong><p>{l ? `${l.text} – ${d === 0 ? 'heute' : `vor ${d} Tag(en)`}` : 'Noch nicht geprüft.'}</p>{l && d !== null && d > 30 && <p className="sec-todo">Älter als 30 Tage – Zeit für eine neue Prüfung (Richtwert).</p>}</div></li>); })}
        </ul>
        {runs.length >= 2 && <div data-overview-history><p className="muted small">Verlauf der FRITZ!Box-Prüfungen (Punkte zum „Ansehen“)</p><Spark values={runs.map((r) => r.achtung)} label="Punkte zum Ansehen je Prüfung" /></div>}
      </Card>
      <Card title="Prüfprotokoll">
        <p className="muted small">Jede Prüfung, die in diesem Programm gestartet wird, steht hier mit Zeit und Ergebnis in Zahlen – keine Gerätelisten, keine Kennwörter. {log.length} Einträge (die letzten 500 bleiben).</p>
        <details className="advanced" data-audit><summary>Protokoll ansehen</summary>{log.length === 0 ? <p className="muted">Noch nichts protokolliert.</p> : <ul>{[...log].reverse().slice(0, 100).map((e, i) => <li key={i}>{new Date(e.at).toLocaleString('de-DE')} – <strong>{e.kind}</strong>: {e.text}</li>)}</ul>}</details>
        <button className="btn" data-audit-save disabled={!log.length} onClick={save}><Download size={16} aria-hidden /> Protokoll als Textdatei speichern</button>
      </Card>
    </>
  );
}
