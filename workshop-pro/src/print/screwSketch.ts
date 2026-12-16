/**
 * Welche Schemaskizze zu einer Schrauben-, Dübel-, Mutter- oder Scheibenart gehört.
 * Reine Zuordnung (Kopfform, Schaft, Spitze) – gezeichnet wird in ui/ScrewSketch.tsx.
 * Die Skizzen sind schematisch und nicht maßstäblich; sie zeigen die Bauform, keine Maße.
 */
import { CATALOG_TYPES, type CatalogType, type DriveId } from '../data/screwCatalog';

export type HeadShape =
  | 'senk' | 'linsensenk' | 'linsen' | 'halbrund' | 'teller' | 'zylinder' | 'zylinder-niedrig' | 'sechskant' | 'sechskant-bund'
  | 'flansch' | 'trompete' | 'flach' | 'flachrund' | 'sechskant-dicht' | 'linsen-dicht' | 'ring' | 'haken' | 'fluegel' | 'raendel'
  | 'raendel-flach' | 'hammer' | 'tkopf' | 'abreiss' | 'kegelbund' | 'kugelbund' | 'keiner';
export type Shank =
  | 'holz' | 'holz-teil' | 'metrisch' | 'metrisch-teil' | 'blech' | 'beton' | 'stift' | 'stange' | 'stehbolzen' | 'stock' | 'pass'
  | 'schulter' | 'dehn' | 'hohl' | 'distanz' | 'anker-haken' | 'anker-stein' | 'kurz';
export type Tip = 'spitz' | 'flach' | 'bohr' | 'kegel' | 'zapfen' | 'ring';
/** Bauteile, die keine Schraube sind */
export type Part =
  | 'mutter' | 'mutter-niedrig' | 'mutter-hut' | 'mutter-flansch' | 'mutter-fluegel' | 'mutter-raendel' | 'mutter-ring' | 'mutter-vierkant'
  | 'mutter-lang' | 'mutter-kronen' | 'mutter-sicher' | 'mutter-tnut' | 'mutter-nut' | 'mutter-einschlag' | 'mutter-einniet' | 'mutter-kaefig' | 'mutter-schweiss'
  | 'scheibe' | 'scheibe-zahn' | 'scheibe-feder'
  | 'duebel-spreiz' | 'duebel-universal' | 'duebel-nagel' | 'duebel-rahmen' | 'duebel-porenbeton' | 'duebel-gipskarton' | 'duebel-hohlraum'
  | 'duebel-kipp' | 'anker-bolzen' | 'anker-einschlag'
  | 'holzduebel-riffel' | 'holzduebel-spiral' | 'holzduebel-glatt' | 'flachduebel'
  | 'winkel' | 'winkel-rippe' | 'winkel-stuhl' | 'flachverbinder' | 'lochband' | 'balkenschuh' | 't-verbinder';

export interface Sketch { part?: Part; head: HeadShape; shank: Shank; tip: Tip }

/** Kopfform aus dem Kopfnamen (wie im Katalog bzw. in der Auswahl „Welcher Kopf?“) */
export function headShape(name: string): HeadShape {
  const h = name.toLowerCase();
  if (h.includes('dichtscheibe')) return h.includes('linsen') ? 'linsen-dicht' : 'sechskant-dicht';
  if (h.includes('linsensenk')) return 'linsensenk';
  // „Linsenkopf“ enthält die Buchstaben „senk“ – deshalb Linse vor Senk prüfen
  if (h.includes('linsen')) return 'linsen';
  if (h.includes('senk')) return 'senk';
  if (h.includes('trompete')) return 'trompete';
  if (h.includes('halbrund')) return 'halbrund';
  if (h.includes('teller')) return 'teller';
  if (h.includes('zylinder')) return h.includes('niedrig') ? 'zylinder-niedrig' : 'zylinder';
  if (h.includes('kegelbund')) return 'kegelbund';
  if (h.includes('kugelbund')) return 'kugelbund';
  if (h.includes('flachbund') || h.includes('sechskant mit bund') || h === 'bund') return 'sechskant-bund';
  if (h.includes('sechskant')) return 'sechskant';
  if (h.includes('flansch')) return 'flansch';
  if (h.includes('flachrund')) return 'flachrund';
  if (h.includes('flach')) return 'flach';
  if (h.includes('ring') || h.includes('öse') || h.includes('auge')) return 'ring';
  if (h.includes('haken')) return 'haken';
  if (h.includes('flügel')) return 'fluegel';
  if (h.includes('rändel')) return 'raendel';
  if (h.includes('hammer')) return 'hammer';
  if (h.includes('t-kopf')) return 'tkopf';
  if (h.includes('abreiß')) return 'abreiss';
  return 'keiner';
}

