/**
 * Schrauben-Vorauswahl für Etiketten: Hauptart → Unterart (Norm) → Kopf → Antrieb → übliche Größen.
 * Daten: data/screwCatalog.ts (Größenreihen sind Richtwerte, Normnummern ungeprüft gegen aktuelle Ausgabe).
 * Schlüsselweiten automatisch nur aus der Maßtabelle data/screwData.ts (ISO 4762, ISO 4014/4017, ISO 4032);
 * sonst wird Bit bzw. Schlüsselweite von Hand gewählt. Vorbohr-Ø wird nie vorgegeben.
 */
import { CATALOG_TYPES, DRIVES, FAMILIES, type CatalogType, type DriveId, type Family, type SizeUnit } from '../data/screwCatalog';
import { PLUG_SCREW } from '../data/anchorData';
import { COARSE_THREADS } from '../data/threadData';
import { METRIC_ROWS } from '../data/screwData';
import type { Data } from './model';
import { sketchById } from './screwSketch';

export type ScrewKind = SizeUnit;
export interface ScrewPreset extends CatalogType { kind: SizeUnit; /** Schlüssel/Innensechskant aus der Maßtabelle */ tool?: (d: number, short?: boolean) => string }
const row = (d: number) => METRIC_ROWS.find((r) => r.d === d);
export const de = (n: number) => String(n).replace('.', ',');
const sw = (d: number, short = false) => { const r = row(d); return r ? `SW ${de(r.sw)}${r.swDin && !short ? ` (DIN: ${de(r.swDin)})` : ''}` : ''; };
const hex = (d: number, short = false) => { const r = row(d); return r ? `${short ? 'Innen-SW' : 'Innensechskant SW'} ${de(r.hex)}` : ''; };
const TOOLS: Record<string, (d: number, short?: boolean) => string> = { zylinder: hex, sechskant: sw, 'sechskant-schaft': sw, mutter: sw };

export const SCREW_PRESETS: ScrewPreset[] = CATALOG_TYPES.map((t) => ({ ...t, kind: t.unit, ...(TOOLS[t.id] ? { tool: TOOLS[t.id] } : {}) }));
export const presetOf = (id: string) => SCREW_PRESETS.find((p) => p.id === id);
export { FAMILIES as SCREW_GROUPS };
export const groupOf = (presetId: string): Family | undefined => FAMILIES.find((g) => g.types.includes(presetId));

export interface Size { d: number; l?: number; /** benanntes Gewinde, z. B. „M14 × 1,5“ */ t?: string }
/** Zeilen der Größentabelle: je Durchmesser bzw. Gewinde die wählbaren Größen */
export function rowsOf(p: ScrewPreset): { label: string; sizes: Size[] }[] {
  const { d = [], l = [], t, pairs } = p.sizes;
  const one = (base: Size) => (l.length ? l.map((x) => ({ ...base, l: x })) : [base]);
  if (t) return t.map((name, i) => ({ label: name, sizes: one({ d: i, t: name }) }));
  if (pairs) return [...new Set(pairs.map(([x]) => x))].map((x) => ({ label: `Ø ${de(x)}`, sizes: pairs.filter(([y]) => y === x).map(([, y]) => ({ d: x, l: y })) }));
  return d.map((x) => ({ label: p.kind === 'holz' || p.kind === 'schulter' || p.kind === 'duebel' ? `Ø ${de(x)}` : p.kind === 'blech' ? `ST ${de(x)}` : `M${de(x)}`, sizes: one({ d: x }) }));
}
/** Größenreihen (für Tests und Übersicht) */
export function sizesOf(p: ScrewPreset): { d: number[]; l: number[] } { return { d: p.sizes.d ?? [], l: p.sizes.l ?? [] }; }

