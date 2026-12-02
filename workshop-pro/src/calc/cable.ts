/**
 * Leitungsdimensionierung für Endstromkreise mit Leitungsschutzschalter (TN-System, Kupfer, PVC).
 * Geprüft werden je Querschnitt drei Bedingungen:
 *   1. Überlastschutz:      Ib ≤ In ≤ Iz        mit Iz = Tabellenwert · f_Temperatur · f_Häufung
 *                           (I2 ≤ 1,45 · Iz ist bei LS-Schaltern nach EN 60898-1 mit In ≤ Iz erfüllt)
 *   2. Spannungsfall:       Δu = k · L · Ib · cos φ / (κ · A) / U ≤ Grenzwert   (k = 2 bzw. √3)
 *   3. Abschaltbedingung:   Zs = Zv + 2 · L / (κ · A) · 1,24 ≤ U0 / Ia   mit Ia = 5 / 10 / 20 · In (B / C / D)
 *                           (Faktor 1,24: Leiterwiderstand bei 80 °C; Schutzleiter gleicher Querschnitt)
 * Nicht berücksichtigt: Selektivität, Kurzschlussfestigkeit (k²S² ≥ I²t), Schmelzsicherungen,
 * Oberschwingungen, andere Isolierstoffe/Verlegearten. Ergebnis ist ein Bemessungsvorschlag –
 * Verantwortung und Prüfung (Messung nach DIN VDE 0100-600) liegen bei der Elektrofachkraft.
 */
import { CalcError, requireNonNegative, requirePositive } from '../core/num';
import { AMPACITY, BREAKER_RATINGS, BREAKER_TRIP, CROSS_SECTIONS, GROUP_FACTORS, TEMP_FACTORS, type LayingMethod } from '../data/cableData';

export interface CableInput {
  phases: 1 | 3;
  /** Betriebsstrom Ib in A */
  current: number;
  cosPhi: number;
  /** einfache Leitungslänge in m */
  length: number;
  method: LayingMethod;
  ambientTemp: number;
  /** Anzahl gebündelt verlegter Stromkreise (inkl. diesem) */
  circuits: number;
  /** eigener Gesamtfaktor statt Tabellenfaktoren; NaN = Tabellen verwenden */
  factorOverride: number;
  /** Nennstrom der Schutzeinrichtung; 0 = automatisch kleinster passender */
  breaker: number;
  characteristic: 'B' | 'C' | 'D';
  dropLimitPercent: number;
  /** Schleifenimpedanz bis zum Verteiler (Vorimpedanz) in Ω */
  sourceImpedance: number;
  kappa: number;
}

export interface CableRow {
  area: number;
  tableValue: number;
  iz: number;
  overloadOk: boolean;
  dropVolt: number;
  dropPercent: number;
  dropOk: boolean;
  zs: number;
  ik: number;
  tripOk: boolean;
  ok: boolean;
}

export interface CableResult {
  breaker: number;
  loaded: 2 | 3;
  factorTemp: number;
  factorGroup: number;
  factor: number;
  tripCurrent: number;
  zsMax: number;
  voltage: number;
  rows: CableRow[];
  chosen: CableRow | null;
  /** maximale Länge des gewählten Querschnitts nach Spannungsfall bzw. Abschaltbedingung */
  maxLengthDrop: number;
  maxLengthTrip: number;
  steps: string[];
  warnings: string[];
}

export function tempFactor(temp: number): number {
  const t = TEMP_FACTORS.find((x) => x.temp >= temp - 1e-9);
  if (!t || temp < 0) throw new CalcError('Umgebungstemperatur außerhalb der hinterlegten Faktoren (bis 60 °C).');
  return t.factor; // nächsthöhere Stufe → sichere Seite
}

export function groupFactor(circuits: number): number {
  if (!Number.isInteger(circuits) || circuits < 1) throw new CalcError('Anzahl Stromkreise muss eine ganze Zahl ≥ 1 sein.');
  if (circuits > GROUP_FACTORS.length) throw new CalcError(`Häufungsfaktoren sind nur bis ${GROUP_FACTORS.length} Stromkreise hinterlegt – eigenen Faktor eingeben.`);
  return GROUP_FACTORS[circuits - 1];
}

