/**
 * Fehlerprotokoll: die letzten Fehler mit Zeit und Ort, lokal gespeichert (nicht in der Datensicherung).
 * Dient der Fehlersuche – es wird nichts verschickt.
 */
import { setStorageProblemHandler } from './storage';

export interface LogEntry { at: string; where: string; message: string }
const KEY = 'wpdiag.log', MAX = 100;
export function readLog(): LogEntry[] {
  try { const r = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(r) ? r : []; } catch { return []; }
}
export function logError(where: string, err: unknown): void {
  const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const list = [...readLog(), { at: new Date().toISOString(), where, message: message.slice(0, 500) }].slice(-MAX);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* Protokoll ist zweitrangig */ }
}
export const clearLog = () => { try { localStorage.removeItem(KEY); } catch { /* egal */ } };

let installed = false;
/** Unbehandelte Fehler und Speicherprobleme mitschreiben. */
export function installErrorLog(): void {
  if (installed) return;
  installed = true;
  setStorageProblemHandler((where, msg) => logError(where, msg));
  window.addEventListener('error', (e) => logError('Programm', e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => logError('Programm (async)', e.reason));
}
