/**
 * Werkzeuge und Akkus erfassen und nach Akku-System ordnen.
 * Reine Logik ohne Speicher: Name bilden, Eingaben prüfen, Übersicht je Akku-System.
 *
 * Wichtig: Die App weiß nicht, welche Akkus in welches Gerät passen. Gruppiert wird ausschließlich
 * nach dem Akku-System, das der Nutzer einträgt. Ob ein Akku wirklich passt, sagt der Hersteller.
 */
import type { Asset, AssetExtra, PowerSource } from '../store/assets';

/** Vorschläge für die Eingabe – freie Eingabe bleibt immer möglich. */
export const TOOL_BRANDS = [
  'AEG', 'Bosch', 'Bosch Professional', 'DeWalt', 'Einhell', 'Fein', 'Festool', 'Flex', 'Hilti', 'HiKOKI', 'Kärcher', 'Mafell', 'Makita',
  'Metabo', 'Milwaukee', 'Parkside', 'Ryobi', 'Stihl', 'Würth', 'Knipex', 'Wera', 'Wiha', 'Gedore', 'Hazet', 'Stanley',
];

/** Gängige Akku-Systeme als Vorschlag, mit der Marke, zu der sie gehören. Nur Namen – keine Aussage über Verträglichkeit. */
export const BATTERY_SYSTEMS: { brand: string; name: string }[] = [
  { brand: 'Makita', name: 'Makita LXT 18 V' },
  { brand: 'Makita', name: 'Makita XGT 40 V max' },
  { brand: 'Makita', name: 'Makita CXT 12 V max' },
  { brand: 'Bosch Professional', name: 'Bosch Professional 18 V' },
  { brand: 'Bosch Professional', name: 'Bosch Professional 12 V' },
  { brand: 'Bosch', name: 'Bosch 18 V Power for All' },
  { brand: 'DeWalt', name: 'DeWalt XR 18 V' },
  { brand: 'DeWalt', name: 'DeWalt FlexVolt 54 V' },
  { brand: 'Milwaukee', name: 'Milwaukee M18' },
  { brand: 'Milwaukee', name: 'Milwaukee M12' },
  { brand: 'Metabo', name: 'Metabo CAS 18 V' },
  { brand: 'Festool', name: 'Festool 18 V' },
  { brand: 'Hilti', name: 'Hilti Nuron 22 V' },
  { brand: 'Einhell', name: 'Einhell Power X-Change 18 V' },
  { brand: 'Ryobi', name: 'Ryobi ONE+ 18 V' },
  { brand: 'HiKOKI', name: 'HiKOKI MultiVolt 36 V' },
  { brand: 'Würth', name: 'Würth M-CUBE 18 V' },
  { brand: 'Kärcher', name: 'Kärcher Battery Power 18 V' },
];

export const TOOL_TYPES = [
  'Akku-Bohrschrauber', 'Schlagbohrschrauber', 'Schlagschrauber', 'Bohrhammer', 'Bohrmaschine', 'Winkelschleifer', 'Handkreissäge', 'Tauchsäge',
  'Stichsäge', 'Säbelsäge', 'Kappsäge', 'Tischkreissäge', 'Oberfräse', 'Multitool', 'Exzenterschleifer', 'Schwingschleifer', 'Bandschleifer', 'Hobel',
  'Heißluftgebläse', 'Tacker / Nagler', 'Kartuschenpresse', 'Sauger', 'Arbeitsleuchte', 'Baustellenradio', 'Kreuzlinienlaser', 'Rasenmäher',
  'Heckenschere', 'Laubbläser', 'Kettensäge', 'Hammer', 'Schraubendreher-Satz', 'Zangen-Satz', 'Ratschenkasten', 'Wasserwaage',
];

/** Was hinzugefügt wird. */
export type ToolEntryKind = 'werkzeug' | 'akku' | 'ladegeraet';
export const ENTRY_LABEL: Record<ToolEntryKind, string> = { werkzeug: 'Werkzeug', akku: 'Akku', ladegeraet: 'Ladegerät' };

export interface ToolEntry {
  kind: ToolEntryKind;
  brand: string;
  /** Werkzeug: Art, z. B. „Akku-Bohrschrauber“ */
  type: string;
  model: string;
  power: PowerSource;
  system: string;
  voltage: number | null;
  capacityAh: number | null;
  /** Wie viele gleiche Stück (nur Akkus und Ladegeräte; Werkzeuge einzeln wegen Seriennummer) */
  count: number;
  serial: string;
  location: string;
  /** Eigene Inventarnummer; bei mehreren Stück die erste – die weiteren werden hochgezählt */
  inventoryNo: string;
  /** JJJJ-MM-TT oder leer */
  purchaseDate: string;
  warrantyUntil: string;
  warrantyNo: string;
}

export const EMPTY_ENTRY: ToolEntry = { kind: 'werkzeug', brand: '', type: '', model: '', power: 'akku', system: '', voltage: null, capacityAh: null, count: 1, serial: '', location: '', inventoryNo: '', purchaseDate: '', warrantyUntil: '', warrantyNo: '' };

