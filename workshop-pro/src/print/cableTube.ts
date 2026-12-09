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

/**
 * Übliche Leitungen mit ungefährem Außendurchmesser – RICHTWERTE.
 * Herkunft: „ca."-Angaben aus Datenblättern (Klaus Faber, Waskönig+Walter, Lapp, Händlerangaben RS/Rapid; Netzwerk: R&M, Telegärtner-Typ,
 * InLine, EFB, Prysmian), übernommen aus Suchauszügen – die PDFs selbst konnten nicht geöffnet werden. Hersteller weichen voneinander ab
 * (NYM-J 3×1,5: 8,2 mm bei Faber, 9 mm bei Waskönig); darum steht je Größe ein Bereich und die Seite rät zum Nachmessen.
 * Es stehen nur Größen drin, für die ein Wert gefunden wurde – nichts ist hochgerechnet.
 */
export interface CableSize { id: string; label: string; /** Außendurchmesser von–bis in mm */ lo: number; hi: number; src: string }
export interface CableType { id: string; name: string; hint: string; sizes: CableSize[] }
const cs = (label: string, lo: number, hi: number, src: string): CableSize => ({ id: label, label, lo, hi, src });
export const CABLE_TYPES: CableType[] = [
  { id: 'nym', name: 'NYM-J', hint: 'Mantelleitung, fest verlegt (grau)', sizes: [
    cs('3×1,5', 8.2, 9, 'Faber, Waskönig'), cs('3×2,5', 9.4, 10, 'Faber, Waskönig'), cs('5×1,5', 9.5, 10, 'Faber, Waskönig'), cs('5×2,5', 11, 12, 'Faber, Waskönig'),
    cs('5×4', 13.2, 13.2, 'Faber'), cs('5×6', 14.5, 14.5, 'Faber'), cs('5×10', 17.7, 17.7, 'Faber')] },
  { id: 'h05vvf', name: 'H05VV-F', hint: 'Schlauchleitung für Geräte, beweglich', sizes: [
    cs('3G1', 7, 7, 'Händlerangabe Rapid'), cs('3G1,5', 8, 8.2, 'Faber, Händlerangabe RS'), cs('3G2,5', 9.8, 9.8, 'Faber')] },
  { id: 'h07vk', name: 'H07V-K', hint: 'Einzelader, feindrähtig (Schaltschrank)', sizes: [
    cs('6 mm²', 5.3, 5.3, 'Lapp, Händlerangabe RS'), cs('16 mm²', 8.1, 8.1, 'Lapp, Händlerangabe RS')] },
  { id: 'netz', name: 'Netzwerk', hint: 'Verlegekabel Cat.7 S/FTP', sizes: [cs('Cat.7 Verlegekabel', 7.2, 8.6, 'R&M, InLine, EFB, Prysmian u. a.')] },
];
/** Schläuche, die für den ganzen Bereich passen (kleinster zuerst). */
export const tubesForRange = (lo: number, hi: number): TubeSize[] => (lo > 0 && hi >= lo ? TUBES.filter((t) => lo >= t.min && hi <= t.max) : []);
/** Flexibles Band (Brother „Flexible ID", schwarz auf weiß) zum Umwickeln oder als Fahne – Kassette je Breite laut TZe-Liste. */
export const FLEX_TAPES: { mm: number; code: string; format: string }[] = [
  { mm: 6, code: 'TZe-FX211', format: 'band6' }, { mm: 9, code: 'TZe-FX221', format: 'band9' }, { mm: 12, code: 'TZe-FX231', format: 'band12' }, { mm: 18, code: 'TZe-FX241', format: 'band18' }, { mm: 24, code: 'TZe-FX251', format: 'band24' },
];
/** Fahne: ab 9 mm (darunter ist sie nicht lesbar zu falten). Längs aufkleben: bis 18 mm. */
export const flagTapes = () => FLEX_TAPES.filter((t) => t.mm >= 9);
export const alongTapes = () => FLEX_TAPES.filter((t) => t.mm <= 18);
/** Längs aufgeklebt bleibt lesbar, was auf der zugewandten Hälfte liegt: breitestes Band bis zum halben Umfang (reine Geometrie, π · d / 2). */
export const alongWidth = (dia: number): number => { const half = (Math.PI * dia) / 2, ok = alongTapes().filter((t) => t.mm <= half); return (ok[ok.length - 1] ?? alongTapes()[0]).mm; };
