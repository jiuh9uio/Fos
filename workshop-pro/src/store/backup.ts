/**
 * Datensicherung: sichert und stellt sämtliche lokalen App-Daten wieder her
 * (Projekte, Entwürfe, Inventar, Lager, Werte-Datenbank, Reststücke, Einstellungen).
 * Neue Datenbereiche werden automatisch erfasst, weil alle Schlüssel mit „wp.“ beginnen.
 */
import { liveData } from './storage';

export const BACKUP_FORMAT = 'workshop-pro-sicherung';
export const BACKUP_VERSION = 1;
const PREFIX = 'wp.';

export interface BackupFile { format: string; version: number; createdAt: string; app: string; data: Record<string, unknown> }

export function createBackup(appVersion = ''): BackupFile {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(PREFIX)) continue;
    try {
      data[key] = JSON.parse(localStorage.getItem(key) as string);
    } catch {
      /* beschädigter Eintrag wird nicht gesichert */
    }
  }
  // Stand im Arbeitsspeicher hat Vorrang: So ist auch gesichert, was sich (z. B. bei vollem Speicher) nicht speichern ließ
  for (const [key, get] of liveData()) if (key.startsWith(PREFIX)) data[key] = get();
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, createdAt: new Date().toISOString(), app: appVersion, data };
}

export function parseBackup(json: string): BackupFile {
  let f: BackupFile;
  try {
    f = JSON.parse(json);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  if (!f || f.format !== BACKUP_FORMAT) throw new Error('Die Datei ist keine Workshop-Pro-Datensicherung.');
  if (typeof f.version !== 'number' || f.version > BACKUP_VERSION) throw new Error('Die Sicherung stammt aus einer neueren App-Version.');
  if (!f.data || typeof f.data !== 'object' || Array.isArray(f.data)) throw new Error('Die Sicherung enthält keine Daten.');
  if (Object.keys(f.data).some((k) => !k.startsWith(PREFIX))) throw new Error('Die Sicherung enthält unbekannte Einträge.');
  return f;
}

/**
 * Stellt eine Sicherung wieder her und ERSETZT dabei alle vorhandenen App-Daten.
 * Danach muss die App neu geladen werden, damit alle Module die Daten einlesen.
 */
export function restoreBackup(json: string): { keys: number; createdAt: string } {
  const f = parseBackup(json);
  const serialized = Object.entries(f.data).map(([k, v]) => [k, JSON.stringify(v)] as const);
  const old: [string, string][] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PREFIX)) old.push([key, localStorage.getItem(key) as string]);
  }
  try {
    old.forEach(([k]) => localStorage.removeItem(k));
    serialized.forEach(([k, v]) => localStorage.setItem(k, v));
  } catch {
    // z. B. Speicher voll: alten Stand zurückschreiben
    serialized.forEach(([k]) => localStorage.removeItem(k));
    old.forEach(([k, v]) => localStorage.setItem(k, v));
    throw new Error('Wiederherstellung fehlgeschlagen (Speicher voll?). Der bisherige Datenstand wurde beibehalten.');
  }
  return { keys: serialized.length, createdAt: f.createdAt };
}
