import { createStore } from './storage';

/** Prüfprotokoll: wann welche Prüfung gestartet wurde und mit welchem Ergebnis in Zahlen. Keine Gerätelisten, keine Kennwörter. */
export interface AuditEntry { at: string; kind: string; text: string }
export const auditStore = createStore<{ entries: AuditEntry[] }>('wp.audit', { entries: [] }, (raw) => {
  const r = ((raw as { entries?: unknown })?.entries ?? []) as unknown[];
  return { entries: r.filter((x): x is AuditEntry => !!x && typeof x === 'object' && typeof (x as AuditEntry).at === 'string' && typeof (x as AuditEntry).text === 'string').map((x) => ({ at: x.at, kind: String(x.kind || ''), text: x.text.slice(0, 300) })).slice(-500) };
});
export const audit = (kind: string, text: string) => auditStore.set({ entries: [...auditStore.get().entries, { at: new Date().toISOString(), kind, text }].slice(-500) });
export const auditText = () => auditStore.get().entries.map((e) => `${new Date(e.at).toLocaleString('de-DE')}  [${e.kind}]  ${e.text}`).join('\n');