/** Inventarnummern für `count` Stück ab `first` („017“ → „017“, „018“, …); belegte Nummern werden übersprungen. */
export function inventoryNumbers(first: string, count: number, taken: string[]): string[] {
  const f = clean(first);
  if (!f) return Array(count).fill('');
  const used = new Set(taken.map((t) => t.trim().toLowerCase()));
  const m = /^(.*?)(\d+)$/.exec(f);
  if (!m) return count === 1 ? [f] : Array.from({ length: count }, (_, i) => `${f}-${i + 1}`);
  const out: string[] = [];
  let n = Number(m[2]);
  while (out.length < count) {
    const c = `${m[1]}${String(n).padStart(m[2].length, '0')}`;
    if (out.length === 0 || !used.has(c.toLowerCase())) out.push(c);
    n++;
  }
  return out;
}
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');
const de = (n: number) => String(n).replace('.', ',');

/** Spricht das Werkzeug ein Akku-System an? (Akkus und Ladegeräte immer, Werkzeuge nur mit Akku) */
export const usesSystem = (e: Pick<ToolEntry, 'kind' | 'power'>) => e.kind !== 'werkzeug' || e.power === 'akku';

/** Bezeichnung, wie sie in der Liste steht, z. B. „Makita Akku-Bohrschrauber DDF485“ oder „Makita Akku 18 V 5 Ah“. */
export function entryName(e: ToolEntry): string {
  const brand = clean(e.brand);
  if (e.kind === 'werkzeug') return [brand, clean(e.type) || 'Werkzeug', clean(e.model)].filter(Boolean).join(' ');
  if (e.kind === 'akku') {
    const spec = [e.voltage ? `${de(e.voltage)} V` : '', e.capacityAh ? `${de(e.capacityAh)} Ah` : ''].filter(Boolean).join(' ');
    return [brand || systemBrand(e.system), 'Akku', spec || clean(e.model)].filter(Boolean).join(' ');
  }
  return [brand || systemBrand(e.system), 'Ladegerät', clean(e.model)].filter(Boolean).join(' ');
}

const systemBrand = (system: string) => BATTERY_SYSTEMS.find((s) => sameSystem(s.name, system))?.brand ?? '';

/** Prüft die Eingabe; gibt die erste verständliche Fehlermeldung oder null zurück. */
export function entryProblem(e: ToolEntry, assets: Asset[] = []): string | null {
  if (e.kind === 'werkzeug' && !clean(e.type) && !clean(e.model)) return 'Bitte eintragen, was es ist – z. B. „Akku-Bohrschrauber“.';
  if (!clean(e.brand) && !(e.kind !== 'werkzeug' && clean(e.system))) return 'Bitte die Marke eintragen – z. B. „Makita“.';
  if (e.kind === 'akku' && !clean(e.system)) return 'Bitte das Akku-System eintragen – es steht meist auf dem Akku, z. B. „18 V“ und der Name der Akku-Reihe.';
  if (e.voltage !== null && !(Number.isFinite(e.voltage) && e.voltage > 0 && e.voltage <= 120)) return 'Die Spannung muss zwischen 0 und 120 V liegen – sie steht auf dem Akku.';
  if (e.capacityAh !== null && !(Number.isFinite(e.capacityAh) && e.capacityAh > 0 && e.capacityAh <= 30)) return 'Die Kapazität muss zwischen 0 und 30 Ah liegen – sie steht auf dem Akku.';
  if (!(Number.isInteger(e.count) && e.count >= 1 && e.count <= 20)) return 'Anzahl: 1 bis 20 Stück.';
  if (e.purchaseDate && !ISO.test(e.purchaseDate)) return 'Bitte ein gültiges Kaufdatum wählen.';
  if (e.warrantyUntil && !ISO.test(e.warrantyUntil)) return 'Bitte ein gültiges Datum für „Garantie bis“ wählen.';
  if (e.purchaseDate && e.warrantyUntil && e.warrantyUntil < e.purchaseDate) return '„Garantie bis“ liegt vor dem Kaufdatum – bitte prüfen.';
  const nos = inventoryNumbers(e.inventoryNo, e.kind === 'werkzeug' ? 1 : e.count, assets.map((a) => a.inventoryNo ?? ''));
  const clash = nos.map((n) => n && assets.find((a) => (a.inventoryNo ?? '').trim().toLowerCase() === n.toLowerCase())).find(Boolean);
  if (clash) return `Die Inventarnummer ${clash.inventoryNo} ist schon vergeben (${clash.code} ${clash.name}). Bitte eine andere nehmen.`;
  return null;
}

