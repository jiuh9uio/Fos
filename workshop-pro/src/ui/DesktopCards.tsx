import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, RefreshCw, RotateCcw, Save, Smartphone } from 'lucide-react';
import { folderApi, folderHealth, restoreFolderPhotos, restoreFromFolder, runFolderBackup, WARN_DAYS, type FolderState } from '../store/folderBackup';
import { drainPhoneInbox, phoneApi, usePhoneLog, type PhoneView } from '../store/phone';
import { Card, Field, Notice } from './components';
import { QrCode } from './QrCode';

const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const mb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);
const oldShell = () => typeof window !== 'undefined' && !!(window as unknown as { workshopDesktop?: unknown }).workshopDesktop;
const NEED_EXE = 'Dafür wird das aktuelle Windows-Programm gebraucht (FacilityOS-EXE ab Version 0.187.0). Das Update-Paket allein reicht hier nicht – bitte die neue EXE laden.';
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** Sicherung in einen Ordner außerhalb des Programms – mit Fotos. */
export function FolderBackupCard() {
  const api = folderApi();
  const [s, setS] = useState<FolderState | null>(null), [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null), [busy, setBusy] = useState(false);
  const load = () => { void api?.get().then((r) => { if (r.value) setS(r.value); }); };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!api) return <Card title="Sicherung in einen Ordner"><p className="small muted" data-folder-none>{oldShell() ? NEED_EXE : <>Die automatische Sicherung in einen Ordner gibt es nur im Windows-Programm. Hier bitte die Sicherungsdatei unten von Hand herunterladen.</>}</p></Card>;
  const run = (work: () => Promise<string>) => { setBusy(true); setMsg(null); work().then((text) => setMsg({ kind: 'ok', text })).catch((e) => setMsg({ kind: 'error', text: errText(e, 'Das hat nicht geklappt.') })).finally(() => { setBusy(false); load(); }); };
  const health = folderHealth(s);
  return (
    <Card title="Sicherung in einen Ordner">
      <div data-folder-backup data-folder-health={health}>
        <p className="small muted">Wähle einen Ordner auf einem USB-Stick, einer zweiten Festplatte oder einem Netzlaufwerk. FacilityOS schreibt dort einmal am Tag von selbst eine vollständige Sicherung hinein – mit allen Fotos. Die letzten 10 Sicherungen bleiben liegen.</p>
        {s?.dir ? <p data-folder-dir><strong>Ordner:</strong> {s.dir}</p> : <Notice kind="warn">Noch kein Ordner gewählt. Bis dahin liegen alle Daten nur auf diesem Rechner.</Notice>}
        {health === 'weg' && <Notice kind="error">Der Ordner ist gerade nicht erreichbar (Stick abgezogen, Netzlaufwerk aus?). Solange wird nicht gesichert.</Notice>}
        {s?.dir && (s.last ? <p data-folder-last><strong>Letzte Sicherung:</strong> {when(s.last.at)} · {mb(s.last.bytes)} · {s.last.photos} Foto(s)</p> : <p data-folder-last>Noch keine Sicherung geschrieben.</p>)}
        {health === 'alt' && <Notice kind="warn">Die letzte Sicherung ist älter als {WARN_DAYS} Tage.</Notice>}
        {s?.error && <Notice kind="error">Letzter Fehler: {s.error}</Notice>}
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <div className="row-actions">
          <button type="button" className="btn" data-folder-pick disabled={busy} onClick={() => run(async () => { const r = await api.pick(); if (r.error) throw new Error(r.error); if (r.value) setS(r.value); return r.value?.dir ? 'Ordner gewählt. Am besten gleich „Jetzt sichern“ drücken.' : 'Kein Ordner gewählt.'; })}><FolderOpen size={16} /> {s?.dir ? 'Anderen Ordner wählen' : 'Ordner wählen'}</button>
          {s?.dir && <button type="button" className="btn primary" data-folder-now disabled={busy} onClick={() => run(async () => { const l = await runFolderBackup(__APP_VERSION__); return `Gesichert: ${l.file} (${mb(l.bytes)}, ${l.photos} Foto(s)).`; })}><Save size={16} /> {busy ? 'Sichere …' : 'Jetzt sichern'}</button>}
          {s?.dir && s.files > 0 && <button type="button" className="btn" data-folder-restore disabled={busy} onClick={() => {
            if (!confirm('Die neueste Sicherung aus dem Ordner einspielen? Dabei werden ALLE Daten auf diesem Rechner durch den Stand der Sicherung ersetzt.')) return;
            run(async () => { const r = await restoreFromFolder(); alert(`Eingespielt: ${r.file}, ${r.photos} Foto(s) zurückgeholt. Die App wird neu geladen.`); location.reload(); return 'Eingespielt.'; });
          }}><RotateCcw size={16} /> Neueste Sicherung einspielen</button>}
          {s?.dir && s.files > 0 && <button type="button" className="btn" data-folder-photos disabled={busy} onClick={() => run(async () => `${await restoreFolderPhotos()} fehlende(s) Foto(s) zurückgeholt.`)}>Nur fehlende Fotos zurückholen</button>}
          {s?.dir && <button type="button" className="btn" disabled={busy} onClick={() => { if (confirm('Automatische Sicherung in diesen Ordner abschalten? Die vorhandenen Dateien bleiben liegen.')) run(async () => { const r = await api.clear(); if (r.value) setS(r.value); return 'Abgeschaltet.'; }); }}>Abschalten</button>}
        </div>
        <p className="small muted">Gesichert wird beim Start des Programms, wenn die letzte Sicherung älter als 20 Stunden ist, und danach stündlich geprüft – nicht beim Beenden. Liegt der Ordner auf derselben Festplatte wie Windows, schützt das nicht vor einem Festplattenschaden.</p>
      </div>
    </Card>
  );
}

