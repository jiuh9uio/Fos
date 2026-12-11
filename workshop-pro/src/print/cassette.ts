/**
 * Eingelegte Kassette eines P-touch: Bandbreite, Bandfarbe und Schriftfarbe an einer Stelle umstellen.
 *
 * Die Farbe kommt immer von der Kassette – FacilityOS kann sie nicht auslesen und nicht steuern; sie dient der Vorschau
 * und der Zuordnung zur Materialliste. Eine Brother-Bestellnummer wird nur genannt, wenn genau diese Kombination in der
 * hinterlegten TZe-Liste steht (consumables.ts) – sonst bleibt die Zuordnung leer, es wird keine Nummer erfunden.
 */
import { allConsumables, consumableOf, type Consumable } from './consumables';
import { printerStore, saveProfile, type PrinterDb, type PrinterProfile } from './printers';
import { SIGN_TAPE_WISH, TAPE_INKS, type SignKind, type TapeInk } from './signs';

export interface Cassette { mm: number; tape: TapeInk; ink: TapeInk }
/** Farbnamen der Materialliste */
const NAME: Record<TapeInk, string> = { schwarz: 'schwarz', weiss: 'weiß', rot: 'rot', blau: 'blau', gruen: 'grün', gelb: 'gelb' };
const idOf = (name: string): TapeInk | undefined => (Object.keys(NAME) as TapeInk[]).find((k) => NAME[k] === name);
const isInk = (x: unknown): x is TapeInk => TAPE_INKS.some((c) => c.id === x);
export const inkLabel = (id: TapeInk) => TAPE_INKS.find((c) => c.id === id)?.label ?? id;
export const cassetteText = (c: Cassette) => `${String(c.mm).replace('.', ',')} mm · ${inkLabel(c.ink)} auf ${inkLabel(c.tape)}`;

/** Was laut Profil eingelegt ist. Ohne Farbangabe: Schwarz auf Weiß (das übliche Band) – `known` sagt, ob die Farbe je gewählt wurde. */
export function cassetteOf(p: PrinterProfile): Cassette & { known: boolean } {
  const c = consumableOf(p.consumable), q = p as PrinterProfile & { tapeColor?: unknown; tapeInk?: unknown };
  if (isInk(q.tapeColor) && isInk(q.tapeInk)) return { mm: p.ptTape, tape: q.tapeColor, ink: q.tapeInk, known: true };
  const t = c && c.kind === 'band' && c.widthMm === p.ptTape ? idOf(c.color) : undefined, i = c ? idOf(c.ink) : undefined;
  return t && i ? { mm: p.ptTape, tape: t, ink: i, known: true } : { mm: p.ptTape, tape: 'weiss', ink: 'schwarz', known: false };
}
/** Kassette aus der Materialliste mit genau dieser Breite und Farbkombination; das gewöhnliche laminierte Band zuerst. */
export function cassetteMatch(c: Cassette): Consumable | undefined {
  const hits = allConsumables().filter((x) => x.kind === 'band' && x.maker === 'Brother' && x.widthMm === c.mm && x.color === NAME[c.tape] && x.ink === NAME[c.ink]);
  return hits.find((x) => x.material === 'TZe laminiert') ?? hits[0];
}
/** Kassette umstellen: Breite, Farben und – wenn vorhanden – die passende Kassette der Materialliste. */
export function setCassette(p: PrinterProfile, c: Partial<Cassette>): PrinterProfile {
  const cur = cassetteOf(p), next: Cassette = { mm: c.mm ?? cur.mm, tape: c.tape ?? cur.tape, ink: c.ink ?? cur.ink };
  // nur die Breite geändert und noch nie eine Farbe gewählt: Farbe weiter offen lassen
  const colour = cur.known || c.tape !== undefined || c.ink !== undefined;
  const hit = colour ? cassetteMatch(next) : undefined;
  const { consumable: _old, ...rest } = p;
  void _old;
  return saveProfile({ ...rest, ptTape: next.mm, media: { ...p.media, h: next.mm, material: hit ? `${hit.code} – ${hit.material}, ${hit.color}` : colour ? '' : p.media.material /* keine passende Kassette: alten Text nicht stehen lassen */ }, ...(colour ? { tapeColor: next.tape, tapeInk: next.ink } : {}), ...(hit ? { consumable: hit.id } : {}) } as PrinterProfile);
}
/** Der P-touch, auf dem Etiketten landen (Standarddrucker zuerst), mit seiner Kassette – für Voreinstellungen in Schildern und Gefahrstoff-Etiketten. */
export function loadedCassette(db: PrinterDb = printerStore.get()): (Cassette & { known: boolean; printer: PrinterProfile }) | undefined {
  const pts = db.profiles.filter((p) => p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial');
  const p = pts.find((x) => x.id === db.defaults.etikett) ?? pts[0];
  return p ? { ...cassetteOf(p), printer: p } : undefined;
}
/** Farbkombinationen (Band, Schrift), die es laut Materialliste in dieser Breite als Brother-Band gibt – für die Schnellwahl. */
export function cassetteCombos(mm: number): { tape: TapeInk; ink: TapeInk; code: string }[] {
  const seen = new Set<string>(), out: { tape: TapeInk; ink: TapeInk; code: string }[] = [];
  for (const x of allConsumables()) {
    if (x.kind !== 'band' || x.maker !== 'Brother' || x.widthMm !== mm) continue;
    const t = idOf(x.color), i = idOf(x.ink);
    if (!t || !i || seen.has(`${t}|${i}`)) continue;
    seen.add(`${t}|${i}`); out.push({ tape: t, ink: i, code: cassetteMatch({ mm, tape: t, ink: i })?.code ?? x.code });
  }
  return out;
}

/**
 * Passende Kassette zu einer Zeichenart (z. B. Gebot → Weiß auf Blau) in dieser Bandbreite.
 * Vorgeschlagen wird nur, was in der Materialliste wirklich steht – sonst undefined, es wird keine Kassette erfunden.
 */
export function signCassette(kind: SignKind, mm: number): { tape: TapeInk; ink: TapeInk; code: string } | undefined {
  const have = cassetteCombos(mm);
  for (const w of SIGN_TAPE_WISH[kind]) { const hit = have.find((c) => c.tape === w.tape && c.ink === w.ink); if (hit) return hit; }
  return undefined;
}
