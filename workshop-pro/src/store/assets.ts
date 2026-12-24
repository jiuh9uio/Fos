/**
 * Einheitliche Stammdaten für Gebäude, Anlagen, Werkzeuge und Messgeräte.
 * Ein Gerät (Asset) trägt seine Wartungs-/Prüfaufgaben und seine Historie selbst;
 * Verknüpfungen zu Objekt (siteId), Raum (roomId) und Lagerartikeln (partsUsed) laufen über IDs;
 * Werkstatt-Maschinen (store/machines) verweisen über ihre `assetId` hierher.
 */
import type { DueTask } from '../calc/maintenance';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

export type AssetKind = 'anlage' | 'werkzeug' | 'messgeraet';
export const KIND_LABEL: Record<AssetKind, string> = { anlage: 'Anlage / Gerät', werkzeug: 'Werkzeug', messgeraet: 'Messgerät' };
export const KIND_PREFIX: Record<AssetKind, string> = { anlage: 'A', werkzeug: 'W', messgeraet: 'M' };

export const ASSET_CATEGORIES: Record<AssetKind, string[]> = {
  anlage: ['Heizung', 'Lüftung', 'Klima / Kälte', 'Elektroverteilung', 'Wasserinstallation', 'Pumpe', 'Brandschutz', 'Beleuchtung', 'Tür / Tor', 'Aufzug', 'Küchengerät', 'Sonstiges'],
  werkzeug: ['Elektrowerkzeug', 'Handwerkzeug', 'Maschine', 'Akku', 'Ladegerät', 'Leiter / Gerüst', 'Sonstiges'],
  messgeraet: ['Multimeter', 'Stromzange', 'Installationstester', 'Isolationsmessgerät', 'Laser-Entfernungsmesser', 'Feuchtemessgerät', 'Temperaturmessgerät', 'Drehmomentschlüssel', 'Messschieber / Mikrometer', 'Wasserwaage', 'Druckmessgerät', 'Sonstiges'],
};

export type LogType = 'wartung' | 'pruefung' | 'kalibrierung' | 'stoerung' | 'reparatur' | 'diagnose' | 'notiz';
export const LOG_LABEL: Record<LogType, string> = { wartung: 'Wartung', pruefung: 'Prüfung', kalibrierung: 'Kalibrierung', stoerung: 'Störung / Mangel', reparatur: 'Reparatur', diagnose: 'Diagnose', notiz: 'Notiz' };

export interface LogEntry {
  id: string;
  date: string;
  type: LogType;
  text: string;
  /** Messwerte / Prüfergebnis als Freitext, z. B. „Riso 250 MΩ, Zs 0,62 Ω“ */
  measurements: string;
  cost: number;
  by: string;
  taskId?: string;
  partsUsed?: { articleId: string; name: string; qty: number }[];
  /** offene Störung / offener Mangel */
  open?: boolean;
  /** Ergebnis einer Prüfung oder Kalibrierung. Fehlt bei Einträgen aus älteren Versionen. */
  result?: 'bestanden' | 'nicht';
}

export interface AssetTask extends DueTask { checklist: string }

/** Stromversorgung eines Werkzeugs: Akku, Netzkabel oder ohne Strom (Handwerkzeug). */
export type PowerSource = 'akku' | 'kabel' | 'ohne';
export const POWER_LABEL: Record<PowerSource, string> = { akku: 'Akku', kabel: 'Netzkabel', ohne: 'ohne Strom' };

