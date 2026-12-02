/**
 * Automatische lokale Sicherungen („Sicherungsstände“) in der Browser-Datenbank (IndexedDB) dieses Geräts.
 * Ein Stand ist eine vollständige Datensicherung (gleiches Format wie die Datei aus den Einstellungen).
 * Angelegt: einmal täglich beim Start, vor jedem Update-Paket, vor einer Wiederherstellung und vor „Alle Daten löschen“.
 * Aufbewahrt werden die neuesten 15 Stände. Fotos sind – wie in der Datei-Sicherung – nicht enthalten.
 * Schützt vor Fehlbedienung und fehlerhaften Updates, NICHT vor dem Verlust des Geräts: dafür die Sicherungsdatei extern ablegen.
 */
import { createBackup, restoreBackup } from './backup';

const DB = 'workshop-pro-sicherungen', STORE = 'staende', KEEP = 15, DAY = 20 * 3600 * 1000;
export interface Snapshot { id: string; at: string; reason: string; app: string; size: number; json: string }
export type SnapshotInfo = Omit<Snapshot, 'json'>;

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('Dieses Gerät bietet keinen Speicher für Sicherungsstände.'));
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore(STORE, { keyPath: 'id' }); };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error ?? new Error('Sicherungsspeicher nicht verfügbar.'));
  });
}
/** eindeutige, aufsteigende Kennung: Zeit + laufende Nummer (auch bei gleicher Millisekunde) */
let seq = 0;
const newId = () => `${String(Date.now()).padStart(15, '0')}-${String(++seq).padStart(6, '0')}`;
const byNewest = (a: { id: string }, b: { id: string }) => b.id.localeCompare(a.id);
const done = <T>(rq: IDBRequest<T>) => new Promise<T>((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
async function all(): Promise<Snapshot[]> {
  const db = await open();
  try { return ((await done(db.transaction(STORE).objectStore(STORE).getAll())) as Snapshot[]).sort(byNewest); } finally { db.close(); }
}

/** Sicherungsstand anlegen; ältere über die Höchstzahl hinaus werden entfernt. */
export async function saveSnapshot(reason: string, app = ''): Promise<SnapshotInfo> {
  const json = JSON.stringify(createBackup(app));
  const at = new Date().toISOString();
  const snap: Snapshot = { id: newId(), at, reason, app, size: json.length, json };
  const db = await open();
  try {
    const tx = db.transaction(STORE, 'readwrite'), st = tx.objectStore(STORE);
    await done(st.put(snap));
    const list = ((await done(st.getAll())) as Snapshot[]).sort(byNewest);
    for (const old of list.slice(KEEP)) await done(st.delete(old.id));
  } finally { db.close(); }
  const { json: _j, ...info } = snap;
  void _j;
  return info;
}
export async function listSnapshots(): Promise<SnapshotInfo[]> {
  return (await all()).map(({ json: _j, ...i }) => { void _j; return i; });
}
export async function snapshotJson(id: string): Promise<string> {
  const s = (await all()).find((x) => x.id === id);
  if (!s) throw new Error('Diesen Sicherungsstand gibt es nicht mehr.');
  return s.json;
}
/** Täglicher Stand beim Start (höchstens einer je ~Tag). */
export async function dailySnapshot(app = ''): Promise<SnapshotInfo | null> {
  const newest = (await listSnapshots())[0];
  if (newest && Date.now() - new Date(newest.at).getTime() < DAY) return null;
  return saveSnapshot('täglich beim Start', app);
}
/** Stand wiederherstellen – vorher wird der jetzige Stand gesichert, damit nichts verloren geht. */
export async function restoreSnapshot(id: string, app = ''): Promise<{ keys: number; createdAt: string }> {
  const json = await snapshotJson(id);
  await saveSnapshot('vor Wiederherstellung', app);
  return restoreBackup(json);
}
/** Stand anlegen, ohne dass ein Fehler den eigentlichen Vorgang verhindert (Fehler landen im Protokoll). */
export async function safeSnapshot(reason: string, app = ''): Promise<boolean> {
  try { await saveSnapshot(reason, app); return true; } catch (e) { const { logError } = await import('./diag'); logError(`Sicherungsstand „${reason}“`, e); return false; }
}
