/**
 * Holz-Rechner als deklarative Rechner (CalcDef) – damit Suche und Assistent sie erreichen.
 * Sie rufen dieselbe geprüfte Logik auf wie die Seiten Möbelbau und Holzverbindungen; es wird nichts neu gerechnet.
 * Vorgaben = Startwerte der jeweiligen Seite.
 */
import type { CalcDef } from '../core/calcdef';
import { fingerJoint } from './dovetail';
import { hinges, holeRow } from './furniture';

const f = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const len = (key: string, label: string, def: number, help?: string) => ({ key, label, kind: 'length' as const, default: def, min: 0, ...(help ? { help } : {}) });

export const HOLZ_ASSIST_CALCS: { path: string; def: CalcDef }[] = [
  {
    path: '/moebelbau?teil=beschlaege&rechner=lochreihe',
    def: {
      id: 'lochreihe', title: 'Lochreihe im Raster (Möbelbau)', group: 'Möbelbau',
      description: 'Anzahl und Lage der Bohrungen einer Lochreihe in der Korpusseite. Vorgaben nach der verbreiteten Konvention „System 32“ – keine geprüfte Norm.',
      formula: ['Anzahl = ⌊(Seitenhöhe − Mindestabstand oben − erstes Loch) / Raster⌋ + 1', 'Reihenabstand = Seitentiefe − Abstand vorn − Abstand hinten'],
      inputs: [len('height', 'Seitenhöhe', 720), len('start', 'Erstes Loch ab Unterkante', 64), len('pitch', 'Rastermaß', 32), len('minEnd', 'Mindestabstand letztes Loch zur Oberkante', 64), len('depth', 'Seitentiefe', 560), len('frontDistance', 'Vordere Reihe ab Vorderkante', 37), len('rearDistance', 'Hintere Reihe ab Hinterkante', 43)],
      compute: (v) => {
        const r = holeRow({ height: v.height, start: v.start, pitch: v.pitch, minEnd: v.minEnd, depth: v.depth, frontDistance: v.frontDistance, rearDistance: v.rearDistance });
        return {
          outputs: [{ label: 'Bohrungen je Reihe', value: r.count, kind: 'count', primary: true }, { label: 'Letztes Loch ab Unterkante', value: r.last, kind: 'length' }, { label: 'Rest bis Oberkante', value: r.rest, kind: 'length' }, { label: 'Reihenabstand', value: r.rowSpacing, kind: 'length' }],
          steps: [`⌊(${f(v.height)} − ${f(v.minEnd)} − ${f(v.start)}) / ${f(v.pitch)}⌋ + 1 = ${r.count}`, `${f(v.depth)} − ${f(v.frontDistance)} − ${f(v.rearDistance)} = ${f(r.rowSpacing)} mm`, `Bohrungen ab Unterkante: ${r.positions.map((p) => f(p)).join(' · ')}`],
          notes: [...r.warnings, 'Maße mit den verwendeten Beschlägen abgleichen. Bohrdurchmesser und -tiefe gibt der Beschlaghersteller vor.'],
        };
      },
    },
  },
  {
    path: '/moebelbau?teil=beschlaege&rechner=scharniere',
    def: {
      id: 'scharniere', title: 'Topfscharniere: Anzahl und Lage (Möbelbau)', group: 'Möbelbau',
      description: 'Bohrlagen der Topfscharniere an der Tür. Die Anzahl ist ein Orientierungswert; maßgeblich sind Türgewicht und Herstellerangaben.',
      formula: ['Abstand = (Türhöhe − 2 · Kantenabstand) / (Anzahl − 1)', 'Topfmitte ab Türkante = Bohrabstand + Topf-Ø / 2'],
      inputs: [len('doorHeight', 'Türhöhe', 1896), len('edgeDistance', 'Abstand Scharnier zur Ober-/Unterkante', 100), { key: 'count', label: 'Anzahl Scharniere (0 = Vorschlag)', kind: 'count', default: 0, min: 0, max: 10, integer: true }, len('cupDiameter', 'Topf-Durchmesser', 35), len('cupEdgeDistance', 'Bohrabstand Topf zur Türkante', 5)],
      compute: (v) => {
        const r = hinges({ doorHeight: v.doorHeight, edgeDistance: v.edgeDistance, count: v.count, cupDiameter: v.cupDiameter, cupEdgeDistance: v.cupEdgeDistance });
        return {
          outputs: [{ label: 'Scharniere', value: r.count, kind: 'count', primary: true }, { label: 'Abstand zwischen den Scharnieren', value: r.spacing, kind: 'length' }, { label: 'Topfmitte ab Türkante', value: r.cupCenter, kind: 'length' }],
          steps: [`(${f(v.doorHeight)} − 2 · ${f(v.edgeDistance)}) / (${r.count} − 1) = ${f(r.spacing)} mm`, `Bohrlagen ab Türunterkante: ${r.positions.map((p) => f(p)).join(' · ')}`],
          notes: [...r.warnings, 'Anzahl ist ein Orientierungswert aus verbreiteten Herstellertabellen (nicht verifiziert) – Türgewicht und Herstellerangaben sind maßgeblich.'],
        };
      },
    },
  },
  {
    path: '/holzverbindungen?rechner=fingerzinken',
    def: {
      id: 'fingerzinken', title: 'Fingerzinken: Teilung und Fingerbreite', group: 'Holzverbindungen',
      description: 'Ungerade Teilung, damit außen auf beiden Seiten ein Finger sitzt. Die Passungszugabe macht die Lücken etwas breiter als die Finger.',
      formula: ['Anzahl Teilungen = ungerade Zahl nahe Brettbreite / gewünschte Fingerbreite', 'Teilung = Brettbreite / Anzahl', 'Lücke = Teilung + Zugabe, Finger = Teilung − Zugabe'],
      inputs: [len('width', 'Werkstückbreite', 120), len('thickness', 'Holzstärke (= Fingerlänge)', 12), len('target', 'Gewünschte Fingerbreite', 10), { key: 'clearance', label: 'Passungszugabe (Fugenluft)', kind: 'length', default: 0.1, min: 0 }],
      compute: (v) => {
        const r = fingerJoint(v.width, v.thickness, v.target, v.clearance);
        return {
          outputs: [{ label: 'Teilungen', value: r.count, kind: 'count', primary: true }, { label: 'Teilung', value: r.fingerWidth, kind: 'length', decimals: 2 }, { label: 'Lückenbreite (Schnitt)', value: r.cutWidth, kind: 'length', decimals: 2 }, { label: 'Finger zwischen zwei Lücken', value: r.fingerNet, kind: 'length', decimals: 2 }, { label: 'Randfinger', value: r.edgeFinger, kind: 'length', decimals: 2 }, { label: 'Fingerlänge', value: r.depth, kind: 'length' }],
          steps: [`${f(v.width)} / ${f(v.target)} → ${r.count} Teilungen (ungerade)`, `Teilung ${f(v.width)} / ${r.count} = ${f(r.fingerWidth, 2)} mm`, `Brett A: ${r.fingersBoardA} Finger, Brett B: ${r.fingersBoardB} Finger`],
          notes: ['Passungszugabe nach Probeschnitt einstellen. Die Seite zeigt keine Lastangabe.'],
        };
      },
    },
  },
];
