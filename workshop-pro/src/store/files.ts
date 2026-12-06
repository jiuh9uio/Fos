/**
 * Fotoablage in der Browser-Datenbank (IndexedDB), getrennt vom übrigen Speicher, weil Bilder groß sind.
 * Fotos werden beim Ablegen auf höchstens 1600 px Kantenlänge verkleinert und als JPEG gespeichert.
 * Sie sind NICHT Teil der JSON-Datensicherung – das steht auch in der Oberfläche.
 */
const DB = 'workshop-pro-dateien', STORE = 'fotos';
export interface Photo { id: string; owner: string; name: string; createdAt: string; blob: Blob }

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('Dieser Browser bietet keine Dateiablage.'));
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => {
      const st = rq.result.createObjectStore(STORE, { keyPath: 'id' });
      st.createIndex('owner', 'owner');
    };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error ?? new Error('Dateiablage nicht verfügbar.'));
  });
}
const done = <T>(rq: IDBRequest<T>) => new Promise<T>((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });

async function shrink(file: Blob, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht verarbeitet werden.'))), 'image/jpeg', 0.82));
}

export async function addPhoto(owner: string, file: File): Promise<Photo> {
  if (!file.type.startsWith('image/')) throw new Error('Bitte eine Bilddatei wählen.');
  const blob = await shrink(file);
  const rec: Photo = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, owner, name: file.name, createdAt: new Date().toISOString(), blob };
  const db = await open();
  await done(db.transaction(STORE, 'readwrite').objectStore(STORE).put(rec));
  db.close();
  return rec;
}
export async function listPhotos(owner: string): Promise<Photo[]> {
  const db = await open();
  const all = await done(db.transaction(STORE).objectStore(STORE).index('owner').getAll(owner) as IDBRequest<Photo[]>);
  db.close();
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export async function removePhoto(id: string): Promise<void> {
  const db = await open();
  await done(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id));
  db.close();
}
export async function removePhotosOf(owner: string): Promise<void> {
  for (const p of await listPhotos(owner)) await removePhoto(p.id);
}

/** alle Fotos (für die Sicherung in einen Ordner) */
export async function listAllPhotos(): Promise<Photo[]> {
  const db = await open();
  const all = await done(db.transaction(STORE).objectStore(STORE).getAll() as IDBRequest<Photo[]>);
  db.close();
  return all;
}
/** Foto unverändert ablegen – für die Wiederherstellung aus dem Sicherungsordner und für bereits verkleinerte Handy-Fotos */
export async function putPhotoRaw(p: { id?: string; owner: string; name: string; createdAt?: string; blob: Blob }): Promise<Photo> {
  const rec: Photo = { id: p.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, owner: p.owner, name: p.name, createdAt: p.createdAt ?? new Date().toISOString(), blob: p.blob };
  const db = await open();
  await done(db.transaction(STORE, 'readwrite').objectStore(STORE).put(rec));
  db.close();
  return rec;
}
export const blobToBase64 = (blob: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]*,/, '')); r.onerror = () => rej(r.error ?? new Error('Foto nicht lesbar.')); r.readAsDataURL(blob); });
export function base64ToBlob(b64: string, type = 'image/jpeg'): Blob { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type }); }
