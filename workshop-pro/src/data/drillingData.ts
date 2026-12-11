/**
 * Richtwerte Schnittgeschwindigkeit Bohren.
 *
 * WICHTIG: Alle Werte sind allgemeine Werkstatt-Richtwerte (Größenordnungen aus üblicher
 * Fachliteratur und Werkstattpraxis für HSS- bzw. WS/CV-Werkzeuge) und NICHT normativ und
 * NICHT herstellergeprüft. Sie dienen als Startwert. Verbindlich sind die Angaben des
 * Werkzeugherstellers und die Höchstdrehzahl von Werkzeug und Maschine.
 */
export type DrillMaterialId = 'weichholz' | 'hartholz' | 'mdf' | 'multiplex' | 'aluminium' | 'stahl' | 'edelstahl' | 'kunststoff';
export type DrillToolId = 'spiral' | 'holzspiral' | 'forstner' | 'schlangen' | 'flachfraes' | 'lochsaege' | 'stufen';

export interface DrillMaterial { id: DrillMaterialId; label: string; note?: string }
export interface DrillTool { id: DrillToolId; label: string; group: 'metall' | 'holz' | 'universal'; tipAngle: number; note: string }

export const DRILL_MATERIALS: DrillMaterial[] = [
  { id: 'weichholz', label: 'Weichholz (Fichte, Kiefer …)' },
  { id: 'hartholz', label: 'Hartholz (Buche, Eiche …)' },
  { id: 'mdf', label: 'MDF' },
  { id: 'multiplex', label: 'Multiplex / Sperrholz' },
  { id: 'aluminium', label: 'Aluminium (Knetlegierung)', note: 'Schmierung (z. B. Spiritus/Schneidöl) empfohlen.' },
  { id: 'stahl', label: 'Baustahl (unlegiert)', note: 'Kühlschmierstoff verwenden.' },
  { id: 'edelstahl', label: 'Edelstahl (austenitisch)', note: 'Niedrige Drehzahl, kräftiger gleichmäßiger Vorschub, Kühlschmierstoff. Kaltverfestigung vermeiden.' },
  { id: 'kunststoff', label: 'Kunststoffe (Thermoplaste)', note: 'Wärmeentwicklung begrenzen, oft entspanen; Material kann schmelzen.' },
];

export const DRILL_TOOLS: DrillTool[] = [
  { id: 'spiral', label: 'Spiralbohrer (HSS, Metall)', group: 'metall', tipAngle: 118, note: 'Standard-Spitzenwinkel 118° (Typ N).' },
  { id: 'holzspiral', label: 'Holzspiralbohrer (Zentrierspitze)', group: 'holz', tipAngle: 180, note: 'Zentrierspitze und Vorschneider – nur für Holz und Holzwerkstoffe.' },
  { id: 'forstner', label: 'Forstnerbohrer', group: 'holz', tipAngle: 180, note: 'Für Sacklöcher mit ebenem Grund; große Durchmesser nur im Bohrständer.' },
  { id: 'schlangen', label: 'Schlangenbohrer', group: 'holz', tipAngle: 180, note: 'Einzugsgewinde bestimmt den Vorschub – niedrige Drehzahl.' },
  { id: 'flachfraes', label: 'Flachfräsbohrer', group: 'holz', tipAngle: 180, note: 'Hohe Drehzahl, geringer Druck.' },
  { id: 'lochsaege', label: 'Lochsäge', group: 'universal', tipAngle: 180, note: 'Schnittgeschwindigkeit bezieht sich auf den Sägedurchmesser.' },
  { id: 'stufen', label: 'Stufenbohrer', group: 'metall', tipAngle: 118, note: 'Drehzahl nach dem größten zu bohrenden Stufendurchmesser wählen. Für Bleche.' },
];

export interface VcRange { min: number; max: number }

export const VC_SOURCE = 'Allgemeiner Werkstatt-Richtwert – nicht normativ, nicht herstellergeprüft';

/** vc in m/min; fehlender Eintrag = keine Empfehlung hinterlegt bzw. Kombination ungeeignet. */
export const VC_TABLE: Record<DrillToolId, Partial<Record<DrillMaterialId, VcRange>>> = {
  spiral: {
    weichholz: { min: 40, max: 80 }, hartholz: { min: 30, max: 60 }, mdf: { min: 30, max: 60 }, multiplex: { min: 30, max: 60 },
    aluminium: { min: 40, max: 80 }, stahl: { min: 20, max: 30 }, edelstahl: { min: 6, max: 12 }, kunststoff: { min: 20, max: 40 },
  },
  holzspiral: { weichholz: { min: 60, max: 120 }, hartholz: { min: 40, max: 80 }, mdf: { min: 40, max: 80 }, multiplex: { min: 40, max: 80 } },
  forstner: { weichholz: { min: 60, max: 100 }, hartholz: { min: 30, max: 60 }, mdf: { min: 30, max: 60 }, multiplex: { min: 30, max: 60 } },
  schlangen: { weichholz: { min: 20, max: 40 }, hartholz: { min: 15, max: 30 } },
  flachfraes: { weichholz: { min: 60, max: 120 }, hartholz: { min: 40, max: 80 }, mdf: { min: 40, max: 80 }, multiplex: { min: 40, max: 80 } },
  lochsaege: {
    weichholz: { min: 40, max: 80 }, hartholz: { min: 30, max: 60 }, mdf: { min: 30, max: 60 }, multiplex: { min: 30, max: 60 },
    aluminium: { min: 30, max: 60 }, stahl: { min: 10, max: 20 }, edelstahl: { min: 5, max: 10 }, kunststoff: { min: 20, max: 40 },
  },
  stufen: { aluminium: { min: 30, max: 60 }, stahl: { min: 15, max: 25 }, edelstahl: { min: 5, max: 10 }, kunststoff: { min: 20, max: 40 } },
};

const METALS: DrillMaterialId[] = ['aluminium', 'stahl', 'edelstahl'];
/** Holzbohrer (Zentrierspitze, Vorschneider) sind nicht für Metall gebaut – dafür wird nichts gerechnet, auch nicht mit eigener Schnittgeschwindigkeit. */
export const unsuitable = (tool: DrillToolId, material: DrillMaterialId): boolean => DRILL_TOOLS.find((t) => t.id === tool)?.group === 'holz' && METALS.includes(material);
export function vcRange(tool: DrillToolId, material: DrillMaterialId): VcRange | null {
  return VC_TABLE[tool][material] ?? null;
}