/** Felder für das Inventar (Kategorie, Hersteller, Akku-Daten). */
export function entryAsset(e: ToolEntry): { name: string; extra: AssetExtra; count: number } {
  const system = usesSystem(e) ? clean(e.system) : '';
  const extra: AssetExtra = {
    category: e.kind === 'akku' ? 'Akku' : e.kind === 'ladegeraet' ? 'Ladegerät' : e.power === 'ohne' ? 'Handwerkzeug' : 'Elektrowerkzeug',
    manufacturer: clean(e.brand) || systemBrand(system),
    model: clean(e.model),
    location: clean(e.location),
  };
  if (e.kind === 'werkzeug') extra.power = e.power;
  if (system) extra.batterySystem = system;
  if (e.kind === 'akku' && e.voltage) extra.voltage = e.voltage;
  if (e.kind === 'akku' && e.capacityAh) extra.capacityAh = e.capacityAh;
  const count = e.kind === 'werkzeug' ? 1 : e.count;
  if (count === 1 && clean(e.serial)) extra.serial = clean(e.serial);
  if (e.purchaseDate) extra.purchaseDate = e.purchaseDate;
  if (e.warrantyUntil) extra.warrantyUntil = e.warrantyUntil;
  if (clean(e.warrantyNo) && count === 1) extra.warrantyNo = clean(e.warrantyNo);
  return { name: entryName(e), extra, count };
}

/** Alle anzulegenden Einträge, je mit eigener Inventarnummer. */
export function entryAssets(e: ToolEntry, assets: Asset[]): { name: string; extra: AssetExtra }[] {
  const { name, extra, count } = entryAsset(e);
  const nos = inventoryNumbers(e.inventoryNo, count, assets.map((a) => a.inventoryNo ?? ''));
  return nos.map((no) => ({ name, extra: no ? { ...extra, inventoryNo: no } : extra }));
}

/** Akku-Systeme gelten als gleich, wenn sie sich nur in Groß-/Kleinschreibung, Leerzeichen oder „V“/„Volt“ unterscheiden. */
export function systemKey(s: string): string {
  return s.toLowerCase().replace(/volt\b/g, 'v').replace(/(\d)\s*v\b/g, '$1v').replace(/[\s\-_]+/g, ' ').trim();
}
export const sameSystem = (a: string, b: string) => !!a.trim() && systemKey(a) === systemKey(b);

export interface SystemGroup {
  system: string;
  batteries: Asset[];
  chargers: Asset[];
  tools: Asset[];
  /** Summe der eingetragenen Kapazitäten (Ah); Akkus ohne Angabe zählen nicht mit */
  totalAh: number;
  /** Akkus ohne Ah-Angabe */
  unknownAh: number;
  hints: string[];
}

const isBattery = (a: Asset) => a.kind === 'werkzeug' && a.category === 'Akku';
const isCharger = (a: Asset) => a.kind === 'werkzeug' && a.category === 'Ladegerät';

/** Übersicht je eingetragenem Akku-System; dazu Akku-Werkzeuge, bei denen noch kein System eingetragen ist. */
export function batteryOverview(assets: Asset[]): { groups: SystemGroup[]; withoutSystem: Asset[] } {
  const byKey = new Map<string, SystemGroup>();
  const withoutSystem: Asset[] = [];
  for (const a of assets) {
    if (a.kind !== 'werkzeug') continue;
    const role = isBattery(a) ? 'batteries' : isCharger(a) ? 'chargers' : a.power === 'akku' ? 'tools' : null;
    if (!role) continue;
    const sys = (a.batterySystem ?? '').trim();
    if (!sys) { withoutSystem.push(a); continue; }
    const k = systemKey(sys);
    if (!byKey.has(k)) byKey.set(k, { system: sys, batteries: [], chargers: [], tools: [], totalAh: 0, unknownAh: 0, hints: [] });
    byKey.get(k)![role].push(a);
  }
  const groups = [...byKey.values()].map((g) => {
    const totalAh = g.batteries.reduce((s, b) => s + (b.capacityAh ?? 0), 0);
    const unknownAh = g.batteries.filter((b) => !b.capacityAh).length;
    const hints: string[] = [];
    if (g.tools.length > 0 && g.batteries.length === 0) hints.push('Noch kein Akku für dieses System eingetragen.');
    if (g.batteries.length > 0 && g.chargers.length === 0) hints.push('Noch kein Ladegerät für dieses System eingetragen.');
    return { ...g, totalAh: Math.round(totalAh * 100) / 100, unknownAh, hints };
  });
  groups.sort((x, y) => y.tools.length + y.batteries.length - (x.tools.length + x.batteries.length) || x.system.localeCompare(y.system, 'de'));
  return { groups, withoutSystem };
}

/** Vorschläge für das Akku-System: zuerst die schon benutzten, dann passende zur Marke, dann alle übrigen. */
export function systemSuggestions(assets: Asset[], brand: string): string[] {
  const used = assets.map((a) => (a.batterySystem ?? '').trim()).filter(Boolean);
  const b = brand.trim().toLowerCase();
  const ofBrand = BATTERY_SYSTEMS.filter((s) => b && (s.brand.toLowerCase() === b || s.brand.toLowerCase().startsWith(b))).map((s) => s.name);
  const out: string[] = [];
  for (const s of [...used, ...ofBrand, ...BATTERY_SYSTEMS.map((x) => x.name)]) if (!out.some((o) => sameSystem(o, s))) out.push(s);
  return out;
}
