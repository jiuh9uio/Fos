import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, PackageCheck, RefreshCw } from 'lucide-react';
import { GITHUB_UPDATE_URL, readGithubToken, updateSettings, useSettings, writeGithubToken } from '../store/settings';
import { safeSnapshot } from '../store/snapshots';
import { Card, Field, Notice } from './components';

interface UpdateInfo { shell: string; version: string; source: 'programm' | 'update' }
interface UpdateResult { status: 'aktuell' | 'bereit' | 'fehler'; version?: string; message?: string; loaded?: number; reused?: number; bytes?: number; shellNeu?: boolean }
export interface PackageInfo { version?: string; current?: string; newer?: boolean; files?: number; size?: number; created?: string; name?: string; where?: string; shellNeu?: boolean; error?: string; canceled?: boolean }
interface PackageApi { updatePackageOpen?: () => Promise<PackageInfo>; updatePackageFind?: () => Promise<PackageInfo | null>; updatePackageInstall?: () => Promise<UpdateResult> }
interface UpdateSetup { url?: string; token?: string; auto?: boolean; error?: string }
export interface ShellCheck { supported?: boolean; current?: string; latest?: string; available?: boolean; notes?: string; url?: string; size?: number | null; error?: string; checkedAt?: string }
export interface ShellStatus { installing: boolean; step: 'check' | 'download' | 'verify' | 'restart' | null; received: number; total: number | null; attempt: number; error: string | null; /** Version, die schon geladen und geprüft bereitliegt */ ready?: string | null }
interface UpdateApi { shellUpdatePrepare?: () => Promise<{ ok: boolean; busy?: boolean; error?: string }>; shellUpdateCheck?: (t: string) => Promise<ShellCheck>; shellUpdateInstall?: (t: string) => Promise<{ ok: boolean; error?: string }>; shellUpdateStatus?: () => Promise<ShellStatus | null>; onShellUpdateProgress?: (f: (s: ShellStatus) => void) => void; takeUpdateSetup?: () => Promise<UpdateSetup | null>; updateInfo: () => Promise<UpdateInfo | null>; checkUpdate: (url: string, token?: string) => Promise<UpdateResult>; applyUpdate: () => Promise<boolean>; resetUpdate: () => Promise<boolean> }
/**
 * Welche Update-Wege angeboten werden. Seit 0.291 ist das Online-Update (App-Dateien und Programmdatei) wieder an –
 * mit einem einzigen Knopf „Nach Updates suchen“. Update-Pakete (.fosupdate) gehen weiterhin. `online` auf false = nur Pakete.
 */
export const UPDATE_FLAGS = { online: true };
const pkgApi = (): PackageApi | undefined => (window as unknown as { workshopDesktop?: PackageApi }).workshopDesktop;
const api = (): UpdateApi | undefined => {
  const d = (window as unknown as { workshopDesktop?: Partial<UpdateApi> }).workshopDesktop;
  return d && typeof d.checkUpdate === 'function' ? (d as UpdateApi) : undefined;
};

const STATUS_KEY = 'wp.updateStatus';
export interface UpdateStatus { at: string; status: UpdateResult['status']; version?: string; message?: string }
export const readUpdateStatus = (): UpdateStatus | null => { try { const v = JSON.parse(localStorage.getItem(STATUS_KEY) ?? 'null') as UpdateStatus | null; return v && typeof v.at === 'string' && typeof v.status === 'string' ? v : null; } catch { return null; } };
const writeUpdateStatus = (r: UpdateResult) => { try { localStorage.setItem(STATUS_KEY, JSON.stringify({ at: new Date().toISOString(), status: r.status, version: r.version, message: r.message })); } catch { /* nur Anzeige */ } };

const SHELL_HINT = 'Diese Version ändert auch Programmteile (z. B. Drucker- oder Geräteanbindung). Die übrigen Neuerungen laufen sofort; für diese Teile braucht es zusätzlich die neue Programmdatei (.exe) aus dem GitHub-Release.';
const mbText = (n?: number) => (typeof n === 'number' ? `${(n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB` : '');

