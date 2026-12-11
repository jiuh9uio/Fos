/**
 * Bewertung der Leitungsbemessung in Klartext. Drei Stufen, nie „sicher“ oder „freigegeben“:
 * die Rechnung ist ein Vorschlag – nachgewiesen wird nach dem Errichten durch Messung (DIN VDE 0100-600).
 */
import type { CableInput, CableResult } from './cable';
import { VERIFIED_SECTIONS } from '../data/cableData';

export type CableLevel = 'erfuellt' | 'vorbehalt' | 'nicht';
export interface CableVerdict { level: CableLevel; title: string; points: string[] }

const de = (n: number, d = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: d });
/** Beispielwert der Vorimpedanz im Formular – solange er drinsteht, ist die Abschaltbedingung nur angenommen. */
export const EXAMPLE_ZV = 0.3;

export function cableVerdict(s: CableInput, r: CableResult): CableVerdict {
  if (!r.chosen) {
    const reasons = r.rows.length ? [
      !r.rows.some((x) => x.overloadOk) && 'Kein Querschnitt trägt den Strom der Schutzeinrichtung (In ≤ Iz).',
      !r.rows.some((x) => x.dropOk) && `Der Spannungsfall bleibt bei jedem Querschnitt über ${de(s.dropLimitPercent)} % – Leitung kürzer oder Grenze prüfen.`,
      !r.rows.some((x) => x.tripOk) && 'Die Abschaltbedingung wird bei keinem Querschnitt erreicht – Schleifenimpedanz zu hoch (Länge, Vorimpedanz, Charakteristik).',
    ].filter((x): x is string => !!x) : [];
    return { level: 'nicht', title: 'Nicht erfüllt: Kein Querschnitt bis 25 mm² erfüllt alle drei Bedingungen.', points: [...reasons, 'Hier nicht weiterplanen – Eingaben prüfen oder die Elektrofachkraft fragen.'] };
  }
  const c = r.chosen, notes: string[] = [];
  if (!VERIFIED_SECTIONS.includes(c.area)) notes.push(`Der Tabellenwert für ${de(c.area)} mm² ist nicht gegen den Normtext geprüft.`);
  if (!Number.isFinite(s.factorOverride) && (r.factorTemp !== 1 || r.factorGroup !== 1)) notes.push(`Temperatur- bzw. Häufungsfaktor (zusammen ${de(r.factor, 3)}) sind nicht gegen den Normtext geprüft.`);
  if (Math.abs(s.sourceImpedance - EXAMPLE_ZV) < 1e-9) notes.push(`Die Schleifenimpedanz bis zum Verteiler ist noch der Beispielwert ${de(EXAMPLE_ZV)} Ω – gemessenen oder vom Netzbetreiber genannten Wert eintragen, sonst ist die Abschaltung nur angenommen.`);
  const checks = [
    `Überlast: Ib ${de(s.current)} A ≤ In ${r.breaker} A ≤ Iz ${de(c.iz)} A`,
    `Spannungsfall: ${de(c.dropPercent, 2)} % ≤ ${de(s.dropLimitPercent)} %`,
    `Abschaltung: Zs ${de(c.zs, 3)} Ω ≤ ${de(r.zsMax, 3)} Ω (gerechnet)`,
  ];
  const tail = 'Das ist ein Rechenergebnis, kein Nachweis: Nach dem Errichten misst die Elektrofachkraft Schleifenimpedanz und Isolation.';
  return notes.length
    ? { level: 'vorbehalt', title: `Rechnerisch erfüllt mit ${de(c.area)} mm² – mit Vorbehalt.`, points: [...checks, ...notes, tail] }
    : { level: 'erfuellt', title: `Rechnerisch erfüllt mit ${de(c.area)} mm².`, points: [...checks, tail] };
}