export function dimensionCable(i: CableInput): CableResult {
  const ib = requirePositive(i.current, 'Betriebsstrom');
  const L = requirePositive(i.length, 'Leitungslänge');
  const kappa = requirePositive(i.kappa, 'Leitfähigkeit');
  const zv = requireNonNegative(i.sourceImpedance, 'Vorimpedanz');
  const lim = requirePositive(i.dropLimitPercent, 'Zulässiger Spannungsfall');
  if (!(i.cosPhi > 0 && i.cosPhi <= 1)) throw new CalcError('cos φ muss zwischen 0 und 1 liegen.');
  if (!AMPACITY[i.method]) throw new CalcError('Unbekannte Verlegeart.');
  const override = Number.isFinite(i.factorOverride);
  if (override && !(i.factorOverride > 0 && i.factorOverride <= 1.3)) throw new CalcError('Eigener Faktor muss zwischen 0 und 1,3 liegen.');
  const factorTemp = override ? 1 : tempFactor(i.ambientTemp);
  const factorGroup = override ? 1 : groupFactor(i.circuits);
  const factor = override ? i.factorOverride : factorTemp * factorGroup;

  let breaker = i.breaker;
  if (!breaker) {
    const b = BREAKER_RATINGS.find((r) => r >= ib - 1e-9);
    if (!b) throw new CalcError(`Betriebsstrom über ${BREAKER_RATINGS[BREAKER_RATINGS.length - 1]} A – außerhalb des abgebildeten Bereichs.`);
    breaker = b;
  } else if (breaker < ib - 1e-9) throw new CalcError('Der Nennstrom der Schutzeinrichtung ist kleiner als der Betriebsstrom (Ib ≤ In verletzt).');

  const loaded: 2 | 3 = i.phases === 3 ? 3 : 2;
  const U = i.phases === 3 ? 400 : 230;
  const U0 = 230;
  const k = i.phases === 3 ? Math.sqrt(3) : 2;
  const tripCurrent = BREAKER_TRIP[i.characteristic] * breaker;
  const zsMax = U0 / tripCurrent;
  const rows: CableRow[] = CROSS_SECTIONS.map((area, idx) => {
    const tableValue = AMPACITY[i.method][loaded === 2 ? 0 : 1][idx];
    const iz = tableValue * factor;
    const dropVolt = (k * L * ib * i.cosPhi) / (kappa * area);
    const dropPercent = (dropVolt / U) * 100;
    const zs = zv + ((2 * L) / (kappa * area)) * 1.24;
    const overloadOk = breaker <= iz + 1e-9;
    const dropOk = dropPercent <= lim + 1e-9;
    const tripOk = zs <= zsMax + 1e-9;
    return { area, tableValue, iz, overloadOk, dropVolt, dropPercent, dropOk, zs, ik: U0 / zs, tripOk, ok: overloadOk && dropOk && tripOk };
  });
  const chosen = rows.find((r) => r.ok) ?? null;
  const fm = (v: number, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
  const warnings: string[] = [];
  if (!chosen) warnings.push('Kein Querschnitt bis 25 mm² erfüllt alle drei Bedingungen – Strom, Länge, Schutzeinrichtung oder Verlegeart ändern bzw. gesondert bemessen.');
  if (zsMax <= zv) warnings.push('Die Vorimpedanz allein ist bereits größer als die zulässige Schleifenimpedanz – Abschaltbedingung mit dieser Schutzeinrichtung nicht erfüllbar.');
  // Spannungsfall mit betriebswarmem Leiter: gleicher Faktor 1,24 wie bei Zs (IEC 60364-5-52 Anhang G rechnet mit 1,25 · ρ20)
  if (chosen && chosen.dropPercent * 1.24 > lim + 1e-9) warnings.push(`Mit betriebswarmem Leiter (Widerstand × 1,24, wie bei Zs) läge der Spannungsfall bei ${String(Math.round(chosen.dropPercent * 124) / 100).replace('.', ',')} % und damit über ${String(lim).replace('.', ',')} %. Bei Dauerlast den nächstgrößeren Querschnitt wählen.`);
  if (chosen && chosen.area < 1.5 + 1e-9 && breaker > 16) warnings.push('1,5 mm² mit mehr als 16 A abgesichert – Ergebnis kritisch prüfen.');
  const a = chosen?.area ?? 0;
  return {
    breaker, loaded, factorTemp, factorGroup, factor, tripCurrent, zsMax, voltage: U, rows, chosen,
    maxLengthDrop: chosen ? ((lim / 100) * U * kappa * a) / (k * ib * i.cosPhi) : 0,
    maxLengthTrip: chosen && zsMax > zv ? ((zsMax - zv) * kappa * a) / (2 * 1.24) : 0,
    steps: [
      `Schutzeinrichtung: In = ${breaker} A (${i.characteristic}) ≥ Ib = ${fm(ib)} A`,
      override ? `Umrechnungsfaktor (eigene Vorgabe) f = ${fm(factor, 3)}` : `Umrechnungsfaktoren: Temperatur ${fm(factorTemp)} · Häufung ${fm(factorGroup)} = ${fm(factor, 3)}`,
      `Abschaltstrom Ia = ${BREAKER_TRIP[i.characteristic]} · ${breaker} = ${tripCurrent} A → Zs,max = 230 V / ${tripCurrent} A = ${fm(zsMax, 3)} Ω`,
      ...(chosen ? [
        `Gewählt ${fm(a, 1)} mm²: Iz = ${fm(chosen.tableValue, 1)} · ${fm(factor, 3)} = ${fm(chosen.iz, 1)} A ≥ In`,
        `Δu = ${i.phases === 3 ? '1,732' : '2'} · ${fm(L)} · ${fm(ib)} · ${fm(i.cosPhi)} / (${kappa} · ${fm(a, 1)}) = ${fm(chosen.dropVolt)} V = ${fm(chosen.dropPercent)} %`,
        `Zs = ${fm(zv, 3)} + 2 · ${fm(L)} / (${kappa} · ${fm(a, 1)}) · 1,24 = ${fm(chosen.zs, 3)} Ω → Ik = 230 / ${fm(chosen.zs, 3)} = ${fm(chosen.ik, 0)} A`,
      ] : []),
    ],
    warnings,
  };
}
