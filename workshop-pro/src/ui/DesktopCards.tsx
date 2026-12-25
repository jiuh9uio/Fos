import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Check, FolderOpen, Printer, RotateCcw, Save, Smartphone } from 'lucide-react';
import { folderApi, folderHealth, restoreFolderPhotos, restoreFromFolder, runFolderBackup, WARN_DAYS, type FolderState } from '../store/folderBackup';
import { safeSnapshot } from '../store/snapshots';
import { drainPhoneInbox, phoneApi, usePhoneLog, type PhoneView } from '../store/phone';
import { roundOrder, useRooms } from '../store/rooms';
import { useMeters } from '../store/meters';
import { useAssetDb } from '../store/assets';
import { SHORTCUT_HEADER, boardUrl, nfcLinks, shortcutRecipes } from '../calc/phoneShortcuts';
import { Card, Field, Notice } from './components';
import { QrCode } from './QrCode';

const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const mb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);
const oldShell = () => typeof window !== 'undefined' && !!(window as unknown as { workshopDesktop?: unknown }).workshopDesktop;
const NEED_EXE = 'Dafür wird das aktuelle Windows-Programm gebraucht (F.O.S-EXE ab Version 0.187.0). Das Update-Paket allein reicht hier nicht – bitte die neue EXE laden.';
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** Ein nummerierter Schritt: Kreis mit Zahl (oder Haken, wenn erledigt), Überschrift, Inhalt. */
function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <div className={`guide-step${done ? ' done' : ''}`} data-step={n} data-step-done={done ? 'ja' : 'nein'}>
      <span className="guide-num" aria-hidden>{done ? <Check size={18} /> : n}</span>
      <div className="guide-body"><h4>{title}</h4>{children}</div>
    </div>
  );
}