/** Abstand der automatischen Prüfungen, solange das Programm läuft. */
export const RECHECK_MS = 4 * 60 * 60 * 1000;
/** Kommt das Update in den ersten Sekunden nach dem Start, wird ohne Nachfrage neu geladen (es ist noch nichts eingegeben). */
export const AUTO_APPLY_MS = 25 * 1000;
const startedAt = Date.now();
let lastCheck = 0;

/**
 * Automatisches Update im Windows-Programm: prüft beim Start und danach alle paar Stunden. Eine neue Version wird
 * geladen, geprüft und direkt nach dem Start sofort verwendet; später fragt ein Hinweis nach dem Neuladen.
 * Scheitert die Prüfung (z. B. privates Repository ohne Zugriffsschlüssel), sagt die App das einmal deutlich.
 */
export function UpdateBanner() {
  const { updateUrl, autoUpdate } = useSettings();
  const source = updateUrl.trim();
  const [ready, setReady] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Einrichtung aus der BAT-Datei übernehmen (einmalig beim Start)
  const [setupMsg, setSetupMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!UPDATE_FLAGS.online) return;
    api()?.takeUpdateSetup?.().then((st) => {
      if (!st) return;
      if (st.error) { setSetupMsg(`Update-Einrichtung nicht übernommen: ${st.error}`); return; }
      updateSettings({ ...(st.url ? { updateUrl: st.url } : {}), autoUpdate: st.auto !== false });
      if (st.token !== undefined) writeGithubToken(st.token);
      setSetupMsg('Update-Einrichtung übernommen.');
    }).catch(() => undefined);
  }, []);
  useEffect(() => {
    const a = api();
    if (!a || !autoUpdate || !source || !UPDATE_FLAGS.online) return;
    const run = () => {
      if (!navigator.onLine || Date.now() - lastCheck < 60 * 1000) return;
      lastCheck = Date.now();
      a.checkUpdate(source, readGithubToken()).then((r) => {
        writeUpdateStatus(r);
        if (r.status === 'bereit' && r.version) {
          const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName ?? '');
          if (Date.now() - startedAt < AUTO_APPLY_MS && !typing) void a.applyUpdate(); else setReady(r.version);
        } else if (r.status === 'fehler') { if (!/liegt noch nichts/.test(r.message ?? '')) setProblem((p) => p ?? r.message ?? 'Unbekannter Fehler'); }
        else setProblem(null);
      }).catch(() => undefined);
    };
    run();
    const t = window.setInterval(run, RECHECK_MS);
    window.addEventListener('online', run);
    return () => { window.clearInterval(t); window.removeEventListener('online', run); };
  }, [source, autoUpdate]);
  // Liegt ein neueres Update-Paket im Programmordner oder in „Downloads“? Dann anbieten.
  const [found, setFound] = useState<PackageInfo | null>(null);
  const [pkgBusy, setPkgBusy] = useState(false);
  const [pkgMsg, setPkgMsg] = useState<string | null>(null);
  useEffect(() => { pkgApi()?.updatePackageFind?.().then((r) => { if (r?.newer) setFound(r); }).catch(() => undefined); }, []);
  if (found) return (
    <div className="update-banner no-print" role="status" data-package-banner>
      <span>{pkgMsg ?? `Update-Paket für Version ${found.version} gefunden (${found.where}: ${found.name}). Installiert ist ${found.current}.`}</span>
      {!pkgMsg && <button className="btn small primary" disabled={pkgBusy} onClick={() => { setPkgBusy(true); void safeSnapshot('vor Update-Paket', __APP_VERSION__).then(() => pkgApi()?.updatePackageInstall?.()).then((r) => { if (r?.status === 'bereit') { void api()?.applyUpdate(); } else setPkgMsg(r?.message ?? 'Einspielen nicht möglich.'); }).catch(() => setPkgMsg('Einspielen nicht möglich.')).finally(() => setPkgBusy(false)); }}><PackageCheck size={15} /> {pkgBusy ? 'Spiele ein …' : 'Jetzt einspielen'}</button>}
      <button className="btn small ghost" onClick={() => setFound(null)}>{pkgMsg ? 'OK' : 'Später'}</button>
    </div>
  );
  if (setupMsg) return (
    <div className={`update-banner no-print ${setupMsg.startsWith('Update-Einrichtung nicht') ? 'warn' : ''}`} role="status" data-update-setup>
      <span>{setupMsg}</span>
      <Link className="btn small" to="/einstellungen?zeige=update" onClick={() => setSetupMsg(null)}>Ansehen</Link>
      <button className="btn small ghost" onClick={() => setSetupMsg(null)}>OK</button>
    </div>
  );
  if (ready) return (
    <div className="update-banner no-print" role="status">
      <span>Version {ready} wurde geladen und geprüft.</span>
      <button className="btn small primary" onClick={() => api()?.applyUpdate()}>Jetzt neu laden</button>
      <button className="btn small ghost" onClick={() => setReady(null)}>Später (gilt ab dem nächsten Start)</button>
    </div>
  );
  if (problem && problem !== 'aus') return (
    <div className="update-banner warn no-print" role="status">
      <span>Automatisches Update konnte nicht prüfen: {problem}</span>
      <Link className="btn small primary" to="/einstellungen?zeige=update" onClick={() => setProblem('aus')}>Einrichten</Link>
      <button className="btn small ghost" onClick={() => setProblem('aus')}>Ausblenden</button>
    </div>
  );
  return null;
}

