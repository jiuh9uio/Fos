import { useState } from 'react';
import { Radar } from 'lucide-react';
import { parsePing, parseIpconfig, pingSummary } from '../calc/net/diag';
import { authKind, authText, bandOf, channelLoad, evaluateWifi, parseWlanLink, parseWlanNetworks, pmfSupport, type ChannelLoad, type WifiLink, type WifiNet } from '../calc/net/wifiScan';
import type { Finding } from '../calc/net/securityCheck';
import { netApi, type NetScan } from '../store/net';
import { forgetMine, netKnown, rememberDevices, rememberMine } from '../store/netKnown';
import { useStore } from '../store/storage';
import { Card, Notice } from '../ui/components';
import { FindingList } from './SecurityTab';
import { audit } from '../store/auditLog';
import { setLatest } from '../store/secLatest';

const Old = ({ title }: { title: string }) => <Card title={title}><Notice>Dafür ist das Windows-Programm zu alt (oder du bist im Browser) – bitte die neue Exe laden (Einstellungen → Update).</Notice></Card>;

function Channels({ loads }: { loads: ChannelLoad[] }) {
  if (!loads.length) return null;
  return (
    <div data-channels>
      {loads.map((l) => (
        <div key={l.ghz}>
          <h4>{String(l.ghz).replace('.', ',')} GHz – wie voll ist welcher Kanal?</h4>
          {l.rows.map((r) => (
            <div key={r.channel} className="chan-row" data-chan={r.channel}><span>Kanal {r.channel}</span><span className="chan-bar" style={{ width: `${Math.min(100, r.overlap * 14)}%` }} role="img" aria-label={`${r.overlap} Zugangspunkte stören sich hier`} /><span>{r.own} eigener, {r.overlap} insgesamt störend</span></div>
          ))}
          {l.best !== null && <p className="muted small">Bei 2,4 GHz überlappen sich Kanäle mit weniger als 5 Nummern Abstand (Richtwert bei 20 MHz Breite); frei von Überlappung sind 1, 6 und 11. Am wenigsten belegt davon: <strong>Kanal {l.best}</strong>. Ob du den Kanal in der Box ändern solltest, hängt auch von der Signalstärke ab.</p>}
        </div>
      ))}
      {loads[0].skipped > 0 && <p className="muted small">{loads[0].skipped} Zugangspunkt(e) ohne sichere Bandangabe (der Treiber meldet es nicht) sind hier nicht eingerechnet.</p>}
    </div>
  );
}

