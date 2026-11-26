/**
 * Gemeinsame Mengenformeln für Fliesen: Stückzahl inkl. Verschnitt, Fliesenkleber, Fugenmörtel und Sockelfliesen.
 * Genutzt von den Schnellrechnern unter „Bau & Ausbau → Fliesen & Boden“, vom Einzelraum-Fliesenplan und vom
 * Grundriss-Planer (Einkaufsliste) – dieselbe Eingabe ergibt so überall dieselbe Menge.
 * Verbrauchswerte (kg/m², Dichte) sind immer Eingaben laut Datenblatt; Zuschläge sind Erfahrungswerte und ebenfalls Eingaben.
 * Maße der Fliesen in mm, Flächen in m².
 */

/** Aufrunden mit Toleranz gegen Gleitkomma-Rauschen (12,000000001 → 12). */
export const roundUp = (v: number) => Math.ceil(v - 1e-9);

/** Stückzahl inkl. Verschnittzuschlag: aufrunden(Stück · (1 + Zuschlag)). Gilt für gezählte und für gerechnete Stückzahlen. */
export function withWaste(pieces: number, wastePercent: number): number {
  return roundUp(pieces * (1 + wastePercent / 100));
}

export interface TileAreaInput {
  /** Verlegefläche in m² */
  area: number;
  /** Fliesenlänge und -breite in mm */
  length: number; width: number;
  /** Fugenbreite in mm (0 = ohne Fuge, rechnet zur sicheren Seite) */
  joint: number;
  wastePercent: number;
}
export interface TileAreaResult {
  /** Rasterfläche je Fliese inkl. einer Fugenbreite in m² */
  gridArea: number;
  /** rechnerische Stückzahl ohne Zuschlag (nicht gerundet) */
  net: number;
  /** Stückzahl inkl. Zuschlag, aufgerundet */
  count: number;
  /** Fläche inkl. Zuschlag in m² (Fläche · (1 + Zuschlag)) */
  areaWithWaste: number;
  /** Fliesenfläche der Einkaufsmenge in m² (ohne Fuge) */
  purchaseArea: number;
}

/** Fliesen aus der Fläche: Fläche / ((L + Fuge) · (B + Fuge)) · (1 + Zuschlag), aufgerundet. */
export function tilesForArea(i: TileAreaInput): TileAreaResult {
  const gridArea = ((i.length + i.joint) * (i.width + i.joint)) / 1e6;
  const net = i.area / gridArea;
  const count = withWaste(net, i.wastePercent);
  return { gridArea, net, count, areaWithWaste: i.area * (1 + i.wastePercent / 100), purchaseArea: (count * i.length * i.width) / 1e6 };
}

/** Fliesenkleber: Menge = Fläche · Verbrauch (Datenblatt) · (1 + Zuschlag); Säcke aufgerundet. */
export function tileAdhesive(i: { area: number; perM2: number; wastePercent: number; bag: number }): { kg: number; bags: number } {
  const kg = i.area * i.perM2 * (1 + i.wastePercent / 100);
  return { kg, bags: roundUp(kg / i.bag) };
}

/** Fugenmörtelverbrauch in kg/m² = (L + B) / (L · B) · Fugenbreite · Fugentiefe · Dichte (Maße mm, Dichte kg/dm³). */
export function groutPerM2(i: { length: number; width: number; joint: number; depth: number; density: number }): number {
  return ((i.length + i.width) / (i.length * i.width)) * i.joint * i.depth * i.density;
}

/** Fugenmörtel: Menge = Fläche · Verbrauch je m² · (1 + Zuschlag); Gebinde aufgerundet. */
export function tileGrout(i: { area: number; length: number; width: number; joint: number; depth: number; density: number; wastePercent: number; bag: number }): { perM2: number; kg: number; units: number } {
  const perM2 = groutPerM2(i);
  const kg = i.area * perM2 * (1 + i.wastePercent / 100);
  return { perM2, kg, units: roundUp(kg / i.bag) };
}

/** Sockelfliesen: aufrunden(Sockellänge / Länge einer Sockelfliese · (1 + Zuschlag)); Längen in mm. Fugen vernachlässigt (sichere Seite). */
export function skirtingTiles(runLength: number, tileLength: number, wastePercent: number): number {
  return withWaste(runLength / tileLength, wastePercent);
}
