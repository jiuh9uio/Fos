import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { GITHUB_UPDATE_URL, readGithubToken, updateSettings, useSettings, writeGithubToken } from '../store/settings';
import { Card, Field, Notice } from './components';

interface UpdateInfo { shell: string; version: string; source: 'programm' | 'update' }
interface UpdateResult { status: 'aktuell' | 'bereit' | 'fehler'; version?: string; message?: string }
interface UpdateApi { updateInfo: () => Promise<UpdateInfo | null>; checkUpdate: (url: string, token?: string) => Promise<UpdateResult>; applyUpdate: () => Promise<boolean>; resetUpdate: () => Promise<boolean> }
const api = (): UpdateApi | undefined => {
  const d = (window as unknown as { workshopDesktop?: Partial<UpdateApi> }).workshopDesktop;
  return d && typeof d.checkUpdate === 'function' ? (d as UpdateApi) : undefined;
};

let checkedThisSession = false;

/** Prüft im Windows-Programm einmal je Start still auf eine neue Version und meldet sich, wenn eine bereitliegt. */
export function UpdateBanner() {
  const { appUrl, updateUrl, autoUpdate } = useSettings();
  const source = updateUrl.trim() || appUrl.trim();
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    const a = api();
    if (!a || !autoUpdate || !source || checkedThisSession || !navigator.onLine) return;
    checkedThisSession = true;
    a.checkUpdate(source, readGithubToken()).then((r) => { if (r.status === 'bereit' && r.version) setReady(r.version); }).catch(() => undefined);
  }, [source, autoUpdate]);
  if (!ready) return null;
  return (
    <div className="update-banner no-print" role="status">
      <span>Version {ready} wurde geladen und geprüft.</span>
      <button className="btn small primary" onClick={() => api()?.applyUpdate()}>Jetzt neu laden</button>
      <button className="btn small ghost" onClick={() => setReady(null)}>Später</button>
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
  if (!a) return null;
  const source = s.updateUrl.trim() || s.appUrl.trim();
  const onGithub = source.startsWith('https://raw.githubusercontent.com/');
  const check = async () => {
    setBusy(true);
    setRes(null);
    try { setRes(await a.checkUpdate(source, token)); } catch (e) { setRes({ status: 'fehler', message: e instanceof Error ? e.message : 'Unbekannter Fehler' }); } finally { setBusy(false); }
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
      <label className="check"><input type="checkbox" checked={s.autoUpdate} onChange={(e) => updateSettings({ autoUpdate: e.target.checked })} /> Beim Programmstart automatisch nach Updates suchen</label>
      <div className="row-actions">
        <button className="btn primary" disabled={busy || !source} onClick={check}><RefreshCw size={16} /> {busy ? 'Prüfe …' : 'Jetzt nach Update suchen'}</button>
        {res?.status === 'bereit' && <button className="btn" onClick={() => a.applyUpdate()}>Neu laden und Version {res.version} verwenden</button>}
        {info?.source === 'update' && <button className="btn ghost" onClick={() => { if (confirm('Nachgeladene Version entfernen und zur mitgelieferten Version des Programms zurückkehren?')) a.resetUpdate(); }}>Zur mitgelieferten Version zurück</button>}
      </div>
      {res?.status === 'aktuell' && <Notice kind="ok">Das Programm ist aktuell (Version {res.version}).</Notice>}
      {res?.status === 'bereit' && <Notice kind="ok">Version {res.version} wurde vollständig geladen und geprüft. Sie wird nach dem Neuladen verwendet.</Notice>}
      {res?.status === 'fehler' && <Notice kind="error">Update nicht möglich: {res.message}</Notice>}
      <p className="muted small">
        Das Update lädt nur die App-Dateien (rund 1 MB) von der angegebenen Adresse, prüft jede Datei per Prüfsumme und schaltet erst danach um; deine Daten bleiben unberührt. Schlägt etwas fehl, bleibt die bisherige Version aktiv.
        Vertraut wird dabei der eingetragenen Quelle – nur die eigene eintragen. Neue Versionen erscheinen bei GitHub wenige Minuten nach dem Hochladen. Die Programmhülle selbst (Fenster, Druckanbindung) wird so nicht erneuert; dafür ist gelegentlich eine neue Exe nötig.
      </p>
    </Card>
  );
}
