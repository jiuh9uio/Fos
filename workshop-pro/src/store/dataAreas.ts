/**
 * Datenbereiche, die sich einzeln leeren lassen (Einstellungen › Daten aufräumen).
 * Bewusst nur Bereiche ohne Verknüpfung in andere Bereiche hinein – Räume, Projekte und Lager-Artikel hängen
 * an Aufgaben, Fotos und Fächern und werden deshalb dort gelöscht, wo sie stehen.
 * Fortlaufende Kennungen (W-0007 …) werden nie neu vergeben: Die Zähler bleiben stehen.
 */
import { assetStore, type AssetKind } from './assets';
import { shoppingStore } from './shopping';
import { jobStore } from '../print/queue';

export interface DataArea { id: string; name: string; hint: string; count: () => number; clear: () => void }
const assets = (kind: AssetKind, id: string, name: string): DataArea => ({
  id, name, hint: 'mit Wartungen und Verlauf; gedruckte Etiketten dieser Geräte führen danach ins Leere',
  count: () => assetStore.get().assets.filter((a) => a.kind === kind).length,
  clear: () => assetStore.set((db) => ({ ...db, assets: db.assets.filter((a) => a.kind !== kind) })),
});
export const DATA_AREAS: DataArea[] = [
  assets('werkzeug', 'werkzeug', 'Werkzeuge, Maschinen, Akkus und Ladegeräte'),
  assets('messgeraet', 'messgeraet', 'Messgeräte'),
  assets('anlage', 'anlage', 'Anlagen und Geräte im Haus'),
  { id: 'einkauf', name: 'Einkaufszettel', hint: 'alle Listen', count: () => shoppingStore.get().length, clear: () => shoppingStore.set([]) },
  { id: 'druckauftraege', name: 'Druckaufträge', hint: 'die Liste der gedruckten und offenen Aufträge', count: () => jobStore.get().length, clear: () => jobStore.set([]) },
];