/** Sicherung in einen Ordner außerhalb des Programms – mit Fotos. Geführt in zwei Schritten. */
export function FolderBackupCard() {
  const api = folderApi();
  const [s, setS] = useState<FolderState | null>(null), [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null), [busy, setBusy] = useState(false);
  const load = () => { void api?.get().then((r) => { if (r.value) setS(r.value); }); };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!api) return <Card title="Daten sichern"><p className="small muted" data-folder-none>{oldShell() ? NEED_EXE : <>Die automatische Sicherung in einen Ordner gibt es nur im Windows-Programm. Hier bitte die Sicherungsdatei unten von Hand herunterladen.</>}</p></Card>;
  const run = (work: () => Promise<string>) => { setBusy(true); setMsg(null); work().then((text) => setMsg({ kind: 'ok', text })).catch((e) => setMsg({ kind: 'error', text: errText(e, 'Das hat nicht geklappt.') })).finally(() => { setBusy(false); load(); }); };
  const health = folderHealth(s);
  const pick = () => run(async () => { const r = await api.pick(); if (r.error) throw new Error(r.error); if (r.value) setS(r.value); return r.value?.dir ? 'Ordner gemerkt. Jetzt unten auf „Jetzt sichern“ drücken.' : 'Kein Ordner gewählt.'; });
  return (
    <Card title="Daten sichern">
      <div data-folder-backup data-folder-health={health} id="sicherung">
        <p className={`guide-light ${health}`} data-folder-light>
          {health === 'ok' && <><strong>Alles gesichert.</strong> Letzte Sicherung: {s?.last ? when(s.last.at) : ''}.</>}
          {health === 'aus' && <><strong>Noch nicht gesichert.</strong> Im Moment liegen deine Daten nur auf diesem Rechner. Geht er kaputt, ist alles weg.</>}
          {health === 'alt' && <><strong>Die Sicherung ist alt.</strong> {s?.last ? `Zuletzt gesichert: ${when(s.last.at)}.` : 'Es wurde noch nie gesichert.'} Bitte „Jetzt sichern“ drücken.</>}
          {health === 'weg' && <><strong>Der Sicherungsort fehlt.</strong> Ist der USB-Stick oder die Festplatte eingesteckt? Solange wird nicht gesichert.</>}
        </p>
        <Step n={1} title="Sag, wohin gesichert werden soll" done={!!s?.dir}>
          <p className="small muted">Am besten ein USB-Stick oder eine zweite Festplatte – nicht die Festplatte, auf der Windows liegt.</p>
          {s?.dir && <p data-folder-dir>Gewählt: <strong>{s.dir}</strong></p>}
          <button type="button" className={`btn ${s?.dir ? '' : 'primary big'}`} data-folder-pick disabled={busy} onClick={pick}><FolderOpen size={18} /> {s?.dir ? 'Anderen Ordner wählen' : 'Ordner wählen'}</button>
        </Step>
        <Step n={2} title="Sichern" done={health === 'ok'}>
          <p className="small muted">Danach macht das Programm das einmal am Tag von selbst – mit allen Fotos. Du musst nichts weiter tun.</p>
          {s?.dir && s.last && <p className="small" data-folder-last>Letzte Sicherung: {when(s.last.at)} · {mb(s.last.bytes)} · {s.last.photos} Foto(s)</p>}
          <button type="button" className="btn primary big" data-folder-now disabled={busy || !s?.dir} onClick={() => run(async () => { const l = await runFolderBackup(__APP_VERSION__); return `Fertig gesichert (${mb(l.bytes)}, ${l.photos} Foto(s)).`; })}><Save size={18} /> {busy ? 'Sichere …' : 'Jetzt sichern'}</button>
          {!s?.dir && <p className="small muted">Erst Schritt 1 erledigen.</p>}
        </Step>
        {s?.error && <Notice kind="error">Beim letzten Versuch ging etwas schief: {s.error}</Notice>}
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        {s?.dir && <details className="guide-more">
          <summary>Daten zurückholen oder abschalten</summary>
          <p className="small muted">Zum Beispiel nach einem neuen Rechner: Hier denselben Ordner wählen und die Sicherung einspielen.</p>
          <div className="row-actions">
            {s.files > 0 && <button type="button" className="btn" data-folder-restore disabled={busy} onClick={() => {
              if (!confirm('Die neueste Sicherung einspielen? Dabei werden ALLE Daten auf diesem Rechner durch den Stand der Sicherung ersetzt. Der jetzige Stand wird vorher als Sicherungsstand abgelegt.')) return;
              run(async () => {
                if (!(await safeSnapshot('vor Einspielen aus dem Sicherungsordner', __APP_VERSION__)) && !confirm('Der Sicherungsstand konnte NICHT angelegt werden. Trotzdem fortfahren? Der jetzige Stand lässt sich dann nicht zurückholen.')) return 'Abgebrochen – nichts geändert.';
                const r = await restoreFromFolder();
                alert(r.photoError ? `Daten eingespielt, aber die Fotos ließen sich nicht zurückholen: ${r.photoError}. Später „Nur fehlende Fotos zurückholen“ versuchen. Das Programm wird neu geladen.` : `Eingespielt: ${r.photos} Foto(s) zurückgeholt. Das Programm wird neu geladen.`);
                location.reload(); return 'Eingespielt.';
              });
            }}><RotateCcw size={16} /> Neueste Sicherung einspielen</button>}
            {s.files > 0 && <button type="button" className="btn" data-folder-photos disabled={busy} onClick={() => run(async () => `${await restoreFolderPhotos()} fehlende(s) Foto(s) zurückgeholt.`)}>Nur fehlende Fotos zurückholen</button>}
            <button type="button" className="btn" disabled={busy} onClick={() => { if (confirm('Automatische Sicherung abschalten? Die vorhandenen Dateien bleiben liegen.')) run(async () => { const r = await api.clear(); if (r.value) setS(r.value); return 'Abgeschaltet.'; }); }}>Sicherung abschalten</button>
          </div>
          <p className="small muted">Gesichert wird kurz nach dem Start des Programms, wenn die letzte Sicherung älter als 20 Stunden ist – nicht beim Beenden. Die letzten 10 Sicherungen bleiben liegen.</p>
        </details>}
      </div>
    </Card>
  );
}

