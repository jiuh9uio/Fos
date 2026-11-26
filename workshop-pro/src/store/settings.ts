import type { LengthUnit } from '../core/units';
import { LENGTH_UNITS } from '../core/units';
import { createStore, useStore } from './storage';
import type { Performance } from '../ui/renderMode';

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  theme: Theme;
  lengthUnit: LengthUnit;
  activeProjectId: string | null;
  favorites: string[];
  showSteps: boolean;
  /** Öffentliche Adresse der Web-App für QR-Codes (leer = aktuelle Adresse) */
  appUrl: string;
  /** Windows-Programm: beim Start nach neuen App-Versionen suchen */
  autoUpdate: boolean;
  /** Erfolgsmeldungen, Konfetti, Vibration */
  effects: boolean;
  /** leise Töne beim Abhaken und Fertigwerden */
  sounds: boolean;
  /** Update-Quelle des Windows-Programms (GitHub-Rohdaten oder eigene Adresse); leer = Web-Adresse der App */
  updateUrl: string;
  company: Company;
  /** Darstellung der 3D-Skizzen: automatisch, schön (3D) oder Lehrbuch (schnell) */
  performance: Performance;
}

/** Angaben für den Angebotskopf */
export interface Company { name: string; address: string; contact: string; taxId: string; footer: string }
const NO_COMPANY: Company = { name: '', address: '', contact: '', taxId: '', footer: '' };

/** Veröffentlichter Web-Ordner im GitHub-Repository dieses Projekts (Zweig der laufenden Entwicklung). */
export const GITHUB_UPDATE_URL = 'https://raw.githubusercontent.com/jiuh9uio/Website/claude/workshop-pro-app-lozgih/werkstatt/';
/** Zugriffsschlüssel für ein privates Repository – außerhalb von „wp.“, damit er nicht in der Datensicherung landet. */
export const GITHUB_TOKEN_KEY = 'wpsecret.githubToken';
export const readGithubToken = (): string => { try { return localStorage.getItem(GITHUB_TOKEN_KEY) ?? ''; } catch { return ''; } };
export const writeGithubToken = (t: string) => { try { if (t) localStorage.setItem(GITHUB_TOKEN_KEY, t); else localStorage.removeItem(GITHUB_TOKEN_KEY); } catch { /* nur für diese Sitzung */ } };

const DEFAULTS: Settings = { theme: 'system', lengthUnit: 'mm', activeProjectId: null, favorites: [], showSteps: false, appUrl: '', autoUpdate: true, effects: true, sounds: true, updateUrl: GITHUB_UPDATE_URL, company: NO_COMPANY, performance: 'auto' };

export const settingsStore = createStore<Settings>('wp.settings', DEFAULTS, (raw) => {
  const r = (raw ?? {}) as Partial<Settings>;
  return {
    theme: r.theme === 'light' || r.theme === 'dark' ? r.theme : 'system',
    lengthUnit: LENGTH_UNITS.includes(r.lengthUnit as LengthUnit) ? (r.lengthUnit as LengthUnit) : 'mm',
    activeProjectId: typeof r.activeProjectId === 'string' ? r.activeProjectId : null,
    favorites: Array.isArray(r.favorites) ? r.favorites.filter((x) => typeof x === 'string') : [],
    showSteps: !!r.showSteps,
    appUrl: typeof r.appUrl === 'string' ? r.appUrl : '',
    autoUpdate: r.autoUpdate !== false,
    effects: r.effects !== false,
    sounds: r.sounds !== false,
    updateUrl: typeof r.updateUrl === 'string' ? r.updateUrl : GITHUB_UPDATE_URL,
    performance: r.performance === 'schoen' || r.performance === 'lehrbuch' ? r.performance : 'auto',
    company: { ...NO_COMPANY, ...(r.company && typeof r.company === 'object' ? r.company : {}) },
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