/** Hinweis für die Startseite: nur wenn ein Ordner gewählt ist und die Sicherung zu alt oder der Ordner weg ist. */
export function BackupReminder() {
  const [s, setS] = useState<FolderState | null>(null);
  useEffect(() => { void folderApi()?.get().then((r) => { if (r.value) setS(r.value); }); }, []);
  const health = folderHealth(s);
  if (health !== 'alt' && health !== 'weg') return null;
  return <Notice kind="warn"><span data-backup-reminder>{health === 'weg' ? 'Der Sicherungsordner ist nicht erreichbar – es wird gerade nicht gesichert.' : `Die letzte Sicherung in den Ordner ist älter als ${WARN_DAYS} Tage.`} <Link to="/einstellungen">Zu den Einstellungen</Link></span></Notice>;
}

/** Erfassen mit dem Handy im Hausnetz: einschalten, Link/QR-Code zeigen, Eingang ansehen. */
export function PhoneCaptureCard() {
  const api = phoneApi();
  const log = usePhoneLog();
  const [v, setV] = useState<PhoneView | null>(null), [port, setPort] = useState(''), [err, setErr] = useState('');
  const take = (r: { value?: PhoneView; error?: string }) => { if (r.error) setErr(r.error); else if (r.value) { setErr(''); setV(r.value); setPort(String(r.value.port)); } };
  useEffect(() => { void api?.get().then(take); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!api) return <Card title="Mit dem Handy erfassen"><p className="small muted" data-phone-none>{oldShell() ? NEED_EXE : <>Das Erfassen mit dem Handy gibt es nur im Windows-Programm: Es stellt dafür eine kleine Seite im Hausnetz bereit.</>}</p></Card>;
  const save = (o: { enabled: boolean; newToken?: boolean }) => { void api.save({ ...o, port: Number(port) || undefined }).then(take); };
  const url = v?.urls[0] ?? '';
  return (
    <Card title="Mit dem Handy erfassen">
      <div data-phone-capture>
        <p className="small muted">Unterwegs einen Mangel melden, den Rundgang abhaken, Mängel als erledigt melden oder einen Zähler ablesen: Das Handy öffnet eine kleine Seite dieses Rechners, und alles landet direkt in „Räume &amp; Mängel“ bzw. „Zählerstände“ – auf Wunsch mit Foto. Es funktioniert nur im eigenen WLAN und nur, solange FacilityOS auf diesem Rechner läuft.</p>
        <label className="check"><input type="checkbox" data-phone-enabled checked={!!v?.enabled} onChange={(e) => save({ enabled: e.target.checked })} /> Handy-Erfassung einschalten</label>
        {err && <Notice kind="error">{err}</Notice>}
        {v?.error && <Notice kind="error">{v.error}</Notice>}
        {v?.enabled && v.running && (url ? (
          <div className="phone-link" data-phone-link>
            <QrCode text={url} sizeMm={38} />
            <div>
              <p><strong>Mit der Handy-Kamera scannen</strong> oder diese Adresse im Handy öffnen:</p>
              <p className="mono small" data-phone-url>{url}</p>
              {v.urls.length > 1 && <p className="small muted">Weitere Adressen dieses Rechners: {v.urls.slice(1).join(' · ')}</p>}
              <p className="small muted">Beim ersten Einschalten fragt Windows, ob FacilityOS im Netzwerk erreichbar sein darf – für „Private Netzwerke“ zulassen.</p>
            </div>
          </div>
        ) : <Notice kind="warn">Dieser Rechner hat gerade keine Adresse im Hausnetz (kein WLAN oder Netzwerkkabel?).</Notice>)}
        {v?.enabled && <div className="form-grid">
          <Field label="Anschluss (Port)" help="Nur ändern, wenn Windows meldet, dass er belegt ist."><input type="text" inputMode="numeric" aria-label="Anschluss der Handy-Erfassung" value={port} onChange={(e) => setPort(e.target.value)} onBlur={() => { if (v && Number(port) !== v.port) save({ enabled: true }); }} /></Field>
        </div>}
        {v?.enabled && <div className="row-actions">
          <button type="button" className="btn small" data-phone-fetch onClick={() => { void drainPhoneInbox(api).then(() => api.get()).then(take); }}><RefreshCw size={15} /> Eingang abholen{v.waiting ? ` (${v.waiting})` : ''}</button>
          <button type="button" className="btn small" onClick={() => { if (confirm('Neuen Link erzeugen? Der alte Link und der alte QR-Code funktionieren dann nicht mehr.')) save({ enabled: true, newToken: true }); }}>Neuen Link erzeugen</button>
        </div>}
        <h4 className="pre-h"><Smartphone size={15} aria-hidden /> Zuletzt vom Handy gekommen</h4>
        {log.length === 0 ? <p className="small muted">Noch nichts.</p> : <ul className="plain-list small" data-phone-log>{log.slice(-8).reverse().map((e) => <li key={e.id}><span><strong>{e.at ? when(e.at) : ''}</strong>{e.ok ? '' : ' · nicht übernommen'}<br /><span className={e.ok ? 'muted' : 'err-text'}>{e.text}</span></span></li>)}</ul>}
        <p className="small muted">Sicherheit: Wer den Link kennt und im selben WLAN ist, kann Mängel und Zählerstände anlegen, offene Mängel als erledigt melden und Räume als angesehen abhaken. Er sieht die Namen der Räume und Zähler, den letzten Zählerstand und die offenen Mängel – mehr nicht. Löschen kann die Seite nichts. Die Verbindung ist nicht verschlüsselt; nicht in fremden oder offenen WLANs benutzen.</p>
      </div>
    </Card>
  );
}