const HINT_KEY = 'wp.hinweisSicherung';
/** Hinweis für die Startseite: Sicherung fehlt (einmal wegklickbar), ist alt oder der Ordner ist weg. */
export function BackupReminder() {
  const [s, setS] = useState<FolderState | null>(null);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(HINT_KEY) === 'aus'; } catch { return false; } });
  useEffect(() => { void folderApi()?.get().then((r) => { if (r.value) setS(r.value); }); }, []);
  if (!s) return null;
  const health = folderHealth(s);
  if (health === 'ok' || (health === 'aus' && hidden)) return null;
  const text = health === 'weg' ? 'Der Sicherungsort fehlt (USB-Stick eingesteckt?) – es wird gerade nicht gesichert.' : health === 'alt' ? `Die letzte Sicherung ist älter als ${WARN_DAYS} Tage.` : 'Deine Daten liegen nur auf diesem Rechner. In zwei Schritten ist eine Sicherung eingerichtet.';
  return <Notice kind="warn" onClose={health === 'aus' ? () => { try { localStorage.setItem(HINT_KEY, 'aus'); } catch { /* dann eben bis zum nächsten Start */ } setHidden(true); } : undefined}><span data-backup-reminder={health}>{text} <Link to="/einstellungen?zeige=sicherung">{health === 'aus' ? 'Jetzt einrichten' : 'Ansehen'}</Link></span></Notice>;
}

/** Kleiner Knopf für Räume, Rundgang und Zähler: führt zur Einrichtung der Handy-Erfassung. Nur im Windows-Programm. */
export function PhoneLink() {
  if (!phoneApi()) return null;
  return <p className="no-print phone-hint"><Link className="btn small" to="/einstellungen?zeige=handy" data-phone-linkbtn><Smartphone size={15} /> Mit dem Handy erfassen</Link></p>;
}

/** Link der Handy-Seite mit vorgewähltem Raum (die Seite liest „#raum=…"). */
export const roomQrUrl = (url: string, roomId: string) => `${url.split('#')[0]}#raum=${encodeURIComponent(roomId)}`;