/**
 * Ein Knopf für alles: sucht neue App-Dateien und eine neue Programmdatei, sagt in einfachen Worten, was los ist,
 * und bietet nur an, was gerade sinnvoll ist. Vor dem Umschalten wird ein Sicherungsstand angelegt.
 */
export function EasyUpdate({ source, token }: { source: string; token: string }) {
  const a = api();
  const st = useShellProgress();
  const [busy, setBusy] = useState(false);
  const [app, setApp] = useState<UpdateResult | null>(null);
  const [shell, setShell] = useState<ShellCheck | null>(null);
  const [done, setDone] = useState(false);
  if (!a) return null;
  const run = async () => {
    setBusy(true); setApp(null); setShell(null); setDone(false);
    try {
      const r = await a.checkUpdate(source, token).catch((e: unknown): UpdateResult => ({ status: 'fehler', message: e instanceof Error ? e.message : 'Unbekannter Fehler' }));
      writeUpdateStatus(r); setApp(r);
      if (a.shellUpdateCheck) setShell(await a.shellUpdateCheck(token).catch((e: unknown): ShellCheck => ({ error: e instanceof Error ? e.message : 'Unbekannter Fehler' })));
    } finally { setBusy(false); setDone(true); }
  };
  const apply = async () => { await safeSnapshot('vor Update', __APP_VERSION__); await a.applyUpdate(); };
  const newApp = app?.status === 'bereit', newShell = !!(shell?.available && shell.supported);
  const nothing = done && app?.status === 'aktuell' && !shell?.available && !shell?.error;
  return (
    <div className="easy-update" data-easy-update-box>
      <p className="small">Mit einem Klick prüft F.O.S, ob es eine neuere Version gibt. Deine Daten bleiben dabei unberührt, vorher wird automatisch ein Sicherungsstand angelegt.</p>
      <div className="row-actions">
        <button type="button" className="btn primary big" data-easy-update disabled={busy || !!st?.installing || !source} onClick={() => { void run(); }}><RefreshCw size={18} /> {busy ? 'Suche läuft …' : 'Nach Updates suchen'}</button>
      </div>
      {nothing && <Notice kind="ok">Alles auf dem neuesten Stand{app?.version ? ` (Version ${app.version})` : ''}.</Notice>}
      {newApp && (
        <Notice kind="ok">
          <strong>Neue Version {app!.version} ist bereit.</strong> Sie ist geladen und geprüft.
          <div className="row-actions"><button type="button" className="btn primary" data-easy-apply onClick={() => { void apply(); }}>Jetzt neu laden und verwenden</button></div>
        </Notice>
      )}
      {app?.status === 'fehler' && /liegt noch nichts/.test(app.message ?? '') && <Notice>Im Update-Ordner liegt gerade noch keine neue Version. Das ist kein Fehler – bitte später noch einmal suchen.</Notice>}
      {app?.status === 'fehler' && !/liegt noch nichts/.test(app.message ?? '') && <Notice kind="error">Das Suchen hat nicht geklappt: {app.message}. Prüfe die Internetverbindung und versuche es noch einmal.</Notice>}
      {newShell && !st?.installing && (
        <Notice>
          <strong>Es gibt auch eine neue Programmdatei ({shell!.latest}).</strong> Sie wird gebraucht, wenn sich Drucken oder Bluetooth geändert haben. F.O.S lädt sie, prüft sie und startet neu.
          <div className="row-actions"><button type="button" className="btn" data-easy-shell onClick={() => { void safeSnapshot('vor Programm-Update', __APP_VERSION__).then(() => a.shellUpdateInstall?.(token)); }}>Programmdatei {shell!.latest} installieren</button></div>
        </Notice>
      )}
      {shell?.available && !shell.supported && <Notice>Eine neue Programmdatei ({shell.latest}) gibt es – sie lässt sich nur in der Windows-Exe selbst einspielen.</Notice>}
      <ShellProgress st={st} />
      {app?.shellNeu && <Notice kind="warn">{SHELL_HINT}</Notice>}
    </div>
  );
}

