/**
 * Roter Faden eines Projekts: vom Aufmaß bis zu den Kosten. Jeder Schritt bekommt seinen Stand aus den Daten,
 * die das Projekt schon hat – nichts wird doppelt eingegeben:
 *   1 Aufmaß (Laser / Grundriss) → 2 Raum im Gebäude → 3 Planen (Rechner) → 4 Zuschnitt → 5 Einkauf (Lager abgezogen) → 6 Kosten.
 * Reine Logik; die Seite liefert die Eingaben.
 */
export type FlowState = 'fertig' | 'offen' | 'entfaellt';
export type FlowStepId = 'aufmass' | 'raum' | 'planen' | 'zuschnitt' | 'einkauf' | 'kosten';
export interface FlowStep { id: FlowStepId; title: string; text: string; state: FlowState }

export interface FlowInput {
  /** Projekt bezieht sich auf einen Raum (Raum-, Streich-, Verkleiden-Projekt …) */
  roomProject: boolean;
  /** Bodenfläche in m² aus dem Projekt-Grundriss (falls vorhanden) */
  floorArea: number | null;
  /** verknüpfter Raum mit Etage */
  hotelRoom: { name: string; floor: string } | null;
  /** Raum ist im Etagen-Grundriss gezeichnet */
  sketched: boolean;
  /** Module mit gespeicherten Berechnungen oder Einkaufslisten aus Rechnern (Anzeigenamen) */
  planned: string[];
  /** Zuschnitt ist Teil des Projekts (Boden, Möbel, Zuschnitt, Unterkonstruktion …) und schon gerechnet */
  cutRelevant: boolean; cutDone: boolean;
  /** Einkaufslisten des Projekts */
  lists: number; positions: number; fromStock: number;
  /** Projektkosten */
  material: number; missingPrices: number; hours: number; rate: number;
}

export interface ProjectCost { material: number; labor: number; total: number }
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Projektkosten = Material (laut Einkauf, nach Lagerabzug) + Arbeitszeit × Stundensatz. */
export function projectCost(material: number, hours: number, rate: number): ProjectCost {
  const m = Number.isFinite(material) && material > 0 ? material : 0;
  const l = Number.isFinite(hours) && Number.isFinite(rate) && hours > 0 && rate > 0 ? hours * rate : 0;
  return { material: r2(m), labor: r2(l), total: r2(m + l) };
}

const eur = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const qm = (v: number) => `${v.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m²`;

export function projectFlow(i: FlowInput): FlowStep[] {
  const cost = projectCost(i.material, i.hours, i.rate);
  return [
    {
      id: 'aufmass', title: 'Raum vermessen',
      state: !i.roomProject ? 'entfaellt' : i.floorArea || i.sketched ? 'fertig' : 'offen',
      text: !i.roomProject ? 'Kein Raum nötig' : i.floorArea ? `${qm(i.floorArea)} Boden – Maße übernommen` : 'Mit dem Laser Wand für Wand messen – Werte landen direkt im Grundriss',
    },
    {
      id: 'raum', title: 'Raum im Gebäude speichern',
      state: !i.roomProject && !i.hotelRoom ? 'entfaellt' : i.hotelRoom && i.sketched ? 'fertig' : 'offen',
      text: i.hotelRoom ? `${i.hotelRoom.name}${i.hotelRoom.floor ? `, ${i.hotelRoom.floor}` : ''}${i.sketched ? ' – Grundriss hinterlegt' : ' – Grundriss noch nicht gezeichnet'}` : i.roomProject ? 'Raum wählen und im Etagen-Grundriss einzeichnen' : 'Kein Raum nötig',
    },
    {
      id: 'planen', title: 'Planen und rechnen',
      state: i.planned.length ? 'fertig' : 'offen',
      text: i.planned.length ? i.planned.join(', ') : 'Im Rechner „Im Projekt speichern“ oder die Liste auf den Einkaufszettel legen',
    },
    {
      id: 'zuschnitt', title: 'Zuschnitt optimieren',
      state: !i.cutRelevant ? 'entfaellt' : i.cutDone ? 'fertig' : 'offen',
      text: !i.cutRelevant ? 'Nichts zuzuschneiden' : i.cutDone ? 'Schnittplan mit wenig Verschnitt gerechnet' : 'Teile und Längen auf Platten bzw. Standardlängen verteilen',
    },
    {
      id: 'einkauf', title: 'Einkaufsliste erstellen',
      state: i.lists ? 'fertig' : 'offen',
      text: i.lists ? `${i.positions} ${i.positions === 1 ? 'Position' : 'Positionen'}${i.fromStock ? `, ${i.fromStock} aus dem Lager` : ''}` : 'Material aus den Rechnern – vorhandener Lagerbestand wird abgezogen',
    },
    {
      id: 'kosten', title: 'Projektkosten berechnen',
      state: cost.total > 0 ? 'fertig' : 'offen',
      text: cost.total > 0 ? `${eur(cost.total)} (Material ${eur(cost.material)}${cost.labor ? ` + Arbeit ${eur(cost.labor)}` : ''})${i.missingPrices ? ` – ${i.missingPrices} ${i.missingPrices === 1 ? 'Position' : 'Positionen'} ohne Preis` : ''}` : 'Material und Arbeitszeit kalkulieren',
    },
  ];
}
/** Nächster offener Schritt (für „Weiter mit …“). */
export const nextFlowStep = (steps: FlowStep[]) => steps.find((s) => s.state === 'offen') ?? null;
