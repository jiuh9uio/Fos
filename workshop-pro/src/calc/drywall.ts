/**
 * Trockenbau: Stückliste für Ständerwände, Vorsatzschalen und abgehängte Decken (Metallprofile, Gipsplatten).
 *
 * Abstände sind Eingaben mit üblichen Vorgaben (siehe DRYWALL_DEFAULTS). Belegt aus Herstellerunterlagen mit Verweis
 * auf DIN 18181: Ständerachsabstand ≤ 625 mm, Tragprofilabstand ≤ 500 mm bei 12,5-mm-Platten, Schraubenabstand an
 * Wänden ≤ 250 mm (untere Lage bei zwei Lagen ≤ 750 mm). Die übrigen Vorgaben (Schraubenabstand Decke, Abhänger-,
 * Grundprofil- und Dübelabstände, Spachtelverbrauch) sind übliche Werte aus Verarbeitungsrichtlinien und dort je nach
 * Plattenart, Last und System verschieden – sie müssen vor der Ausführung mit dem gewählten System abgeglichen werden.
 *
 * Gerechnet wird eine Mengenermittlung für den Einkauf, kein Nachweis für Brand-, Schall- oder Feuchteschutz.
 */
import { CalcError } from '../core/num';
import { cleanPositions, maxGap } from './positions';

export interface Door { width: number; height: number }

export interface WallElement {
  id: string; kind: 'wand'; name: string;
  length: number; height: number;
  /** 2 = Ständerwand beidseitig beplankt, 1 = Vorsatzschale / einseitig */
  sides: 1 | 2;
  layers: 1 | 2;
  doors: Door[];
  insulation: boolean;
  /** Ständerabstand nur für diese Wand; leer = gemeinsamer Wert */
  studSpacing?: number;
  /** Ständer einzeln gesetzt (Achse ab Wandanfang, mm); Anfang und Ende bleiben immer */
  studs?: number[];
}
export interface CeilingElement { id: string; kind: 'decke'; name: string; length: number; width: number; layers: 1 | 2 }
export type DryElement = WallElement | CeilingElement;

export interface DrySettings {
  boardLength: number; boardWidth: number; boardThickness: number;
  wastePercent: number;
  /** Wand */
  studSpacing: number; screwWall: number; screwWallFirstLayer: number; anchorSpacing: number;
  cwLength: number; uwLength: number;
  /** Decke */
  carrierSpacing: number; mainSpacing: number; hangerSpacing: number; screwCeiling: number; udAnchorSpacing: number;
  cdLength: number; udLength: number; anchorsPerHanger: number;
  /** Verspachtelung */
  fillerPerMeter: number;
}

export const DRYWALL_DEFAULTS: DrySettings = {
  boardLength: 2000, boardWidth: 1250, boardThickness: 12.5, wastePercent: 10,
  studSpacing: 625, screwWall: 250, screwWallFirstLayer: 750, anchorSpacing: 1000, cwLength: 2750, uwLength: 4000,
  carrierSpacing: 500, mainSpacing: 1000, hangerSpacing: 900, screwCeiling: 170, udAnchorSpacing: 625, cdLength: 4000, udLength: 3000, anchorsPerHanger: 1,
  fillerPerMeter: 0.3,
};

export interface DryItem {
  key: string;
  group: 'Platten' | 'Profile' | 'Befestigung' | 'Dämmung & Dichtung' | 'Verspachtelung';
  name: string;
  /** Einkaufsmenge */
  qty: number;
  unit: string;
  /** Rechenmenge und Hinweis */
  detail: string;
}

export interface ElementResult {
  id: string;
  /** Nettofläche der Beplankung je Lage und Seite, m² */
  area: number;
  studs?: number; studPositions?: number[];
  mainCount?: number; carrierCount?: number; hangers?: number;
  steps: string[];
}

export interface DryResult { items: DryItem[]; elements: ElementResult[]; warnings: string[] }

const up = (v: number) => Math.ceil(v - 1e-9);
const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const pos = (v: number, name: string) => {
  if (!(typeof v === 'number' && Number.isFinite(v) && v > 0)) throw new CalcError(`${name} muss größer als 0 sein.`);
  return v;
};

