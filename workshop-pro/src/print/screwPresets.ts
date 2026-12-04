/**
 * Schrauben-Vorauswahl für Etiketten: Hauptart → Unterart (Norm) → Kopf → Antrieb → übliche Größen.
 * Daten: data/screwCatalog.ts (Größenreihen sind Richtwerte, Normnummern ungeprüft gegen aktuelle Ausgabe).
 * Schlüsselweiten automatisch nur aus der Maßtabelle data/screwData.ts (ISO 4762, ISO 4014/4017, ISO 4032);
 * sonst wird Bit bzw. Schlüsselweite von Hand gewählt. Vorbohr-Ø wird nie vorgegeben.
 */
import { CATALOG_TYPES, DRIVES, FAMILIES, type CatalogType, type DriveId, type Family, type SizeUnit } from '../data/screwCatalog';
import { METRIC_ROWS } from '../data/screwData';
import type { Data } from './model';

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
  const { d = [], l = [], t } = p.sizes;
  const one = (base: Size) => (l.length ? l.map((x) => ({ ...base, l: x })) : [base]);
  if (t) return t.map((name, i) => ({ label: name, sizes: one({ d: i, t: name }) }));
  return d.map((x) => ({ label: p.kind === 'holz' || p.kind === 'schulter' ? `Ø ${de(x)}` : p.kind === 'blech' ? `ST ${de(x)}` : `M${de(x)}`, sizes: one({ d: x }) }));
}
/** Größenreihen (für Tests und Übersicht) */
export function sizesOf(p: ScrewPreset): { d: number[]; l: number[] } { return { d: p.sizes.d ?? [], l: p.sizes.l ?? [] }; }

export const sizeText = (p: ScrewPreset, s: Size): string => {
  const L = s.l !== undefined ? ` × ${de(s.l)}` : '';
  if (s.t) return `${s.t}${L}`;
  switch (p.kind) {
    case 'holz': return s.l ? `${de(s.d)} × ${de(s.l)}` : `${de(s.d)} mm`;
    case 'schulter': return `Ø ${de(s.d)}${L}`;
    case 'blech': return `ST ${de(s.d)}${L}`;
    case 'stange': return s.l ? `M${de(s.d)} · ${s.l / 1000} m` : `M${de(s.d)}`;
    case 'scheibe': return `für M${de(s.d)}`;
    case 'mutter': return `M${de(s.d)}`;
    default: return `M${de(s.d)}${L}`;
  }
};
/** Durchmesser allein (für Sortimentskästen) */
const diaText = (p: ScrewPreset, s: Size) => (s.t ? s.t : p.kind === 'holz' || p.kind === 'schulter' ? `${de(s.d)} mm` : p.kind === 'blech' ? `ST ${de(s.d)}` : `M${de(s.d)}`);
const title = (p: ScrewPreset) => [p.name, p.heads && p.head ? p.head : '', p.norm ?? ''].filter(Boolean).join(' ');
const sameSize = (a: Size, b: Size) => a.d === b.d && a.l === b.l && a.t === b.t;

/** Wie viele Größen eine Vorlage aufnimmt: eine, mehrere Längen eines Durchmessers oder eine Tabelle */
export type PickMode = 'eine' | 'laengen' | 'tabelle';
export const SCREW_DESIGNS: Record<string, PickMode> = { schraube: 'eine', 'sortiment-tabelle': 'eine', sortiment: 'laengen', 'schrauben-tabelle': 'tabelle' };
export const TABLE_ROWS = 8;

/** Antippen einer Größe: neue Auswahl je nach Vorlage */
export function toggleSize(mode: PickMode, sel: Size[], s: Size): Size[] {
  if (sel.some((x) => sameSize(x, s))) return sel.filter((x) => !sameSize(x, s));
  if (mode === 'eine') return [s];
  if (mode === 'laengen') return [...sel.filter((x) => x.d === s.d && x.t === s.t), s].sort((a, b) => (a.l ?? 0) - (b.l ?? 0));
  return sel.length >= TABLE_ROWS ? sel : [...sel, s].sort((a, b) => a.d - b.d || (a.l ?? 0) - (b.l ?? 0));
}

/** Gewählter Antrieb; ohne Größe nimmt die Maßtabelle (nur wo vorhanden) die Schlüsselweite */
export interface DrivePick { id: DriveId; n?: number }
export function toolText(p: ScrewPreset, s: Size | undefined, drive?: DrivePick, short = false): string {
  if (drive && drive.n !== undefined) return DRIVES[drive.id].text(drive.n);
  if (p.tool && s && !s.t && (!drive || drive.id === p.drives[0])) return p.tool(s.d, short);
  if (drive && !DRIVES[drive.id].sizes.length) return DRIVES[drive.id].text();
  return '';
}
/** Ob nach dem Antrieb noch eine Bit- bzw. Schlüsselgröße zu wählen ist (nicht, wenn die Maßtabelle sie liefert) */
export const needsDriveSize = (p: ScrewPreset, d: DriveId) => DRIVES[d].sizes.length > 0 && !(p.tool && d === p.drives[0]);

/** Felder der Vorlage aus Art und Größen; nur die Felder, die die Auswahl betrifft */
export function screwFields(design: string, p0: ScrewPreset, sel: Size[], head = '', drive?: DrivePick): Data {
  const p = head ? { ...p0, head } : p0;
  const first = sel[0];
  switch (design) {
    case 'schraube': return { text: first ? sizeText(p, first) : p.name, zeile2: first ? title(p) : [p.heads ? p.head : '', p.norm ?? ''].filter(Boolean).join(' '), zeile3: toolText(p, first, drive) };
    case 'sortiment-tabelle': return { art: p.name, groesse: first ? sizeText(p, first) : '', kopf: p.head, bit: toolText(p, first, drive, true) };
    case 'sortiment': {
      const ls = sel.map((x) => x.l).filter((x): x is number => x !== undefined);
      const lens = p.kind === 'stange' ? ls.map((l) => `${l / 1000} m`).join(', ') : ls.length > 4 ? `${de(ls[0])} – ${de(ls[ls.length - 1])} mm` : ls.length ? `${ls.map(de).join(', ')} mm` : '';
      return { text: first ? `${p.name} ${diaText(p, first)}` : p.name, zeile2: lens ? `Längen ${lens}` : '' };
    }
    case 'schrauben-tabelle': {
      const out: Data = {};
      for (let r = 0; r < TABLE_ROWS; r++) {
        const s = sel[r];
        out[`z${r + 1}a`] = s ? sizeText(p, s) : ''; out[`z${r + 1}b`] = s ? p.head : ''; out[`z${r + 1}c`] = s ? toolText(p, s, drive, true) : '';
      }
      return out;
    }
  }
  return {};
}
