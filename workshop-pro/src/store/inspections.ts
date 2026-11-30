/** Elektro-Messprotokolle (Dokumentation von Sichtprüfung und Messwerten je Stromkreis). */
import { DEFAULT_LIMITS, type CircuitRow, type InspectionLimits } from '../calc/inspection';
import { today } from '../calc/maintenance';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

export type InspectionKind = 'erstpruefung' | 'wiederholung' | 'aenderung';
export const KIND_LABELS: Record<InspectionKind, string> = { erstpruefung: 'Erstprüfung', wiederholung: 'Wiederholungsprüfung', aenderung: 'Prüfung nach Änderung / Instandsetzung' };

export interface VisualItem { id: string; text: string; state: '' | 'io' | 'nio' | 'na' }
export interface Inspection {
  id: string;
  title: string;
  kind: InspectionKind;
  date: string;
  object: string;
  client: string;
  inspector: string;
  /** Messgerät: Freitext oder Verweis auf ein Messgerät im Inventar */
  device: string;
  deviceAssetId: string;
  /** dokumentierte Anlage im Inventar */
  assetId: string;
  network: string;
  limits: InspectionLimits;
  visual: VisualItem[];
  circuits: CircuitRow[];
  notes: string;
  /** Gesamtbeurteilung – ausschließlich vom Prüfer gesetzt */
  result: '' | 'ohne' | 'mit' | 'nicht';
}

/** Übliche Punkte der Sichtprüfung als editierbare Vorlage – keine vollständige Normcheckliste. */
const VISUAL_DEFAULT = [
  'Schutz gegen direktes Berühren vollständig (Abdeckungen, Gehäuse)',
  'Schutzleiter und Schutzpotentialausgleich angeschlossen und gekennzeichnet',
  'Leitungen, Querschnitte und Überstromschutz passend zugeordnet',
  'Stromkreise und Betriebsmittel beschriftet, Stromlaufplan / Legende vorhanden',
  'Betriebsmittel für die Umgebungsbedingungen geeignet (Schutzart)',
  'Klemmen- und Verbindungsstellen fest, keine sichtbaren Schäden',
  'Fehlerstrom-Schutzeinrichtungen vorhanden, Prüftaste betätigt',
];

export const inspectionStore = createStore<Inspection[]>('wp.inspections', [], (raw) => (Array.isArray(raw) ? (raw as Inspection[]).filter((i) => i && typeof i.id === 'string').map((i) => ({ ...i, limits: { ...DEFAULT_LIMITS, ...(i.limits ?? {}) }, visual: Array.isArray(i.visual) ? i.visual : [], circuits: Array.isArray(i.circuits) ? i.circuits : [] })) : []));
export const useInspections = () => useStore(inspectionStore);

export const newCircuit = (name = ''): CircuitRow => ({ id: uid('sk'), name, characteristic: 'B', rated: 16, area: 1.5, length: NaN, rpe: NaN, riso: NaN, zs: NaN, rcdRated: 30, rcdTime: NaN, rcdCurrent: NaN });

export function addInspection(title: string): Inspection {
  const p: Inspection = {
    id: uid('prf'), title: title.trim() || 'Messprotokoll', kind: 'erstpruefung', date: today(), object: '', client: '', inspector: '', device: '', deviceAssetId: '', assetId: '', network: 'TN-S',
    limits: { ...DEFAULT_LIMITS }, visual: VISUAL_DEFAULT.map((text) => ({ id: uid('sp'), text, state: '' })), circuits: [newCircuit('Stromkreis 1')], notes: '', result: '',
  };
  inspectionStore.set((l) => [p, ...l]);
  return p;
}
export const updateInspection = (id: string, patch: Partial<Inspection>) => inspectionStore.set((l) => l.map((p) => (p.id === id ? { ...p, ...patch } : p)));
export const removeInspection = (id: string) => inspectionStore.set((l) => l.filter((p) => p.id !== id));
export function duplicateInspection(id: string): Inspection | null {
  const src = inspectionStore.get().find((p) => p.id === id);
  if (!src) return null;
  // Vorlage für die nächste Prüfung: Stromkreise und Sichtprüfpunkte bleiben, Messwerte und Beurteilung nicht
  const copy: Inspection = {
    ...structuredClone(src), id: uid('prf'), title: `${src.title} (neu)`, date: today(), kind: 'wiederholung', result: '', notes: '',
    visual: src.visual.map((v) => ({ ...v, id: uid('sp'), state: '' as const })),
    circuits: src.circuits.map((c) => ({ ...c, id: uid('sk'), rpe: NaN, riso: NaN, zs: NaN, rcdTime: NaN, rcdCurrent: NaN, touch: NaN, voltage: NaN, drop: NaN, ra: NaN, polarity: '' as const, rcdButton: '' as const, funktion: '' as const })),
  };
  inspectionStore.set((l) => [copy, ...l]);
  return copy;
}
