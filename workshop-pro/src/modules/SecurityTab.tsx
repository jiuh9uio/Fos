import { useState } from 'react';
import { Copy, Download, ShieldCheck, Square } from 'lucide-react';
import { evaluateBox, evaluatePorts, evaluateSite, reportText, summarize, type BoxSecurityRaw, type Finding, type Level, type PortResult, type ReportPart, type SiteResult } from '../calc/net/securityCheck';
import { wlanPassword } from '../calc/net/wlanPassword';
import { netApi } from '../store/net';
import { addSecRun, securityHistory } from '../store/securityHistory';
import { useStore } from '../store/storage';
import { Card, Notice } from '../ui/components';
import { Spark } from '../ui/Spark';
import { audit } from '../store/auditLog';
import { setLatest } from '../store/secLatest';

const LEVEL: Record<Level, { word: string; cls: string }> = { ok: { word: 'In Ordnung', cls: 'sec-ok' }, achtung: { word: 'Ansehen', cls: 'sec-warn' }, unbekannt: { word: 'Nicht prüfbar', cls: 'sec-unk' }, info: { word: 'Hinweis', cls: 'sec-info' } };

/** Farbe und Wort zusammen – nie nur Farbe. */
export function FindingList({ list }: { list: Finding[] }) {
  return (
    <ul className="sec-list">
      {list.map((f) => (
        <li key={f.id} className={`sec-item ${LEVEL[f.level].cls}`} data-finding={f.id} data-level={f.level}>
          <span className="sec-badge">{LEVEL[f.level].word}</span>
          <div>
            <strong>{f.title}</strong>
            <p>{f.text}</p>
            {f.todo && <p className="sec-todo"><strong>Was tun?</strong> {f.todo}</p>}
            {f.detail && f.detail.length > 0 && <details className="advanced"><summary>Technische Einzelheiten</summary><ul>{f.detail.map((d, i) => <li key={i}>{d}</li>)}</ul></details>}
          </div>
        </li>
      ))}
    </ul>
  );
}
export const Summary = ({ list }: { list: Finding[] }) => <p className="sec-summary" data-sec-summary><strong>{summarize(list).text}</strong></p>;

function BoxCheck({ onDone }: { onDone: (raw: BoxSecurityRaw, f: Finding[]) => void }) {
  const api = netApi();
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [res, setRes] = useState<Finding[] | null>(null), [at, setAt] = useState('');
  if (!api) return <Card title="FRITZ!Box prüfen"><Notice>Diese Prüfung gibt es nur im Windows-Programm am Rechner im Haus.</Notice></Card>;
  if (!api.fritzSecurity) return <Card title="FRITZ!Box prüfen"><Notice>Dafür ist das Windows-Programm zu alt – bitte die neue Exe laden (Einstellungen → Update).</Notice></Card>;
  const go = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api.fritzSecurity!();
      if (r.error || !r.value) { setErr(r.error ?? 'Keine Antwort'); return; }
      const f = evaluateBox(r.value);
      setRes(f); setAt(r.value.readAt); onDone(r.value, f);
      const s = summarize(f); addSecRun({ at: r.value.readAt, kind: 'box', ok: s.ok, achtung: s.achtung, unbekannt: s.unbekannt });
      audit('FRITZ!Box-Prüfung', s.text); setLatest('box', { at: r.value.readAt, level: s.achtung ? 'achtung' : s.unbekannt ? 'unbekannt' : 'ok', text: s.text });
    } finally { setBusy(false); }
  };
  return (
    <Card title="FRITZ!Box prüfen" actions={<ShieldCheck size={20} aria-hidden />}>
      <p>Die Box wird <strong>nur gelesen</strong>: Ist sie aktuell? Ist sie aus dem Internet erreichbar? Gibt es Portfreigaben? Wie ist das WLAN verschlüsselt? Es wird nichts verändert. Dafür muss die Verbindung zur FRITZ!Box eingerichtet sein (Internet → Verbindung).</p>
      <button className="btn primary big" data-sec-box disabled={busy} onClick={() => void go()}>{busy ? 'Ich lese die Box …' : 'FRITZ!Box jetzt prüfen'}</button>
      {err && <Notice kind="error">{err}</Notice>}
      {res && <><Summary list={res} /><p className="muted small">Gelesen am {new Date(at).toLocaleString('de-DE')}</p><FindingList list={res} /></>}
    </Card>
  );
}