export interface Asset {
  id: string;
  kind: AssetKind;
  code: string;
  name: string;
  category: string;
  siteId: string | null;
  /** Raum aus „Räume & Mängel“ (store/rooms), in dem das Gerät steht – optional */
  roomId?: string;
  location: string;
  manufacturer: string;
  model: string;
  serial: string;
  purchaseDate: string;
  price: number | null;
  warrantyUntil: string;
  /** Links zu Anleitung, Datenblatt, Fotos (URLs) – eine je Zeile */
  links: string;
  notes: string;
  /** Kurzer Name fürs Etikett (z. B. „Kantenfräse“). Leer: wird aus der Bezeichnung ohne Hersteller und Modell gebildet. */
  labelName?: string;
  /** Eigene Inventarnummer (z. B. „017“), zusätzlich zur fortlaufenden Kennung `code` */
  inventoryNo?: string;
  /** Garantie- oder Registriernummer des Herstellers */
  warrantyNo?: string;
  /** Werkzeuge: Stromversorgung */
  power?: PowerSource;
  /** Werkzeuge, Akkus, Ladegeräte: Akku-System, wie der Nutzer es einträgt (z. B. „Makita LXT 18 V“) */
  batterySystem?: string;
  /** Akkus: Spannung in V und Kapazität in Ah laut Aufdruck */
  voltage?: number;
  capacityAh?: number;
  /** Eigene Angaben (frei benannt, z. B. „Nennleistung“ – „900 W“), so wie der Nutzer sie einträgt */
  extra?: AssetField[];
  tasks: AssetTask[];
  log: LogEntry[];
}
export interface AssetField { id: string; name: string; value: string }

export interface Site { id: string; name: string; address: string; areas: string; notes: string }

export interface AssetDb { sites: Site[]; assets: Asset[]; counters: Record<string, number> }
const EMPTY: AssetDb = { sites: [], assets: [], counters: {} };

function normalize(raw: unknown): AssetDb {
  const r = (raw ?? {}) as Partial<AssetDb>;
  const assets = Array.isArray(r.assets) ? r.assets.filter((a) => a && typeof a.id === 'string' && typeof a.name === 'string') : [];
  return {
    sites: Array.isArray(r.sites) ? r.sites.filter((s) => s && typeof s.id === 'string') : [],
    assets: assets.map((a) => {
      const { roomId, power, batterySystem, voltage, capacityAh, inventoryNo, warrantyNo, extra, ...rest } = a;
      // Maschinen gehören seit 0.157 nur noch zu „Werkzeuge & Maschinen“ (vorher auch unter Anlagen). Die Kennung (z. B. A-0003)
      // bleibt unverändert, damit gedruckte Etiketten weiter stimmen.
      if (rest.kind === 'anlage' && rest.category === 'Maschine') rest.kind = 'werkzeug';
      const base: Asset = { ...rest, tasks: Array.isArray(a.tasks) ? a.tasks : [], log: Array.isArray(a.log) ? a.log : [] };
      if (typeof inventoryNo === 'string' && inventoryNo.trim()) base.inventoryNo = inventoryNo;
      if (typeof warrantyNo === 'string' && warrantyNo.trim()) base.warrantyNo = warrantyNo;
      if (Array.isArray(extra)) { const f = extra.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.value === 'string'); if (f.length) base.extra = f; }
      if (power === 'akku' || power === 'kabel' || power === 'ohne') base.power = power;
      if (typeof batterySystem === 'string' && batterySystem.trim()) base.batterySystem = batterySystem;
      if (typeof voltage === 'number' && Number.isFinite(voltage) && voltage > 0) base.voltage = voltage;
      if (typeof capacityAh === 'number' && Number.isFinite(capacityAh) && capacityAh > 0) base.capacityAh = capacityAh;
      return typeof roomId === 'string' && roomId ? { ...base, roomId } : base;
    }),
    counters: r.counters && typeof r.counters === 'object' ? r.counters : {},
  };
}

export const assetStore = createStore<AssetDb>('wp.assets', EMPTY, normalize);
export const useAssetDb = () => useStore(assetStore);

export function addSite(name: string): Site {
  const site: Site = { id: uid('obj'), name: name.trim() || 'Neues Objekt', address: '', areas: '', notes: '' };
  assetStore.set((db) => ({ ...db, sites: [...db.sites, site] }));
  return site;
}
export const updateSite = (id: string, p: Partial<Site>) => assetStore.set((db) => ({ ...db, sites: db.sites.map((s) => (s.id === id ? { ...s, ...p } : s)) }));
/** Löscht ein Objekt; zugeordnete Geräte bleiben erhalten und verlieren nur die Zuordnung. */
export const removeSite = (id: string) => assetStore.set((db) => ({ ...db, sites: db.sites.filter((s) => s.id !== id), assets: db.assets.map((a) => (a.siteId === id ? { ...a, siteId: null } : a)) }));