/** Druckt nur den Inhalt, der mit der Klasse auf <html> sichtbar wird (Bogen außerhalb von #root). */
function printOnly(cls: string) {
  const root = document.documentElement;
  root.classList.add(cls);
  const done = () => { root.classList.remove(cls); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}

/** Aushang „Reparatur melden“: ein großer Code für alle – scannen, Namen eintragen, Raum wählen, Mangel melden. */
export function ReportPoster({ url }: { url: string }) {
  const [place, setPlace] = useState('');
  return (
    <details className="guide-more" data-report-poster open>
      <summary>Aushang „Reparatur melden“ für die Mitarbeiter</summary>
      <p className="small muted">Ein Blatt mit einem großen QR-Code – zum Beispiel ans Schlüsselbrett, in den Personalraum oder an die Rezeption. Wer etwas Kaputtes findet, scannt mit der Handy-Kamera, trägt einmal seinen Namen ein, wählt den Raum und meldet den Mangel – auf Wunsch mit Foto. Der Mangel steht dann hier in „Räume &amp; Mängel“, mit dem Namen dazu.</p>
      <Notice kind="warn">Der Code enthält den Zugang zur Handy-Seite. Er funktioniert nur im <strong>Haus-WLAN</strong> und nur, solange F.O.S auf diesem Rechner läuft. Der Name ist keine Anmeldung mit Passwort – jeder mit dem Code kann einen beliebigen Namen eintragen. Nur dort aufhängen, wo Gäste ihn nicht sehen. „Zugang erneuern“ macht alte Aushänge ungültig.</Notice>
      <div className="qr-preview">
        <QrCode text={url} sizeMm={28} />
        <label className="field"><span className="field-label">Zusatz auf dem Aushang (freiwillig)</span><input type="text" maxLength={60} value={place} placeholder="z. B. Bei Notfällen: Haustechnik 0171 1234567" data-report-extra onChange={(e) => setPlace(e.target.value)} /></label>
      </div>
      <button type="button" className="btn primary" data-report-print onClick={() => printOnly('print-poster')}><Printer size={16} /> Aushang drucken</button>
      {createPortal(
        <div className="report-poster" data-report-sheet>
          <h1>Etwas kaputt?</h1>
          <p className="report-lead">Mit dem Handy scannen und melden.</p>
          <QrCode text={url} sizeMm={110} />
          <ol>
            <li>Handy ins Haus-WLAN (nicht Gäste-WLAN)</li>
            <li>Kamera auf den Code halten, Link antippen</li>
            <li>Namen eintragen, Raum wählen, kurz beschreiben – fertig</li>
          </ol>
          {place.trim() && <p className="report-extra">{place.trim()}</p>}
        </div>, document.body)}
    </details>
  );
}

/** QR-Aufkleber je Raum: scannen → Handy-Seite öffnet sich mit diesem Raum, Mangel melden. Druckt nur den Bogen (html.print-qr). */
export function RoomQrStickers({ url }: { url: string }) {
  const rooms = roundOrder(useRooms());
  const print = () => printOnly('print-qr');
  return (
    <details className="guide-more" data-room-qr>
      <summary>QR-Aufkleber für die Räume drucken</summary>
      <p className="small muted">Ein Aufkleber je Raum – zum Beispiel innen an die Tür. Wer ihn mit dem Handy scannt, landet direkt bei „Mangel melden“ für genau diesen Raum.</p>
      <Notice kind="warn">Der Aufkleber enthält den Zugang zur Handy-Seite. Wer ihn <strong>im Haus-WLAN</strong> scannt, kann Mängel und Zählerstände melden und sieht die Namen der Räume, offene Mängel und die letzten Zählerstände. Nur dort aufkleben, wo das in Ordnung ist. „Zugang erneuern“ macht alle gedruckten Aufkleber ungültig.</Notice>
      {rooms.length === 0 ? <p className="small muted" data-room-qr-none>Noch keine Räume angelegt – erst unter „Räume &amp; Mängel“ Räume anlegen.</p> : (
        <>
          <div className="qr-preview" data-room-qr-preview>
            <QrCode text={roomQrUrl(url, rooms[0].id)} sizeMm={28} />
            <p className="small">So sieht ein Aufkleber aus (hier: <strong>{rooms[0].name}</strong>). Gedruckt werden {rooms.length === 1 ? 'ein Aufkleber' : `${rooms.length} Aufkleber`}, neun auf einer Seite – auf Etikettenbogen oder Papier zum Ausschneiden.</p>
          </div>
          <button type="button" className="btn primary" data-room-qr-print onClick={print}><Printer size={16} /> Aufkleber drucken</button>
          {createPortal(
            <div className="qr-sheet" data-room-qr-sheet>
              {rooms.map((r) => (
                <div className="qr-tag" key={r.id} data-room-qr-tag={r.id}>
                  <QrCode text={roomQrUrl(url, r.id)} sizeMm={36} />
                  <strong>{r.name}</strong>
                  {r.area && <span>{r.area}</span>}
                  <span>Etwas kaputt? Mit dem Handy scannen (im Haus-WLAN) und melden.</span>
                </div>
              ))}
            </div>, document.body)}
        </>
      )}
    </details>
  );
}

/** Siri-Kurzbefehle: Anleitung mit den echten Angaben (Adresse, Kopfzeile, Inhalt) zum Abtippen/Kopieren in der Kurzbefehle-App. */
export function ShortcutGuide({ url }: { url: string }) {
  const rooms = roundOrder(useRooms()), meters = useMeters().meters;
  const assets = useAssetDb().assets;
  const [roomId, setRoomId] = useState(''), [meterId, setMeterId] = useState(''), [assetId, setAssetId] = useState('');
  const asset = assets.find((a) => a.id === assetId) ?? assets[0];
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0], meter = meters.find((m) => m.id === meterId) ?? meters[0];
  const recipes = shortcutRecipes(url, { roomId: room?.id, meterId: meter?.id, assetId: asset?.id });
  const copy = (t: string) => { void navigator.clipboard?.writeText(t); };
  return (
    <details className="guide-more" data-shortcuts>
      <summary>Siri-Kurzbefehle fürs iPhone (z. B. „Hey Siri, Zählerstand“)</summary>
      <p className="small muted">Mit der Kurzbefehle-App lässt sich jede Meldung auf einen Tipp oder per Sprache auslösen. Eine fertige Datei kann F.O.S dafür nicht mitgeben (Apple verlangt dafür eine Signatur) – darum hier die genauen Angaben zum Eintragen. Das Handy muss im Haus-WLAN sein.</p>
      <div className="form-grid">
        {rooms.length > 0 && <Field label="Für diesen Raum"><select aria-label="Raum für den Kurzbefehl" value={room?.id ?? ''} onChange={(e) => setRoomId(e.target.value)}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>}
        {meters.length > 0 && <Field label="Für diesen Zähler"><select aria-label="Zähler für den Kurzbefehl" value={meter?.id ?? ''} onChange={(e) => setMeterId(e.target.value)}>{meters.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}
        {assets.length > 0 && <Field label="Für dieses Gerät"><select aria-label="Gerät für den Kurzbefehl" value={asset?.id ?? ''} onChange={(e) => setAssetId(e.target.value)}>{assets.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></Field>}
      </div>
      {recipes.map((r) => (
        <div key={r.id} className="card inner" data-shortcut={r.id}>
          <h4 className="sub-h">{r.title}</h4>
          <p className="small">{r.text}</p>
          <ol className="pre-list small">{r.steps.map((st) => <li key={st}>{st}</li>)}</ol>
          <p className="small"><strong>Adresse:</strong> <span className="mono">{r.url}</span> <button type="button" className="btn small" onClick={() => copy(r.url)}>Kopieren</button></p>
          {r.post && <p className="small"><strong>Kopfzeile:</strong> <span className="mono">{SHORTCUT_HEADER.name}: {SHORTCUT_HEADER.value}</span></p>}
          {r.body && <p className="small"><strong>Inhalt (JSON):</strong> <span className="mono">{r.body}</span> <button type="button" className="btn small" onClick={() => copy(r.body!)}>Kopieren</button></p>}
        </div>
      ))}
      <p className="small muted">Die Adresse enthält den geheimen Zugangscode: Wer den Kurzbefehl hat, kann im Haus-WLAN Meldungen senden. Nach „Neues Bild erzeugen“ müssen die Kurzbefehle neu eingetragen werden. Hinweis: Die Namen der Aktionen können je iOS-Version leicht abweichen; auf einem echten iPhone wurde das hier noch nicht ausprobiert.</p>
    </details>
  );
}

/** NFC-Sticker: fertige Links zum Schreiben auf einen Sticker; Tafel-Link fürs iPad. */
export function NfcGuide({ url }: { url: string }) {
  const rooms = roundOrder(useRooms()), assets = useAssetDb().assets;
  const links = nfcLinks(url, rooms.map((r) => ({ id: r.id, name: r.name })), assets.map((a) => ({ id: a.id, code: a.code, name: a.name })));
  const copy = (t: string) => { void navigator.clipboard?.writeText(t); };
  const board = boardUrl(url);
  return (
    <details className="guide-more" data-nfc>
      <summary>NFC-Sticker und Tafel fürs iPad</summary>
      <h4 className="sub-h">NFC-Sticker an Tür oder Maschine</h4>
      <p className="small muted">Ein iPhone (ab Modell XS) liest NFC-Sticker mit einem Link, ohne dass man etwas einschalten muss: Oben ans Handy halten, der Link erscheint, antippen. Ein iPad kann NFC-Sticker weder lesen noch beschreiben – dafür braucht man ein iPhone.</p>
      <ol className="pre-list small">
        <li>NFC-Sticker kaufen (ein Typ, der Links speichern kann, z. B. „NTAG213“ – bitte auf der Packung prüfen).</li>
        <li>Am iPhone eine NFC-Schreib-App aus dem App Store öffnen und „Schreiben“ → „Link/URL“ wählen.</li>
        <li>Hier den passenden Link kopieren, in die App einfügen und das iPhone an den Sticker halten.</li>
        <li>Sticker aufkleben und mit dem iPhone antippen – es muss die Handy-Seite öffnen. (Im Haus-WLAN.)</li>
      </ol>
      <Notice kind="warn">Der Link enthält den geheimen Zugangscode. Wer den Sticker im Haus-WLAN antippt, kann Mängel melden und Geräte ansehen – wie beim QR-Aufkleber. Nach „Neues Bild erzeugen“ müssen die Sticker neu beschrieben werden.</Notice>
      {links.length === 0 ? <p className="small muted" data-nfc-none>Noch keine Räume oder Geräte angelegt.</p> : (
        <ul className="plain-list small" data-nfc-links>{links.map((l) => <li key={l.id} data-nfc-link={l.id}><strong>{l.title}</strong> – {l.text}<br /><span className="mono">{l.url}</span> <button type="button" className="btn small" onClick={() => copy(l.url)}>Kopieren</button></li>)}</ul>
      )}
      <h4 className="sub-h">Tafel für ein iPad an der Wand</h4>
      <p className="small muted">Zeigt nur zum Ansehen: offene Mängel, überfällige und bald fällige Prüfungen. Aktualisiert sich selbst (jede Minute). Kühlprotokoll und Internet-Ausfälle sind dort noch nicht dabei. Kamera am iPad auf das Bild halten, Link öffnen, in Safari „Teilen → Zum Home-Bildschirm“.</p>
      <div className="phone-link" data-board><QrCode text={board} sizeMm={34} /><p className="small"><span className="mono">{board}</span> <button type="button" className="btn small" onClick={() => copy(board)}>Kopieren</button></p></div>
    </details>
  );
}

/** Erfassen mit dem Handy im Hausnetz – geführt in drei Schritten. */
export function PhoneCaptureCard() {
  const api = phoneApi();
  const log = usePhoneLog();
  const [v, setV] = useState<PhoneView | null>(null), [port, setPort] = useState(''), [err, setErr] = useState('');
  const take = (r: { value?: PhoneView; error?: string }) => { if (r.error) setErr(r.error); else if (r.value) { setErr(''); setV(r.value); setPort(String(r.value.port)); } };
  useEffect(() => { void api?.get().then(take); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!api) return <Card title="Mit dem Handy erfassen"><p className="small muted" data-phone-none>{oldShell() ? NEED_EXE : <>Das Erfassen mit dem Handy gibt es nur im Windows-Programm: Es stellt dafür eine kleine Seite im Hausnetz bereit.</>}</p></Card>;
  const save = (o: { enabled: boolean; newToken?: boolean }) => { void api.save({ ...o, port: Number(port) || undefined }).then(take); };
  const url = v?.urls[0] ?? '', on = !!v?.enabled, ready = on && !!v?.running && !!url, arrived = log.some((e) => e.ok);
  return (
    <Card title="Mit dem Handy erfassen">
      <div data-phone-capture id="handy">
        <p className="small muted">Mit dem Handy durchs Haus gehen und dabei Mängel melden, den Rundgang abhaken oder Zähler ablesen – alles landet von selbst hier im Programm, auf Wunsch mit Foto. Kein Empfang im Keller? Das Handy merkt sich alles und schickt es später.</p>
        <Step n={1} title="Einschalten" done={on}>
          {on ? <p>Eingeschaltet. <button type="button" className="btn small" data-phone-enabled onClick={() => save({ enabled: false })}>Ausschalten</button></p>
            : <button type="button" className="btn primary big" data-phone-enabled onClick={() => save({ enabled: true })}><Smartphone size={18} /> Einschalten</button>}
          {on && <p className="small muted">Fragt Windows jetzt, ob F.O.S „im Netzwerk kommunizieren“ darf? Dann auf <strong>Zugriff zulassen</strong> drücken.</p>}
          {err && <Notice kind="error">{err}</Notice>}
          {v?.error && <Notice kind="error">{v.error}</Notice>}
        </Step>
        <Step n={2} title="Handy-Kamera auf dieses Bild halten" done={ready && arrived}>
          {!on ? <p className="small muted">Erst Schritt 1 erledigen.</p> : ready ? (
            <div className="phone-link" data-phone-link>
              <QrCode text={url} sizeMm={42} />
              <div>
                <p>Kamera-App am Handy öffnen, auf das Bild halten und den Link antippen, der erscheint.</p>
                <p className="small muted">Das Handy muss im selben WLAN sein wie dieser Rechner.</p>
                <p className="small muted">Tipp: Am Handy „Teilen → Zum Home-Bildschirm“ – dann ist die Seite wie eine App immer griffbereit.</p>
              </div>
            </div>
          ) : <Notice kind="warn">Dieser Rechner ist gerade mit keinem Netz verbunden (kein WLAN oder Netzwerkkabel?).</Notice>}
        </Step>
        <Step n={3} title="Ausprobieren" done={arrived}>
          {arrived ? <p data-phone-arrived><strong>Es funktioniert.</strong> Was vom Handy kommt, steht hier und gleich an der richtigen Stelle im Programm.</p> : <p className="small muted">Melde am Handy zur Probe einen Mangel. Er erscheint nach ein paar Sekunden hier.</p>}
          {log.length > 0 && <ul className="plain-list small" data-phone-log>{log.slice(-6).reverse().map((e) => <li key={e.id}><span><strong>{e.at ? when(e.at) : ''}</strong>{e.ok ? '' : ' · nicht übernommen'}<br /><span className={e.ok ? 'muted' : 'err-text'}>{e.text}</span></span></li>)}</ul>}
        </Step>
        {ready && <ReportPoster url={url} />}
        {ready && <RoomQrStickers url={url} />}
        {ready && <ShortcutGuide url={url} />}
        {ready && <NfcGuide url={url} />}
        {on && <details className="guide-more" data-phone-more>
          <summary>Es klappt nicht?</summary>
          <ol className="pre-list">
            <li>Läuft F.O.S auf diesem Rechner? Nur dann ist die Seite am Handy erreichbar.</li>
            <li>Ist das Handy im selben WLAN – nicht im Gäste-WLAN und nicht über mobile Daten?</li>
            <li>Hat Windows beim Einschalten gefragt und wurde „Zugriff zulassen“ gedrückt? Sonst hier aus- und wieder einschalten.</li>
            <li>Kommt am Handy „Seite nicht erreichbar“? Dann diese Adresse von Hand im Handy-Browser eintippen: <span className="mono small" data-phone-url>{url}</span></li>
          </ol>
          {v && v.urls.length > 1 && <p className="small muted">Der Rechner hat mehrere Netzwerk-Adressen. Falls die erste nicht geht: {v.urls.slice(1).join(' · ')}</p>}
          <div className="row-actions">
            <button type="button" className="btn small" data-phone-fetch onClick={() => { void drainPhoneInbox(api).then(() => api.get()).then(take); }}>Jetzt nachsehen, ob etwas angekommen ist{v?.waiting ? ` (${v.waiting})` : ''}</button>
            <button type="button" className="btn small" onClick={() => { if (confirm('Neues Bild erzeugen? Das alte Bild und der alte Link funktionieren dann nicht mehr – zum Beispiel, wenn ein Handy verloren ging.')) save({ enabled: true, newToken: true }); }}>Zugang erneuern</button>
          </div>
          <div className="form-grid">
            <Field label="Nur für Fachleute: Anschluss-Nummer (Port)" help="Nur ändern, wenn oben gemeldet wird, dass der Anschluss belegt ist."><input type="text" inputMode="numeric" aria-label="Anschluss der Handy-Erfassung" value={port} onChange={(e) => setPort(e.target.value)} onBlur={() => { if (v && Number(port) !== v.port) save({ enabled: true }); }} /></Field>
          </div>
        </details>}
        <p className="small muted">Gut zu wissen: Wer das Bild gescannt hat und im selben WLAN ist, kann Mängel und Zählerstände eintragen und abhaken und sieht die Raum- und Zählernamen samt offenen Mängeln. Löschen kann er nichts. Nicht in fremden oder offenen WLANs benutzen.</p>
      </div>
    </Card>
  );
}