export const sizeText = (p: ScrewPreset, s: Size): string => {
  const L = s.l !== undefined ? ` × ${de(s.l)}` : '';
  if (s.t) return `${s.t}${L}`;
  switch (p.kind) {
    case 'holz': case 'duebel': return s.l ? `${de(s.d)} × ${de(s.l)}` : `${de(s.d)} mm`;
    case 'schulter': return `Ø ${de(s.d)}${L}`;
    case 'blech': return `ST ${de(s.d)}${L}`;
    case 'stange': return s.l ? `M${de(s.d)} · ${s.l / 1000} m` : `M${de(s.d)}`;
    case 'scheibe': return `für M${de(s.d)}`;
    case 'mutter': return `M${de(s.d)}`;
    default: return `M${de(s.d)}${L}`;
  }
};
/** Durchmesser allein (für Sortimentskästen) */
const diaText = (p: ScrewPreset, s: Size) => (s.t ? s.t : p.kind === 'holz' || p.kind === 'schulter' || p.kind === 'duebel' ? `${de(s.d)} mm` : p.kind === 'blech' ? `ST ${de(s.d)}` : `M${de(s.d)}`);
const title = (p: ScrewPreset) => [p.name, p.heads && p.head ? p.head : '', p.norm ?? ''].filter(Boolean).join(' ');
const sameSize = (a: Size, b: Size) => a.d === b.d && a.l === b.l && a.t === b.t;

/** Wie viele Größen eine Vorlage aufnimmt: eine, mehrere Längen eines Durchmessers oder eine Tabelle */
export type PickMode = 'eine' | 'laengen' | 'tabelle';
export const SCREW_DESIGNS: Record<string, PickMode> = { schraube: 'eine', magazin: 'eine', 'schraube-qr': 'eine', duebel: 'eine', 'sortiment-tabelle': 'eine', sortiment: 'laengen', 'schrauben-tabelle': 'tabelle' };
/** Vorlagen, die mit Dübeln statt Schrauben beginnen */
export const ANCHOR_DESIGNS = new Set(['duebel']);
export const TABLE_ROWS = 8;

/** Antippen einer Größe: neue Auswahl je nach Vorlage */
/** Höchstzahl an Etiketten in einem Sammeldruck */
export const BATCH_MAX = 60;
export function toggleSize(mode: PickMode, sel: Size[], s: Size, multi = false): Size[] {
  if (sel.some((x) => sameSize(x, s))) return sel.filter((x) => !sameSize(x, s));
  if (mode === 'eine' && multi) return sel.length >= BATCH_MAX ? sel : [...sel, s].sort((a, b) => a.d - b.d || (a.l ?? 0) - (b.l ?? 0));
  if (mode === 'eine') return [s];
  if (mode === 'laengen') return [...sel.filter((x) => x.d === s.d && x.t === s.t), s].sort((a, b) => (a.l ?? 0) - (b.l ?? 0));
  return sel.length >= TABLE_ROWS ? sel : [...sel, s].sort((a, b) => a.d - b.d || (a.l ?? 0) - (b.l ?? 0));
}

/** Gewählter Antrieb; ohne Größe nimmt die Maßtabelle (nur wo vorhanden) die Schlüsselweite. `also`: zweiter Antrieb am selben Kopf (Sechskant mit Torx). */
export interface DrivePick { id: DriveId; n?: number; also?: { id: DriveId; n?: number } }
/** Welcher zweite Antrieb zu `d` wählbar ist: nur Außensechskant + Torx, und nur wenn die Schraubenart beide führt (z. B. Betonschraube) */
export const comboDrive = (p: ScrewPreset, d: DriveId): DriveId | undefined => (d === 'SW' && p.drives.includes('TX') ? 'TX' : d === 'TX' && p.drives.includes('SW') ? 'SW' : undefined);
function oneTool(p: ScrewPreset, s: Size | undefined, drive?: { id: DriveId; n?: number }, short = false): string {
  if (drive && drive.n !== undefined) return DRIVES[drive.id].text(drive.n);
  if (p.tool && s && !s.t && (!drive || drive.id === p.drives[0])) return p.tool(s.d, short);
  if (drive && !DRIVES[drive.id].sizes.length) return DRIVES[drive.id].text();
  return '';
}
export function toolText(p: ScrewPreset, s: Size | undefined, drive?: DrivePick, short = false): string {
  const first = oneTool(p, s, drive, short);
  if (!drive?.also) return first;
  return [first || DRIVES[drive.id].text(), oneTool(p, s, drive.also, short) || DRIVES[drive.also.id].text()].join(' + ');
}
/**
 * Gemessene Länge auf die nächste übliche Länge der Reihe runden (Messfehler ausgleichen): 65,5 → 70 bei Reihe … 60, 70, 80 …
 * Genau in der Mitte wird aufgerundet. Leere Reihe oder keine Zahl → undefined.
 */
