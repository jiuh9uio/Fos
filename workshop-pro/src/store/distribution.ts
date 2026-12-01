/** Verteiler mit ihren Stromkreislisten (unabhängig vom Projekt, wie Inventar und Messprotokolle). */
import { PHASES, type Board, type DbCircuit } from '../calc/distribution';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.slice(0, max) : '');
export function cleanCircuit(raw: unknown): DbCircuit | null {
  const r = (raw ?? {}) as Partial<DbCircuit>;
  if (typeof r.id !== 'string') return null;
  return {
    id: r.id, nr: str(r.nr, 20), name: str(r.name), kind: r.kind === '3' ? '3' : '1',
    phase: r.phase === 'auto' || PHASES.includes(r.phase as never) ? (r.phase as DbCircuit['phase']) : 'auto',
    power: num(r.power), characteristic: r.characteristic === 'C' || r.characteristic === 'D' ? r.characteristic : 'B', rated: num(r.rated), rcd: str(r.rcd, 40), area: num(r.area),
  };
}
export const distributionStore = createStore<{ boards: Board[] }>('wp.verteiler', { boards: [] }, (raw) => {
  const r = (raw ?? {}) as { boards?: unknown };
  const boards = Array.isArray(r.boards) ? r.boards.flatMap((b) => {
    const x = (b ?? {}) as Partial<Board>;
    if (typeof x.id !== 'string') return [];
    return [{ id: x.id, name: str(x.name, 60) || 'Verteiler', circuits: Array.isArray(x.circuits) ? x.circuits.map(cleanCircuit).filter((c): c is DbCircuit => !!c) : [] }];
  }) : [];
  return { boards };
});
export const useDistribution = () => useStore(distributionStore);
export const newCircuit = (n: number): DbCircuit => ({ id: uid('sk'), nr: `F${n}`, name: '', kind: '1', phase: 'auto', power: NaN, characteristic: 'B', rated: 16, rcd: '', area: 1.5 });
export function addBoard(name = 'Unterverteilung'): string {
  const b: Board = { id: uid('vt'), name, circuits: [newCircuit(1)] };
  distributionStore.set((s) => ({ boards: [...s.boards, b] }));
  return b.id;
}
export const updateBoard = (id: string, f: (b: Board) => Board) => distributionStore.set((s) => ({ boards: s.boards.map((b) => (b.id === id ? f(b) : b)) }));
export const removeBoard = (id: string) => distributionStore.set((s) => ({ boards: s.boards.filter((b) => b.id !== id) }));
