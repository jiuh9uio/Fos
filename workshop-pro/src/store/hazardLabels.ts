/** Gespeicherte Gefahrstoff-Etiketten zum Wiederdrucken. Schlüssel „wp.gefahrstoffe" → automatisch in der Datensicherung. */
import { uid } from '../core/num';
import { EMPTY_HAZARD, headlineOf, TAPE_PTS, type HazardInput } from '../print/ghs';
import { HAZARD_SIZES, PICTOGRAMS, type SignalWord } from '../print/ghsData';
import { createStore, useStore } from './storage';

export interface SavedHazard extends HazardInput { id: string; savedAt: string }
const strs = (v: unknown, max = 40) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : []);
export function normalizeHazard(raw: unknown): HazardInput {
  const r = (raw ?? {}) as Partial<HazardInput>;
  const out: HazardInput = {
    ...EMPTY_HAZARD,
    name: typeof r.name === 'string' ? r.name : '',
    pictograms: strs(r.pictograms).filter((p, i, a) => PICTOGRAMS.some((x) => x.id === p) && a.indexOf(p) === i),
    signal: (r.signal === 'Gefahr' || r.signal === 'Achtung' ? r.signal : '') as SignalWord,
    hazards: strs(r.hazards), precautions: strs(r.precautions), extra: strs(r.extra, 10),
    sizeId: HAZARD_SIZES.some((s) => s.id === r.sizeId) ? (r.sizeId as string) : EMPTY_HAZARD.sizeId,
  };
  if (typeof r.w === 'number' && Number.isFinite(r.w)) out.w = r.w;
  if (typeof r.h === 'number' && Number.isFinite(r.h)) out.h = r.h;
  if (r.mono === true) out.mono = true;
  if (typeof r.tapePt === 'number' && TAPE_PTS.includes(r.tapePt as never)) out.tapePt = r.tapePt;
  if (typeof r.headline === 'string' && headlineOf(r)) out.headline = headlineOf(r);
  if (r.tapeColor === 'gelb' || r.tapeColor === 'weiss') out.tapeColor = r.tapeColor;
  return out;
}
const normalize = (raw: unknown): SavedHazard[] =>
  (Array.isArray(raw) ? raw : []).flatMap((x) => (x && typeof x === 'object' && typeof (x as SavedHazard).id === 'string' ? [{ ...normalizeHazard(x), id: (x as SavedHazard).id, savedAt: typeof (x as SavedHazard).savedAt === 'string' ? (x as SavedHazard).savedAt : '' }] : []));
export const hazardStore = createStore<SavedHazard[]>('wp.gefahrstoffe', [], normalize);
export const useHazardLabels = () => useStore(hazardStore);
/** Speichern; ein Etikett mit gleichem Namen wird ersetzt. */
export function saveHazard(input: HazardInput): SavedHazard {
  const name = input.name.trim();
  const old = hazardStore.get().find((h) => h.name.trim().toLowerCase() === name.toLowerCase());
  const item: SavedHazard = { ...normalizeHazard(input), name, id: old?.id ?? uid('gef'), savedAt: new Date().toISOString() };
  hazardStore.set((all) => [...all.filter((h) => h.id !== item.id), item].sort((a, b) => a.name.localeCompare(b.name, 'de')));
  return item;
}
export const removeHazard = (id: string) => hazardStore.set((all) => all.filter((h) => h.id !== id));