export function snapLength(lengths: number[], mm: number | undefined): number | undefined {
  if (mm === undefined || !Number.isFinite(mm) || mm <= 0 || !lengths.length) return undefined;
  return [...lengths].sort((a, b) => a - b).reduce((best, l) => (Math.abs(l - mm) < Math.abs(best - mm) || (Math.abs(l - mm) === Math.abs(best - mm) && l > best) ? l : best));
}
/** Ob nach dem Antrieb noch eine Bit- bzw. Schlüsselgröße zu wählen ist (nicht, wenn die Maßtabelle sie liefert) */
export const needsDriveSize = (p: ScrewPreset, d: DriveId) => DRIVES[d].sizes.length > 0 && !(p.tool && d === p.drives[0]);

const round05 = (x: number) => Math.round(x * 2) / 2;
const range = (a: number, b: number) => (a === b ? de(a) : `${de(a)}–${de(b)}`);
/**
 * Vorbohren in einfachen Worten. Quellen: Holz = Werkstattregel (Kernloch ca. 60–70 % des Gewinde-Ø in Hartholz) – Richtwert;
 * metrisch = Durchgangsloch ISO 273 „mittel“ und Kernlochbohrer DIN 336 aus den Maßtabellen; Kunststoffdübel: Bohr-Ø = Dübel-Ø,
 * passende Schrauben aus der Dübel-Tabelle (Packung maßgeblich). Sonst Verweis auf Hersteller, Zulassung oder Packung.
 */
export function drillText(p: ScrewPreset, s: Size | undefined, short = false): string {
  const d = s && !s.t ? s.d : undefined;
  switch (p.drill) {
    case 'holz': return d ? (short ? `Ø ${range(round05(d * 0.6), round05(d * 0.7))}` : `Hartholz Ø ${range(round05(d * 0.6), round05(d * 0.7))} mm, Weichholz meist ohne (Richtwert)`) : (short ? '' : 'Hartholz vorbohren (ca. 60–70 % des Ø), Weichholz meist ohne – Richtwert');
    case 'metrisch': {
      const c = METRIC_ROWS.find((r) => r.d === d)?.clearance, k = COARSE_THREADS.find((r) => r.d === d)?.drill;
      if (!d || (!c && !k)) return '';
      return short ? (k ? `Kern Ø ${de(k)}` : `Ø ${de(c!)}`) : [c ? `Durchgangsloch Ø ${de(c)}` : '', k ? `Gewinde-Kernloch Ø ${de(k)}` : ''].filter(Boolean).join(', ');
    }
    case 'kunststoff': {
      if (!d) return short ? '' : 'Bohrer-Ø = Dübel-Ø';
      const sc = PLUG_SCREW.find((x) => x.plug === d);
      return short ? `Ø ${de(d)}` : `Bohrer Ø ${de(d)}${s?.l ? `, ca. ${s.l + 10} mm tief (Richtwert)` : ''}${sc ? `, Schraube Ø ${range(sc.screwMin, sc.screwMax)}` : ''}`;
    }
    case 'duebel': {
      const plugs = d ? PLUG_SCREW.filter((x) => d >= x.screwMin && d <= x.screwMax).map((x) => x.plug) : [];
      return plugs.length ? (short ? `Dübel ${plugs.join('/')}` : `passt in Dübel Ø ${plugs.join(' oder ')} (Packung maßgeblich)`) : '';
    }
    case 'bolzen': return d ? (short ? `Ø ${de(d)}` : `Bohrer Ø ${de(d)}, Bohrtiefe laut Zulassung`) : '';
    case 'selbst': return short ? 'ohne' : 'ohne Vorbohren (bohrt bzw. schneidet selbst)';
    case 'anker': return short ? '' : 'Bohr-Ø und -tiefe laut Zulassung';
    case 'packung': return short ? '' : 'Bohr-Ø laut Packung';
    case 'hersteller': return short ? '' : 'Vorbohren laut Hersteller';
    // Holzdübel: Bohrer = Dübel-Ø, in jedes Teil etwa halbe Dübellänge plus Luft für Leim (Werkstattregel, Richtwert)
    case 'holzduebel': return d ? (short ? `Ø ${de(d)}` : `Bohrer Ø ${de(d)}${s?.l ? `, in jedes Teil ca. ${de(s.l / 2 + 1)} mm tief (Richtwert)` : ''}`) : (short ? '' : 'Bohrer-Ø = Dübel-Ø');
    case 'flachduebel': return s?.t ? (short ? `Fräse ${s.t}` : `Nut mit der Flachdübelfräse fräsen, eingestellt auf ${s.t}`) : (short ? '' : 'Nut mit der Flachdübelfräse, eingestellt auf die Dübelgröße');
    case 'verbinder': return short ? '' : 'Befestigungsmittel (Kammnägel bzw. Verbinderschrauben) und deren Anzahl laut Hersteller';
  }
  return '';
}