/** Einstellungskarte „Programm-Update“ – nur im Windows-Programm sichtbar. */
export function UpdateCard() {
  const s = useSettings();
  const a = api();
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<UpdateResult | null>(null);
  useEffect(() => { a?.updateInfo().then(setInfo).catch(() => setInfo(null)); }, [a, res]);
  const [token, setToken] = useState(readGithubToken);
  const last = readUpdateStatus();
  if (!a) return null;
  if (!UPDATE_FLAGS.online) return (
    <Card title="Programm-Update">
      <p className="small">App-Version <strong>{info?.version ?? '–'}</strong>{info?.source === 'update' ? ' (aus Update-Paket)' : ''} · Programmdatei {info?.shell ?? '–'}</p>
      <PackagePanel />
      {info?.source === 'update' && <div className="row-actions"><button className="btn ghost" onClick={() => { if (confirm('Eingespielte Version entfernen und zur Version zurückkehren, die in der Programmdatei steckt?')) a.resetUpdate(); }}>Zur mitgelieferten Version zurückkehren</button></div>}
    </Card>
  );
  const source = s.updateUrl.trim();
  const onGithub = source !== GITHUB_UPDATE_URL && (source.startsWith('https://raw.githubusercontent.com/') || source.startsWith('https://github.com/'));
  const check = async () => {
    setBusy(true);
    setRes(null);
    try { const r = await a.checkUpdate(source, token); writeUpdateStatus(r); setRes(r); } catch (e) { setRes({ status: 'fehler', message: e instanceof Error ? e.message : 'Unbekannter Fehler' }); } finally { setBusy(false); }
  };
  return (
    <Card title="Programm-Update">
      <p className="small">App-Version <strong>{info?.version ?? '–'}</strong>{info?.source === 'update' ? ' (nachgeladen)' : ''} · Programmhülle {info?.shell ?? '–'}</p>
      <EasyUpdate source={source} token={token} />
      <label className="check"><input type="checkbox" checked={s.autoUpdate} onChange={(e) => updateSettings({ autoUpdate: e.target.checked })} /> Automatisch nach Updates suchen (beim Start und alle 4 Stunden)</label>
      {info?.source === 'update' && <div className="row-actions"><button className="btn ghost" onClick={() => { if (confirm('Nachgeladene Version entfernen und zur mitgelieferten Version des Programms zurückkehren?')) a.resetUpdate(); }}>Zur mitgelieferten Version zurück</button></div>}
      <details className="advanced" data-update-advanced>
      <summary>Für Fachleute: Quelle, Zugriffsschlüssel, einzelne Schritte</summary>
      <Field label="Update-Quelle" help="Voreingestellt ist das öffentliche Update-Repository von F.O.S – dafür ist kein Zugriffsschlüssel nötig. Alternativ eine eigene https-Adresse, unter der die Web-App liegt. Leer = Web-Adresse der App aus den Einstellungen.">
        <input type="text" value={s.updateUrl} placeholder={GITHUB_UPDATE_URL} aria-label="Update-Quelle" onChange={(e) => updateSettings({ updateUrl: e.target.value })} />
      </Field>
      {s.updateUrl !== GITHUB_UPDATE_URL && <p><button className="btn small" onClick={() => updateSettings({ updateUrl: GITHUB_UPDATE_URL })}>GitHub als Quelle eintragen</button></p>}
      {onGithub && (
        <Field label="GitHub-Zugriffsschlüssel (nur bei privatem Repository)" help="Ein „Fine-grained personal access token“ mit Leserecht „Contents“ nur für dieses Repository. Wird nur auf diesem Gerät gespeichert, nicht gesichert und ausschließlich an raw.githubusercontent.com gesendet.">
          <input type="password" value={token} placeholder="github_pat_…" autoComplete="off" aria-label="GitHub-Zugriffsschlüssel" onChange={(e) => { const t = e.target.value.trim(); setToken(t); writeGithubToken(t); }} />
        </Field>
      )}
      {onGithub && (
        <details className="advanced">
          <summary>So bekommst du den Zugriffsschlüssel (einmalig, etwa 2 Minuten)</summary>
          <ol>
            <li>Bei GitHub anmelden und <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer noopener">„Fine-grained token“ neu anlegen</a>.</li>
            <li>Name frei wählen (z. B. „F.O.S Update“), Ablaufdatum nach Wunsch.</li>
            <li>Bei „Repository access“ <strong>Only select repositories</strong> wählen und nur das Repository mit der App ankreuzen.</li>
            <li>Bei „Permissions“ → „Repository permissions“ nur <strong>Contents: Read-only</strong> einstellen.</li>
            <li>„Generate token“ drücken, den Schlüssel (beginnt mit <code>github_pat_</code>) kopieren und oben einfügen.</li>
            <li>„Jetzt nach Update suchen“ drücken. Danach läuft alles von allein.</li>
          </ol>
          <p className="muted small">Der Schlüssel darf nur lesen und nur dieses eine Repository. Läuft er ab, meldet die App das und du trägst einen neuen ein.</p>
        </details>
      )}
      {last && <p className="small muted">Zuletzt geprüft: {new Date(last.at).toLocaleString('de-DE')} – {last.status === 'aktuell' ? `aktuell (Version ${last.version})` : last.status === 'bereit' ? `Version ${last.version} geladen` : `Fehler: ${last.message}`}</p>}
      <div className="row-actions">
        <button className="btn primary" disabled={busy || !source} onClick={check}><RefreshCw size={16} /> {busy ? 'Prüfe …' : 'Jetzt nach Update suchen'}</button>
        {res?.status === 'bereit' && <button className="btn" onClick={() => a.applyUpdate()}>Neu laden und Version {res.version} verwenden</button>}
      </div>
      {res?.status === 'aktuell' && <Notice kind="ok">Das Programm ist aktuell (Version {res.version}).</Notice>}
      {res?.status === 'bereit' && <Notice kind="ok">Version {res.version} wurde vollständig geladen und geprüft. Sie wird nach dem Neuladen verwendet.{typeof res.loaded === 'number' ? ` Geladen wurden nur ${res.loaded} geänderte Datei(en) (${mbText(res.bytes)}); ${res.reused ?? 0} unveränderte kamen vom eigenen Stand.` : ''}</Notice>}
      {res?.shellNeu && <Notice kind="warn">{SHELL_HINT}</Notice>}
      {res?.status === 'fehler' && <Notice kind="error">Update nicht möglich: {res.message}</Notice>}
      <ShellUpdatePanel />
      <p className="muted small">
        Bequemer einrichten: die Datei „Update einrichten.bat“ neben das Programm legen und doppelklicken – sie fragt Link und Zugriffsschlüssel ab, prüft die Verbindung und trägt alles beim nächsten Start ein. Hier kannst du auch den normalen GitHub-Link aus dem Browser einfügen (…/tree/Zweig/werkstatt).
        <br />Das Update lädt nur die App-Dateien, die sich seit deinem Stand geändert haben (unveränderte werden übernommen), von der angegebenen Adresse, prüft jede Datei per Prüfsumme und schaltet erst danach um; deine Daten bleiben unberührt. Schlägt etwas fehl, bleibt die bisherige Version aktiv.
        Vertraut wird dabei der eingetragenen Quelle – nur die eigene eintragen. Neue Versionen erscheinen bei GitHub wenige Minuten nach dem Hochladen. Die Programmhülle selbst (Fenster, Druckanbindung) wird so nicht erneuert; dafür ist gelegentlich eine neue Exe nötig.
      </p>
      </details>
      <PackagePanel />
    </Card>
  );
}

