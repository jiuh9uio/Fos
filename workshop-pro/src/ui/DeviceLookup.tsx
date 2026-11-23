import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { deviceSearches, type DeviceQuery } from '../calc/deviceSearch';

/**
 * Gerätesuche: Hersteller, Modell, Seriennummer und Fehlerbild eintragen, dann gezielt nach Anleitung,
 * Serviceunterlagen, Ersatzteilen oder der Fehlerursache suchen. Mit `device` vorbelegt (z. B. aus dem Inventar).
 */
export function DeviceLookup({ device, compact = false }: { device?: Partial<DeviceQuery>; compact?: boolean }) {
  const [own, setOwn] = useState<DeviceQuery>({ manufacturer: '', model: '', serial: '', problem: '' });
  // Vorgaben aus dem Inventar gelten, solange das Feld hier nicht überschrieben ist
  const d: DeviceQuery = compact ? { manufacturer: device?.manufacturer ?? '', model: device?.model ?? '', serial: device?.serial ?? '', problem: own.problem } : own;
  const searches = deviceSearches(d);
  const set = (p: Partial<DeviceQuery>) => setOwn((o) => ({ ...o, ...p }));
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
      <p className="muted small">
        Die Suchen öffnen Google bzw. YouTube im Browser; dabei werden die eingetragenen Angaben dorthin übertragen. Am meisten bringt die Modell- oder Typnummer vom Typenschild – eine Seriennummer allein findet selten etwas, hilft aber beim Kundendienst und für das Baujahr.
        Treffer an der Originalquelle prüfen; Reparaturen an Gas-, Kälte- und elektrischen Anlagen nur durch dafür befugte Fachkräfte.
      </p>
    </div>
  );
}
