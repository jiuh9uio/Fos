import type { LengthUnit } from '../core/units';
import { LENGTH_UNITS } from '../core/units';
import { createStore, useStore } from './storage';
import type { Performance } from '../ui/renderMode';
import { isLook, type Look } from '../ui/looks';

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  theme: Theme;
  /** Design (Erscheinungsbild), unabhängig von Hell/Dunkel */
  look: Look;
  /** 2 = die einmalige Umstellung auf das Design „Handgemacht" ist erledigt */
  lookSeen?: number;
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
  /** Laser-Funktionen einzeln an/aus */
  laser: LaserPrefs;
  /** Große Ansicht fürs Tablet: größere Schrift und Knöpfe, Kacheln für unterwegs auf der Startseite */
  touch: boolean;
}

/** Laser-Entfernungsmesser: was das Programm tun soll – jedes einzeln abschaltbar. */
export interface LaserPrefs {
  /** „Laser an / Jetzt messen“-Knopf unten rechts */
  button: boolean;
  /** nach einer Messung ins nächste Längenfeld springen */
  advance: boolean;
  /** kurze Meldung „… → Feld“ nach jeder Messung */
  flash: boolean;
  /** Ton/Punkte bei jeder Messung */
  feedback: boolean;
  /** beim Verbinden den Laser auf Längenmessung stellen */
  lengthOnConnect: boolean;
  /** Neigung (Winkelmesser-Modus) anzeigen und in Winkelfelder übernehmen – Versuch */
  angle: boolean;
  /** welcher der zwei Neigungswerte übernommen wird (0 = erster, 1 = zweiter) */
  angleAxis: 0 | 1;
}
export const LASER_DEFAULTS: LaserPrefs = { button: true, advance: true, flash: true, feedback: true, lengthOnConnect: false, angle: false, angleAxis: 0 };

/** Angaben für den Angebotskopf */
export interface Company { name: string; address: string; contact: string; taxId: string; footer: string }
const NO_COMPANY: Company = { name: '', address: '', contact: '', taxId: '', footer: '' };

/** Veröffentlichter Web-Ordner im GitHub-Repository dieses Projekts (Zweig der laufenden Entwicklung). */
/** Öffentliches Update-Repository: nur fertige Programmdateien, kein Quellcode – darum ohne Zugriffsschlüssel abrufbar. */
export const GITHUB_UPDATE_URL = 'https://raw.githubusercontent.com/jiuh9uio/Fos/claude/workshop-pro-app-lozgih/werkstatt/';
/** frühere Quelle im privaten Repository – wird beim Laden automatisch auf die öffentliche umgestellt */
export const OLD_UPDATE_URL = 'https://raw.githubusercontent.com/jiuh9uio/Website/claude/workshop-pro-app-lozgih/werkstatt/';
/** Frühere Standard-Quelle (zweites Repository) – wird auf die aktuelle umgestellt */
export const OLD_UPDATE_URL_2 = 'https://raw.githubusercontent.com/jiuh9uio/workshop-pro-updates/main/werkstatt/';
/** Zugriffsschlüssel für ein privates Repository – außerhalb von „wp.“, damit er nicht in der Datensicherung landet. */
export const GITHUB_TOKEN_KEY = 'wpsecret.githubToken';
export const readGithubToken = (): string => { try { return localStorage.getItem(GITHUB_TOKEN_KEY) ?? ''; } catch { return ''; } };
export const writeGithubToken = (t: string) => { try { if (t) localStorage.setItem(GITHUB_TOKEN_KEY, t); else localStorage.removeItem(GITHUB_TOKEN_KEY); } catch { /* nur für diese Sitzung */ } };

/** Gespeichertes Design prüfen. Wer noch beim alten Standard „Professionell" war (ohne Merker), bekommt einmalig „Handgemacht". */
export const pickLook = (look: unknown, seen: unknown): Look => (isLook(look) && !(look === 'profi' && seen !== 2) ? look : 'hand');

const DEFAULTS: Settings = { theme: 'system', look: 'hand', lookSeen: 2, lengthUnit: 'mm', activeProjectId: null, favorites: [], showSteps: false, appUrl: '', autoUpdate: true, effects: true, sounds: true, updateUrl: GITHUB_UPDATE_URL, company: NO_COMPANY, performance: 'auto', laser: LASER_DEFAULTS, touch: false };

export const settingsStore = createStore<Settings>('wp.settings', DEFAULTS, (raw) => {
  const r = (raw ?? {}) as Partial<Settings>;
  return {
    theme: r.theme === 'light' || r.theme === 'dark' ? r.theme : 'system',
    // Ab 0.210.0 ist „Handgemacht" der Standard: wer noch beim alten Standard war, wird einmalig umgestellt (lookSeen merkt das).
    look: pickLook(r.look, r.lookSeen),
    lookSeen: 2,
    lengthUnit: LENGTH_UNITS.includes(r.lengthUnit as LengthUnit) ? (r.lengthUnit as LengthUnit) : 'mm',
    activeProjectId: typeof r.activeProjectId === 'string' ? r.activeProjectId : null,
    favorites: Array.isArray(r.favorites) ? r.favorites.filter((x) => typeof x === 'string') : [],
    showSteps: !!r.showSteps,
    appUrl: typeof r.appUrl === 'string' ? r.appUrl : '',
    autoUpdate: r.autoUpdate !== false,
    effects: r.effects !== false,
    sounds: r.sounds !== false,
    updateUrl: typeof r.updateUrl === 'string' && ![OLD_UPDATE_URL, OLD_UPDATE_URL_2].includes(r.updateUrl.trim()) ? r.updateUrl : GITHUB_UPDATE_URL,
    performance: r.performance === 'schoen' || r.performance === 'lehrbuch' ? r.performance : 'auto',
    company: { ...NO_COMPANY, ...(r.company && typeof r.company === 'object' ? r.company : {}) },
    laser: sanitizeLaser(r.laser),
    touch: r.touch === true,
  };
});

function sanitizeLaser(raw: unknown): LaserPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<LaserPrefs>;
  const b = (k: keyof LaserPrefs) => (typeof r[k] === 'boolean' ? (r[k] as boolean) : (LASER_DEFAULTS[k] as boolean));
  return { button: b('button'), advance: b('advance'), flash: b('flash'), feedback: b('feedback'), lengthOnConnect: b('lengthOnConnect'), angle: b('angle'), angleAxis: r.angleAxis === 1 ? 1 : 0 };
}
export const updateLaserPrefs = (patch: Partial<LaserPrefs>) => settingsStore.set((s) => ({ ...s, laser: { ...s.laser, ...patch } }));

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

/** Große Ansicht fürs Tablet auf der Seite setzen (Attribut am Wurzelelement, die Darstellung steckt im Stylesheet). */
export function applyTouch(on: boolean) {
  if (typeof document === 'undefined') return;
  if (on) document.documentElement.setAttribute('data-touch', ''); else document.documentElement.removeAttribute('data-touch');
}
