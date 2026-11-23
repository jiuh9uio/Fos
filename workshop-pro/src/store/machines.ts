/** Maschinenpark: eigene Sägen mit ihren Grenzwerten (lokal, im Backup enthalten). */
import { MACHINE_LABEL, type Machine } from '../calc/cutting/machines';
import { createStore, useStore } from './storage';

const valid = (m: unknown): m is Machine => {
  const x = m as Machine;
  return !!x && typeof x.id === 'string' && typeof x.name === 'string' && x.type in MACHINE_LABEL;
};
export const machineStore = createStore<Machine[]>('wp.machines', [], (raw) => (Array.isArray(raw) ? raw.filter(valid) : []));
export const useMachines = () => useStore(machineStore);