function WifiCard() {
  const api = netApi();
  const known = useStore(netKnown);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [nets, setNets] = useState<WifiNet[] | null>(null), [link, setLink] = useState<WifiLink | null>(null), [pick, setPick] = useState<string[]>([]), [pmf, setPmf] = useState<boolean | null | undefined>(undefined);
  if (!api?.wifiRaw) return <Old title="WLAN in Reichweite" />;
  const go = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api.wifiRaw!();
      if (r.error || !r.value) { setErr(r.error ?? 'Keine Antwort'); return; }
      const parsed = parseWlanNetworks(r.value.networks); setNets(parsed); setLink(parseWlanLink(r.value.interfaces)); setPick([]); setPmf(pmfSupport(r.value.drivers));
      const f = evaluateWifi(parsed, netKnown.get().mine, parseWlanLink(r.value.interfaces)), bad = f.filter((x) => x.level === 'achtung').length, unk = f.filter((x) => x.level === 'unbekannt').length;
      audit('WLAN-Analyse', `${parsed.length} Netz(e) gesehen, ${bad} Punkt(e) zum Ansehen`); setLatest('wifi', { at: r.value.readAt, level: bad ? 'achtung' : unk ? 'unbekannt' : 'ok', text: `${parsed.length} Netz(e) gesehen, ${bad} Punkt(e) zum Ansehen` });
    } finally { setBusy(false); }
  };
  const findings: Finding[] = nets ? evaluateWifi(nets, known.mine, link) : [];
  const names = nets ? [...new Set(nets.map((n) => n.ssid).filter(Boolean))] : [];
  const save = () => {
    for (const n of nets ?? []) if (pick.includes(n.ssid)) rememberMine(n.ssid, n.bssids.map((b) => b.bssid), authKind(n.auth));
    setPick([]);
  };
  return (
    <Card title="WLAN in Reichweite" actions={<Radar size={20} aria-hidden />}>
      <p>Zeigt, welche WLAN-Netze dieser Rechner empfängt – wie in der Windows-WLAN-Liste, nur genauer. Es wird nur zugehört, was die Netze selbst aussenden; es wird nichts gesendet und kein Netz angegriffen. Wenn du „Meine Netze“ bestätigst, erkennt das Programm später <strong>unbekannte Zugangspunkte mit demselben Namen</strong> (Verdacht auf Nachahmer oder Fremdgeräte).</p>
      <button className="btn primary big" data-wifi-scan disabled={busy} onClick={() => void go()}>{busy ? 'Ich höre mich um …' : 'WLAN-Netze suchen'}</button>
      {err && <Notice kind="error">{err}</Notice>}
      {nets && (
        <>
          <FindingList list={findings} />
          {names.length > 0 && (
            <div data-wifi-mine>
              <h4>Welche davon sind deine?</h4>
              <p className="muted small">Ankreuzen, was dir gehört (auch Repeater und Mesh-Punkte unter demselben Namen). Das Programm merkt sich Name, Zugangspunkte und Verschlüsselung.</p>
              {names.map((n) => <label className="check" key={n}><input type="checkbox" data-wifi-pick={n} checked={pick.includes(n)} onChange={(e) => setPick(e.target.checked ? [...pick, n] : pick.filter((x) => x !== n))} /> {n} <span className="muted small">({authText(nets.find((x) => x.ssid === n)?.auth ?? '')}, {nets.filter((x) => x.ssid === n).reduce((a, x) => a + x.bssids.length, 0)} Zugangspunkt(e))</span></label>)}
              <button className="btn" data-wifi-save disabled={!pick.length} onClick={save}>Als meine Netze merken</button>
            </div>
          )}
          {pmf !== undefined && (
            <p className={`sec-item ${pmf === null ? 'sec-unk' : pmf ? 'sec-ok' : 'sec-warn'}`} data-pmf={String(pmf)}>
              <span className="sec-badge">{pmf === null ? 'Unbekannt' : pmf ? 'Ja' : 'Nein'}</span>
              <span style={{ marginLeft: '0.6rem' }}>Dieser WLAN-Adapter/Treiber unterstützt PMF (Schutz der Management-Frames, 802.11w){pmf === null ? ' – Windows hat dazu nichts gemeldet.' : pmf ? '.' : ' nicht. Das betrifft diesen Rechner, nicht automatisch dein Netz.'} Ob die FRITZ!Box selbst PMF verlangt, zeigt Windows über diesen Weg nicht an – das steht in der Oberfläche der Box unter WLAN → Sicherheit.</span>
            </p>
          )}
          <Channels loads={channelLoad(nets)} />
          <details className="advanced"><summary>Alle Zugangspunkte im Einzelnen</summary>
            <ul>{nets.flatMap((n) => n.bssids.map((b) => <li key={b.bssid}>{n.ssid || '(versteckt)'} · {b.bssid} · Signal {b.signal ?? '?'} % · {bandOf(b).text} · Kanal {b.channel ?? '?'} · {b.radio || 'Funktyp unbekannt'} · {authText(n.auth)}</li>))}</ul>
          </details>
        </>
      )}
      {Object.keys(known.mine).length > 0 && (
        <details className="advanced" data-wifi-minelist><summary>Meine gemerkten Netze ({Object.keys(known.mine).length})</summary>
          <ul>{Object.entries(known.mine).map(([n, m]) => <li key={n}>{n}: {m.bssids.length} Zugangspunkt(e), {authText(m.auth === 'unbekannt' ? '' : m.auth.toUpperCase())} <button className="btn small ghost" onClick={() => forgetMine(n)}>Vergessen</button></li>)}</ul>
        </details>
      )}
    </Card>
  );
}

