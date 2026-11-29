/**
 * Elektro-Konfigurator für einen Raum: Steckdosen, Schalter und Leuchtenanschlüsse auswählen, Preisklasse und Farbe
 * festlegen – daraus entsteht die Stückliste (Einsatz, Abdeckung, Rahmen, ggf. Unterputzdosen) mit Prüfhinweisen.
 * Keine Preise: Preisklassen nennen nur Beispiel-Serien als Orientierung; Preis, Farbe und Lieferbarkeit im Handel prüfen.
 * Grundregel, die die Liste umsetzt: Einsatz, Abdeckung und Rahmen stammen aus derselben Serie desselben Herstellers.
 */
export type ElektroTier = 'guenstig' | 'mittel' | 'hochwertig';
export const ELEKTRO_TIERS: { id: ElektroTier; label: string; examples: string }[] = [
  { id: 'guenstig', label: 'Günstig', examples: 'Baumarkt-Eigenmarke, z. B. von OBI, Hornbach oder toom' },
  { id: 'mittel', label: 'Mittelklasse', examples: 'z. B. Busch-Jaeger Balance SI, Gira Standard 55, Jung A 500' },
  { id: 'hochwertig', label: 'Hochwertig', examples: 'z. B. Busch-Jaeger future linear, Gira E2, Jung LS 990' },
];
export const ELEKTRO_COLORS = ['Reinweiß', 'Cremeweiß', 'Anthrazit', 'Schwarz matt', 'Aluminium / Edelstahl-Optik'] as const;

export type ElektroItemId = 'steckdose1' | 'steckdose2' | 'steckdose3' | 'schalter' | 'wechsel' | 'kreuz' | 'serie' | 'schalterSteckdose' | 'leuchte';
interface Part { name: string; qty: number }
export interface ElektroItem { id: ElektroItemId; label: string; text: string; group: 'Steckdosen' | 'Schalter' | 'Licht'; parts: Part[]; /** Rahmen n-fach je Stelle (0 = kein Rahmen) */ fach: number; /** Unterputzdosen je Stelle */ boxes: number }

const SD = 'Steckdose mit Schutzkontakt (Einsatz + Abdeckung)';
export const ELEKTRO_ITEMS: ElektroItem[] = [
  { id: 'steckdose1', label: 'Steckdose', text: 'Einfach', group: 'Steckdosen', parts: [{ name: SD, qty: 1 }], fach: 1, boxes: 1 },
  { id: 'steckdose2', label: 'Doppelsteckdose', text: 'Zwei nebeneinander, ein 2-fach-Rahmen', group: 'Steckdosen', parts: [{ name: SD, qty: 2 }], fach: 2, boxes: 2 },
  { id: 'steckdose3', label: 'Dreifachsteckdose', text: 'Drei nebeneinander, ein 3-fach-Rahmen', group: 'Steckdosen', parts: [{ name: SD, qty: 3 }], fach: 3, boxes: 3 },
  { id: 'schalterSteckdose', label: 'Schalter + Steckdose', text: 'Kombination, z. B. neben der Tür', group: 'Steckdosen', parts: [{ name: 'Aus-/Wechselschalter-Einsatz mit Wippe', qty: 1 }, { name: SD, qty: 1 }], fach: 2, boxes: 2 },
  { id: 'schalter', label: 'Lichtschalter', text: 'Licht von einer Stelle', group: 'Schalter', parts: [{ name: 'Aus-/Wechselschalter-Einsatz mit Wippe', qty: 1 }], fach: 1, boxes: 1 },
  { id: 'wechsel', label: 'Wechselschaltung', text: 'Licht von zwei Stellen (zwei Schalter)', group: 'Schalter', parts: [{ name: 'Aus-/Wechselschalter-Einsatz mit Wippe', qty: 2 }], fach: 1, boxes: 1 },
  { id: 'kreuz', label: 'Zusätzliche Schaltstelle', text: 'Kreuzschalter – zu einer Wechselschaltung dazu', group: 'Schalter', parts: [{ name: 'Kreuzschalter-Einsatz mit Wippe', qty: 1 }], fach: 1, boxes: 1 },
  { id: 'serie', label: 'Serienschalter', text: 'Zwei Lampen(gruppen) an einer Stelle', group: 'Schalter', parts: [{ name: 'Serienschalter-Einsatz mit Doppelwippe', qty: 1 }], fach: 1, boxes: 1 },
  { id: 'leuchte', label: 'Leuchte anschließen', text: 'Decken- oder Wandleuchte', group: 'Licht', parts: [], fach: 0, boxes: 0 },
];

export interface ElektroConfig { tier: ElektroTier; color: string; newBoxes: boolean; items: Partial<Record<ElektroItemId, number>> }
export const ELEKTRO_DEFAULT: ElektroConfig = { tier: 'mittel', color: 'Reinweiß', newBoxes: false, items: {} };

export interface ElektroLine { name: string; qty: number; unit: string; group: string; detail: string }
const count = (c: ElektroConfig, id: ElektroItemId) => { const v = c.items[id] ?? 0; return Number.isInteger(v) && v > 0 ? v : 0; };

