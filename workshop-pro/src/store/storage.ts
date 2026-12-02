/** Minimaler, persistenter Store (localStorage) mit React-Anbindung über useSyncExternalStore. */
import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  subscribe: (fn: () => void) => () => void;
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

/** Zustand des Speichers: welche Bereiche sich nicht speichern ließen, welche beschädigt waren und gerettet wurden. */
export interface StorageHealth { failed: string[]; lastError: string; rescued: string[] }
let health: StorageHealth = { failed: [], lastError: '', rescued: [] };
const healthListeners = new Set<() => void>();
const setHealth = (h: StorageHealth) => { health = h; healthListeners.forEach((l) => l()); };
export const healthStore = { get: () => health, subscribe: (fn: () => void) => { healthListeners.add(fn); return () => { healthListeners.delete(fn); }; } };
export const useStorageHealth = () => useSyncExternalStore(healthStore.subscribe, healthStore.get, healthStore.get);
/** Fehlerbeobachter (Fehlerprotokoll) – wird von außen gesetzt, damit hier keine Abhängigkeit entsteht. */
let onProblem: ((where: string, message: string) => void) | null = null;
export const setStorageProblemHandler = (fn: typeof onProblem) => { onProblem = fn; };

/** Aktueller Stand aller Datenbereiche im Arbeitsspeicher – für Sicherungen, auch wenn das Speichern fehlschlug. */
const live = new Map<string, () => unknown>();
export const liveData = (): Map<string, () => unknown> => live;

export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (health.failed.includes(key)) setHealth({ ...health, failed: health.failed.filter((k) => k !== key) });
    return true;
  } catch (e) {
    // Speicher voll oder blockiert: App bleibt benutzbar, aber der Fehler wird angezeigt (nicht verschwiegen)
    const msg = e instanceof Error ? e.message : String(e);
    if (!health.failed.includes(key) || health.lastError !== msg) setHealth({ ...health, failed: [...new Set([...health.failed, key])], lastError: msg });
    onProblem?.(`Speichern ${key}`, msg);
    return false;
  }
}

/** Unlesbaren Eintrag unverändert beiseitelegen, bevor er überschrieben werden könnte. */
function rescue(key: string, raw: string, why: unknown) {
  const copy = `wp.defekt.${key}.${Date.now()}`;
  try { localStorage.setItem(copy, raw); } catch { /* kein Platz – Meldung trotzdem */ }
  setHealth({ ...health, rescued: [...health.rescued, key] });
  onProblem?.(`Lesen ${key}`, `Beschädigter Eintrag, gesichert als ${copy}: ${why instanceof Error ? why.message : String(why)}`);
}

export function createStore<T>(key: string, initial: T, normalize: (raw: unknown) => T = (r) => ({ ...initial, ...(r as object) }) as T): Store<T> {
  let state: T;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    state = raw === null ? initial : normalize(JSON.parse(raw));
  } catch (e) {
    state = initial;
    if (raw !== null) rescue(key, raw, e);
  }
  const listeners = new Set<() => void>();
  live.set(key, () => state);
  return {
    get: () => state,
    set: (next) => {
      state = typeof next === 'function' ? (next as (p: T) => T)(state) : next;
      writeJson(key, state);
      listeners.forEach((l) => l());
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