function NewDevices() {
  const api = netApi();
  const known = useStore(netKnown);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [scan, setScan] = useState<NetScan | null>(null);
  if (!api?.scan) return <Old title="Neue und unbekannte Geräte" />;
  const go = async () => { setBusy(true); setErr(''); try { const r = await api.scan(); if (r.error || !r.value) setErr(r.error ?? 'Keine Antwort'); else { setScan(r.value); const o = r.value.devices.filter((d) => !d.self), nk = netKnown.get().devices, fr = o.filter((d) => !nk[d.mac]).length, first = Object.keys(nk).length === 0; audit('Geräte im Netz', `${o.length} Gerät(e), ${first ? 'noch keine Liste' : `${fr} neu`}`); setLatest('devices', { at: r.value.scannedAt, level: first ? 'unbekannt' : fr ? 'achtung' : 'ok', text: first ? `${o.length} Gerät(e) gefunden, noch keine Liste „bekannt“` : `${o.length} Gerät(e), ${fr} neu` }); } } finally { setBusy(false); } };
  const others = scan?.devices.filter((d) => !d.self) ?? [];
  const isNew = (mac: string) => !known.devices[mac];
  const fresh = others.filter((d) => isNew(d.mac));
  const first = Object.keys(known.devices).length === 0;
  const nameOf = (d: NetScan['devices'][number]) => d.box?.name || d.hostname || '(ohne Namen)';
  return (
    <Card title="Neue und unbekannte Geräte" actions={<Radar size={20} aria-hidden />}>
      <p>Vergleicht die Geräte im Netz mit deiner Liste „bekannt“. Alles Neue wird oben gezeigt. Zum ersten Mal: Prüfe die Liste einmal in Ruhe und merke sie dann.</p>
      <button className="btn primary big" data-dev-scan disabled={busy} onClick={() => void go()}>{busy ? 'Suche … (etwa 10 Sekunden)' : 'Geräte suchen'}</button>
      {err && <Notice kind="error">{err}</Notice>}
      {scan && (
        <>
          <p className="sec-summary" data-dev-summary><strong>{first ? `${others.length} Gerät(e) gefunden – noch keine Liste „bekannt“` : `${fresh.length} neu, ${others.length - fresh.length} bekannt`}</strong></p>
          <ul className="sec-list">
            {others.map((d) => (
              <li key={d.mac} data-dev={d.mac} data-new={isNew(d.mac) && !first ? '1' : '0'} className={`sec-item ${isNew(d.mac) && !first ? 'sec-warn' : 'sec-ok'}`}>
                <span className="sec-badge">{isNew(d.mac) ? (first ? 'Prüfen' : 'Neu') : 'Bekannt'}</span>
                <div><strong>{nameOf(d)}</strong><p>{d.ip} · {d.mac}{d.randomMac ? ' · zufällige Adresse (Handys wechseln sie manchmal – dann erscheint dasselbe Gerät als „neu“)' : ''}{d.box?.guest ? ' · Gastnetz' : ''}</p></div>
              </li>
            ))}
          </ul>
          <p className="muted small">Ein neues Gerät ist nicht automatisch ein Eindringling: Besuch, ein neues Handy oder ein Update können der Grund sein. Wenn du es nicht kennst: in der FRITZ!Box unter Heimnetz → Netzwerk ansehen und bei Bedarf das Gerät sperren (Reiter „Geräte im Netz“).</p>
          {fresh.length > 0 && <button className="btn" data-dev-save onClick={() => rememberDevices(fresh.map((d) => ({ mac: d.mac, name: nameOf(d) })), scan.scannedAt)}>{first ? 'Diese Geräte als bekannt merken' : 'Neue Geräte als bekannt merken'}</button>}
        </>
      )}
    </Card>
  );
}