/** Alle Angaben in einer Zeile für den QR-Code (Klartext – jede Handy-Kamera zeigt ihn an) */
export function screwInfo(p: ScrewPreset, sel: Size[], head = '', drive?: DrivePick): string {
  const first = sel[0], h = head || (p.heads ? '' : p.head);
  return [
    `${p.name}${h && !p.name.includes(h) ? ` ${h}` : ''}`,
    sel.length ? sel.map((s) => sizeText(p, s)).join(', ') : '',
    toolText(p, first, drive) ? `Antrieb ${toolText(p, first, drive)}` : '',
    p.norm ? `${p.norm}${p.alt ? ` (früher ${p.alt.split(' · ')[0]})` : ''}` : '',
    drillText(p, first) ? `Vorbohren: ${drillText(p, first)}` : '',
  ].filter(Boolean).join(' · ');
}

/** Was auf dem Etikett stehen kann (die Größe bzw. der Inhalt steht immer drauf) */
export type ScrewPart = 'art' | 'antrieb' | 'vorbohren' | 'laengen';
export const SCREW_PARTS: { id: ScrewPart; label: string; hint: string }[] = [
  { id: 'antrieb', label: 'Antrieb (Bit)', hint: 'z. B. TX20 – welches Werkzeug passt' },
  { id: 'art', label: 'Art und Kopf', hint: 'z. B. Spanplattenschraube Senkkopf' },
  { id: 'laengen', label: 'Längen', hint: 'welche Längen im Fach liegen' },
  { id: 'vorbohren', label: 'Vorbohren', hint: 'Bohrer-Durchmesser, wo hinterlegt' },
];
/** Je Vorlage: welche Angaben wählbar sind und welche zu Anfang angetippt sind. Tabellen haben feste Spalten und stehen hier nicht. */
export const DESIGN_PARTS: Record<string, { parts: ScrewPart[]; on: ScrewPart[]; labels?: Partial<Record<ScrewPart, string>> }> = {
  schraube: { parts: ['antrieb', 'art', 'vorbohren'], on: ['art', 'antrieb'] },
  magazin: { parts: ['antrieb', 'art', 'vorbohren'], on: ['art', 'antrieb'] },
  'schraube-qr': { parts: ['antrieb', 'art', 'vorbohren'], on: ['art', 'antrieb'] },
  duebel: { parts: ['art', 'vorbohren'], on: ['art', 'vorbohren'], labels: { art: 'Art', vorbohren: 'Bohrer und Schraube' } },
  sortiment: { parts: ['laengen', 'antrieb', 'vorbohren'], on: ['laengen'] },
};
export const SCREW_PARTS_DEFAULT: ScrewPart[] = DESIGN_PARTS.schraube.on;
/** Designs, bei denen wählbar ist, was draufsteht */
export const PART_DESIGNS = new Set(Object.keys(DESIGN_PARTS));
export interface ScrewLayout { show: ScrewPart[]; /** Textzeilen, die das Format hergibt (1–3) */ lines: number }
/**
 * Verteilt Größe und gewählte Angaben auf die vorhandenen Zeilen. Reicht der Platz nicht, rückt der Antrieb neben die Größe
 * („4 × 40 · TX20") und der Rest teilt sich die letzte Zeile – es fällt nichts stillschweigend weg.
 */
