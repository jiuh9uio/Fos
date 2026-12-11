/** Verteiler mit ihren Stromkreislisten (unabhängig vom Projekt, wie Inventar und Messprotokolle). */
import { type ArticleInfo, EXTRA_IDS, PHASES, RISK_KEYS, type Board, type BoardPlan, type BoardRelease, type BoardRisk, type DbCircuit, type RcdInfo } from '../calc/distribution';
import { USES } from '../calc/boardPlan';
import { LAYING_METHODS } from '../data/cableData';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.slice(0, max) : '');
export function cleanCircuit(raw: unknown): DbCircuit | null {
  const r = (raw ?? {}) as Partial<DbCircuit>;
  if (typeof r.id !== 'string') return null;
  const more: Partial<DbCircuit> = {};
  if (USES.some((u) => u.id === r.use)) more.use = r.use;
  if (typeof r.length === 'number' && Number.isFinite(r.length) && r.length > 0) more.length = r.length;
  if (r.afdd === true) more.afdd = true;
  if (r.sleep === true) more.sleep = true;
  if (r.rcbo === true) more.rcbo = true;
  if (r.built === true) more.built = true;
  if (typeof r.roomId === 'string' && r.roomId) more.roomId = r.roomId;
  return {
    ...more,
    id: r.id, nr: str(r.nr, 20), name: str(r.name), kind: r.kind === '3' ? '3' : '1',
    phase: r.phase === 'auto' || PHASES.includes(r.phase as never) ? (r.phase as DbCircuit['phase']) : 'auto',
    power: num(r.power), characteristic: r.characteristic === 'C' || r.characteristic === 'D' ? r.characteristic : 'B', rated: num(r.rated), rcd: str(r.rcd, 40), area: num(r.area),
  };
}
export const EMPTY_PLAN: BoardPlan = { method: 'C', supplyCable: '', supplyArea: NaN, supplyFuse: NaN, supplyLength: NaN, wood: false, torqueLs: '', torqueRcd: '', torqueClamp: '' };
export function cleanPlan(raw: unknown): BoardPlan | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Partial<BoardPlan>;
  return {
    method: LAYING_METHODS.some((m) => m.id === r.method) ? r.method! : 'C',
    supplyCable: str(r.supplyCable, 60), supplyArea: num(r.supplyArea), supplyFuse: num(r.supplyFuse), supplyLength: num(r.supplyLength), wood: r.wood === true,
    torqueLs: str(r.torqueLs, 30), torqueRcd: str(r.torqueRcd, 30), torqueClamp: str(r.torqueClamp, 30),
    ...(typeof r.zv === 'number' && Number.isFinite(r.zv) && r.zv > 0 && r.zv <= 20 ? { zv: r.zv } : {}),
  };
}
export function cleanBoards(raw: unknown): { boards: Board[] } {
  const r = (raw ?? {}) as { boards?: unknown };
  const boards = Array.isArray(r.boards) ? r.boards.flatMap((b) => {
    const x = (b ?? {}) as Partial<Board>;
    if (typeof x.id !== 'string') return [];
    const plan = cleanPlan(x.plan);
    const rcds = Array.isArray(x.rcds) ? [...new Set(x.rcds.map((v) => str(v, 40).trim()).filter(Boolean))].slice(0, 24) : [];
    const rowTe = [12, 14, 18, 24].includes(x.rowTe as number) ? (x.rowTe as number) : undefined;
    const extras = Array.isArray(x.extras) ? EXTRA_IDS.filter((e) => (x.extras as unknown[]).includes(e)) : [];
    const risk: BoardRisk = {}; if (x.risk && typeof x.risk === 'object') for (const k of RISK_KEYS) if ((x.risk as BoardRisk)[k] === true) risk[k] = true;
    const rcdInfo: Record<string, RcdInfo> = {};
    if (x.rcdInfo && typeof x.rcdInfo === 'object') for (const [k, v] of Object.entries(x.rcdInfo as Record<string, RcdInfo>)) { if (!rcds.includes(k) || !v || typeof v !== 'object') continue; const i: RcdInfo = {}; if (v.type === 'A' || v.type === 'F' || v.type === 'B') i.type = v.type; if ([25, 40, 63].includes(v.rated as number)) i.rated = v.rated; if (i.type || i.rated) rcdInfo[k] = i; }
    const caseRows = Number.isInteger(x.caseRows) && (x.caseRows as number) >= 1 && (x.caseRows as number) <= 12 ? (x.caseRows as number) : undefined;
    const articles: Record<string, ArticleInfo> = {};
    if (x.articles && typeof x.articles === 'object') for (const [k, v] of Object.entries(x.articles as Record<string, ArticleInfo>).slice(0, 80)) { if (!v || typeof v !== 'object') continue; const maker = str(v.maker, 40).trim(), nr = str(v.nr, 40).trim(); if (maker || nr) articles[str(k, 160)] = { ...(maker ? { maker } : {}), ...(nr ? { nr } : {}) }; }
    const rl = x.release as Partial<BoardRelease> | undefined;
    const release: BoardRelease | undefined = rl && typeof rl === 'object' && str(rl.name, 60).trim() && /^\d{4}-\d{2}-\d{2}$/.test(str(rl.date, 10)) && str(rl.stamp, 40) ? { name: str(rl.name, 60).trim(), date: str(rl.date, 10), stamp: str(rl.stamp, 40), ...(str(rl.note, 200).trim() ? { note: str(rl.note, 200).trim() } : {}) } : undefined;
    return [{ id: x.id, name: str(x.name, 60) || 'Verteiler', circuits: Array.isArray(x.circuits) ? x.circuits.map(cleanCircuit).filter((c): c is DbCircuit => !!c) : [], ...(plan ? { plan } : {}), ...(rcds.length ? { rcds } : {}), ...(rowTe ? { rowTe } : {}), ...(extras.length ? { extras } : {}), ...(Object.keys(risk).length ? { risk } : {}), ...(Object.keys(rcdInfo).length ? { rcdInfo } : {}), ...(caseRows ? { caseRows } : {}), ...(Object.keys(articles).length ? { articles } : {}), ...(release ? { release } : {}) }];
  }) : [];
  return { boards };
}
export const distributionStore = createStore<{ boards: Board[] }>('wp.verteiler', { boards: [] }, cleanBoards);
export const useDistribution = () => useStore(distributionStore);
export const newCircuit = (n: number): DbCircuit => ({ id: uid('sk'), nr: `F${n}`, name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5 });
export function addBoard(name = 'Unterverteilung'): string {
  const b: Board = { id: uid('vt'), name, circuits: [newCircuit(1)] };
  distributionStore.set((s) => ({ boards: [...s.boards, b] }));
  return b.id;
}
export const updateBoard = (id: string, f: (b: Board) => Board) => distributionStore.set((s) => ({ boards: s.boards.map((b) => (b.id === id ? f(b) : b)) }));
export const removeBoard = (id: string) => distributionStore.set((s) => ({ boards: s.boards.filter((b) => b.id !== id) }));

/** Raum gelöscht: Zuordnung an den Stromkreisen entfernen. */
export function clearRoomFromCircuits(roomId: string) {
  distributionStore.set((s) => (s.boards.some((b) => b.circuits.some((c) => c.roomId === roomId))
    ? { boards: s.boards.map((b) => ({ ...b, circuits: b.circuits.map((c) => { if (c.roomId !== roomId) return c; const { roomId: _gone, ...rest } = c; return rest; }) })) }
    : s));
}
/** Stromkreise, die einem Raum zugeordnet sind – mit ihrem Verteiler. */
export function circuitsOfRoom(boards: Board[], roomId: string): { board: Board; circuit: DbCircuit }[] {
  return boards.flatMap((board) => board.circuits.filter((c) => c.roomId === roomId).map((circuit) => ({ board, circuit })));
}
