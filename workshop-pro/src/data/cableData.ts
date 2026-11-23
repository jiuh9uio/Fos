/**
 * Strombelastbarkeit PVC-isolierter Kupferleitungen (zulässige Leitertemperatur 70 °C, Umgebung 30 °C)
 * nach Verlegeart – Werte wie in DIN VDE 0298-4 / IEC 60364-5-52 tabelliert.
 *
 * Prüfstand 2026-11: Die Zeilen 1,5 / 2,5 / 4 mm² wurden vollständig, weitere Werte (B2 bis 10 mm²,
 * C bei 6 und 16 mm²) stichprobenartig gegen veröffentlichte Herstellerunterlagen (ABB-Technikinformation
 * „Verlegearten und Strombelastbarkeit … nach DIN VDE 0298-4“) abgeglichen. Die übrigen Werte und die
 * Umrechnungsfaktoren stammen aus Fachwissen und sind NICHT gegen den Normtext geprüft.
 * Maßgeblich ist immer die aktuelle Normausgabe; alle Werte sind im Rechner überschreibbar.
 */
export type LayingMethod = 'A1' | 'A2' | 'B1' | 'B2' | 'C';

export const CROSS_SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25];
/** Zeilen, die vollständig gegen eine veröffentlichte Tabelle abgeglichen wurden */
export const VERIFIED_SECTIONS = [1.5, 2.5, 4];

export const LAYING_METHODS: { id: LayingMethod; label: string }[] = [
  { id: 'A1', label: 'A1 – Aderleitungen im Rohr in wärmegedämmter Wand' },
  { id: 'A2', label: 'A2 – Mantelleitung im Rohr in wärmegedämmter Wand' },
  { id: 'B1', label: 'B1 – Aderleitungen im Rohr / Kanal auf oder in der Wand' },
  { id: 'B2', label: 'B2 – Mantelleitung im Rohr / Kanal auf oder in der Wand' },
  { id: 'C', label: 'C – Mantelleitung direkt auf / in der Wand (unter Putz)' },
];

/** [2 belastete Adern, 3 belastete Adern] je Querschnitt in der Reihenfolge von CROSS_SECTIONS, in A */
export const AMPACITY: Record<LayingMethod, [number[], number[]]> = {
  A1: [[15.5, 19.5, 26, 34, 46, 61, 80], [13.5, 18, 24, 31, 42, 56, 73]],
  A2: [[15.5, 18.5, 25, 32, 43, 57, 75], [13, 17.5, 23, 29, 39, 52, 68]],
  B1: [[17.5, 24, 32, 41, 57, 76, 101], [15.5, 21, 28, 36, 50, 68, 89]],
  B2: [[16.5, 23, 30, 38, 52, 69, 90], [15, 20, 27, 34, 46, 62, 80]],
  C: [[19.5, 27, 36, 46, 63, 85, 112], [17.5, 24, 32, 41, 57, 76, 96]],
};

/** Umrechnungsfaktor Umgebungstemperatur für PVC (70 °C) – nicht gegen Normtext geprüft */
export const TEMP_FACTORS: { temp: number; factor: number }[] = [
  { temp: 10, factor: 1.22 }, { temp: 15, factor: 1.17 }, { temp: 20, factor: 1.12 }, { temp: 25, factor: 1.06 },
  { temp: 30, factor: 1.0 }, { temp: 35, factor: 0.94 }, { temp: 40, factor: 0.87 }, { temp: 45, factor: 0.79 },
  { temp: 50, factor: 0.71 }, { temp: 55, factor: 0.61 }, { temp: 60, factor: 0.5 },
];

/** Umrechnungsfaktor Häufung, gebündelt verlegt (Rohr, Kanal, direkt aneinander) – nicht gegen Normtext geprüft */
export const GROUP_FACTORS = [1.0, 0.8, 0.7, 0.65, 0.6, 0.57, 0.54, 0.52, 0.5];

export const BREAKER_RATINGS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63];
/** Vielfaches von In, bei dem der Kurzschlussauslöser sicher anspricht (obere Grenze nach EN 60898-1) */
export const BREAKER_TRIP: Record<'B' | 'C' | 'D', number> = { B: 5, C: 10, D: 20 };