const PARTS: Record<string, Part> = {
  mutter: 'mutter', 'mutter-niedrig': 'mutter-niedrig', 'mutter-sicher-niedrig': 'mutter-sicher', 'mutter-sicher-hoch': 'mutter-sicher',
  'mutter-flansch': 'mutter-flansch', 'mutter-hut': 'mutter-hut', 'mutter-hut-niedrig': 'mutter-hut', 'mutter-fluegel': 'mutter-fluegel',
  'mutter-raendel-hoch': 'mutter-raendel', 'mutter-raendel-flach': 'mutter-raendel', 'mutter-ring': 'mutter-ring', 'mutter-vierkant': 'mutter-vierkant',
  'mutter-lang': 'mutter-lang', 'mutter-kronen': 'mutter-kronen', 'mutter-schweiss': 'mutter-schweiss', 'mutter-tnut': 'mutter-tnut', 'mutter-nut': 'mutter-nut',
  'mutter-einschlag': 'mutter-einschlag', 'mutter-einniet': 'mutter-einniet', 'mutter-kaefig': 'mutter-kaefig',
  scheibe: 'scheibe', 'scheibe-gross': 'scheibe', 'scheibe-holz': 'scheibe', 'scheibe-zahn': 'scheibe-zahn', 'scheibe-feder': 'scheibe-feder',
  'd-spreiz': 'duebel-spreiz', 'd-universal': 'duebel-universal', 'd-nagel': 'duebel-nagel', 'd-rahmen': 'duebel-rahmen', 'd-porenbeton': 'duebel-porenbeton',
  'd-gipskarton': 'duebel-gipskarton', 'd-hohlraum': 'duebel-hohlraum', 'd-kipp': 'duebel-kipp', 'd-bolzen': 'anker-bolzen', 'd-einschlag': 'anker-einschlag',
  'd-holz-riffel': 'holzduebel-riffel', 'd-holz-spiral': 'holzduebel-spiral', 'd-holz-glatt': 'holzduebel-glatt', 'd-flach': 'flachduebel',
  'w-loch': 'winkel', 'w-rippe': 'winkel-rippe', 'w-stuhl': 'winkel-stuhl', 'w-flach': 'flachverbinder', 'w-lochband': 'lochband', 'w-balkenschuh': 'balkenschuh', 'w-t': 't-verbinder',
};

