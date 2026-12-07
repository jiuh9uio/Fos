/**
 * Designs (Erscheinungsbilder) zum Umschalten in den Einstellungen. Unabhängig von Hell/Dunkel: jedes Design hat beide Fassungen.
 * Die Farben stehen in styles.css (html[data-look=…]); hier nur Name, Beschreibung und die Farbproben für die Vorschau-Kacheln.
 * Ein Test prüft, dass die Farbproben mit styles.css übereinstimmen und Schrift/Hintergrund mindestens 4,5:1 Kontrast haben.
 */
export type Look = 'profi' | 'glas' | 'original' | 'werkstatt' | 'kontrast' | 'ozean' | 'hand';

export interface Swatch { bg: string; surface: string; border: string; text: string; muted: string; accent: string; accentText: string }
export interface LookInfo { id: Look; name: string; text: string; light: Swatch; dark: Swatch }

export const LOOKS: LookInfo[] = [
  { id: 'profi', name: 'Professionell', text: 'Das aktuelle Design: ruhig und sachlich, grüner Akzent.',
    light: { bg: '#f3f5f7', surface: '#ffffff', border: '#d9dee5', text: '#18222f', muted: '#5b6676', accent: '#1e6f3a', accentText: '#ffffff' },
    dark: { bg: '#0f141b', surface: '#161d26', border: '#2a3543', text: '#e6ebf1', muted: '#93a0b0', accent: '#58b26c', accentText: '#0d1410' } },
  { id: 'glas', name: 'Glas & Verlauf', text: 'Das Design davor: Glasflächen, Farbverläufe, bewegter Hintergrund.',
    light: { bg: '#eef1f5', surface: '#ffffff', border: '#dbe1ea', text: '#10233c', muted: '#556376', accent: '#177a28', accentText: '#ffffff' },
    dark: { bg: '#08111e', surface: '#0f1c2e', border: '#23364f', text: '#eef3f8', muted: '#93a3b8', accent: '#6fd14a', accentText: '#0b1a0d' } },
  { id: 'original', name: 'Original', text: 'Das allererste Design: warmes Papier, oranger Akzent wie im Logo.',
    light: { bg: '#f4f2ee', surface: '#ffffff', border: '#e3dfd7', text: '#22252a', muted: '#5f6670', accent: '#a64f0a', accentText: '#ffffff' },
    dark: { bg: '#14161a', surface: '#1c1f24', border: '#333941', text: '#e9ebee', muted: '#9ba3af', accent: '#f3a33a', accentText: '#1b1305' } },
  { id: 'werkstatt', name: 'Werkstatt', text: 'Neu: Anthrazit und Signalorange, kantig, kräftige Ränder.',
    light: { bg: '#e7e6e1', surface: '#fbfbf9', border: '#bdb9ae', text: '#151515', muted: '#4a4a48', accent: '#b93c0a', accentText: '#ffffff' },
    dark: { bg: '#121212', surface: '#1d1d1f', border: '#3d3d41', text: '#f2f2f0', muted: '#a8a8a3', accent: '#ff8c42', accentText: '#1a0b00' } },
  { id: 'kontrast', name: 'Hoher Kontrast', text: 'Neu: Schwarz auf Weiß, größere Schrift – gut bei Sonne und für müde Augen.',
    light: { bg: '#ffffff', surface: '#ffffff', border: '#000000', text: '#000000', muted: '#2b2b2b', accent: '#003fb3', accentText: '#ffffff' },
    dark: { bg: '#000000', surface: '#0a0a0a', border: '#ffffff', text: '#ffffff', muted: '#e0e0e0', accent: '#ffd60a', accentText: '#000000' } },
  { id: 'hand', name: 'Handgemacht', text: 'Neu: kariertes Papier, Überschriften wie von Hand, gezeichnete Ränder, Textmarker.',
    light: { bg: '#f5efe2', surface: '#fffdf7', border: '#cdbfa3', text: '#23211d', muted: '#5d574c', accent: '#1f5a9e', accentText: '#ffffff' },
    dark: { bg: '#1c221f', surface: '#252d29', border: '#4a564e', text: '#f2efe4', muted: '#aab4a9', accent: '#f2c14e', accentText: '#1f1a05' } },
  { id: 'ozean', name: 'Ozean', text: 'Neu: Blau und Petrol, weich gerundet, viel Luft.',
    light: { bg: '#eef5f8', surface: '#ffffff', border: '#d3e2ea', text: '#0e2a3a', muted: '#4d6676', accent: '#0a6680', accentText: '#ffffff' },
    dark: { bg: '#071a24', surface: '#0d2633', border: '#1f4254', text: '#e6f3f8', muted: '#93b3c2', accent: '#4cc9e6', accentText: '#04161d' } },
];

export const isLook = (v: unknown): v is Look => LOOKS.some((l) => l.id === v);

/** Eigenes Logo je Design (public/logos). Das Programm-Symbol der EXE bleibt fest – Windows liest es aus der Datei. */
export const logoUrl = (look: Look) => `./logos/${look}.svg`;

/** Design auf der Seite setzen: „Professionell“ ist der Grundzustand ohne Attribut. Das Symbol im Browser-Reiter wechselt mit. */
export function applyLook(look: Look) {
  const root = document.documentElement;
  if (look === 'profi') root.removeAttribute('data-look');
  else root.setAttribute('data-look', look);
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon) icon.href = look === 'profi' ? './icon.svg' : logoUrl(look);
  // Windows-Programm: Fenster- und Taskleistensymbol wechseln mit (ab EXE 0.145.0; ältere EXE kennen die Funktion nicht)
  void lookDesktop()?.lookIcon?.(look)?.catch(() => undefined);
}

export interface ShortcutResult { ok: boolean; created?: boolean; path?: string; reason?: string }
interface LookDesktop { lookIcon?: (look: Look) => Promise<boolean>; lookShortcut?: (look: Look, create: boolean) => Promise<ShortcutResult> }
export const lookDesktop = (): LookDesktop | undefined => (window as unknown as { workshopDesktop?: LookDesktop }).workshopDesktop;
/** Desktop-Verknüpfung mit dem Logo des Designs anlegen (create) oder eine vorhandene anpassen. */
export async function lookShortcut(look: Look, create: boolean): Promise<ShortcutResult | null> {
  const fn = lookDesktop()?.lookShortcut;
  if (!fn) return null;
  try { return await fn(look, create); } catch (e) { return { ok: false, reason: e instanceof Error ? e.message : 'Fehler' }; }
}

/** Kontrast nach WCAG 2.x (relative Leuchtdichte), z. B. 4.5 für normalen Text. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
