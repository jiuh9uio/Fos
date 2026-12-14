/**
 * Gipskartonplatten im Plattenzuschnitt.
 *
 * Formate: nur Formate, die eine Hersteller- oder Händlerseite nennt (Stand der Recherche Dezember 2026). Sie sind
 * „übliche Formate“ – Länge, Breite und Kantenform beim Händler/Hersteller prüfen; nicht jedes Format ist überall lieferbar.
 *
 * Kanten: Die Längskanten sind ab Werk geformt (z. B. HRAK = halbrund abgeflacht, HRK = halbrund), also schon „gefasst“
 * und zum Verspachteln vorbereitet. Die Stirnkanten (kurze Seiten) und jede selbst geschnittene Kante sind scharfkantig
 * (SK) – sie werden vor dem Verspachteln mit dem Kantenhobel angefast. Winkel/Tiefe der Fase gibt die App nicht vor
 * (dazu keine belastbare Quelle) – Herstellerangaben beachten.
 */
import type { SheetLayout } from './panel';

/** Erkennt Gipskarton/Gipsplatten am Werkstoffnamen. */
export const isGipskarton = (material: string) => /gips|\bGK(B|BI|F|FI)\b/i.test(material);

export interface GkFormat {
  id: string;
  /** Umgangssprache: Einmannplatte = schmal, trägt eine Person; Zweimannplatte = 1250 mm breit, zu zweit tragen */
  kind: 'einmann' | 'zweimann';
  label: string;
  length: number;
  width: number;
  thickness: number;
  /** Kantenform der Längskanten ab Werk */
  edge: 'HRAK' | 'HRK';
  /** Herkunft des Formats */
  source: string;
  /** nur bei Händlern gefunden, nicht auf der Herstellerseite */
  unverified?: boolean;
}

export const GK_FORMATS: GkFormat[] = [
  { id: 'e2000', kind: 'einmann', label: 'Einmannplatte 2000 × 600', length: 2000, width: 600, thickness: 12.5, edge: 'HRK', source: 'Knauf Ausbauplatte GKB 12,5 (Händlerangabe 600 × 2000 mm)' },
  { id: 'e2500', kind: 'einmann', label: 'Einmannplatte 2500 × 625', length: 2500, width: 625, thickness: 12.5, edge: 'HRK', source: 'Knauf Ausbauplatte (Knauf Schweiz, 625 × 2500 mm)' },
  { id: 'z2000', kind: 'zweimann', label: 'Zweimannplatte 2000 × 1250', length: 2000, width: 1250, thickness: 12.5, edge: 'HRAK', source: 'Knauf Bauplatte GKB 12,5 (Knauf Deutschland)' },
  { id: 'z2600', kind: 'zweimann', label: 'Zweimannplatte 2600 × 1250', length: 2600, width: 1250, thickness: 12.5, edge: 'HRAK', source: 'Knauf Bauplatte GKB 12,5 (nur Händlerangaben)', unverified: true },
  { id: 'z2750', kind: 'zweimann', label: 'Zweimannplatte 2750 × 1250', length: 2750, width: 1250, thickness: 12.5, edge: 'HRAK', source: 'Knauf Bauplatte GKB 12,5 (Knauf Deutschland)' },
  { id: 'z3000', kind: 'zweimann', label: 'Zweimannplatte 3000 × 1250', length: 3000, width: 1250, thickness: 12.5, edge: 'HRAK', source: 'Knauf Bauplatte GKB 12,5 (Knauf Deutschland)' },
];

export interface GkPartEdges {
  label: string;
  name: string;
  /** Kanten, die auf einer Längskante der Platte liegen (ab Werk gefasst, wenn die Platte gefasst ist) */
  factory: number;
  /** Kanten, die selbst angefast werden müssen */
  cut: number;
  /** Länge der selbst anzufasenden Kanten in mm */
  cutLength: number;
  /** welche Seiten des Teils ab Werk gefasst sind: oben/unten im Plan */
  factorySides: ('oben' | 'unten')[];
}

const ON = 0.5;

/**
 * Welche Kanten eines Teils sind ab Werk gefasst und welche muss man selbst anfasen?
 * Plankoordinaten: x entlang der Plattenlänge, y entlang der Plattenbreite → die Längskanten der Platte liegen bei y = 0
 * und y = Breite. Ist die Platte ungefasst (`gefasst = false`), sind alle Kanten selbst anzufasen.
 */
export function gkEdges(sheet: Pick<SheetLayout, 'width' | 'placements'>, gefasst: boolean): GkPartEdges[] {
  return sheet.placements.map((p) => {
    const sides: ('oben' | 'unten')[] = [];
    if (gefasst && Math.abs(p.y) <= ON) sides.push('oben');
    if (gefasst && Math.abs(p.y + p.h - sheet.width) <= ON) sides.push('unten');
    const cutLength = 2 * p.w + 2 * p.h - sides.length * p.w;
    return { label: p.label, name: p.name, factory: sides.length, cut: 4 - sides.length, cutLength, factorySides: sides };
  });
}

/** Summe der selbst anzufasenden Kantenlänge (mm) über alle Platten. */
export const gkCutLength = (sheets: Pick<SheetLayout, 'width' | 'placements'>[], gefasst: boolean) =>
  sheets.reduce((a, sh) => a + gkEdges(sh, gefasst).reduce((b, e) => b + e.cutLength, 0), 0);