/** Stückliste: Teile je Stelle × Anzahl; Wechselschaltung = zwei Stellen; Rahmen nach Fachzahl gezählt. */
export function elektroBom(c: ElektroConfig): ElektroLine[] {
  const tier = ELEKTRO_TIERS.find((t) => t.id === c.tier)!;
  const detail = `${tier.label} · ${c.color} – Einsatz, Abdeckung und Rahmen aus derselben Serie`;
  const parts = new Map<string, number>(), frames = new Map<number, number>();
  let boxes = 0, lights = 0;
  for (const it of ELEKTRO_ITEMS) {
    const n = count(c, it.id);
    if (!n) continue;
    const places = it.id === 'wechsel' ? 2 * n : n; // Wechselschaltung: zwei Schalterstellen je Leuchte
    for (const p of it.parts) parts.set(p.name, (parts.get(p.name) ?? 0) + p.qty * n);
    if (it.fach) frames.set(it.fach, (frames.get(it.fach) ?? 0) + places);
    boxes += it.boxes * places;
    if (it.id === 'leuchte') lights += n;
  }
  const out: ElektroLine[] = [];
  for (const [name, qty] of parts) out.push({ name, qty, unit: 'Stück', group: 'Elektro', detail });
  for (const [f, qty] of [...frames].sort((a, b) => a[0] - b[0])) out.push({ name: `Abdeckrahmen ${f}-fach`, qty, unit: 'Stück', group: 'Elektro', detail });
  if (c.newBoxes && boxes) out.push({ name: 'Unterputz-Gerätedose (passend zur Wand: Mauerwerk oder Hohlwand)', qty: boxes, unit: 'Stück', group: 'Elektro', detail: 'bei mehrfach Rahmen Dosen mit Verbindungsstutzen im Achsabstand des Rahmens' });
  if (lights) out.push({ name: 'Leuchtenanschluss-Klemmen', qty: lights, unit: 'Satz', group: 'Elektro', detail: 'Typ und Größe passend zum Querschnitt – siehe Klemmen & Crimpen' });
  if (out.length) out.push({ name: 'Verbindungsklemmen für die Verdrahtung', qty: 1, unit: 'Packung', group: 'Elektro', detail: 'Anzahl und Typ passend zum Querschnitt – siehe Klemmen & Crimpen' });
  return out;
}

/** Hinweise und Prüfungen: passt die Auswahl zusammen? */
export function elektroChecks(c: ElektroConfig): { kind: 'error' | 'warn' | 'info'; text: string }[] {
  const out: { kind: 'error' | 'warn' | 'info'; text: string }[] = [];
  const total = ELEKTRO_ITEMS.reduce((s, it) => s + count(c, it.id), 0);
  if (!total) out.push({ kind: 'error', text: 'Noch nichts ausgewählt – mindestens eine Steckdose, einen Schalter oder eine Leuchte antippen.' });
  if (count(c, 'kreuz') && !count(c, 'wechsel')) out.push({ kind: 'error', text: 'Ein Kreuzschalter geht nur zusammen mit einer Wechselschaltung (zwei Wechselschalter an den Enden).' });
  if (count(c, 'steckdose2') || count(c, 'steckdose3')) out.push({ kind: 'info', text: 'Mehrfachsteckdose: Die weiteren Einsätze werden vom ersten aus durchgeschleift (L, N und Schutzleiter) – mit Draht gleichen Querschnitts; den Schutzleiter nie unterbrechen.' });
  if (count(c, 'serie')) out.push({ kind: 'info', text: 'Serienschalter braucht zwei geschaltete Adern zur Leuchte (bzw. zwei Lampengruppen) – vorhandene Leitung prüfen.' });
  if (count(c, 'wechsel')) out.push({ kind: 'info', text: 'Wechselschaltung: zwischen den beiden Schaltern laufen zwei „korrespondierende“ Adern – Leitung mit genug Adern einplanen.' });
  if (total) out.push({ kind: 'info', text: 'Farbe und Serie im Handel prüfen – nicht jede Serie gibt es in jeder Farbe. Alles von einem Hersteller und aus einer Serie kaufen.' });
  if (total) out.push({ kind: 'warn', text: 'Arbeiten an der Elektroinstallation nur als Elektrofachkraft: freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit feststellen.' });
  return out;
}

export function sanitizeElektro(raw: unknown): ElektroConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<ElektroConfig>;
  const items: Partial<Record<ElektroItemId, number>> = {};
  for (const it of ELEKTRO_ITEMS) { const v = (r.items as Record<string, unknown> | undefined)?.[it.id]; if (typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 200) items[it.id] = v; }
  return { tier: ELEKTRO_TIERS.some((t) => t.id === r.tier) ? (r.tier as ElektroTier) : 'mittel', color: typeof r.color === 'string' && r.color ? r.color : 'Reinweiß', newBoxes: r.newBoxes === true, items };
}
