/**
 * Anzugsmoment metrischer Stahlschrauben – Berechnung nach dem Ansatz der VDI 2230
 * (Kellermann/Klein), keine Tabellenwerte.
 *
 *   Montagevorspannkraft bei Ausnutzung ν der Streckgrenze (Zug + Torsion, Gestaltänderungshypothese):
 *     F_M = ν · Rp0,2 · A_0 / √(1 + 3 · [ (3/2) · (d2 / d0) · (P / (π · d2) + 1,155 · μ_G) ]²)
 *     mit d0 = (d2 + d3) / 2 und A_0 = π / 4 · d0²
 *   Anzugsmoment:
 *     M_A = F_M · (0,16 · P + 0,58 · d2 · μ_G + (D_Km / 2) · μ_K)
 *   Vereinfachung: wirksamer Reibdurchmesser der Kopfauflage D_Km ≈ 1,3 · d (Sechskant-/Zylinderschraube).
 *
 * Gültigkeit: Stahlschrauben mit Regelgewinde in metallischen Verbindungen. Die Reibungszahl bestimmt
 * das Ergebnis maßgeblich und ist in der Praxis unsicher (Schmierung, Oberfläche). Herstellerangaben
 * und Konstruktionsvorgaben haben Vorrang. Nicht für Holz, Kunststoff, Sanitär- oder Radverschraubungen.
 */
import { CalcError, requirePositive } from '../core/num';
import { threadGeometry } from './threads';

export interface StrengthClass { id: string; label: string; rp: (d: number) => number }

/** Mindest-Streckgrenze bzw. 0,2-%-Dehngrenze in N/mm² (Nennwerte der Festigkeitsklassen nach ISO 898-1 / ISO 3506-1). */
export const STRENGTH_CLASSES: StrengthClass[] = [
  { id: '4.6', label: '4.6', rp: () => 240 },
  { id: '5.6', label: '5.6', rp: () => 300 },
  { id: '8.8', label: '8.8', rp: (d) => (d <= 16 ? 640 : 660) },
  { id: '10.9', label: '10.9', rp: () => 940 },
  { id: '12.9', label: '12.9', rp: () => 1100 },
  { id: 'A2-70', label: 'A2-70 / A4-70 (Edelstahl)', rp: () => 450 },
];

export interface BoltTorque { preload: number; torque: number; d0: number; rp: number }

export function boltTorque(d: number, p: number, rp: number, muThread: number, muHead: number, utilization = 0.9): BoltTorque {
  const g = threadGeometry(d, p);
  requirePositive(rp, 'Streckgrenze');
  if (!(muThread >= 0.04 && muThread <= 0.4) || !(muHead >= 0.04 && muHead <= 0.4)) throw new CalcError('Reibungszahlen müssen zwischen 0,04 und 0,40 liegen.');
  if (!(utilization > 0 && utilization <= 1)) throw new CalcError('Ausnutzung muss zwischen 0 und 100 % liegen.');
  const d0 = (g.d2 + g.d3) / 2;
  const a0 = (Math.PI / 4) * d0 * d0;
  const k = 1.5 * (g.d2 / d0) * (p / (Math.PI * g.d2) + 1.155 * muThread);
  const preload = (utilization * rp * a0) / Math.sqrt(1 + 3 * k * k); // N
  const torque = (preload * (0.16 * p + 0.58 * g.d2 * muThread + ((1.3 * d) / 2) * muHead)) / 1000; // Nm
  return { preload, torque, d0, rp };
}