function Diag() {
  const api = netApi();
  const [target, setTarget] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const [out, setOut] = useState<{ title: string; level?: 'ok' | 'achtung' | 'unbekannt'; text: string; raw?: string } | null>(null);
  if (!api?.diag) return <Old title="Verbindung testen" />;
  const run = async (kind: 'ping' | 'trace' | 'dns' | 'ipconfig') => {
    setBusy(kind); setErr(''); setOut(null);
    try {
      const r = await api.diag!(kind, target);
      if (r.error || !r.value) { setErr(r.error ?? 'Keine Antwort'); return; }
      const v = r.value;
      if (kind === 'ping') { const p = pingSummary(parsePing(v.text ?? '')); setOut({ title: `Ping zu ${v.target}`, level: p.level, text: p.text, raw: v.text }); }
      else if (kind === 'trace') { const hops = (v.text ?? '').split(/\r?\n/).filter((l) => /^\s*\d+\s/.test(l)).length; setOut({ title: `Weg zu ${v.target}`, text: hops ? `${hops} Station(en) auf dem Weg. Sternchen (*) heißen: keine Antwort von dieser Station – das ist oft normal, weil Router nicht antworten dürfen.` : 'Die Ausgabe enthielt keine Stationen.', raw: v.text }); }
      else if (kind === 'dns') setOut({ title: `Name auflösen: ${v.target}`, level: v.addresses?.length ? 'ok' : 'achtung', text: v.addresses?.length ? `${v.addresses.join(', ')} (${v.ms} ms). DNS-Server dieses Rechners: ${v.servers?.join(', ') || 'keine gemeldet'}.` : `${v.error ?? 'Nicht gefunden.'} DNS-Server dieses Rechners: ${v.servers?.join(', ') || 'keine gemeldet'}.` });
      else { const a = parseIpconfig(v.text ?? ''); setOut({ title: 'Netzwerk-Einstellungen dieses Rechners', text: a.length ? a.map((x) => `${x.name}: DHCP ${x.dhcp === null ? '?' : x.dhcp ? 'an' : 'aus'}${x.dhcpServer ? ` (Server ${x.dhcpServer})` : ''}, Gateway ${x.gateway || '–'}, DNS ${x.dns.join(', ') || '–'}`).join(' • ') : 'Keine Adapter mit Angaben gefunden.', raw: v.text }); }
    } finally { setBusy(''); }
  };
  const needs = !target.trim();
  return (
    <Card title="Verbindung testen" actions={<Radar size={20} aria-hidden />}>
      <p>Einfache Diagnose mit den Bordmitteln von Windows: Ping (Antwortzeit und verlorene Pakete), Weg zum Ziel und Namensauflösung (DNS).</p>
      <div className="variants"><input type="text" aria-label="Ziel" placeholder="z. B. fritz.box oder 192.168.178.1 oder example.com" data-diag-target value={target} onChange={(e) => setTarget(e.target.value)} /></div>
      <div className="variants">
        <button className="btn" data-diag="ping" disabled={!!busy || needs} onClick={() => void run('ping')}>{busy === 'ping' ? 'Ping läuft …' : 'Ping'}</button>
        <button className="btn" data-diag="trace" disabled={!!busy || needs} onClick={() => void run('trace')}>{busy === 'trace' ? 'Läuft (bis 1 Minute) …' : 'Weg verfolgen'}</button>
        <button className="btn" data-diag="dns" disabled={!!busy || needs} onClick={() => void run('dns')}>Name auflösen</button>
        <button className="btn" data-diag="ipconfig" disabled={!!busy} onClick={() => void run('ipconfig')}>DHCP & DNS dieses Rechners</button>
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      {out && <div data-diag-result className={`sec-item ${out.level === 'ok' ? 'sec-ok' : out.level === 'achtung' ? 'sec-warn' : out.level === 'unbekannt' ? 'sec-unk' : 'sec-info'}`}><span className="sec-badge">{out.level === 'ok' ? 'In Ordnung' : out.level === 'achtung' ? 'Ansehen' : out.level === 'unbekannt' ? 'Nicht prüfbar' : 'Ergebnis'}</span><div><strong>{out.title}</strong><p>{out.text}</p>{out.raw && <details className="advanced"><summary>Technische Einzelheiten</summary><pre>{out.raw}</pre></details>}</div></div>}
    </Card>
  );
}

