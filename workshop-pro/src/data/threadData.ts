/**
 * Metrisches ISO-Gewinde – Durchmesser-/Steigungsreihen.
 *
 * Quellenlage: Durchmesser-Steigungs-Kombinationen der Regelgewinde und gebräuchlicher Feingewinde
 * gemäß ISO 261 / DIN 13 (allgemein bekannte Tabellenwerte). Kernlochbohrer für Regelgewinde:
 * gebräuchliche Tabellenwerte nach DIN 336. Die Profilgeometrie wird aus ISO 68-1 berechnet
 * (calc/threads.ts) und nicht aus Tabellen übernommen.
 * Der Datensatz wurde nicht gegen die aktuellen kostenpflichtigen Normausgaben abgeglichen –
 * für verbindliche Anwendungen die jeweils gültige Norm heranziehen.
 */
export interface ThreadSize {
  /** Nenndurchmesser d in mm */
  d: number;
  /** Steigung P in mm */
  p: number;
  /** Kernlochbohrer (Tabellenwert) in mm – nur Regelgewinde */
  drill?: number;
}

export const THREAD_CHECKED = '2026-11 (Abgleich mit allgemein veröffentlichten Tabellen, nicht mit Normtext)';

export const COARSE_THREADS: ThreadSize[] = [
  { d: 1, p: 0.25, drill: 0.75 }, { d: 1.2, p: 0.25, drill: 0.95 }, { d: 1.6, p: 0.35, drill: 1.25 },
  { d: 2, p: 0.4, drill: 1.6 }, { d: 2.5, p: 0.45, drill: 2.05 }, { d: 3, p: 0.5, drill: 2.5 },
  { d: 4, p: 0.7, drill: 3.3 }, { d: 5, p: 0.8, drill: 4.2 }, { d: 6, p: 1, drill: 5 },
  { d: 8, p: 1.25, drill: 6.8 }, { d: 10, p: 1.5, drill: 8.5 }, { d: 12, p: 1.75, drill: 10.2 },
  { d: 14, p: 2, drill: 12 }, { d: 16, p: 2, drill: 14 }, { d: 18, p: 2.5, drill: 15.5 },
  { d: 20, p: 2.5, drill: 17.5 }, { d: 22, p: 2.5, drill: 19.5 }, { d: 24, p: 3, drill: 21 },
  { d: 27, p: 3, drill: 24 }, { d: 30, p: 3.5, drill: 26.5 }, { d: 36, p: 4, drill: 32 },
];

export const FINE_THREADS: ThreadSize[] = [
  { d: 8, p: 1 }, { d: 10, p: 1 }, { d: 10, p: 1.25 }, { d: 12, p: 1.25 }, { d: 12, p: 1.5 },
  { d: 14, p: 1.5 }, { d: 16, p: 1.5 }, { d: 18, p: 1.5 }, { d: 20, p: 1.5 }, { d: 20, p: 2 },
  { d: 24, p: 2 }, { d: 30, p: 2 }, { d: 36, p: 3 },
];

export function threadLabel(t: ThreadSize, fine: boolean): string {
  const d = t.d.toLocaleString('de-DE');
  return fine ? `M${d}×${t.p.toLocaleString('de-DE')}` : `M${d}`;
}
