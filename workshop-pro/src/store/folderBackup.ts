/**
 * Sicherung in einen frei gewählten Ordner (nur im Windows-Programm): Daten als Sicherungsdatei, Fotos einzeln daneben.
 * Die App stößt sie an: beim Start, wenn die letzte älter als 20 Stunden ist, danach stündlich geprüft – und von Hand.
 * Nicht beim Beenden: Das Programm kann beim Schließen nicht zuverlässig warten.
 */
import { createBackup, restoreBackup } from './backup';
import { base64ToBlob, blobToBase64, listAllPhotos, putPhotoRaw } from './files';

export interface FolderLast { at: string; file: string; bytes: number; photos: number }
export interface FolderState { dir: string; reachable: boolean; last: FolderLast | null; error: string; files: number }
type Res<T> = Promise<{ value?: T; error?: string }>;
interface PhotoMeta { id: string; owner: string; name: string; createdAt: string }
export interface FolderApi {
  get(): Res<FolderState>; pick(): Res<FolderState>; clear(): Res<FolderState>;
  write(o: { json: string; photos: number }): Res<FolderLast>; latest(): Res<{ file: string; json: string }>;
  photoHave(): Res<string[]>; photoPut(p: { id: string; b64: string }): Res<boolean>; photoIndex(items: PhotoMeta[]): Res<number>;
  photoList(): Res<PhotoMeta[]>; photoRead(id: string): Res<string>;
}
export const folderApi = (): FolderApi | null => (typeof window === 'undefined' ? null : (window as unknown as { workshopDesktop?: { folderBackup?: FolderApi } }).workshopDesktop?.folderBackup ?? null);
const need = <T,>(r: { value?: T; error?: string }): T => { if (r.error || r.value === undefined) throw new Error(r.error || 'Keine Antwort vom Programm.'); return r.value; };

export const STALE_HOURS = 20;
/** ab so vielen Tagen ohne Sicherung warnt die Startseite – eigene Festlegung */
export const WARN_DAYS = 3;
export const ageDays = (last: FolderLast | null, now = Date.now()) => (last ? (now - Date.parse(last.at)) / 86_400_000 : Infinity);
export type FolderHealth = 'aus' | 'ok' | 'alt' | 'weg';
export function folderHealth(s: FolderState | null, now = Date.now()): FolderHealth {
  if (!s || !s.dir) return 'aus';
  if (!s.reachable) return 'weg';
  return ageDays(s.last, now) > WARN_DAYS ? 'alt' : 'ok';
}

let running: Promise<FolderLast> | null = null;
/** vollständige Sicherung schreiben: erst fehlende Fotos, dann Verzeichnis, zuletzt die Datendatei */
export function runFolderBackup(appVersion = ''): Promise<FolderLast> {
  const api = folderApi();
  if (!api) return Promise.reject(new Error('Die Ordner-Sicherung gibt es nur im Windows-Programm.'));
  running ??= (async () => {
    const state = need(await api.get());
    if (!state.dir) throw new Error('Es ist noch kein Sicherungsordner gewählt.');
    if (!state.reachable) throw new Error('Der Sicherungsordner ist nicht erreichbar (Stick abgezogen, Netzlaufwerk aus?).');
    let photos: Awaited<ReturnType<typeof listAllPhotos>> = [];
    try { photos = await listAllPhotos(); } catch { photos = []; }
    const have = new Set(need(await api.photoHave()));
    for (const p of photos) if (!have.has(p.id)) need(await api.photoPut({ id: p.id, b64: await blobToBase64(p.blob) }));
    need(await api.photoIndex(photos.map((p) => ({ id: p.id, owner: p.owner, name: p.name, createdAt: p.createdAt }))));
    return need(await api.write({ json: JSON.stringify(createBackup(appVersion)), photos: photos.length }));
  })().finally(() => { running = null; });
  return running;
}
/** nur sichern, wenn ein Ordner gewählt ist und die letzte Sicherung zu alt ist; Fehler landen im Rückgabewert */
export async function folderBackupIfDue(appVersion = '', now = Date.now()): Promise<'gesichert' | 'aktuell' | 'aus' | 'fehler'> {
  const api = folderApi();
  if (!api) return 'aus';
  try {
    const s = need(await api.get());
    if (!s.dir) return 'aus';
    if (ageDays(s.last, now) * 24 < STALE_HOURS) return 'aktuell';
    await runFolderBackup(appVersion);
    return 'gesichert';
  } catch { return 'fehler'; }
}
/** Fotos aus dem Ordner zurückholen, die auf diesem Gerät fehlen */
export async function restoreFolderPhotos(): Promise<number> {
  const api = folderApi();
  if (!api) throw new Error('Die Ordner-Sicherung gibt es nur im Windows-Programm.');
  const here = new Set((await listAllPhotos()).map((p) => p.id));
  let n = 0;
  for (const m of need(await api.photoList())) {
    if (here.has(m.id)) continue;
    await putPhotoRaw({ ...m, blob: base64ToBlob(need(await api.photoRead(m.id))) });
    n++;
  }
  return n;
}
/** neueste Sicherung aus dem Ordner einspielen (ersetzt alle Daten) und fehlende Fotos zurückholen */
export async function restoreFromFolder(): Promise<{ file: string; photos: number; photoError?: string }> {
  const api = folderApi();
  if (!api) throw new Error('Die Ordner-Sicherung gibt es nur im Windows-Programm.');
  const latest = need(await api.latest());
  restoreBackup(latest.json);
  // Ab hier stehen die Daten im Speicher. Scheitern die Fotos, darf das die Rückkehr nicht verhindern – der Aufrufer lädt in jedem Fall neu.
  let photos = 0, photoError = '';
  try { photos = await restoreFolderPhotos(); } catch (e) { photoError = e instanceof Error ? e.message : String(e); }
  return { file: latest.file, photos, ...(photoError ? { photoError } : {}) };
}
