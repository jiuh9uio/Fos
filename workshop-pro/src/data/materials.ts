/**
 * Rohdichten als Richtwerte (für Gewichtsberechnung).
 * Holz: mittlere Rohdichte bei ca. 12 % Holzfeuchte; natürliche Streuung ±10–20 % ist üblich.
 * Holzwerkstoffe: typischer Bereich, hersteller- und dickenabhängig – Datenblatt hat Vorrang.
 * Metalle/Kunststoffe: übliche Tabellenwerte.
 * Ausführliche Materialangaben (Bearbeitung, Formate) stehen in materialsDb.ts.
 */
export interface DensityEntry {
  id: string;
  label: string;
  group: 'Holz' | 'Holzwerkstoff' | 'Metall' | 'Kunststoff';
  /** kg/m³ – Richtwert */
  density: number;
  /** typischer Bereich kg/m³ */
  range?: [number, number];
}

export const DENSITY_NOTE =
  'Richtwerte. Holz bei ca. 12 % Holzfeuchte mit natürlicher Streuung; Holzwerkstoffe hersteller- und dickenabhängig. Für genaue Gewichte Datenblatt oder Wägung verwenden.';

export const DENSITIES: DensityEntry[] = [
  { id: 'fichte', label: 'Fichte', group: 'Holz', density: 470, range: [400, 520] },
  { id: 'kiefer', label: 'Kiefer', group: 'Holz', density: 520, range: [450, 600] },
  { id: 'laerche', label: 'Lärche', group: 'Holz', density: 590, range: [500, 650] },
  { id: 'buche', label: 'Buche', group: 'Holz', density: 720, range: [650, 780] },
  { id: 'eiche', label: 'Eiche', group: 'Holz', density: 690, range: [620, 760] },
  { id: 'esche', label: 'Esche', group: 'Holz', density: 690, range: [620, 760] },
  { id: 'ahorn', label: 'Ahorn', group: 'Holz', density: 630, range: [560, 700] },
  { id: 'birke', label: 'Birke', group: 'Holz', density: 650, range: [580, 720] },
  { id: 'nussbaum', label: 'Nussbaum', group: 'Holz', density: 680, range: [600, 740] },
  { id: 'mdf', label: 'MDF', group: 'Holzwerkstoff', density: 750, range: [650, 800] },
  { id: 'hdf', label: 'HDF', group: 'Holzwerkstoff', density: 900, range: [800, 1050] },
  { id: 'span', label: 'Spanplatte', group: 'Holzwerkstoff', density: 650, range: [600, 720] },
  { id: 'multiplex', label: 'Multiplex (Birke)', group: 'Holzwerkstoff', density: 700, range: [650, 750] },
  { id: 'sperrholz', label: 'Sperrholz (allgemein)', group: 'Holzwerkstoff', density: 550, range: [400, 700] },
  { id: 'osb', label: 'OSB', group: 'Holzwerkstoff', density: 620, range: [580, 680] },
  { id: 'siebdruck', label: 'Siebdruckplatte', group: 'Holzwerkstoff', density: 700, range: [650, 750] },
  { id: 'alu', label: 'Aluminium', group: 'Metall', density: 2700 },
  { id: 'stahl', label: 'Baustahl', group: 'Metall', density: 7850 },
  { id: 'edelstahl', label: 'Edelstahl (1.4301)', group: 'Metall', density: 7900 },
  { id: 'pmma', label: 'PMMA (Acrylglas)', group: 'Kunststoff', density: 1190 },
  { id: 'pvc', label: 'PVC-U', group: 'Kunststoff', density: 1400, range: [1350, 1450] },
  { id: 'pehd', label: 'PE-HD', group: 'Kunststoff', density: 950, range: [940, 970] },
  { id: 'pom', label: 'POM', group: 'Kunststoff', density: 1410 },
];
