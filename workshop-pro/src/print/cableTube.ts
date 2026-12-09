/**
 * Schrumpfschlauch für eine Leitung aussuchen (Brother HSe 2:1).
 *
 * Empfohlener Außendurchmesser der Leitung je Kassette: Herstellerangabe Brother
 * (Technical Data HSe Tapes / Produktblätter HSe-211 … HSe-251). Die Bereiche überlappen sich –
 * dann passen laut Brother zwei Schläuche. Keine Aussage über Isolation, Zugentlastung oder Temperatur.
 * Druck auf HSe am PT-E560BT ist in FacilityOS nicht an echter Hardware erprobt (siehe ptouch.ts).
 */
export interface TubeSize { /** Breite des flach gelegten Schlauchs in mm */ mm: number; code: string; /** empfohlener Leitungs-Außendurchmesser in mm */ min: number; max: number; format: string }
export const TUBES: TubeSize[] = [
  { mm: 5.8, code: 'HSe-211', min: 1.7, max: 3.2, format: 'hse58' },
  { mm: 8.8, code: 'HSe-221', min: 2.6, max: 5.1, format: 'hse88' },
  { mm: 11.7, code: 'HSe-231', min: 3.6, max: 7.0, format: 'hse117' },
  { mm: 17.7, code: 'HSe-241', min: 5.4, max: 10.6, format: 'hse177' },
  { mm: 23.6, code: 'HSe-251', min: 7.3, max: 14.3, format: 'hse236' },
];
export const TUBE_SOURCE = 'Brother, Technische Daten HSe-Schrumpfschlauch (2:1)';
export const TUBE_MIN = TUBES[0].min, TUBE_MAX = TUBES[TUBES.length - 1].max;
/** Alle Schläuche, in deren empfohlenen Bereich der Durchmesser fällt (kleinster zuerst). */
export const tubesFor = (dia: number): TubeSize[] => (Number.isFinite(dia) && dia > 0 ? TUBES.filter((t) => dia >= t.min && dia <= t.max) : []);
/** Durchmesser aus dem gemessenen Umfang (Maßband um die Leitung): d = U / π, auf 0,1 mm. */
export const diaFromGirth = (girth: number): number => (Number.isFinite(girth) && girth > 0 ? Math.round((girth / Math.PI) * 10) / 10 : 0);