/** Update-Paket (.fosupdate) öffnen und einspielen – ohne Internet. */
export function PackagePanel() {
  const p = pkgApi();
  const [info, setInfo] = useState<PackageInfo | null>(null);
  const [res, setRes] = useState<UpdateResult | null>(null);
  const [busy, setBusy] = useState(false);
  if (!p?.updatePackageOpen || !p.updatePackageInstall) return null;
  const open = async () => { setRes(null); setInfo(null); const r = await p.updatePackageOpen!().catch((e: unknown): PackageInfo => ({ error: e instanceof Error ? e.message : 'Fehler' })); if (!r.canceled) setInfo(r); };
  const install = async () => { setBusy(true); try { await safeSnapshot('vor Update-Paket', __APP_VERSION__); setRes(await p.updatePackageInstall!()); } catch (e) { setRes({ status: 'fehler', message: e instanceof Error ? e.message : 'Fehler' }); } finally { setBusy(false); } };
  return (
    <div className="shell-update" data-package-panel>
      <h3 className="sub-h">Update-Paket einspielen (ohne Internet)</h3>
      <p className="small muted">Eine Datei „FacilityOS-Update-….fosupdate“ (rund 2 MB) enthält alle App-Dateien einer Version. Öffnen, prüfen lassen, einspielen – fertig. Oder die Datei einfach in den Ordner des Programms oder in „Downloads“ legen: Beim nächsten Start bietet F.O.S sie von selbst an.</p>
      <div className="row-actions"><button type="button" className="btn" data-open-package onClick={() => { void open(); }}><FolderOpen size={16} /> Update-Paket öffnen …</button></div>
      {info?.error && <Notice kind="error">{info.error}</Notice>}
      {info && !info.error && (
        <div data-package-info>
          <Notice kind={info.newer ? 'ok' : 'info'}>{info.name}: Version <strong>{info.version}</strong>, {info.files} Dateien, {mbText(info.size)} – vollständig geprüft. Installiert ist {info.current}.{info.newer ? '' : ' Das Paket ist nicht neuer – es gibt nichts einzuspielen.'}</Notice>
          {info.shellNeu && <Notice kind="warn">{SHELL_HINT}</Notice>}
          {info.newer && !res && <div className="row-actions"><button type="button" className="btn primary" data-install-package disabled={busy} onClick={() => { void install(); }}><PackageCheck size={16} /> {busy ? 'Spiele ein …' : `Version ${info.version} einspielen`}</button></div>}
        </div>
      )}
      {res?.status === 'bereit' && <><Notice kind="ok">Version {res.version} ist eingespielt.</Notice><div className="row-actions"><button type="button" className="btn primary" onClick={() => { void api()?.applyUpdate(); }}>Jetzt neu laden</button></div></>}
      {res && res.status !== 'bereit' && <Notice kind={res.status === 'aktuell' ? 'info' : 'error'}>{res.message ?? 'Einspielen nicht möglich.'}</Notice>}
      <p className="small muted">Eingespielt werden nur App-Dateien; deine Daten bleiben unberührt. Jede Datei wird per Prüfsumme geprüft, erst danach wird umgeschaltet – schlägt etwas fehl, bleibt der bisherige Stand. Nur Pakete aus der eigenen Quelle verwenden.</p>
    </div>
  );
}

