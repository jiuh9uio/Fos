/**
 * Schrauben-Vorauswahl für Etiketten: erst die Art wählen, dann übliche Größen antippen.
 * Durchmesser, Schlüsselweiten und Innensechskant stammen aus data/screwData.ts (METRIC_ROWS, COMMON_WOOD_SCREW_*),
 * Normnummern aus data/normsData.ts. Die Längenreihe für metrische Schrauben ist ein Richtwert (übliche Handelslängen) –
 * nicht jede Kombination ist lieferbar. Vorbohr-Ø wird bewusst nicht vorgegeben (abhängig von Holz und Hersteller).
 */
import { COMMON_WOOD_SCREW_D, COMMON_WOOD_SCREW_L, METRIC_ROWS } from '../data/screwData';
import type { Data } from './model';

export type ScrewKind = 'metrisch' | 'holz' | 'stange' | 'mutter' | 'scheibe';
export interface ScrewPreset { id: string; name: string; /** Spalte „Kopf“ */ head: string; norm?: string; kind: ScrewKind; /** Kopfform zum Antippen, wenn die Art sie nicht festlegt */ heads?: string[]; /** Werkzeug je Durchmesser, nur aus Tabellenwerten */ tool?: (d: number, short?: boolean) => string }
const row = (d: number) => METRIC_ROWS.find((r) => r.d === d);
const sw = (d: number, short = false) => { const r = row(d); return r ? `SW ${de(r.sw)}${r.swDin && !short ? ` (DIN: ${de(r.swDin)})` : ''}` : ''; };
const hex = (d: number, short = false) => { const r = row(d); return r ? `${short ? 'Innen-SW' : 'Innensechskant SW'} ${de(r.hex)}` : ''; };
export const de = (n: number) => String(n).replace('.', ',');

export const SCREW_PRESETS: ScrewPreset[] = [
  { id: 'zylinder', name: 'Zylinderkopfschraube', head: 'Zylinderkopf', norm: 'ISO 4762', kind: 'metrisch', tool: hex },
  { id: 'sechskant', name: 'Sechskantschraube', head: 'Sechskant', norm: 'ISO 4017', kind: 'metrisch', tool: sw },
  { id: 'senkkopf', name: 'Senkkopfschraube', head: 'Senkkopf', norm: 'ISO 10642', kind: 'metrisch' },
  { id: 'spanplatte', name: 'Spanplattenschraube', head: '', kind: 'holz', heads: ['Senkkopf', 'Linsenkopf', 'Tellerkopf'] },
  { id: 'gewindestange', name: 'Gewindestange', head: 'Gewindestange', norm: 'DIN 975', kind: 'stange' },
  { id: 'mutter', name: 'Sechskantmutter', head: 'Mutter', norm: 'ISO 4032', kind: 'mutter', tool: sw },
  { id: 'scheibe', name: 'Unterlegscheibe', head: 'Scheibe', norm: 'ISO 7089', kind: 'scheibe' },
];

/** Erst die Art wählen, dann (wo es mehrere gibt) Kopf und Norm – Holzschrauben und Gewindeschrauben haben andere Größen und Normen */
export interface ScrewGroup { id: string; name: string; sub: string; presets: string[] }
export const SCREW_GROUPS: ScrewGroup[] = [
  { id: 'holz', name: 'Holz- / Spanplattenschraube', sub: 'Ø in mm, z. B. 4 × 40', presets: ['spanplatte'] },
  { id: 'metrisch', name: 'Gewindeschraube (metrisch)', sub: 'M…, z. B. M6 × 20', presets: ['zylinder', 'sechskant', 'senkkopf'] },
  { id: 'stange', name: 'Gewindestange', sub: 'M…, 1 – 3 m', presets: ['gewindestange'] },
  { id: 'mutter', name: 'Mutter', sub: 'Sechskant, M…', presets: ['mutter'] },
  { id: 'scheibe', name: 'Unterlegscheibe', sub: 'für M…', presets: ['scheibe'] },
];
export const groupOf = (presetId: string) => SCREW_GROUPS.find((g) => g.presets.includes(presetId));

/** gängige metrische Durchmesser aus der Maßtabelle (bis M16) */
const METRIC_D = METRIC_ROWS.map((r) => r.d).filter((d) => d <= 16);
/** Richtwert: übliche Handelslängen metrischer Schrauben in mm */
export const METRIC_L = [6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100];
/** Gewindestangen: meist 1 m, 2 m oder 3 m (siehe Schrauben-Nachschlagewerk) */
const ROD_L = [1000, 2000, 3000];

