/**
 * Elektro-Kleinteile für Etiketten (Aderendhülsen, Kabelschuhe, Klemmen).
 * Alle Farben und Bereiche stammen aus `calc/connectors.ts` (dort mit Quellen und Vorbehalt „Packung/Datenblatt hat Vorrang“).
 * Die Kürzel (z. B. „AEH 1,5“) sind nur Beschriftungs-Vorschläge – sie lassen sich im Etikett ändern; es sind keine Normbezeichnungen.
 */
import { CRIMP_COLORS, CRIMP_KIND, CROSS_SECTIONS, FERRULE_DIN, WAGO_2273, type CrimpKind } from '../calc/connectors';

export type ElektroArt = 'aeh' | 'zaeh' | CrimpKind | 'wago221' | 'wago2273' | 'eigen';
export interface ElektroChoice { id: string; label: string; kurz: string; lang: string; detail: string; /** Bildfarbe (Hex) für den Auswahlknopf – nur wo die Farbe belegt ist */ swatch?: string }
export interface ElektroExtra { label: string; options: { id: string; label: string; kurz: string; lang: string }[] }
export interface ElektroKind { id: ElektroArt; name: string; hint: string; abbr: string; choices: ElektroChoice[]; extra?: ElektroExtra }

const f = (n: number) => String(n).replace('.', ',');
const crimp = (id: CrimpKind, abbr: string, extra?: ElektroExtra): ElektroKind => ({
  id, name: CRIMP_KIND[id], abbr, hint: 'Farbe zeigt den ungefähren Leiterbereich – Hersteller weichen ab, die Packung entscheidet.', extra,
  choices: CRIMP_COLORS.map((c) => ({ id: c.color.name, label: `${c.color.name} (ca. ${f(c.min)}–${f(c.max)} mm²)`, kurz: `${abbr} ${c.color.name}`, lang: `${CRIMP_KIND[id]} ${c.color.name}`, detail: `für ca. ${f(c.min)}–${f(c.max)} mm²`, swatch: c.color.hex })),
});
const studs: ElektroExtra = { label: 'Loch bzw. Schraube (wenn bekannt)', options: ['M3', 'M4', 'M5', 'M6', 'M8', 'M10'].map((m) => ({ id: m, label: m, kurz: m, lang: m })) };
const blade: ElektroExtra = { label: 'Steckbreite (wenn bekannt)', options: ['2,8', '4,8', '6,3', '9,5'].map((w) => ({ id: w, label: `${w} mm`, kurz: w, lang: `${w} mm breit` })) };

export const ELEKTRO_KINDS: ElektroKind[] = [
  {
    id: 'aeh', name: 'Aderendhülse', abbr: 'AEH', hint: 'Farbe nach deutscher Farbreihe (DIN 46228-4) – es gibt andere Reihen, der aufgedruckte Querschnitt zählt.',
    choices: FERRULE_DIN.map((x) => ({ id: f(x.mm2), label: `${f(x.mm2)} mm² (${x.color.name})`, kurz: `AEH ${f(x.mm2)}`, lang: `Aderendhülse ${f(x.mm2)} mm²`, detail: x.color.name, swatch: x.color.hex })),
  },
  {
    id: 'zaeh', name: 'Zwillings-Aderendhülse', abbr: 'ZAEH', hint: 'Zwei Leiter in einer Hülse. Die Farbe ist je Hersteller verschieden.',
    choices: CROSS_SECTIONS.filter((q) => q <= 6).map((q) => ({ id: f(q), label: `2 × ${f(q)} mm²`, kurz: `ZAEH 2×${f(q)}`, lang: `Zwillings-Aderendhülse 2 × ${f(q)} mm²`, detail: 'Farbe laut Packung' })),
  },
  crimp('ring', 'RKS', studs), crimp('gabel', 'GKS', studs), crimp('flach', 'FSH', blade), crimp('stoss', 'SV'), crimp('stift', 'STK'),
  {
    id: 'wago221', name: 'WAGO 221 (Hebelklemme)', abbr: 'W221', hint: 'Artikelnummern nach WAGO-Datenblatt (221-41x bis 4 mm², 221-61x bis 6 mm²).',
    choices: [['4 mm²', '221-41'], ['6 mm²', '221-61']].flatMap(([s, p]) => [2, 3, 5].map((n) => ({ id: `${p}${n}`, label: `${n}-Leiter · ${s} (${p}${n})`, kurz: `W${p.replace('-', '')}${n}`, lang: `WAGO ${p}${n}`, detail: `${n}-Leiter, bis ${s}`, swatch: '#f07c00' }))),
  },
  {
    id: 'wago2273', name: 'WAGO 2273 (Steckklemme)', abbr: 'W2273', hint: 'Nur für eindrähtige Leiter 0,5–2,5 mm². Deckelfarbe nach WAGO-Datenblatt.',
    choices: WAGO_2273.map((x) => ({ id: x.art, label: `${x.n}-Leiter (${x.art}, Deckel ${x.color.name})`, kurz: `W${x.art.replace('-', '')}`, lang: `WAGO ${x.art}`, detail: `${x.n}-Leiter, Deckel ${x.color.name}`, swatch: x.color.hex })),
  },
];

export interface ElektroPick { art: ElektroArt; choice?: string; extra?: string; own?: { kurz: string; lang: string }; note?: string }
export interface ElektroTexts { kurz: string; lang: string; detail: string }

/** Texte für das Etikett: Kürzel, lange Bezeichnung, Einzelheiten (Farbe/Bereich). Nichts Unbekanntes wird ergänzt. */
export function elektroTexts(p: ElektroPick): ElektroTexts {
  const note = (p.note ?? '').trim();
  if (p.art === 'eigen') return { kurz: (p.own?.kurz ?? '').trim(), lang: (p.own?.lang ?? '').trim(), detail: note };
  const kind = ELEKTRO_KINDS.find((k) => k.id === p.art);
  const c = kind?.choices.find((x) => x.id === p.choice);
  if (!kind || !c) return { kurz: '', lang: '', detail: '' };
  const x = kind.extra?.options.find((o) => o.id === p.extra);
  return {
    kurz: [c.kurz, x?.kurz].filter(Boolean).join(' '),
    lang: [c.lang, x?.lang].filter(Boolean).join(' · '),
    detail: [c.detail, note].filter(Boolean).join(' · '),
  };
}

/** Welche Felder die drei Etikett-Arten bekommen. */
export type ElektroMode = 'kurz' | 'lang' | 'beides';
export function elektroFields(t: ElektroTexts, mode: ElektroMode): Record<string, string> {
  if (mode === 'kurz') return { text: t.kurz };
  if (mode === 'lang') return { text: t.lang, zeile2: t.detail };
  return { text: t.kurz, zeile2: t.lang, zeile3: t.detail };
}