/** Eindeutige, fortlaufende Kennung je Geräteart, z. B. A-0007. Nummern werden nie neu vergeben. */
export type AssetExtra = Partial<Omit<Asset, 'id' | 'kind' | 'code' | 'tasks' | 'log'>>;
export function addAsset(kind: AssetKind, name: string, siteId: string | null = null, extra: AssetExtra = {}): Asset {
  let created!: Asset;
  assetStore.set((db) => {
    const n = (db.counters[kind] ?? 0) + 1;
    created = {
      id: uid('ger'), kind, code: `${KIND_PREFIX[kind]}-${String(n).padStart(4, '0')}`, name: name.trim() || KIND_LABEL[kind], category: ASSET_CATEGORIES[kind][0],
      siteId, location: '', manufacturer: '', model: '', serial: '', purchaseDate: '', price: null, warrantyUntil: '', links: '', notes: '', ...extra, tasks: [], log: [],
    };
    return { ...db, assets: [...db.assets, created], counters: { ...db.counters, [kind]: n } };
  });
  return created;
}
export const updateAsset = (id: string, p: Partial<Asset>) => assetStore.set((db) => ({ ...db, assets: db.assets.map((a) => (a.id === id ? { ...a, ...p } : a)) }));
export const removeAsset = (id: string) => assetStore.set((db) => ({ ...db, assets: db.assets.filter((a) => a.id !== id) }));

export function addTask(assetId: string, title: string, intervalDays: number): void {
  const task: AssetTask = { id: uid('auf'), title: title.trim() || 'Wartung', intervalDays, lastDone: '', checklist: '' };
  assetStore.set((db) => ({ ...db, assets: db.assets.map((a) => (a.id === assetId ? { ...a, tasks: [...a.tasks, task] } : a)) }));
}
export const updateTask = (assetId: string, taskId: string, p: Partial<AssetTask>) =>
  assetStore.set((db) => ({ ...db, assets: db.assets.map((a) => (a.id === assetId ? { ...a, tasks: a.tasks.map((t) => (t.id === taskId ? { ...t, ...p } : t)) } : a)) }));
export const removeTask = (assetId: string, taskId: string) =>
  assetStore.set((db) => ({ ...db, assets: db.assets.map((a) => (a.id === assetId ? { ...a, tasks: a.tasks.filter((t) => t.id !== taskId) } : a)) }));

/** Historieneintrag anlegen; bei erledigter Aufgabe wird deren „zuletzt durchgeführt“ fortgeschrieben. */
export function addLog(assetId: string, entry: Omit<LogEntry, 'id'>): LogEntry {
  const full: LogEntry = { ...entry, id: uid('log') };
  assetStore.set((db) => ({
    ...db,
    assets: db.assets.map((a) => (a.id !== assetId ? a : {
      ...a,
      log: [full, ...a.log],
      tasks: entry.taskId ? a.tasks.map((t) => (t.id === entry.taskId && (!t.lastDone || entry.date >= t.lastDone) ? { ...t, lastDone: entry.date } : t)) : a.tasks,
    })),
  }));
  return full;
}
export const updateLog = (assetId: string, logId: string, p: Partial<LogEntry>) =>
  assetStore.set((db) => ({ ...db, assets: db.assets.map((a) => (a.id === assetId ? { ...a, log: a.log.map((l) => (l.id === logId ? { ...l, ...p } : l)) } : a)) }));
/**
 * Historieneintrag löschen. Hatte er die Aufgabe fortgeschrieben, gilt danach wieder der jüngste verbleibende
 * Eintrag dieser Aufgabe („zuletzt durchgeführt“ entsteht nur aus der Historie).
 */
export function removeLog(assetId: string, logId: string) {
  assetStore.set((db) => ({
    ...db,
    assets: db.assets.map((a) => {
      if (a.id !== assetId) return a;
      const gone = a.log.find((l) => l.id === logId);
      const log = a.log.filter((l) => l.id !== logId);
      if (!gone?.taskId) return { ...a, log };
      const tasks = a.tasks.map((t) => {
        if (t.id !== gone.taskId || t.lastDone !== gone.date) return t;
        const last = log.filter((l) => l.taskId === t.id && /^\d{4}-\d{2}-\d{2}$/.test(l.date)).reduce((m, l) => (l.date > m ? l.date : m), '');
        return { ...t, lastDone: last };
      });
      return { ...a, log, tasks };
    }),
  }));
}

