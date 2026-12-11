/**
 * Eigene Werte-Datenbank: Nachgeschlagene Angaben (z. B. Anzugsmomente laut Hersteller) mit Quelle und Datum.
 * Die App liefert bewusst keine vorbefüllten Werte – jeder Eintrag stammt vom Nutzer und trägt seine Quelle.
 */
import { uid } from '../core/num';
import { today } from '../calc/maintenance';
import { createStore, useStore } from './storage';

export const REF_CATEGORIES = ['Anzugsmoment', 'Elektro', 'Sanitär & Heizung', 'Möbelbeschlag', 'Holz & Material', 'Sonstiges'] as const;
export type RefCategory = (typeof REF_CATEGORIES)[number];

export interface RefEntry {
  id: string;
  category: RefCategory;
  title: string;
  value: string;
  source: string;
  note: string;
  /** Datum der Prüfung (ISO, nur Tag) */
  checkedAt: string;
}

export const REF_EXPORT_FORMAT = 'workshop-pro-werte';

function valid(e: unknown): e is RefEntry {
  const x = e as RefEntry;
  return !!x && typeof x.id === 'string' && typeof x.title === 'string' && typeof x.value === 'string';
}

export const refStore = createStore<RefEntry[]>('wp.refs', [], (raw) => (Array.isArray(raw) ? raw.filter(valid) : []));
export const useRefs = () => useStore(refStore);

export function addRef(e: Omit<RefEntry, 'id' | 'checkedAt'> & { checkedAt?: string }): RefEntry {
  if (!e.title.trim() || !e.value.trim()) throw new Error('Bezeichnung und Wert sind erforderlich.');
  const when = e.checkedAt?.trim() || today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(when) || when > today()) throw new Error('„Geprüft am“ muss ein Datum sein und darf nicht in der Zukunft liegen.');
  const entry: RefEntry = { ...e, title: e.title.trim(), value: e.value.trim(), source: e.source.trim(), note: e.note.trim(), id: uid('ref'), checkedAt: when };
  refStore.set((list) => [entry, ...list]);
  return entry;
}
/** Wert erneut an der Quelle geprüft: Prüfdatum auf heute setzen. */
export const recheckRef = (id: string) => refStore.set((list) => list.map((r) => (r.id === id ? { ...r, checkedAt: today() } : r)));
export const removeRef = (id: string) => refStore.set((list) => list.filter((r) => r.id !== id));

export const exportRefs = () => JSON.stringify({ format: REF_EXPORT_FORMAT, version: 1, entries: refStore.get() }, null, 2);

/** Importiert Einträge (zusätzlich zu den vorhandenen). Liefert die Anzahl. */
export function importRefs(json: string): number {
  let data: { format?: string; entries?: unknown };
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  if (!data || data.format !== REF_EXPORT_FORMAT || !Array.isArray(data.entries)) throw new Error('Die Datei ist kein Export der Werte-Datenbank.');
  const entries = data.entries.filter(valid).map((e) => ({
    id: uid('ref'),
    category: (e.category as string) === 'SHK' ? 'Sanitär & Heizung' : (REF_CATEGORIES as readonly string[]).includes(e.category) ? e.category : 'Sonstiges', // „SHK“ hieß es bis 0.152
    title: e.title, value: e.value, source: typeof e.source === 'string' ? e.source : '', note: typeof e.note === 'string' ? e.note : '',
    checkedAt: typeof e.checkedAt === 'string' ? e.checkedAt : '',
  })) as RefEntry[];
  refStore.set((list) => [...entries, ...list]);
  return entries.length;
}

/** Baut die Such-URL. Die Anfrage wird erst beim Klick an die Suchmaschine übertragen. */
export function searchUrl(query: string, mode: 'web' | 'bilder' | 'pdf' = 'web'): string {
  const q = mode === 'pdf' ? `${query.trim()} filetype:pdf` : query.trim();
  return `https://www.google.com/search?q=${encodeURIComponent(q)}${mode === 'bilder' ? '&tbm=isch' : ''}`;
}