/** Abweichungen von der Regel „Kopf aus dem Namen, Schaft aus der Größenart“ */
const OVERRIDE: Record<string, Partial<Sketch>> = {
  'holz-senk': { shank: 'holz-teil' }, 'holz-halbrund': { shank: 'holz-teil' }, 'holz-linsensenk': { shank: 'holz-teil' }, schluessel: { shank: 'holz-teil' },
  'holzbau-senk': { shank: 'holz-teil' }, 'konstr-tg': { shank: 'holz-teil' }, 'konstr-vg': { tip: 'bohr' },
  stock: { head: 'keiner', shank: 'stock' }, 'stock-sanitaer': { head: 'keiner', shank: 'stock' },
  'haken-holz': { head: 'haken' }, 'ring-holz': { head: 'ring' }, 'haken-metr': { head: 'haken' }, ring: { head: 'ring' }, augen: { head: 'ring' },
  'sechskant-schaft': { shank: 'metrisch-teil' }, pass: { shank: 'pass' }, schulter: { shank: 'schulter' }, dehn: { shank: 'dehn' },
  gewindestange: { head: 'keiner', shank: 'stange' },
  'stift-kegel': { head: 'keiner', shank: 'stift', tip: 'kegel' }, 'stift-spitze': { head: 'keiner', shank: 'stift', tip: 'spitz' },
  'stift-zapfen': { head: 'keiner', shank: 'stift', tip: 'zapfen' }, 'stift-ring': { head: 'keiner', shank: 'stift', tip: 'ring' },
  'stift-schlitz': { head: 'keiner', shank: 'stift', tip: 'kegel' }, 'justier-fein': { head: 'keiner', shank: 'stift', tip: 'kegel' },
  stell: { head: 'raendel-flach', tip: 'kegel' }, anschlag: { head: 'zylinder', tip: 'zapfen' }, spann: { head: 'sechskant' }, druck: { head: 'sechskant', tip: 'kegel' },
  zug: { head: 'sechskant' }, 'raendel-flach': { head: 'raendel-flach' }, 'raendel-hoch': { head: 'raendel' },
  'stehbolzen-1d': { head: 'keiner', shank: 'stehbolzen' }, 'stehbolzen-125d': { head: 'keiner', shank: 'stehbolzen' },
  'stehbolzen-2d': { head: 'keiner', shank: 'stehbolzen' }, 'stehbolzen-25d': { head: 'keiner', shank: 'stehbolzen' },
  hammer: { head: 'hammer' }, tnut: { head: 'tkopf' },
  gewindefurchend: { tip: 'kegel' }, gewindeschneidend: { tip: 'kegel' },
  'bohr-sechskant': { tip: 'bohr' }, 'bohr-linsen': { tip: 'bohr' }, 'bohr-senk': { tip: 'bohr' }, 'bohr-linsensenk': { tip: 'bohr' },
  'schnellbau-bohr': { tip: 'bohr' }, 'dach-bohr': { tip: 'bohr', shank: 'blech' },
  beton: { shank: 'beton' }, rahmen: { shank: 'beton' }, fensterbau: { shank: 'beton' },
  anker: { head: 'keiner', shank: 'anker-haken' }, stein: { head: 'keiner', shank: 'anker-stein' }, geruest: { head: 'ring' },
  confirmat: { shank: 'holz', tip: 'flach' }, 'moebel-verbinder': { shank: 'metrisch' },
  'rad-kegel': { head: 'kegelbund', shank: 'metrisch' }, 'rad-kugel': { head: 'kugelbund', shank: 'metrisch' }, 'rad-flach': { head: 'sechskant-bund', shank: 'metrisch' },
  'zylkopf-motor': { head: 'zylinder', shank: 'dehn' }, oelablass: { head: 'sechskant-bund', shank: 'kurz' }, entlueft: { head: 'sechskant', shank: 'kurz', tip: 'kegel' },
  hohl: { head: 'sechskant', shank: 'hohl' }, 'verschluss-bund': { head: 'zylinder-niedrig', shank: 'kurz' }, 'verschluss-sechskant': { head: 'sechskant-bund', shank: 'kurz' },
  'verschluss-kegel': { head: 'keiner', shank: 'kurz', tip: 'kegel' },
  klemm: { head: 'zylinder' }, 'distanz-bolzen': { head: 'keiner', shank: 'distanz' }, abreiss: { head: 'abreiss' }, schloss: { head: 'flachrund' },
  sicherung: { head: 'sechskant' }, sperrzahn: { head: 'flansch' }, bund: { head: 'sechskant-bund' },
};

/** Skizze einer Unterart; `head` = in der Auswahl gewählter Kopf (sonst der feste bzw. erste Kopf) */
export function sketchOf(t: CatalogType, head = ''): Sketch {
  const part = PARTS[t.id];
  if (part) return { part, head: 'keiner', shank: 'kurz', tip: 'flach' };
  const o = OVERRIDE[t.id] ?? {};
  const shank: Shank = o.shank ?? (t.unit === 'holz' ? 'holz' : t.unit === 'blech' ? 'blech' : t.unit === 'stange' ? 'stange' : t.unit === 'schulter' ? 'schulter' : 'metrisch');
  const tip: Tip = o.tip ?? (t.drill === 'selbst' && (t.unit === 'blech') ? 'bohr' : shank.startsWith('holz') || shank === 'blech' || shank === 'stock' ? 'spitz' : 'flach');
  const named = head || t.head || t.heads?.[0] || '';
  const fromName = headShape(named);
  return { head: head ? (fromName === 'keiner' ? o.head ?? 'keiner' : fromName) : o.head ?? fromName, shank, tip };
}
export const sketchById = (id: string, head = ''): Sketch | undefined => { const t = CATALOG_TYPES.find((x) => x.id === id); return t ? sketchOf(t, head) : undefined; };

/** Antrieb von oben: nur zeichnen, wenn es eine Werkzeugaufnahme gibt */
export const drawsDrive = (d: DriveId | undefined): d is Exclude<DriveId, 'HAND' | 'OHNE' | 'VK' | 'NIX'> => !!d && d !== 'HAND' && d !== 'OHNE' && d !== 'VK' && d !== 'NIX';
