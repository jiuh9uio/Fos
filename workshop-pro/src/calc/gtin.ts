/**
 * Strichcode-Nummern von Handelsware (EAN / GTIN): 8, 12, 13 oder 14 Ziffern, die letzte ist eine Prüfziffer.
 * Prüfziffer nach GS1: von rechts abwechselnd mit 3 und 1 gewichten, Summe auf den nächsten Zehner ergänzen.
 * Erkannt wird nur die Form – ob es die Nummer wirklich gibt und zu welchem Artikel sie gehört, weiß das Programm nicht.
 */
export function isGtin(raw: string): boolean {
  const s = raw.trim();
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(s)) return false;
  let sum = 0;
  for (let i = s.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += Number(s[i]) * w;
  return (10 - (sum % 10)) % 10 === Number(s[s.length - 1]);
}

export interface ScanFields { serial: string; model: string; ean: string }
/**
 * Ordnet eine gescannte Nummer einem Feld zu: Handels-Strichcode → EAN; sonst erst Seriennummer, dann Modell.
 * Auf einem Typenschild steht nicht dabei, was der Strichcode bedeutet – die Zuordnung ist ein Vorschlag und bleibt änderbar.
 * Liefert null, wenn die Nummer leer ist oder schon in einem Feld steht.
 */
export function placeScan(code: string, f: ScanFields): { field: keyof ScanFields; fields: ScanFields } | null {
  const c = code.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!c || [f.serial, f.model, f.ean].includes(c)) return null;
  const field: keyof ScanFields = isGtin(c) ? 'ean' : !f.serial.trim() ? 'serial' : !f.model.trim() ? 'model' : 'serial';
  return { field, fields: { ...f, [field]: c } };
}
