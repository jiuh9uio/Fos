import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { GITHUB_UPDATE_URL, readGithubToken, updateSettings, useSettings, writeGithubToken } from '../store/settings';
import { Card, Field, Notice } from './components';

interface UpdateInfo { shell: string; version: string; source: 'programm' | 'update' }
interface UpdateResult { status: 'aktuell' | 'bereit' | 'fehler'; version?: string; message?: string }
interface UpdateSetup { url?: string; token?: string; auto?: boolean; error?: string }
interface UpdateApi { takeUpdateSetup?: () => Promise<UpdateSetup | null>; updateInfo: () => Promise<UpdateInfo | null>; checkUpdate: (url: string, token?: string) => Promise<UpdateResult>; applyUpdate: () => Promise<boolean>; resetUpdate: () => Promise<boolean> }
const api = (): UpdateApi | undefined => {
  const d = (window as unknown as { workshopDesktop?: Partial<UpdateApi> }).workshopDesktop;
  return d && typeof d.checkUpdate === 'function' ? (d as UpdateApi) : undefined;
};

const STATUS_KEY = 'wp.updateStatus';
export interface UpdateStatus { at: string; status: UpdateResult['status']; version?: string; message?: string }
export const readUpdateStatus = (): UpdateStatus | null => { try { const v = JSON.parse(localStorage.getItem(STATUS_KEY) ?? 'null') as UpdateStatus | null; return v && typeof v.at === 'string' && typeof v.status === 'string' ? v : null; } catch { return null; } };
const writeUpdateStatus = (r: UpdateResult) => { try { localStorage.setItem(STATUS_KEY, JSON.stringify({ at: new Date().toISOString(), status: r.status, version: r.version, message: r.message })); } catch { /* nur Anzeige */ } };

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
    if (!a || !autoUpdate || !source) return;
    const run = () => {
      if (!navigator.onLine || Date.now() - lastCheck < 60 * 1000) return;
      lastCheck = Date.now();
      a.checkUpdate(source, readGithubToken()).then((r) => {
        writeUpdateStatus(r);
        if (r.status === 'bereit' && r.version) {
          const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName ?? '');
          if (Date.now() - startedAt < AUTO_APPLY_MS && !typing) void a.applyUpdate(); else setReady(r.version);
        } else if (r.status === 'fehler') setProblem((p) => p ?? r.message ?? 'Unbekannter Fehler');
        else setProblem(null);
      }).catch(() => undefined);
    };
    run();
    const t = window.setInterval(run, RECHECK_MS);
    window.addEventListener('online', run);
    return () => { window.clearInterval(t); window.removeEventListener('online', run); };
  }, [source, autoUpdate]);
  if (setupMsg) return (
    <div className={`update-banner no-print ${setupMsg.startsWith('Update-Einrichtung nicht') ? 'warn' : ''}`} role="status" data-update-setup>
      <span>{setupMsg}</span>
      <Link className="btn small" to="/einstellungen" onClick={() => setSetupMsg(null)}>Ansehen</Link>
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
      <Link className="btn small primary" to="/einstellungen" onClick={() => setProblem('aus')}>Einrichten</Link>
      <button className="btn small ghost" onClick={() => setProblem('aus')}>Ausblenden</button>
    </div>
  );
  return null;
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
  const source = s.updateUrl.trim();
  const onGithub = source.startsWith('https://raw.githubusercontent.com/') || source.startsWith('https://github.com/');
  const check = async () => {
    setBusy(true);
    setRes(null);
    try { const r = await a.checkUpdate(source, token); writeUpdateStatus(r); setRes(r); } catch (e) { setRes({ status: 'fehler', message: e instanceof Error ? e.message : 'Unbekannter Fehler' }); } finally { setBusy(false); }
  };
  return (
    <Card title="Programm-Update">
      <p className="small">App-Version <strong>{info?.version ?? '–'}</strong>{info?.source === 'update' ? ' (nachgeladen)' : ''} · Programmhülle {info?.shell ?? '–'}</p>
      <Field label="Update-Quelle" help="Voreingestellt ist der veröffentlichte Ordner dieses Projekts auf GitHub. Alternativ eine eigene https-Adresse, unter der die Web-App liegt. Leer = Web-Adresse der App aus den Einstellungen.">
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
            <li>Name frei wählen (z. B. „Workshop Pro Update“), Ablaufdatum nach Wunsch.</li>
            <li>Bei „Repository access“ <strong>Only select repositories</strong> wählen und nur das Repository mit der App ankreuzen.</li>
            <li>Bei „Permissions“ → „Repository permissions“ nur <strong>Contents: Read-only</strong> einstellen.</li>
            <li>„Generate token“ drücken, den Schlüssel (beginnt mit <code>github_pat_</code>) kopieren und oben einfügen.</li>
            <li>„Jetzt nach Update suchen“ drücken. Danach läuft alles von allein.</li>
          </ol>
          <p className="muted small">Der Schlüssel darf nur lesen und nur dieses eine Repository. Läuft er ab, meldet die App das und du trägst einen neuen ein.</p>
        </details>
      )}
      <label className="check"><input type="checkbox" checked={s.autoUpdate} onChange={(e) => updateSettings({ autoUpdate: e.target.checked })} /> Automatisch aktualisieren (beim Start und alle 4 Stunden prüfen)</label>
      {last && <p className="small muted">Zuletzt geprüft: {new Date(last.at).toLocaleString('de-DE')} – {last.status === 'aktuell' ? `aktuell (Version ${last.version})` : last.status === 'bereit' ? `Version ${last.version} geladen` : `Fehler: ${last.message}`}</p>}
      <div className="row-actions">
        <button className="btn primary" disabled={busy || !source} onClick={check}><RefreshCw size={16} /> {busy ? 'Prüfe …' : 'Jetzt nach Update suchen'}</button>
        {res?.status === 'bereit' && <button className="btn" onClick={() => a.applyUpdate()}>Neu laden und Version {res.version} verwenden</button>}
        {info?.source === 'update' && <button className="btn ghost" onClick={() => { if (confirm('Nachgeladene Version entfernen und zur mitgelieferten Version des Programms zurückkehren?')) a.resetUpdate(); }}>Zur mitgelieferten Version zurück</button>}
      </div>
      {res?.status === 'aktuell' && <Notice kind="ok">Das Programm ist aktuell (Version {res.version}).</Notice>}
      {res?.status === 'bereit' && <Notice kind="ok">Version {res.version} wurde vollständig geladen und geprüft. Sie wird nach dem Neuladen verwendet.</Notice>}
      {res?.status === 'fehler' && <Notice kind="error">Update nicht möglich: {res.message}</Notice>}
      <p className="muted small">
        Bequemer einrichten: die Datei „Update einrichten.bat“ neben das Programm legen und doppelklicken – sie fragt Link und Zugriffsschlüssel ab, prüft die Verbindung und trägt alles beim nächsten Start ein. Hier kannst du auch den normalen GitHub-Link aus dem Browser einfügen (…/tree/Zweig/werkstatt).
        <br />Das Update lädt nur die App-Dateien (rund 1 MB) von der angegebenen Adresse, prüft jede Datei per Prüfsumme und schaltet erst danach um; deine Daten bleiben unberührt. Schlägt etwas fehl, bleibt die bisherige Version aktiv.
        Vertraut wird dabei der eingetragenen Quelle – nur die eigene eintragen. Neue Versionen erscheinen bei GitHub wenige Minuten nach dem Hochladen. Die Programmhülle selbst (Fenster, Druckanbindung) wird so nicht erneuert; dafür ist gelegentlich eine neue Exe nötig.
      </p>
    </Card>
  );
}
