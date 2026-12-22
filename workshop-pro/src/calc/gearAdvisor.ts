/**
 * Gang-Berater für Akkuschrauber mit mehreren Gängen (Metall): aus Arbeit, Werkstoff und Durchmesser die Soll-Drehzahl,
 * daraus – anhand der vom Nutzer eingetragenen Höchstdrehzahlen je Gang – einen Gang.
 * Die Drehzahlen der Gänge sind je Gerät verschieden und stehen in der Betriebsanleitung; sie werden NICHT angenommen.
 * Schnittgeschwindigkeiten: allgemeine Werkstatt-Richtwerte (siehe data/drillingData.ts), nicht normativ, nicht herstellergeprüft.
 */
import { vcRange, VC_SOURCE, type DrillMaterialId, type DrillToolId, type VcRange } from '../data/drillingData';
import { rpmFromVc } from './drilling';

export type GearJob = 'bohren' | 'stufen' | 'krone' | 'gewinde';
export type GearMetal = Extract<DrillMaterialId, 'aluminium' | 'stahl' | 'edelstahl'>;
export const GEAR_JOBS: { id: GearJob; label: string; sub: string }[] = [
  { id: 'bohren', label: 'Loch bohren', sub: 'Spiralbohrer (HSS)' },
  { id: 'stufen', label: 'Blech aufbohren', sub: 'Stufenbohrer' },
  { id: 'krone', label: 'Bohrkrone / Lochsäge', sub: 'großes Loch im Blech oder Rohr' },
  { id: 'gewinde', label: 'Gewinde schneiden', sub: 'Gewindebohrer: erst Kernloch, dann Gewinde' },
];
export const GEAR_METALS: { id: GearMetal; label: string }[] = [
  { id: 'stahl', label: 'Stahl (Baustahl)' },
  { id: 'edelstahl', label: 'Edelstahl' },
  { id: 'aluminium', label: 'Aluminium' },
];
const TOOL: Record<Exclude<GearJob, 'gewinde'>, DrillToolId> = { bohren: 'spiral', stufen: 'stufen', krone: 'lochsaege' };
/** Gewindebohren von Hand bzw. mit langsamer Maschine: allgemeine Werkstatt-Richtwerte in m/min (nicht normativ, nicht herstellergeprüft) */
export const TAP_VC: Record<GearMetal, VcRange> = { aluminium: { min: 8, max: 15 }, stahl: { min: 5, max: 10 }, edelstahl: { min: 2, max: 5 } };
export const GEAR_SOURCE = VC_SOURCE;

export interface Target { vc: VcRange; rpmMin: number; rpmMid: number; rpmMax: number; d: number }
/** Soll-Drehzahlbereich; null, wenn es für die Kombination keinen hinterlegten Richtwert gibt (z. B. Stufenbohrer-Edelstahl existiert, Lochsäge ja). */
export function targetFor(job: GearJob, metal: GearMetal, d: number): Target | null {
  const vc = job === 'gewinde' ? TAP_VC[metal] : vcRange(TOOL[job], metal);
  if (!vc || !(d > 0)) return null;
  const n = (v: number) => rpmFromVc(v, d);
  return { vc, d, rpmMin: n(vc.min), rpmMid: n((vc.min + vc.max) / 2), rpmMax: n(vc.max) };
}

export interface GearAdvice {
  kind: 'keine-angaben' | 'gang';
  /** Gangnummer (1–4) */ gear?: number;
  /** Höchstdrehzahl dieses Gangs */ gearMax?: number;
  /** Maschine schafft die Richtdrehzahl nicht */ tooSlow?: boolean;
  /** auch der kleinste Gang ist deutlich schneller als nötig */ tooFast?: boolean;
}
/**
 * `gears[i]` = Höchstdrehzahl von Gang i+1 laut Betriebsanleitung (leer/0 = nicht eingetragen).
 * Vorschlag: der niedrigste Gang, dessen Höchstdrehzahl die Mitte des Soll-Bereichs erreicht (niedriger Gang = meist mehr Kraft).
 */
export function suggestGear(gears: (number | null | undefined)[], t: Target): GearAdvice {
  const g = gears.map((r, i) => ({ gear: i + 1, max: typeof r === 'number' && r > 0 ? r : 0 })).filter((x) => x.max > 0).sort((a, b) => a.max - b.max);
  if (g.length === 0) return { kind: 'keine-angaben' };
  const hit = g.find((x) => x.max >= t.rpmMid);
  if (hit) return { kind: 'gang', gear: hit.gear, gearMax: hit.max, tooFast: hit === g[0] && hit.max > 2 * t.rpmMax };
  const top = g[g.length - 1];
  return { kind: 'gang', gear: top.gear, gearMax: top.max, tooSlow: top.max < t.rpmMin };
}

/** Kernlochbohrer: Tabellenwert (Regelgewinde, data/threadData.ts) bzw. Faustformel d − P */
export const coreDrill = (d: number, p: number, table?: number) => table ?? Math.round((d - p) * 10) / 10;
