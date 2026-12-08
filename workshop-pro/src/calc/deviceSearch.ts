/**
 * Gerätesuche: baut aus Hersteller, Modell, Seriennummer und Fehlerbild gezielte Suchanfragen
 * (Anleitung, Serviceunterlagen, Ersatzteile, Explosionszeichnung, Fehler, Video, Seriennummer).
 * Die App lädt selbst nichts aus dem Netz; jede Anfrage öffnet erst beim Antippen die Suchmaschine.
 */
export interface DeviceQuery { manufacturer: string; model: string; serial: string; problem: string }
export interface DeviceSearch { key: string; label: string; hint: string; url: string }

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');
const google = (q: string, extra = '') => `https://www.google.com/search?q=${encodeURIComponent(q)}${extra}`;

export function deviceSearches(d: DeviceQuery): DeviceSearch[] {
  const m = clean(d.manufacturer), model = clean(d.model), serial = clean(d.serial), problem = clean(d.problem);
  const device = clean(`${m} ${model}`);
  if (!device && !serial) return [];
  const out: DeviceSearch[] = [];
  if (device) {
    if (problem) out.push({ key: 'fehler', label: 'Fehler und Lösung suchen', hint: `„${problem}“ bei diesem Gerät`, url: google(`${device} ${problem} Ursache beheben`) });
    out.push({ key: 'anleitung', label: 'Bedienungsanleitung (PDF)', hint: 'Bedienung, Fehlercodes, Wartung', url: google(`${device} Bedienungsanleitung filetype:pdf`) });
    out.push({ key: 'service', label: 'Service- und Reparaturanleitung', hint: 'Zerlegen, Prüfwerte, Schaltplan', url: google(`${device} Serviceanleitung OR Reparaturanleitung OR "service manual"`) });
    out.push({ key: 'ersatzteile', label: 'Ersatzteile', hint: 'Ersatzteilliste und Händler', url: google(`${device} Ersatzteile Ersatzteilliste`) });
    out.push({ key: 'explosion', label: 'Explosionszeichnung', hint: 'Bilder mit Teilenummern', url: google(`${device} Explosionszeichnung`, '&tbm=isch') });
    out.push({ key: 'video', label: 'Reparatur-Video', hint: 'YouTube', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${device} ${problem || 'Reparatur'}`)}` });
  }
  if (serial) out.push({ key: 'serial', label: 'Seriennummer nachschlagen', hint: 'Baujahr, genauer Typ, Rückrufe', url: google(`${m} "${serial}"${model ? ` ${model}` : ''} Seriennummer Baujahr`.trim()) });
  if (m) out.push({ key: 'kundendienst', label: 'Kundendienst des Herstellers', hint: 'Servicenummer, Ersatzteil-Portal', url: google(`${m} Kundendienst Ersatzteile Seriennummer eingeben`) });
  return out;
}

/** Suche nach einer einzelnen Nummer (z. B. Strichcode-Nummer vom Karton) – öffnet erst beim Antippen die Suchmaschine. */
export const codeSearchUrl = (code: string) => google(`"${clean(code)}"`);
