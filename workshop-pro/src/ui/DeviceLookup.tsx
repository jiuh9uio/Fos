import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Save, Sparkles } from 'lucide-react';
import { getAiKey, makeSend, runResearch, type ResearchResult } from '../assistant/deviceResearch';
import { deviceSearches, type DeviceQuery } from '../calc/deviceSearch';

/**
 * Gerätesuche: Hersteller, Modell, Seriennummer und Fehlerbild eintragen, dann gezielt nach Anleitung,
 * Serviceunterlagen, Ersatzteilen oder der Fehlerursache suchen. Mit `device` vorbelegt (z. B. aus dem Inventar).
 */
const STOP_NOTE: Record<ResearchResult['stop'], string> = {
  fertig: '', abgelehnt: 'Die Anfrage wurde vom Modell nicht beantwortet.', abgeschnitten: 'Die Antwort wurde wegen der Längengrenze abgeschnitten.', zu_lang: 'Die Recherche wurde nach mehreren Fortsetzungen abgebrochen.',
};
function errorText(e: unknown): string {
  const status = (e as { status?: number }).status;
  if (status === 401 || status === 403) return 'Der API-Schlüssel wurde nicht angenommen. Bitte im Modul „Assistent“ prüfen.';
  if (status === 429) return 'Zu viele Anfragen oder Guthaben aufgebraucht – später erneut versuchen.';
  if (status && status >= 500) return 'Der Dienst ist gerade nicht erreichbar – später erneut versuchen.';
  if (status) return `Die Anfrage wurde abgelehnt (Fehler ${status}).`;
  return e instanceof Error && e.message ? e.message : 'Keine Verbindung zum Dienst.';
}

export function DeviceLookup({ device, compact = false, onSaveLinks }: { device?: Partial<DeviceQuery>; compact?: boolean; onSaveLinks?: (urls: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [own, setOwn] = useState<DeviceQuery>({ manufacturer: '', model: '', serial: '', problem: '' });
  // Vorgaben aus dem Inventar gelten, solange das Feld hier nicht überschrieben ist
  const d: DeviceQuery = compact ? { manufacturer: device?.manufacturer ?? '', model: device?.model ?? '', serial: device?.serial ?? '', problem: own.problem } : own;
  const searches = deviceSearches(d);
  const set = (p: Partial<DeviceQuery>) => setOwn((o) => ({ ...o, ...p }));
  const hasKey = !!getAiKey();
  const research = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    setSaved(false);
    try {
      setResult(await runResearch(await makeSend(getAiKey()), d));
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };
  return (
    <div className="device-lookup no-print">
      <div className="form-grid">
        {!compact && <>
          <label className="field"><span className="field-label">Hersteller</span><input type="text" value={own.manufacturer} placeholder="z. B. Miele" onChange={(e) => set({ manufacturer: e.target.value })} /></label>
          <label className="field"><span className="field-label">Modell / Typ</span><input type="text" value={own.model} placeholder="vom Typenschild" onChange={(e) => set({ model: e.target.value })} /></label>
          <label className="field"><span className="field-label">Seriennummer</span><input type="text" value={own.serial} placeholder="vom Typenschild" onChange={(e) => set({ serial: e.target.value })} /></label>
        </>}
        <label className="field"><span className="field-label">Fehlerbild oder Fehlercode</span><input type="text" value={own.problem} placeholder="z. B. pumpt nicht ab, Fehler F78" onChange={(e) => set({ problem: e.target.value })} /></label>
      </div>
      {searches.length === 0 ? <p className="muted">{compact ? 'Beim Gerät Hersteller und Modell eintragen, dann erscheinen hier die Suchen.' : 'Hersteller und Modell oder die Seriennummer eintragen.'}</p> : (
        <div className="lookup-grid">
          {searches.map((s) => (
            <a key={s.key} data-search={s.key} className="tile" href={s.url} target="_blank" rel="noreferrer noopener">
              <strong>{s.label} <ExternalLink size={13} aria-hidden /></strong>
              <span className="muted small">{s.hint}</span>
            </a>
          ))}
        </div>
      )}
      {searches.length > 0 && (
        <div className="ai-research">
          <div className="variants">
            <button className="btn primary" disabled={busy || !hasKey} onClick={research}><Sparkles size={16} /> {busy ? 'Sucht im Web …' : 'Von der App suchen lassen'}</button>
            {!hasKey && <span className="muted small">Dafür im Modul <Link to="/assistent">Assistent</Link> einen API-Schlüssel hinterlegen.</span>}
            {hasKey && !busy && !result && <span className="muted small">Die App sucht selbst, liest die Treffer und fasst sie mit Quellen zusammen. Dauert etwa eine halbe bis zwei Minuten und kostet pro Anfrage.</span>}
          </div>
          {busy && <div className="skeleton" aria-label="Recherche läuft" />}
          {error && <p className="bad-mark" role="alert">{error}</p>}
          {result && (
            <div className="research-result" data-research>
              {STOP_NOTE[result.stop] && <p className="bad-mark">{STOP_NOTE[result.stop]}</p>}
              {result.searchError && <p className="muted small">Hinweis: Eine Websuche schlug fehl ({result.searchError}); das Ergebnis kann unvollständig sein.</p>}
              <div className="pre research-text">{result.text || 'Keine Antwort erhalten.'}</div>
              {result.sources.length > 0 && (
                <>
                  <h4>Quellen ({result.sources.length})</h4>
                  <ul className="source-list">{result.sources.map((src) => <li key={src.url}><a href={src.url} target="_blank" rel="noreferrer noopener">{src.title}</a> <span className="muted small">{new URL(src.url).hostname}</span></li>)}</ul>
                  {onSaveLinks && <button className="btn small" disabled={saved} onClick={() => { onSaveLinks(result.sources.map((x) => x.url)); setSaved(true); }}><Save size={14} /> {saved ? 'Beim Gerät gespeichert' : 'Quellen beim Gerät speichern'}</button>}
                </>
              )}
              <p className="muted small">Zusammenfassung einer KI aus {result.searches} Websuche(n). Sie kann Fehler enthalten oder eine ähnliche Baureihe erwischt haben – vor dem Eingriff an der verlinkten Originalquelle prüfen.</p>
            </div>
          )}
        </div>
      )}
      <p className="muted small">
        Die Suchen öffnen Google bzw. YouTube im Browser; dabei werden die eingetragenen Angaben dorthin übertragen. Am meisten bringt die Modell- oder Typnummer vom Typenschild – eine Seriennummer allein findet selten etwas, hilft aber beim Kundendienst und für das Baujahr.
        Treffer an der Originalquelle prüfen; Reparaturen an Gas-, Kälte- und elektrischen Anlagen nur durch dafür befugte Fachkräfte.
      </p>
    </div>
  );
}