export function packScrewLines(size: string, parts: { id: ScrewPart; text: string; short: string }[], lines: number): string[] {
  const n = Math.max(1, Math.min(3, Math.round(lines) || 3));
  const have = parts.filter((x) => x.text);
  if (1 + have.length <= n) return [size, ...have.map((x) => x.text)];
  const tool = have.find((x) => x.id === 'antrieb'), rest = have.filter((x) => x.id !== 'antrieb').map((x) => x.short || x.text);
  const first = [size, tool ? tool.short || tool.text : ''].filter(Boolean).join(' · ');
  if (n === 1) return [[first, ...rest].join(' · ')];
  const out = [first, ...rest.slice(0, n - 2)];
  const tail = rest.slice(n - 2);
  if (tail.length) out.push(tail.join(' · '));
  return out;
}

/** Felder der Vorlage aus Art und Größen; nur die Felder, die die Auswahl betrifft */
export function screwFields(design: string, p0: ScrewPreset, sel: Size[], head = '', drive?: DrivePick, layout?: ScrewLayout): Data {
  const p = head ? { ...p0, head } : p0;
  const first = sel[0];
  switch (design) {
    case 'magazin': case 'schraube': {
      const size = first ? sizeText(p, first) : p.name, art = first ? title(p) : [p.heads ? p.head : '', p.norm ?? ''].filter(Boolean).join(' ');
      if (!layout) return { text: size, zeile2: art, zeile3: toolText(p, first, drive) };
      const all = { art: { text: art, short: art }, antrieb: { text: toolText(p, first, drive), short: toolText(p, first, drive, true) }, vorbohren: { text: drillText(p, first), short: drillText(p, first, true) } };
      const l = packScrewLines(size, (['art', 'antrieb', 'vorbohren'] as const).filter((id) => layout.show.includes(id)).map((id) => ({ id, ...all[id] })), layout.lines);
      return { text: l[0] ?? '', zeile2: l[1] ?? '', zeile3: l[2] ?? '' };
    }
    case 'schraube-qr': {
      const size = first ? sizeText(p, first) : p.name, info = screwInfo(p, sel, head, drive);
      // Übliche Wahl (Art und Antrieb, drei Zeilen): wie bisher „Art" und darunter „Kopf · Antrieb"
      if (!layout || (layout.lines >= 3 && layout.show.includes('art') && layout.show.includes('antrieb') && !layout.show.includes('vorbohren'))) return { text: size, zeile2: first ? p.name : '', zeile3: [head, toolText(p, first, drive)].filter(Boolean).join(' · '), info };
      const art = first ? [p.name, head].filter(Boolean).join(' ') : head;
      const all = { art: { text: art, short: art }, antrieb: { text: toolText(p, first, drive), short: toolText(p, first, drive, true) }, vorbohren: { text: drillText(p, first), short: drillText(p, first, true) } };
      const l = packScrewLines(size, (['art', 'antrieb', 'vorbohren'] as const).filter((id) => layout.show.includes(id)).map((id) => ({ id, ...all[id] })), layout.lines);
      return { text: l[0] ?? '', zeile2: l[1] ?? '', zeile3: l[2] ?? '', info };
    }
    case 'duebel': {
      const sc = p.drill === 'kunststoff' && first ? PLUG_SCREW.find((x) => x.plug === first.d) : undefined;
      const bohr = p.drill === 'kunststoff' && first && !first.t ? `Bohrer Ø ${de(first.d)}` : '';
      const size = first ? sizeText(p, first) : p.name, art = first ? p.head : '', use = [bohr, sc ? `Schraube ${range(sc.screwMin, sc.screwMax)}` : ''].filter(Boolean).join(' · ');
      if (!layout) return { text: size, zeile2: art, zeile3: use };
      const all = { art: { text: art, short: art }, vorbohren: { text: use, short: use } };
      const l = packScrewLines(size, (['art', 'vorbohren'] as const).filter((id) => layout.show.includes(id)).map((id) => ({ id, ...all[id] })), layout.lines);
      return { text: l[0] ?? '', zeile2: l[1] ?? '', zeile3: l[2] ?? '' };
    }
    case 'sortiment-tabelle': return { art: p.name, groesse: first ? sizeText(p, first) : '', kopf: p.head, bit: toolText(p, first, drive, true), vorbohren: drillText(p, first, true) };
    case 'sortiment': {
      const ls = sel.map((x) => x.l).filter((x): x is number => x !== undefined);
      const lens = p.kind === 'stange' ? ls.map((l) => `${l / 1000} m`).join(', ') : ls.length > 4 ? `${de(ls[0])} – ${de(ls[ls.length - 1])} mm` : ls.length ? `${ls.map(de).join(', ')} mm` : '';
      const size = first ? `${p.name} ${diaText(p, first)}` : p.name;
      if (!layout) return { text: size, zeile2: lens ? `Längen ${lens}` : '' };
      const all = { laengen: { text: lens ? `Längen ${lens}` : '', short: lens }, antrieb: { text: toolText(p, first, drive), short: toolText(p, first, drive, true) }, vorbohren: { text: drillText(p, first), short: drillText(p, first, true) } };
      const l = packScrewLines(size, (['laengen', 'antrieb', 'vorbohren'] as const).filter((id) => layout.show.includes(id)).map((id) => ({ id, ...all[id] })), layout.lines);
      // Die dritte Zeile gehört sonst dem Ort (selbst eingetippt) – nur füllen, wenn eine Angabe dafür gewählt ist
      return l[2] !== undefined ? { text: l[0], zeile2: l[1] ?? '', zeile3: l[2] } : { text: l[0] ?? '', zeile2: l[1] ?? '' };
    }
    case 'schrauben-tabelle': {
      const out: Data = {};
      for (let r = 0; r < TABLE_ROWS; r++) {
        const s = sel[r];
        out[`z${r + 1}a`] = s ? sizeText(p, s) : ''; out[`z${r + 1}b`] = s ? p.head : ''; out[`z${r + 1}c`] = s ? toolText(p, s, drive, true) : ''; out[`z${r + 1}d`] = s ? drillText(p, s, true) : '';
      }
      return out;
    }
  }
  return {};
}

