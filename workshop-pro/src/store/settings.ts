import type { LengthUnit } from '../core/units';
import { LENGTH_UNITS } from '../core/units';
import { createStore, useStore } from './storage';

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  theme: Theme;
  lengthUnit: LengthUnit;
  activeProjectId: string | null;
  favorites: string[];
  showSteps: boolean;
  /** Öffentliche Adresse der Web-App für QR-Codes (leer = aktuelle Adresse) */
  appUrl: string;
}

const DEFAULTS: Settings = { theme: 'system', lengthUnit: 'mm', activeProjectId: null, favorites: [], showSteps: false, appUrl: '' };

export const settingsStore = createStore<Settings>('wp.settings', DEFAULTS, (raw) => {
  const r = (raw ?? {}) as Partial<Settings>;
  return {
    theme: r.theme === 'light' || r.theme === 'dark' ? r.theme : 'system',
    lengthUnit: LENGTH_UNITS.includes(r.lengthUnit as LengthUnit) ? (r.lengthUnit as LengthUnit) : 'mm',
    activeProjectId: typeof r.activeProjectId === 'string' ? r.activeProjectId : null,
    favorites: Array.isArray(r.favorites) ? r.favorites.filter((x) => typeof x === 'string') : [],
    showSteps: !!r.showSteps,
    appUrl: typeof r.appUrl === 'string' ? r.appUrl : '',
  };
});

export const useSettings = () => useStore(settingsStore);
export const updateSettings = (patch: Partial<Settings>) => settingsStore.set((s) => ({ ...s, ...patch }));

export function toggleFavorite(moduleId: string) {
  settingsStore.set((s) => ({
    ...s,
    favorites: s.favorites.includes(moduleId) ? s.favorites.filter((f) => f !== moduleId) : [...s.favorites, moduleId],
  }));
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}