export function sizesOf(p: ScrewPreset): { d: number[]; l: number[] } {
  if (p.kind === 'holz') return { d: COMMON_WOOD_SCREW_D, l: COMMON_WOOD_SCREW_L };
  if (p.kind === 'stange') return { d: METRIC_D, l: ROD_L };
  if (p.kind === 'mutter' || p.kind === 'scheibe') return { d: METRIC_D, l: [] };
  return { d: METRIC_D, l: METRIC_L };
}
export interface Size { d: number; l?: number }
export const sizeText = (p: ScrewPreset, s: Size): string => {
  if (p.kind === 'holz') return s.l ? `${de(s.d)} × ${s.l}` : `${de(s.d)} mm`;
  if (p.kind === 'stange') return s.l ? `M${s.d} · ${s.l / 1000} m` : `M${s.d}`;
  if (p.kind === 'scheibe') return `für M${s.d}`;
  return s.l ? `M${s.d} × ${s.l}` : `M${s.d}`;
};
const title = (p: ScrewPreset) => [p.name, p.heads && p.head ? p.head : '', p.norm ?? ''].filter(Boolean).join(' ');
const sameSize = (a: Size, b: Size) => a.d === b.d && a.l === b.l;

/** Wie viele Größen eine Vorlage aufnimmt: eine, mehrere Längen eines Durchmessers oder eine Tabelle */
export type PickMode = 'eine' | 'laengen' | 'tabelle';
export const SCREW_DESIGNS: Record<string, PickMode> = { schraube: 'eine', 'sortiment-tabelle': 'eine', sortiment: 'laengen', 'schrauben-tabelle': 'tabelle' };
export const TABLE_ROWS = 8;

/** Antippen einer Größe: neue Auswahl je nach Vorlage */
export function toggleSize(mode: PickMode, sel: Size[], s: Size): Size[] {
  if (sel.some((x) => sameSize(x, s))) return sel.filter((x) => !sameSize(x, s));
  if (mode === 'eine') return [s];
  if (mode === 'laengen') return [...sel.filter((x) => x.d === s.d), s].sort((a, b) => (a.l ?? 0) - (b.l ?? 0));
  return sel.length >= TABLE_ROWS ? sel : [...sel, s].sort((a, b) => a.d - b.d || (a.l ?? 0) - (b.l ?? 0));
}

/** Felder der Vorlage aus Art und Größen; nur die Felder, die die Auswahl betrifft */
export function screwFields(design: string, p0: ScrewPreset, sel: Size[], head = ''): Data {
  const p = head ? { ...p0, head } : p0;
  const first = sel[0];
  const tool = first && p.tool ? p.tool(first.d) : '';
  switch (design) {
    case 'schraube': return { text: first ? sizeText(p, first) : p.name, zeile2: first ? title(p) : [p.heads ? p.head : '', p.norm ?? ''].filter(Boolean).join(' '), zeile3: tool };
    case 'sortiment-tabelle': return { art: p.name, groesse: first ? sizeText(p, first) : '', kopf: p.head, bit: first && p.tool ? p.tool(first.d, true) : '' };
    case 'sortiment': {
      const ls = sel.map((x) => x.l).filter((x): x is number => x !== undefined);
      const lens = p.kind === 'stange' ? ls.map((l) => `${l / 1000} m`).join(', ') : ls.length > 4 ? `${ls[0]} – ${ls[ls.length - 1]} mm` : ls.length ? `${ls.join(', ')} mm` : '';
      return { text: first ? `${p.name} ${p.kind === 'holz' ? `${de(first.d)} mm` : `M${first.d}`}` : p.name, zeile2: lens ? `Längen ${lens}` : '' };
    }
    case 'schrauben-tabelle': {
      const out: Data = {};
      for (let r = 0; r < TABLE_ROWS; r++) {
        const s = sel[r];
        out[`z${r + 1}a`] = s ? sizeText(p, s) : ''; out[`z${r + 1}b`] = s ? p.head : ''; out[`z${r + 1}c`] = s && p.tool ? p.tool(s.d, true) : '';
      }
      return out;
    }
  }
  return {};
}