const STEP_TEXT: Record<NonNullable<ShellStatus['step']>, string> = { check: 'Prüfe Veröffentlichung …', download: 'Lade neue Programmversion …', verify: 'Prüfe die Datei (Prüfsumme) …', restart: 'Fertig – F.O.S startet neu …' };
const mb = (n: number) => `${(n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 0 })} MB`;
let progressHooked = false;
const progressSubs = new Set<(s: ShellStatus) => void>();
function useShellProgress() {
  const [st, setSt] = useState<ShellStatus | null>(null);
  useEffect(() => {
    const a = api();
    if (!a?.onShellUpdateProgress) return;
    if (!progressHooked) { progressHooked = true; a.onShellUpdateProgress((x) => progressSubs.forEach((f) => f(x))); }
    progressSubs.add(setSt);
    a.shellUpdateStatus?.().then((x) => { if (x) setSt(x); }).catch(() => undefined);
    return () => { progressSubs.delete(setSt); };
  }, []);
  return st;
}

/** Fortschritt eines laufenden Programm-Updates (Download, Prüfung, Neustart). */
export function ShellProgress({ st }: { st: ShellStatus | null }) {
  if (!st) return null;
  if (st.error) return <Notice kind="error">Programm-Update nicht möglich: {st.error}</Notice>;
  if (!st.installing || !st.step) return null;
  const pct = st.total ? Math.min(100, (st.received / st.total) * 100) : null;
  return (
    <div className="shell-progress" role="status" data-shell-progress>
      <span>{STEP_TEXT[st.step]}{st.step === 'download' ? ` ${mb(st.received)}${st.total ? ` von ${mb(st.total)}` : ''}${st.attempt > 1 ? ` (Versuch ${st.attempt})` : ''}` : ''}</span>
      <span className="shell-bar"><i style={{ width: `${pct ?? (st.step === 'download' ? 5 : 100)}%` }} /></span>
    </div>
  );
}