interface Acc {
  boardArea: number;
  cw: number; uwM: number; cdPieces: number; cdConnectors: number; udM: number;
  screwsShort: number; screwsLong: number; anchors: number; hangers: number; hangerAnchors: number; hangerScrews: number; cross: number;
  insulation: number; tape: number; jointM: number; edgeM: number;
  doorPosts: number;
}

/** Ständerpositionen (Achsen ab Wandanfang, mm): Anfang, Raster, Ende. */
export function studPositions(length: number, spacing: number): number[] {
  const out = [0];
  for (let x = spacing; x < length - 1e-6; x += spacing) out.push(x);
  out.push(length);
  return out;
}

export function drywall(elements: DryElement[], s: DrySettings): DryResult {
  const bl = pos(s.boardLength, 'Plattenlänge'), bw = pos(s.boardWidth, 'Plattenbreite');
  pos(s.boardThickness, 'Plattendicke');
  if (!(s.wastePercent >= 0)) throw new CalcError('Verschnittzuschlag muss ≥ 0 sein.');
  for (const [k, n] of [['studSpacing', 'Ständerabstand'], ['screwWall', 'Schraubenabstand Wand'], ['screwWallFirstLayer', 'Schraubenabstand untere Lage'], ['anchorSpacing', 'Dübelabstand'], ['cwLength', 'CW-Profillänge'], ['uwLength', 'UW-Profillänge'], ['carrierSpacing', 'Tragprofilabstand'], ['mainSpacing', 'Grundprofilabstand'], ['hangerSpacing', 'Abhängerabstand'], ['screwCeiling', 'Schraubenabstand Decke'], ['udAnchorSpacing', 'Dübelabstand UD-Profil'], ['cdLength', 'CD-Profillänge'], ['udLength', 'UD-Profillänge'], ['anchorsPerHanger', 'Befestiger je Abhänger'], ['fillerPerMeter', 'Spachtelverbrauch']] as const) pos(s[k], n);
  if (!Number.isInteger(s.anchorsPerHanger)) throw new CalcError('Befestiger je Abhänger muss eine ganze Zahl sein.');
  if (elements.length === 0) throw new CalcError('Mindestens eine Wand oder Decke anlegen.');
  const a: Acc = { boardArea: 0, cw: 0, uwM: 0, cdPieces: 0, cdConnectors: 0, udM: 0, screwsShort: 0, screwsLong: 0, anchors: 0, hangers: 0, hangerAnchors: 0, hangerScrews: 0, cross: 0, insulation: 0, tape: 0, jointM: 0, edgeM: 0, doorPosts: 0 };
  const results: ElementResult[] = [];
  const warnings: string[] = [];
  const perM2 = (bl + bw) / (bl * bw) * 1000; // m Plattenfuge je m² (jede Kante mit der Nachbarplatte geteilt)

  for (const e of elements) {
    const label = e.name.trim() || (e.kind === 'wand' ? 'Wand' : 'Decke');
    if (e.kind === 'wand') {
      const L = pos(e.length, `${label}: Länge`), H = pos(e.height, `${label}: Höhe`);
      if (H > s.cwLength + 1e-6) throw new CalcError(`${label}: Wandhöhe ${fm(H, 0)} mm ist größer als die CW-Profillänge ${fm(s.cwLength, 0)} mm – längere Profile wählen.`);
      let doorArea = 0, doorWidth = 0;
      for (const d of e.doors) {
        pos(d.width, `${label}: Türbreite`); pos(d.height, `${label}: Türhöhe`);
        if (d.height > H + 1e-6) throw new CalcError(`${label}: Die Tür ist höher als die Wand.`);
        doorArea += d.width * d.height; doorWidth += d.width;
      }
      if (doorWidth >= L - 1e-6) throw new CalcError(`${label}: Die Türöffnungen sind breiter als die Wand.`);
      const area = (L * H - doorArea) / 1e6;
      const sp = e.studSpacing && e.studSpacing > 0 ? e.studSpacing : s.studSpacing;
      const manualStuds = !!e.studs?.length;
      const studs = manualStuds ? cleanPositions([0, ...e.studs!, L], 0, L, 1) : studPositions(L, sp);
      if (manualStuds && maxGap(studs) > s.studSpacing + 1e-6) warnings.push(`${label}: Größter Ständerabstand ${fm(maxGap(studs), 0)} mm ist größer als ${fm(s.studSpacing, 0)} mm – Plattenhersteller prüfen (üblich höchstens 625 mm).`);
      if (!manualStuds && sp > s.studSpacing + 1e-6) warnings.push(`${label}: Eigener Ständerabstand ${fm(sp, 0)} mm ist größer als der gemeinsame Wert ${fm(s.studSpacing, 0)} mm – Plattenhersteller prüfen.`);
      const boardCols = up(L / bw);
      // Schraubreihen je Seite: jeder Ständer, zusätzlich eine zweite Reihe an jedem Plattenstoß
      const rows = studs.length + (boardCols - 1);
      const perRow = (sp: number) => up(H / sp) + 1;
      const sideLayers = e.sides * e.layers;
      a.boardArea += area * sideLayers;
      // Rasterständer, die in eine Türöffnung fallen, entfallen über die volle Höhe (Lage der Tür nicht erfasst: mindestens ⌊Breite / Raster⌋ je Tür);
      // über dem Sturz sitzen dafür kurze Ständer (aus Resten)
      const inDoor = manualStuds ? 0 : e.doors.reduce((x, d) => x + Math.floor(d.width / sp + 1e-9), 0);
      a.cw += studs.length - inDoor + 2 * e.doors.length;
      a.doorPosts += 2 * e.doors.length;
      a.uwM += (2 * L - doorWidth + e.doors.reduce((x, d) => x + d.width + 400, 0)) / 1000; // Sturzriegel: Türbreite + 2 × 200 mm Aufkantung
      a.tape += (2 * L + 2 * H) / 1000;
      a.anchors += 2 * (up(L / s.anchorSpacing) + 1) + 2 * Math.max(3, up(H / s.anchorSpacing) + 1);
      // Schraubreihen der entfallenden Ständer: nur noch über dem Sturz
      const doorH = e.doors.length ? Math.max(...e.doors.map((d) => d.height)) : 0;
      const lessRows = (sp2: number) => inDoor * (perRow(sp2) - (up((H - doorH) / sp2) + 1));
      if (e.layers === 1) a.screwsShort += e.sides * (rows * perRow(s.screwWall) - lessRows(s.screwWall));
      else {
        a.screwsShort += e.sides * (rows * perRow(s.screwWallFirstLayer) - lessRows(s.screwWallFirstLayer));
        a.screwsLong += e.sides * (rows * perRow(s.screwWall) - lessRows(s.screwWall));
      }
      if (e.insulation) a.insulation += area;
      // Fugen der sichtbaren Lage: senkrechte Plattenstöße, waagerechte Stöße bei kurzen Platten
      const hJoints = up(H / bl) - 1;
      a.jointM += e.sides * ((boardCols - 1) * H + hJoints * L) / 1000;
      a.edgeM += e.sides * (2 * L + 2 * H) / 1000;
      if (hJoints > 0) warnings.push(`${label}: Die Platten (${fm(bl, 0)} mm) sind kürzer als die Wand – es entstehen ${hJoints} waagerechte Stoßfuge(n) je Seite, die versetzt und hinterlegt werden müssen.`);
      results.push({
        id: e.id, area, studs: studs.length, studPositions: studs,
        steps: [
          `Beplankungsfläche je Lage und Seite = ${fm(L / 1000, 2)} · ${fm(H / 1000, 2)}${doorArea ? ` − ${fm(doorArea / 1e6, 2)}` : ''} = ${fm(area, 2)} m² × ${sideLayers} = ${fm(area * sideLayers, 2)} m²`,
          `${manualStuds ? 'CW-Ständer einzeln gesetzt' : `CW-Ständer = Anfang + Raster ${fm(sp, 0)} mm + Ende`} = ${studs.length}${inDoor ? ` − ${inDoor} in der Türöffnung (dort kurze Ständer über dem Sturz, aus Resten)` : ''}${e.doors.length ? ` + ${2 * e.doors.length} Türpfosten` : ''}`,
          `Schraubreihen je Seite = ${studs.length} Ständer + ${boardCols - 1} Plattenstöße = ${rows}; je Reihe ${perRow(s.screwWall)} Schrauben bei ${fm(s.screwWall, 0)} mm`,
          `UW = Boden + Decke = 2 · ${fm(L / 1000, 2)} m${e.doors.length ? ' (Boden ohne Türbreite, dafür je Tür ein Sturzriegel)' : ''}`,
        ],
      });
    } else {
      const L = pos(e.length, `${label}: Länge`), B = pos(e.width, `${label}: Breite`);
      const area = (L * B) / 1e6;
      const mains = up(B / s.mainSpacing) + 1; // Grundprofile laufen in Längsrichtung
      const carriers = up(L / s.carrierSpacing) + 1; // Tragprofile quer dazu
      const piecesMain = up(L / s.cdLength), piecesCarrier = up(B / s.cdLength);
      const hangers = mains * (up(L / s.hangerSpacing) + 1);
      a.boardArea += area * e.layers;
      a.cdPieces += mains * piecesMain + carriers * piecesCarrier;
      a.cdConnectors += mains * (piecesMain - 1) + carriers * (piecesCarrier - 1);
      a.udM += 2 * (L + B) / 1000;
      a.anchors += 2 * (up(L / s.udAnchorSpacing) + 1) + 2 * (up(B / s.udAnchorSpacing) + 1);
      a.hangers += hangers;
      a.hangerAnchors += hangers * s.anchorsPerHanger;
      a.hangerScrews += hangers * 2;
      a.cross += mains * carriers;
      const perRow = up(B / s.screwCeiling) + 1;
      // Schraubreihen: jedes Tragprofil, zusätzlich eine zweite Reihe an jedem Stirnkantenstoß (Platten längs zur Raumlänge)
      const endJoints = up(L / bl) - 1;
      const rows = carriers + endJoints;
      if (e.layers === 1) a.screwsShort += rows * perRow;
      else {
        a.screwsShort += rows * (up(B / (s.screwCeiling * 3)) + 1);
        a.screwsLong += rows * perRow;
      }
      a.jointM += area * perM2;
      a.edgeM += 2 * (L + B) / 1000;
      results.push({
        id: e.id, area, mainCount: mains, carrierCount: carriers, hangers,
        steps: [
          `Deckenfläche = ${fm(L / 1000, 2)} · ${fm(B / 1000, 2)} = ${fm(area, 2)} m²${e.layers === 2 ? ' × 2 Lagen' : ''}`,
          `Grundprofile = aufrunden(${fm(B, 0)} / ${fm(s.mainSpacing, 0)}) + 1 = ${mains}, je ${fm(L / 1000, 2)} m lang (${piecesMain} Stück je Strang)`,
          `Tragprofile = aufrunden(${fm(L, 0)} / ${fm(s.carrierSpacing, 0)}) + 1 = ${carriers}, je ${fm(B / 1000, 2)} m lang (${piecesCarrier} Stück je Strang)`,
          `Abhänger = ${mains} · (aufrunden(${fm(L, 0)} / ${fm(s.hangerSpacing, 0)}) + 1) = ${hangers}; Kreuzverbinder = ${mains} · ${carriers} = ${mains * carriers}`,
          `Schraubreihen = ${carriers} Tragprofile + ${endJoints} Stirnkantenstöße = ${rows}; je Reihe aufrunden(${fm(B, 0)} / ${fm(s.screwCeiling, 0)}) + 1 = ${perRow} Schrauben`,
        ],
      });
    }
  }

  const items: DryItem[] = [];
  const add = (key: string, group: DryItem['group'], name: string, qty: number, unit: string, detail: string) => { if (qty > 0) items.push({ key, group, name, qty, unit, detail }); };
  const plate = (bl * bw) / 1e6;
  const f = 1 + s.wastePercent / 100;
  add('platten', 'Platten', `Gipsplatte ${fm(s.boardThickness)} mm, ${fm(bl, 0)} × ${fm(bw, 0)} mm`, up((a.boardArea * f) / plate), 'Stück', `${fm(a.boardArea, 2)} m² Beplankung + ${fm(s.wastePercent)} % Verschnitt, je Platte ${fm(plate, 2)} m²`);
  add('cw', 'Profile', `CW-Ständerprofil, ${fm(s.cwLength, 0)} mm`, a.cw, 'Stück', a.doorPosts ? `davon ${a.doorPosts} Türpfosten – je nach Türgewicht als UA-Aussteifungsprofil ausführen` : 'ein Profil je Ständer');
  add('uw', 'Profile', `UW-Anschlussprofil, ${fm(s.uwLength, 0)} mm`, up((a.uwM * 1000) / s.uwLength), 'Stück', `${fm(a.uwM, 1)} m für Boden, Decke und Türstürze`);
  add('cd', 'Profile', `CD-Deckenprofil, ${fm(s.cdLength, 0)} mm`, a.cdPieces, 'Stück', 'Grund- und Tragprofile, je Strang auf ganze Profile aufgerundet');
  add('ud', 'Profile', `UD-Randprofil, ${fm(s.udLength, 0)} mm`, up((a.udM * 1000) / s.udLength), 'Stück', `${fm(a.udM, 1)} m umlaufend`);
  add('cdverb', 'Profile', 'CD-Längsverbinder', a.cdConnectors, 'Stück', 'ein Verbinder je Profilstoß');
  add('kreuz', 'Befestigung', 'Kreuzverbinder für CD-Profile', a.cross, 'Stück', 'einer je Kreuzung von Grund- und Tragprofil');
  add('abhaenger', 'Befestigung', 'Abhänger (Direktabhänger oder Schnellabhänger mit Draht)', a.hangers, 'Stück', 'Art und Tragfähigkeitsklasse laut Deckensystem und Abhängehöhe');
  add('abhduebel', 'Befestigung', 'Deckenbefestiger für Abhänger', a.hangerAnchors, 'Stück', 'zum Untergrund passend und für Decken zugelassen (z. B. Deckennagel in Beton)');
  add('blech', 'Befestigung', 'Blechschrauben Abhänger an Profil', a.hangerScrews, 'Stück', 'zwei je Abhänger');
  add('duebel', 'Befestigung', 'Dübel / Befestiger für Anschlussprofile', a.anchors, 'Stück', 'UW, UD und Wandanschluss-Ständer; zum Untergrund passend wählen');
  const thin = Math.abs(s.boardThickness - 12.5) < 0.01;
  add('schr1', 'Befestigung', `Schnellbauschrauben${thin ? ' 3,5 × 25 mm' : ' für die erste Lage'}`, a.screwsShort, 'Stück', 'erste bzw. einzige Plattenlage; Länge zur Plattendicke passend');
  add('schr2', 'Befestigung', `Schnellbauschrauben${thin ? ' 3,5 × 35 mm' : ' für die zweite Lage'}`, a.screwsLong, 'Stück', 'zweite Plattenlage');
  add('daemm', 'Dämmung & Dichtung', 'Mineralwolle für den Wandhohlraum', Math.round(a.insulation * 100) / 100, 'm²', 'Dicke passend zur Profilbreite');
  add('band', 'Dämmung & Dichtung', 'Anschlussdichtung (Dichtungsband) für Profile', Math.ceil(a.tape * 10) / 10, 'm', 'unter UW-Profilen und Wandanschluss-Ständern');
  add('trenn', 'Dämmung & Dichtung', 'Trennstreifen / Acryl für Anschlussfugen', Math.ceil(a.edgeM * 10) / 10, 'm', 'umlaufender Anschluss an Wand, Boden und Decke');
  add('fugenband', 'Verspachtelung', 'Fugendeckstreifen', Math.ceil(a.jointM * 10) / 10, 'm', 'Plattenfugen der sichtbaren Lage; je nach Spachtel und Kantenform erforderlich');
  add('spachtel', 'Verspachtelung', 'Fugenspachtel', Math.ceil(a.jointM * s.fillerPerMeter * 10) / 10, 'kg', `${fm(a.jointM, 1)} m Plattenfugen · ${fm(s.fillerPerMeter, 2)} kg/m (Eingabe – Verbrauch laut Gebinde prüfen), ohne Schraubenköpfe und Flächenspachtelung`);
  return { items, elements: results, warnings };
}

/** Einkaufsliste als Text (zum Teilen oder Kopieren). */
export function shoppingText(title: string, items: DryItem[]): string {
  const groups = [...new Set(items.map((i) => i.group))];
  return [title, ...groups.flatMap((g) => ['', `${g}:`, ...items.filter((i) => i.group === g).map((i) => `☐ ${String(i.qty).replace('.', ',')} ${i.unit} – ${i.name}`)])].join('\n');
}
