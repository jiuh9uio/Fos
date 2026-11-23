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

export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // Speicher voll oder blockiert – App bleibt benutzbar
  }
}

export function createStore<T>(key: string, initial: T, normalize: (raw: unknown) => T = (r) => ({ ...initial, ...(r as object) }) as T): Store<T> {
  let state: T;
  try {
    const raw = localStorage.getItem(key);
    state = raw === null ? initial : normalize(JSON.parse(raw));
  } catch {
    state = initial;
  }
  const listeners = new Set<() => void>();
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