/** Einstellungen: Programm (Exe) aus der neuesten GitHub-Veröffentlichung aktualisieren – wie beim PMS. */
export function ShellUpdatePanel() {
  const a = api();
  const st = useShellProgress();
  const [res, setRes] = useState<ShellCheck | null>(null);
  const [busy, setBusy] = useState(false);
  if (!a?.shellUpdateCheck) return null;
  const check = async () => { setBusy(true); try { setRes(await a.shellUpdateCheck!(readGithubToken())); } finally { setBusy(false); } };
  const install = async () => { const r = await a.shellUpdateInstall!(readGithubToken()); if (!r.ok) setRes((x) => ({ ...(x ?? {}), error: r.error })); };
  return (
    <div className="shell-update" data-shell-update>
      <h3 className="sub-h">Programm (Exe) aktualisieren</h3>
      <p className="small muted">Lädt die neueste Veröffentlichung von GitHub, prüft sie per Prüfsumme, ersetzt die Exe und startet neu. Die bisherige Exe bleibt als „….vorher“ daneben liegen; deine Daten bleiben unberührt. Nötig, wenn sich das Programmgerüst ändert (z. B. Bluetooth, Drucken).</p>
      <div className="row-actions">
        <button type="button" className="btn" disabled={busy || !!st?.installing} onClick={() => { void check(); }}><RefreshCw size={16} /> {busy ? 'Prüfe …' : 'Nach neuer Programmversion suchen'}</button>
        {res?.available && res.supported && <button type="button" className="btn primary" disabled={!!st?.installing} onClick={() => { void install(); }}>Version {res.latest} installieren und neu starten</button>}
      </div>
      {res?.error && <Notice kind="error">{res.error}</Notice>}
      {res && !res.error && !res.available && <Notice kind="ok">Das Programm ist aktuell (Exe {res.current}, neueste Veröffentlichung {res.latest}).</Notice>}
      {res?.available && !res.supported && <Notice>Version {res.latest} ist verfügbar – das automatische Ersetzen geht nur in der Windows-Exe. {res.url && <a href={res.url} target="_blank" rel="noreferrer noopener">Zur Veröffentlichung</a>}</Notice>}
      {res?.available && res.notes && <details className="small"><summary>Was ist neu in {res.latest}?</summary><pre className="shell-notes">{res.notes}</pre></details>}
      <ShellProgress st={st} />
    </div>
  );
}