export const assetCost = (a: Asset) => a.log.reduce((s, l) => s + (Number.isFinite(l.cost) ? l.cost : 0), 0);
export const openIssues = (a: Asset) => a.log.filter((l) => l.open);

export interface AssetIssue { asset: Asset; log: LogEntry }
/** Alle offenen Störungen / Mängel an Geräten, älteste zuerst. */
export const allOpenIssues = (assets: Asset[]): AssetIssue[] =>
  assets.flatMap((asset) => openIssues(asset).map((log) => ({ asset, log }))).sort((a, b) => a.log.date.localeCompare(b.log.date));
/** Geräte, die einem Raum zugeordnet sind. */
export const assetsInRoom = (assets: Asset[], roomId: string) => assets.filter((a) => a.roomId === roomId);
/** Zuordnung zu einem Raum setzen oder (mit `null`) lösen. */
export function setAssetRoom(id: string, roomId: string | null) {
  assetStore.set((db) => ({ ...db, assets: db.assets.map((a) => {
    if (a.id !== id) return a;
    const { roomId: _old, ...rest } = a;
    return roomId ? { ...rest, roomId } : rest;
  }) }));
}
/** Nach dem Löschen eines Raums: Geräte bleiben erhalten und verlieren nur die Raumzuordnung. */
export function clearRoomFromAssets(roomId: string) {
  if (!assetStore.get().assets.some((a) => a.roomId === roomId)) return;
  assetStore.set((db) => ({ ...db, assets: db.assets.map((a) => {
    if (a.roomId !== roomId) return a;
    const { roomId: _old, ...rest } = a;
    return rest;
  }) }));
}

/** Nächste freie Inventarnummer nach der höchsten vorhandenen (Ziffern am Ende hochzählen, führende Nullen bleiben): „017“ → „018“, „WZ-09“ → „WZ-10“. Ohne Nummern: „001“. */
export function nextInventoryNo(assets: Asset[], start?: string): string {
  const nos = assets.map((a) => (a.inventoryNo ?? '').trim()).filter((n) => /\d+$/.test(n));
  const base = start?.trim() || nos.sort((x, y) => Number(/\d+$/.exec(x)![0]) - Number(/\d+$/.exec(y)![0]) || x.localeCompare(y)).at(-1);
  if (!base) return '001';
  const m = /^(.*?)(\d+)$/.exec(base);
  if (!m) return base;
  const taken = new Set(assets.map((a) => (a.inventoryNo ?? '').trim().toLowerCase()));
  let n = Number(m[2]);
  for (;;) { n++; const cand = `${m[1]}${String(n).padStart(m[2].length, '0')}`; if (!taken.has(cand.toLowerCase())) return cand; }
}
/** Gerät mit dieser Inventarnummer (Groß-/Kleinschreibung und Leerzeichen egal). */
export const assetByInventoryNo = (assets: Asset[], no: string, exceptId?: string) => { const k = no.trim().toLowerCase(); return k ? assets.find((a) => a.id !== exceptId && (a.inventoryNo ?? '').trim().toLowerCase() === k) : undefined; };

/**
 * Kurzer Name fürs Etikett: der eigene Kurzname, sonst die Bezeichnung ohne Hersteller und Modell
 * („Bosch Professional Kantenfräse GKF 18V-8“ → „Kantenfräse“). Bleibt dabei nichts übrig, die ganze Bezeichnung.
 */
export function labelName(a: Pick<Asset, 'name' | 'manufacturer' | 'model'> & { labelName?: string }): string {
  const own = a.labelName?.trim();
  if (own) return own;
  let n = a.name;
  for (const part of [a.manufacturer, a.model]) {
    const t = (part ?? '').trim();
    if (t.length >= 2) n = n.split(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).join(' ');
  }
  n = n.replace(/\s+/g, ' ').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '');
  return n || a.name;
}