/**
 * Wie die Länge gemessen wird (übliche Regel der Schraubennormen, Bild in der Auswahl):
 * Senk- und Trompetenkopf: ganze Länge mit Kopf · Linsensenkkopf: bis zur Kante der Senkung, die Wölbung zählt nicht ·
 * alle anderen Köpfe: ab Unterseite des Kopfes bis zur Spitze · ohne Kopf (Gewindestange, Stift, Dübel): ganze Länge.
 * Sonderformen: Angabe des Herstellers geht vor.
 */
export type LengthRule = 'gesamt' | 'senkkante' | 'unterKopf' | 'ohneKopf';
export function lengthRule(p: ScrewPreset, head = ''): { rule: LengthRule; text: string } | null {
  if (!p.sizes.l?.length && !p.sizes.pairs?.length) return null;
  if (['mutter', 'scheibe'].includes(p.kind)) return null;
  const sk = sketchById(p.id, head);
  const h = sk?.part ? 'keiner' : sk?.head ?? 'keiner';
  if (h === 'senk' || h === 'trompete') return { rule: 'gesamt', text: 'Senkkopf: die ganze Länge messen – vom Kopf oben bis zur Spitze.' };
  if (h === 'linsensenk') return { rule: 'senkkante', text: 'Linsensenkkopf: von der Kante des Senkkopfs bis zur Spitze – die Wölbung oben zählt nicht mit.' };
  if (h === 'keiner') return { rule: 'ohneKopf', text: 'Ohne Kopf: die ganze Länge von Ende zu Ende messen.' };
  return { rule: 'unterKopf', text: 'Kopf zählt nicht mit: von der Unterseite des Kopfes bis zur Spitze messen.' };
}
