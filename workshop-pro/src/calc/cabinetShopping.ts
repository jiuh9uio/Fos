/**
 * Einkaufsliste für einen Korpus: Rohplatten (über den Zuschnittoptimierer ermittelt), Kantenband und Beschläge.
 * Stückzahlen der Beschläge sind einfache Zählungen aus der Korpusgeometrie; die Zahl der Verbinder je Eckverbindung
 * und der Scharniere je Tür sind Eingaben (Scharniervorschlag = Orientierungswert aus furniture.ts).
 */
import { CalcError } from '../core/num';
import type { CabinetInput, CabinetResult } from './cabinet';
import { optimizePanels, type PanelOptions, type PartSpec } from './cutting/panel';
import { suggestedHinges } from './furniture';

export interface CabinetShopOptions {
  /** Anzahl gleicher Korpusse */
  qty: number;
  boardLength: number; boardWidth: number;
  backLength: number; backWidth: number;
  kerf: number; trim: number;
  edgeWastePercent: number;
  /** Verbinder (Dübel, Exzenter, Schrauben …) je Eckverbindung Seite/Boden */
  connectorsPerJoint: number;
  /** Scharniere je Tür; 0 = Vorschlag nach Türhöhe */
  hingesPerDoor: number;
}

export const CABINET_SHOP_DEFAULTS: CabinetShopOptions = { qty: 1, boardLength: 2800, boardWidth: 2070, backLength: 2800, backWidth: 2070, kerf: 3.2, trim: 10, edgeWastePercent: 10, connectorsPerJoint: 2, hingesPerDoor: 0 };

export interface ShopItem { key: string; group: string; name: string; qty: number; unit: string; detail: string }
export interface CabinetShopResult { items: ShopItem[]; warnings: string[] }

const fm = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');

function sheets(parts: PartSpec[], length: number, width: number, o: CabinetShopOptions, what: string): { count: number; util: number } {
  const opt: PanelOptions = { kerf: o.kerf, trim: o.trim, minRemnantLength: 300, minRemnantWidth: 150 };
  const sol = optimizePanels(parts, [{ id: 's', name: what, length, width, qty: null }], opt);
  if (sol.errors.length) throw new CalcError(`${what}: ${sol.errors[0]}`);
  const best = sol.best;
  if (!best || best.unplaced.length) throw new CalcError(`${what}: Mindestens ein Teil passt nicht auf das Plattenformat ${fm(length, 0)} × ${fm(width, 0)} mm.`);
  return { count: best.stats.sheetCount, util: best.stats.utilization };
}

export function cabinetShopping(i: CabinetInput, r: CabinetResult, o: CabinetShopOptions, material: string, backMaterial: string): CabinetShopResult {
  if (!Number.isInteger(o.qty) || o.qty < 1 || o.qty > 50) throw new CalcError('Stückzahl muss eine ganze Zahl von 1 bis 50 sein.');
  if (!(o.edgeWastePercent >= 0)) throw new CalcError('Kantenzuschlag muss ≥ 0 sein.');
  if (!Number.isInteger(o.connectorsPerJoint) || o.connectorsPerJoint < 0 || o.connectorsPerJoint > 20) throw new CalcError('Verbinder je Eckverbindung: ganze Zahl von 0 bis 20.');
  if (!Number.isInteger(o.hingesPerDoor) || o.hingesPerDoor < 0 || o.hingesPerDoor > 10) throw new CalcError('Scharniere je Tür: ganze Zahl von 0 bis 10 (0 = Vorschlag).');
  const spec = (back: boolean): PartSpec[] => r.parts.filter((p) => (p.key === 'rueckwand') === back).map((p, k) => ({ id: `${p.key}${k}`, name: p.name, length: p.cutLength, width: p.cutWidth, qty: p.qty * o.qty, grain: p.grain }));
  const items: ShopItem[] = [];
  const warnings: string[] = [];
  const add = (key: string, group: string, name: string, qty: number, unit: string, detail: string) => { if (qty > 0) items.push({ key, group, name, qty, unit, detail }); };

  const main = sheets(spec(false), o.boardLength, o.boardWidth, o, material);
  add('platte', 'Platten', `${material} ${fm(i.thickness)} mm, ${fm(o.boardLength, 0)} × ${fm(o.boardWidth, 0)} mm`, main.count, 'Stück', `Zuschnitt optimiert, Ausnutzung ${fm(main.util * 100)} % – Reste bleiben übrig`);
  const backParts = spec(true);
  if (backParts.length) {
    const back = sheets(backParts, o.backLength, o.backWidth, o, backMaterial);
    add('rueckwand', 'Platten', `${backMaterial} ${fm(i.backThickness)} mm, ${fm(o.backLength, 0)} × ${fm(o.backWidth, 0)} mm`, back.count, 'Stück', `Rückwand, Ausnutzung ${fm(back.util * 100)} %`);
  }
  if (r.edgeLength > 0) {
    const m = (r.edgeLength * o.qty) / 1000;
    add('kante', 'Kanten', `Kantenband ${fm(i.edgeThickness)} mm, Breite passend zu ${fm(i.thickness)} mm`, Math.ceil(m * (1 + o.edgeWastePercent / 100) * 10) / 10, 'm', `${fm(m, 2)} m netto + ${fm(o.edgeWastePercent)} % für Überstand und Verschnitt`);
  }
  const hasPlinth = r.parts.some((p) => p.key === 'sockel');
  add('verbinder', 'Beschläge', 'Korpusverbinder für die Eckverbindungen', (4 + (hasPlinth ? 2 : 0)) * o.connectorsPerJoint * o.qty, 'Stück', `${4 + (hasPlinth ? 2 : 0)} Verbindungen je Korpus (Seiten an Ober-/Unterboden${hasPlinth ? ', Sockelblende' : ''}) × ${o.connectorsPerJoint} – Art frei wählbar (Dübel, Exzenter, Schrauben)`);
  add('bodentraeger', 'Beschläge', 'Bodenträger', i.shelves * 4 * o.qty, 'Stück', 'vier je Fachboden');
  if (i.doors > 0) {
    const door = r.parts.find((p) => p.key === 'tuer');
    const suggested = door ? suggestedHinges(door.length) : 2;
    const per = o.hingesPerDoor === 0 ? suggested : o.hingesPerDoor;
    add('scharnier', 'Beschläge', 'Topfscharniere mit Montageplatten', per * i.doors * o.qty, 'Stück', o.hingesPerDoor === 0 ? `${per} je Tür als Orientierungswert nach Türhöhe – maßgeblich ist die Tabelle des Scharnierherstellers (Türgewicht)` : `${per} je Tür`);
    add('griff', 'Beschläge', 'Griffe oder Drucköffner', i.doors * o.qty, 'Stück', 'einer je Tür');
    if (o.hingesPerDoor !== 0 && o.hingesPerDoor < suggested) warnings.push(`Für diese Türhöhe sind üblicherweise mindestens ${suggested} Scharniere je Tür vorgesehen (Orientierungswert).`);
  }
  if (i.backType === 'aufgesetzt') warnings.push('Aufgesetzte Rückwand: Befestigung (Nägel, Klammern oder Schrauben) ist nicht in der Liste – Abstand und Art nach eigener Ausführung.');
  return { items, warnings };
}

export function shopText(title: string, items: ShopItem[]): string {
  const groups = [...new Set(items.map((x) => x.group))];
  return [title, ...groups.flatMap((g) => ['', `${g}:`, ...items.filter((x) => x.group === g).map((x) => `☐ ${String(x.qty).replace('.', ',')} ${x.unit} – ${x.name}`)])].join('\n');
}