function PortCheck({ onDone }: { onDone: (r: PortResult, f: Finding[]) => void }) {
  const api = netApi();
  const [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [res, setRes] = useState<Finding[] | null>(null), [r0, setR0] = useState<PortResult | null>(null);
  if (!api) return <Card title="Geräte im Netz: offene Anschlüsse"><Notice>Diese Prüfung gibt es nur im Windows-Programm am Rechner im Haus.</Notice></Card>;
  if (!api.portCheck) return <Card title="Geräte im Netz: offene Anschlüsse"><Notice>Dafür ist das Windows-Programm zu alt – bitte die neue Exe laden (Einstellungen → Update).</Notice></Card>;
  const go = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api.portCheck!(true);
      if (r.error || !r.value) { setErr(r.error ?? 'Keine Antwort'); return; }
      const f = evaluatePorts(r.value);
      setR0(r.value); setRes(f); onDone(r.value, f);
      const s = summarize(f); addSecRun({ at: r.value.finishedAt, kind: 'ports', ok: s.ok, achtung: s.achtung, unbekannt: s.unbekannt });
      audit('Portprüfung', `${r.value.devices.length} Gerät(e) geprüft, ${r.value.devices.filter((d) => d.open.length).length} mit offenen Anschlüssen${r.value.cancelled ? ' (abgebrochen)' : ''}`); setLatest('ports', { at: r.value.finishedAt, level: r.value.cancelled ? 'unbekannt' : s.achtung ? 'achtung' : 'ok', text: `${r.value.devices.length} Gerät(e) geprüft, ${r.value.devices.filter((d) => d.open.length).length} mit offenen Anschlüssen` });
    } finally { setBusy(false); }
  };
  return (
    <Card title="Geräte im Netz: offene Anschlüsse" actions={<ShieldCheck size={20} aria-hidden />}>
      <p>Das Programm klopft bei den Geräten in <strong>deinem</strong> Netz an ein paar bekannten Anschlüssen an und sieht nur, ob jemand antwortet. Es sendet keine Daten, probiert keine Kennwörter und nutzt keine Schwachstellen aus. Gastgeräte und fremde Netze werden übersprungen. Dauer: bis zu etwa einer Minute.</p>
      <label className="check"><input type="checkbox" data-sec-consent checked={ok} disabled={busy} onChange={(e) => setOk(e.target.checked)} /> Das ist mein eigenes Netz, oder ich habe die Erlaubnis des Besitzers.</label>
      <div className="variants">
        <button className="btn primary big" data-sec-ports disabled={!ok || busy} onClick={() => void go()}>{busy ? 'Ich klopfe an … ' : 'Anschlüsse prüfen'}</button>
        {busy && <button className="btn" data-sec-cancel onClick={() => void api.portCancel?.()}><Square size={16} aria-hidden /> Abbrechen</button>}
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      {res && r0 && <><Summary list={res} /><p className="muted small">{r0.devices.length} Gerät(e) geprüft{r0.skipped ? `, ${r0.skipped} übersprungen (eigener Rechner, Gastnetz oder fremdes Netz)` : ''}. Geprüft wurden die Anschlüsse {r0.ports.map((p) => p.port).join(', ')}.</p><FindingList list={res} /></>}
    </Card>
  );
}

function SiteCheck({ onDone }: { onDone: (r: SiteResult, f: Finding[]) => void }) {
  const api = netApi();
  const [host, setHost] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [res, setRes] = useState<Finding[] | null>(null), [h0, setH0] = useState('');
  if (!api) return <Card title="Meine Webseite prüfen"><Notice>Diese Prüfung gibt es nur im Windows-Programm.</Notice></Card>;
  if (!api.siteCheck) return <Card title="Meine Webseite prüfen"><Notice>Dafür ist das Windows-Programm zu alt – bitte die neue Exe laden (Einstellungen → Update).</Notice></Card>;
  const go = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api.siteCheck!(host);
      if (r.error || !r.value) { setErr(r.error ?? 'Keine Antwort'); return; }
      const f = evaluateSite(r.value);
      setH0(r.value.host); setRes(f); onDone(r.value, f);
      const s = summarize(f); addSecRun({ at: r.value.checkedAt, kind: 'site', ok: s.ok, achtung: s.achtung, unbekannt: s.unbekannt });
      audit('Webseiten-Prüfung', `${r.value.host}: ${s.text}`); setLatest('site', { at: r.value.checkedAt, level: s.achtung ? 'achtung' : s.unbekannt ? 'unbekannt' : 'ok', text: `${r.value.host}: ${s.text}` });
    } finally { setBusy(false); }
  };
  return (
    <Card title="Meine Webseite prüfen" actions={<ShieldCheck size={20} aria-hidden />}>
      <p>Prüft eine Webseite im Internet, die <strong>dir gehört</strong>: Zertifikat, Weiterleitung auf https, HSTS. Dabei fragt dein Rechner die Seite einmal ganz normal ab. Nur öffentliche Internetseiten – nie Geräte im Hausnetz.</p>
      <div className="variants">
        <input type="text" inputMode="url" aria-label="Name der Webseite" placeholder="z. B. meine-firma.de" data-sec-host value={host} onChange={(e) => setHost(e.target.value)} />
        <button className="btn primary" data-sec-site disabled={busy || !host.trim()} onClick={() => void go()}>{busy ? 'Prüfe …' : 'Webseite prüfen'}</button>
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      {res && <><Summary list={res} /><p className="muted small">Geprüft: {h0}. Ob die Seite „von außen dicht“ ist, kann man aus dem eigenen Netz nicht beweisen – dieser Test macht dazu keine Aussage.</p><FindingList list={res} /></>}
    </Card>
  );
}

