/**
 * Regale und Fächer: Fachbezeichnungen, Größenänderung und der Text für den QR-Code eines Fachs.
 * Reine Rechnung ohne Speicher – getestet in test/regale.test.tsx.
 */
export interface Bin { id: string; label: string; /** was normalerweise drin ist (eine Sache pro Zeile) */ contents: string; note: string }
export interface Shelf { id: string; name: string; rows: number; cols: number; bins: Bin[] }
export interface Depot { id: string; name: string; shelves: Shelf[] }

export const MAX_ROWS = 26, MAX_COLS = 40;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/**
 * Fachbezeichnungen: eine Ebene → 1, 2, 3 …; mehrere Ebenen → A1, A2 … (A = oberste Ebene), B1 …
 * Reihenfolge: Ebene für Ebene von oben, in jeder Ebene von links nach rechts.
 */
export function binLabels(rows: number, cols: number): string[] {
  const r = clampInt(rows, 1, MAX_ROWS), c = clampInt(cols, 1, MAX_COLS);
  if (r === 1) return Array.from({ length: c }, (_, i) => String(i + 1));
  return Array.from({ length: r * c }, (_, i) => `${LETTERS[Math.floor(i / c)]}${(i % c) + 1}`);
}
export const clampInt = (v: number, min: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min);

/** Neue Fachliste nach Größenänderung: Fächer mit gleicher Bezeichnung bleiben samt Inhalt; `lost` = wegfallende Fächer mit Inhalt. */
export function resizeBins(bins: Bin[], rows: number, cols: number, newId: () => string): { bins: Bin[]; lost: Bin[] } {
  const labels = binLabels(rows, cols);
  const byLabel = new Map(bins.map((b) => [b.label, b]));
  const next = labels.map((label) => byLabel.get(label) ?? { id: newId(), label, contents: '', note: '' });
  const keep = new Set(labels);
  return { bins: next, lost: bins.filter((b) => !keep.has(b.label) && (b.contents.trim() || b.note.trim())) };
}

export const binName = (b: Bin) => `Fach ${b.label}`;
/** „Werkstatt › Regal Schrauben › Fach B2“ */
export const binPath = (d: Depot, s: Shelf, b: Bin) => [d.name, s.name, binName(b)].filter((x) => x.trim()).join(' › ');
/** Inhalt als Liste (leere Zeilen weg) */
export const contentLines = (b: Bin) => b.contents.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

/**
 * Text im QR-Code eines Fachs: eine Zeile, lesbar mit jeder Handy-Kamera (Ort und Inhalt zum Zeitpunkt des Drucks),
 * am Ende die dauerhafte Kennung, über die „Scannen“ in FacilityOS den aktuellen Stand öffnet.
 * Keine Zeilenumbrüche: Hand-Scanner tippen sie als Enter-Taste und würden den Code zerteilen.
 */
export function binQrText(d: Depot, s: Shelf, b: Bin, ident: string, maxContent = 100): string {
  const items = contentLines(b).join(', ');
  const inhalt = items.length > maxContent ? `${items.slice(0, maxContent - 1).trimEnd()}…` : items;
  return [binPath(d, s, b), inhalt ? `Inhalt: ${inhalt}` : 'Inhalt: noch nicht festgelegt', ident].join(' · ');
}
/** Kurzer Inhalt für die Etikettzeile */
export function binShortContents(b: Bin, max = 40): string {
  const t = contentLines(b).join(', ');
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