function Isolation() {
  const api = netApi();
  const [ok, setOk] = useState(false), [ips, setIps] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [res, setRes] = useState<{ ip: string; open: number[] }[] | null>(null);
  if (!api?.reachCheck) return <Old title="Trennung der Netze prüfen" />;
  const list = ips.split(/[\s,;]+/).filter(Boolean);
  const go = async () => { setBusy(true); setErr(''); try { const r = await api.reachCheck!(list, true); if (r.error || !r.value) setErr(r.error ?? 'Keine Antwort'); else { setRes(r.value.results); const n = r.value.results.filter((x) => x.open.length).length; audit('Trennungs-Test', `${r.value.results.length} Adresse(n), ${n} erreichbar`); setLatest('isolation', { at: r.value.checkedAt, level: n ? 'achtung' : 'unbekannt', text: n ? `${n} von ${r.value.results.length} Adresse(n) erreichbar – Netze nicht getrennt` : `${r.value.results.length} Adresse(n) ohne Antwort (kein Beweis)` }); } } finally { setBusy(false); } };
  return (
    <Card title="Trennung der Netze prüfen (Gastnetz, VLAN)" actions={<Radar size={20} aria-hidden />}>
      <p>So prüfst du, ob dein <strong>Gastnetz vom Heimnetz getrennt</strong> ist: Verbinde diesen Rechner mit dem Gast-WLAN, trage hier ein bis fünf Adressen von Geräten im <em>Heimnetz</em> ein (z. B. dein NAS) und starte. Das Programm klopft an wenigen Anschlüssen (22, 80, 443, 445) an – es sendet keine Daten.</p>
      <label className="check"><input type="checkbox" data-iso-consent checked={ok} onChange={(e) => setOk(e.target.checked)} /> Das sind meine eigenen Geräte, oder ich habe die Erlaubnis des Besitzers.</label>
      <div className="variants"><input type="text" aria-label="Adressen" placeholder="z. B. 192.168.178.20 192.168.178.30" data-iso-ips value={ips} onChange={(e) => setIps(e.target.value)} /><button className="btn primary" data-iso-go disabled={!ok || busy || !list.length} onClick={() => void go()}>{busy ? 'Prüfe …' : 'Erreichbarkeit prüfen'}</button></div>
      {err && <Notice kind="error">{err}</Notice>}
      {res && (
        <ul className="sec-list" data-iso-result>
          {res.map((r) => <li key={r.ip} className={`sec-item ${r.open.length ? 'sec-warn' : 'sec-info'}`}><span className="sec-badge">{r.open.length ? 'Ansehen' : 'Keine Antwort'}</span><div><strong>{r.ip}</strong><p>{r.open.length ? `Antwortet an Anschluss ${r.open.join(', ')}. Wenn du gerade im Gast-WLAN bist, ist das Gerät von hier aus erreichbar – die Netze sind dann nicht getrennt.` : 'Keine Antwort an den geprüften Anschlüssen. Das ist ein gutes Zeichen, aber kein Beweis: das Gerät kann auch aus sein oder andere Anschlüsse nutzen.'}</p></div></li>)}
        </ul>
      )}
    </Card>
  );
}

export function NetAnalysisTab() {
  return (
    <>
      <Notice>Hier wird <strong>gelesen und zugehört</strong>, nichts gestört: WLAN-Netze in Reichweite, neue Geräte, einfache Diagnose. Kein Mitschneiden fremden Datenverkehrs, keine Angriffe auf WLAN oder Geräte.</Notice>
      <WifiCard />
      <NewDevices />
      <Diag />
      <Isolation />
    </>
  );
}