function PasswordCard() {
  const [pw, setPw] = useState(''), [show, setShow] = useState(false);
  const r = pw ? wlanPassword(pw) : null;
  return (
    <Card title="WLAN-Kennwort bewerten">
      <p>Tippe dein WLAN-Kennwort ein, um es grob einzuschätzen. Es bleibt in diesem Fenster – nichts wird gespeichert oder gesendet.</p>
      <div className="variants">
        <input type={show ? 'text' : 'password'} aria-label="WLAN-Kennwort" autoComplete="off" data-sec-pw value={pw} onChange={(e) => setPw(e.target.value)} />
        <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Anzeigen</label>
      </div>
      {r && <div data-sec-pw-result data-rating={r.rating} className={`sec-item ${r.rating === 'gut' ? 'sec-ok' : r.rating === 'mittel' ? 'sec-info' : 'sec-warn'}`}><span className="sec-badge">{r.rating === 'gut' ? 'Gut' : r.rating === 'mittel' ? 'Mittel' : r.rating === 'schwach' ? 'Schwach' : 'Zu kurz'}</span><div><p>{r.text}</p>{r.tips.length > 0 && <ul>{r.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>}</div></div>}
    </Card>
  );
}

export function SecurityTab() {
  const [box, setBox] = useState<{ f: Finding[]; at: string } | null>(null), [ports, setPorts] = useState<{ f: Finding[]; at: string } | null>(null), [site, setSite] = useState<{ f: Finding[]; at: string; host: string } | null>(null);
  const runs = useStore(securityHistory).runs.filter((r) => r.kind === 'box');
  const parts: ReportPart[] = [
    ...(box ? [{ heading: 'FRITZ!Box', method: 'Angaben der Box über ihre Schnittstelle (TR-064) gelesen; nichts verändert', findings: box.f }] : []),
    ...(ports ? [{ heading: 'Offene Anschlüsse im Hausnetz', method: 'TCP-Anklopfen bei den Geräten im eigenen Netz an einer festen, kurzen Anschlussliste; keine Daten gesendet', findings: ports.f }] : []),
    ...(site ? [{ heading: `Webseite ${site.host}`, method: 'TLS-Verbindung auf Anschluss 443 und je eine einfache Anfrage per http und https', findings: site.f }] : []),
  ];
  const at = [box?.at, ports?.at, site?.at].filter(Boolean).sort().pop() ?? new Date().toISOString();
  const text = () => reportText(parts, at, 'eigenes Heimnetz mit FRITZ!Box');
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ohne Zwischenablage: Datei speichern */ } };
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text()], { type: 'text/plain;charset=utf-8' }));
    a.download = `Sicherheitsbericht-${at.slice(0, 10)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  return (
    <>
      <Notice>Das ist ein <strong>Check</strong>, kein Angriff: Es wird gelesen und angeklopft. Kennwörter durchprobieren, Schwachstellen ausnutzen und fremden Datenverkehr mitschneiden gibt es hier bewusst nicht. Das Ergebnis ist eine Einschätzung, keine Freigabe – „in Ordnung“ heißt nur „bei dem, was geprüft wurde, nichts aufgefallen“.</Notice>
      <BoxCheck onDone={(_r, f) => setBox({ f, at: new Date().toISOString() })} />
      <PortCheck onDone={(r, f) => setPorts({ f, at: r.finishedAt })} />
      <SiteCheck onDone={(r, f) => setSite({ f, at: r.checkedAt, host: r.host })} />
      <PasswordCard />
      <Card title="Bericht und Verlauf">
        {parts.length === 0 ? <p className="muted">Sobald du eine Prüfung gemacht hast, kannst du hier den Bericht kopieren oder als Textdatei speichern.</p> : (
          <div className="variants">
            <button className="btn" data-sec-copy onClick={() => void copy()}><Copy size={16} aria-hidden /> {copied ? 'Kopiert' : 'Bericht kopieren'}</button>
            <button className="btn" data-sec-save onClick={save}><Download size={16} aria-hidden /> Als Textdatei speichern</button>
          </div>
        )}
        {runs.length >= 2 && <div data-sec-history><p className="muted small">Verlauf der FRITZ!Box-Prüfungen: Zahl der Punkte zum „Ansehen“ ({runs.length} Prüfungen, zuletzt {new Date(runs[runs.length - 1].at).toLocaleDateString('de-DE')})</p><Spark values={runs.map((r) => r.achtung)} label="Punkte zum Ansehen je Prüfung" /></div>}
        {runs.length === 1 && <p className="muted small" data-sec-history>Erste Prüfung gespeichert. Ab der zweiten siehst du hier den Verlauf.</p>}
        <p className="muted small">Der Verlauf speichert nur Zeitpunkt und Zahlen – keine Geräte, keine Adressen.</p>
      </Card>
    </>
  );
}
