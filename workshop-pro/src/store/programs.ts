/** Programmbibliothek: gespeicherte Werkstückprogramme (lokal, im Backup enthalten). */
import { uid } from '../core/num';
import type { Program } from '../calc/workplan';
import { createStore, useStore } from './storage';

const valid = (p: unknown): p is Program => {
  const x = p as Program;
  return !!x && typeof x.id === 'string' && typeof x.name === 'string' && !!x.part && Array.isArray(x.ops);
};
export const programStore = createStore<Program[]>('wp.programs', [], (raw) => (Array.isArray(raw) ? raw.filter(valid) : []));
export const usePrograms = () => useStore(programStore);

/** Speichert unter dem Namen; ein vorhandenes Programm gleichen Namens wird ersetzt. */
/** Gibt es schon ein Programm mit genau diesem Namen? (Speichern würde es ersetzen.) */
export function programExists(name: string): boolean {
  const n = name.trim();
  return !!n && programStore.get().some((x) => x.name === n);
}
export function saveProgram(p: Pick<Program, 'name' | 'note' | 'part' | 'ops'>): Program {
  const name = p.name.trim();
  if (!name) throw new Error('Bitte einen Programmnamen eingeben.');
  const entry: Program = { id: uid('prg'), name, note: p.note, part: { ...p.part }, ops: p.ops.map((o) => ({ ...o })), savedAt: new Date().toISOString() };
  programStore.set((list) => [entry, ...list.filter((x) => x.name !== name)]);
  return entry;
}
export const removeProgram = (id: string) => programStore.set((list) => list.filter((p) => p.id !== id));
