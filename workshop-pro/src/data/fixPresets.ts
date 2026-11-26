/**
 * Gemeinsame Beispiele „Was soll befestigt werden?“ für den Dübel-Berater (ausführlich, Tab „Dübel & Anker“) und den
 * Befestigungsberater im Einkaufszettel (kompakt). Maße und Gewichte sind BEISPIELWERTE zum Starten – immer auf das
 * eigene Teil anpassen. Aus den Maßen schlägt `planFixings` Anzahl und Lage der Dübel vor.
 */
import type { Mount } from '../calc/anchorAdvisor';
import type { Material, ObjKind } from '../calc/fixingPlan';

export interface FixPreset {
  id: string; label: string; mount: Mount; front: boolean; kind: ObjKind;
  /** Breite, Höhe (an der Decke: Länge), Ausladung in mm */
  B: number; H: number; T: number;
  /** Beispielgewicht samt Inhalt in kg */
  weight: number;
  material?: Material; thickness?: number; shelves?: number; content?: number; doors?: boolean;
}

export const FIX_PRESETS: FixPreset[] = [
  { id: 'bild', label: 'Bild / Uhr', mount: 'flach', front: false, kind: 'frei', B: 600, H: 400, T: 0, weight: 3 },
  { id: 'spiegel', label: 'Spiegel', mount: 'flach', front: false, kind: 'spiegel', B: 800, H: 600, T: 0, weight: 10, material: 'glas', thickness: 5 },
  { id: 'handtuch', label: 'Handtuch- oder Papierhalter', mount: 'flach', front: false, kind: 'frei', B: 600, H: 80, T: 0, weight: 3 },
  { id: 'garderobe', label: 'Garderobe / Hakenleiste', mount: 'ragt', front: true, kind: 'frei', B: 800, H: 150, T: 80, weight: 15 },
  { id: 'regal', label: 'Wandregal', mount: 'ragt', front: false, kind: 'regal', B: 800, H: 200, T: 250, weight: 25, material: 'multiplex', thickness: 25, shelves: 1, content: 20 },
  { id: 'schrank', label: 'Hängeschrank', mount: 'ragt', front: false, kind: 'korpus', B: 800, H: 600, T: 350, weight: 40, material: 'span', thickness: 16, shelves: 1, content: 20, doors: true },
  { id: 'tv', label: 'TV-Wandhalter', mount: 'ragt', front: true, kind: 'frei', B: 400, H: 400, T: 300, weight: 20 },
  { id: 'heizkoerper', label: 'Heizkörper', mount: 'ragt', front: false, kind: 'frei', B: 1000, H: 600, T: 120, weight: 40 },
  { id: 'gardine', label: 'Gardinenstange', mount: 'ragt', front: true, kind: 'frei', B: 2000, H: 60, T: 120, weight: 6 },
  { id: 'kanal', label: 'Kabelkanal / Leiste', mount: 'flach', front: false, kind: 'frei', B: 2000, H: 40, T: 0, weight: 1 },
  { id: 'lampe', label: 'Lampe an der Decke', mount: 'decke', front: false, kind: 'frei', B: 200, H: 200, T: 0, weight: 4 },
];