const SHELL_KEY = 'wp.shellUpdateSeen';
/** Hinweis oben, wenn eine neue Programmversion veröffentlicht ist (einmal je Tag geprüft). */
export function ShellUpdateBanner() {
  const { autoUpdate } = useSettings();
  const st = useShellProgress();
  const [avail, setAvail] = useState<ShellCheck | null>(null);
  useEffect(() => {
    const a = api();
    if (!a?.shellUpdateCheck || !autoUpdate || !UPDATE_FLAGS.online) return;
    let last = 0; try { last = Number(localStorage.getItem(SHELL_KEY)) || 0; } catch { /* egal */ }
    if (Date.now() - last < 20 * 3600_000) return;
    const t = window.setTimeout(() => {
      a.shellUpdateCheck!(readGithubToken()).then((r) => {
        try { localStorage.setItem(SHELL_KEY, String(Date.now())); } catch { /* egal */ }
        if (r.available && r.supported) { setAvail(r); void a.shellUpdatePrepare?.().catch(() => undefined); /* gleich im Hintergrund laden und prüfen */ }
      }).catch(() => undefined);
    }, 15000);
    return () => window.clearTimeout(t);
  }, [autoUpdate]);
  if (st?.installing || st?.error) return <div className="update-banner no-print"><ShellProgress st={st} /></div>;
  if (st?.ready) return (
    <div className="update-banner no-print" role="status" data-shell-ready>
      <span>Neue Programmversion {st.ready} ist geladen und geprüft – bereit zum Einspielen.</span>
      <button className="btn small primary" data-shell-restart onClick={() => { void safeSnapshot('vor Programm-Update', __APP_VERSION__).then(() => api()?.shellUpdateInstall?.(readGithubToken())); }}>Jetzt neu starten und einspielen</button>
    </div>
  );
  if (!avail) return null;
  return (
    <div className="update-banner no-print" role="status" data-shell-banner>
      <span>Neue Programmversion {avail.latest} ist verfügbar (installiert: {avail.current}).</span>
      <button className="btn small primary" onClick={() => { void api()?.shellUpdateInstall?.(readGithubToken()); }}>Jetzt installieren und neu starten</button>
      <button className="btn small ghost" onClick={() => setAvail(null)}>Später</button>
    </div>
  );
}

