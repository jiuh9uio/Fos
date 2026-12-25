/**
 * Erfassen mit dem Handy (nur im Windows-Programm): Die App meldet dem Programm die Namen der Räume und Zähler,
 * holt eingegangene Meldungen aus dem Eingang und trägt sie in „Räume & Mängel“ bzw. „Zählerstände“ ein.
 * Jede Meldung wird genau einmal übernommen (Kennung im Protokoll), erst danach wird sie aus dem Eingang gelöscht.
 */
import { base64ToBlob, putPhotoRaw } from './files';
import { addReading, meterStore } from './meters';
import { addRoomTask, checkRoom, openTasks, roomStore, roundOrder, toggleRoomTask } from './rooms';
import { createStore, useStore } from './storage';
import { assetStore, KIND_LABEL } from './assets';
import { dueInfo } from '../calc/maintenance';
import { todayIso } from '../core/date';

export interface PhoneItem { id: string; type: 'mangel' | 'zaehler' | 'erledigt' | 'geprueft' | 'mass'; at: number; roomId?: string; taskId?: string; title?: string; urgent?: boolean; /** Name, den die Person am Handy eingetragen hat */ by?: string; meterId?: string; what?: string; unit?: 'mm' | 'cm' | 'm'; value?: number; date?: string; note?: string; photo?: string }
export interface PhoneView { enabled: boolean; port: number; running: boolean; error: string; waiting: number; urls: string[] }
type Res<T> = Promise<{ value?: T; error?: string }>;
export interface PhoneApi {
  get(): Res<PhoneView>; save(v: { enabled: boolean; port?: number; newToken?: boolean }): Res<PhoneView>;
  context(c: { rooms: unknown[]; meters: unknown[]; defects: unknown[]; assets?: unknown[] }): Res<boolean>; inboxList(): Res<PhoneItem[]>; inboxDone(id: string): Res<boolean>;
  onInbox(fn: () => void): () => void;
}
export const phoneApi = (): PhoneApi | null => (typeof window === 'undefined' ? null : (window as unknown as { workshopDesktop?: { phone?: PhoneApi } }).workshopDesktop?.phone ?? null);

export interface PhoneLogEntry { id: string; at: string; text: string; ok: boolean }
const KEEP = 60;
const cleanLog = (raw: unknown): PhoneLogEntry[] => (Array.isArray(raw) ? raw : []).filter((e): e is PhoneLogEntry => !!e && typeof e === 'object' && typeof (e as PhoneLogEntry).id === 'string' && typeof (e as PhoneLogEntry).text === 'string').slice(-KEEP).map((e) => ({ id: e.id, at: String(e.at ?? ''), text: e.text, ok: e.ok !== false }));
export const phoneLogStore = createStore<PhoneLogEntry[]>('wp.handyEingang', [], cleanLog);
export const usePhoneLog = () => useStore(phoneLogStore);

const de = (v: number) => String(v).replace('.', ',');
/** Was das Handy sehen darf: Räume (Name, Bereich, zuletzt angesehen) in Rundgang-Reihenfolge, offene Mängel, Zähler mit Einheit und letztem Stand */
/** Geräte für die Handy-Ansicht (nur ansehen): letzte dokumentierte Prüfung und nächste Fälligkeit – keine Seriennummern. */
export function phoneAssets(today = todayIso()) {
  const rooms = roomStore.get();
  return assetStore.get().assets.map((a) => {
    const log = [...a.log].filter((l) => l.type === 'pruefung' || l.type === 'kalibrierung').sort((x, y) => y.date.localeCompare(x.date))[0];
    const task = log ? a.tasks.find((t) => t.id === log.taskId) ?? a.tasks.find((t) => /prüf|pruef|kalibr|dguv|vde/i.test(t.title)) : undefined;
    const next = log && task ? dueInfo({ ...task, lastDone: log.date }, today).nextDue : null;
    return { id: a.id, code: a.code, name: a.name, kind: KIND_LABEL[a.kind], room: rooms.find((r) => r.id === a.roomId)?.name ?? a.location ?? '', checkType: log?.type ?? '', checkDate: log?.date ?? '', checkBy: log?.by ?? '', checkResult: log?.result ?? '', checkText: log ? (log.measurements || log.text || '').slice(0, 200) : '', nextDue: next ?? '' };
  });
}
export function phoneContext() {
  return {
    assets: phoneAssets(),
    rooms: roundOrder(roomStore.get()).map((r) => ({ id: r.id, name: r.name, area: r.area, lastCheck: r.lastCheck ?? '' })),
    defects: roomStore.get().flatMap((r) => openTasks(r).map((t) => ({ roomId: r.id, taskId: t.id, title: t.title, urgent: t.priority === 'dringend' }))),
    meters: meterStore.get().meters.map((m) => { const last = m.readings[m.readings.length - 1]; return { id: m.id, name: m.name, number: m.number, unit: m.unit, last: last ? last.value : null, lastDate: last ? last.date : '' }; }),
  };
}

/** Eine Meldung eintragen. Liefert den Protokolltext; wirft nie – ein Fehler wird als „nicht übernommen“ protokolliert. */
export async function applyPhoneItem(item: PhoneItem, savePhoto: typeof putPhotoRaw = putPhotoRaw): Promise<PhoneLogEntry> {
  const at = new Date(item.at || Date.now()).toISOString();
  const fail = (text: string): PhoneLogEntry => ({ id: item.id, at, text, ok: false });
  try {
    let owner = '', text = '';
    if (item.type === 'mangel') {
      const room = roomStore.get().find((r) => r.id === item.roomId);
      const title = (item.title ?? '').trim();
      if (!room) return fail(`Mangel „${title}“ nicht übernommen: Den Raum gibt es nicht mehr.`);
      if (!title) return fail('Mangel ohne Text nicht übernommen.');
      const by = (item.by ?? '').trim().slice(0, 40);
      addRoomTask(room.id, title, item.urgent ? 'dringend' : 'normal', by || undefined);
      owner = `raum:${room.id}`; text = `Mangel in ${room.name}: ${title}${item.urgent ? ' (dringend)' : ''}${by ? ` · von ${by}` : ''}`;
    } else if (item.type === 'mass') {
      const room = roomStore.get().find((r) => r.id === item.roomId);
      if (!room) return fail('Maß nicht übernommen: Den Raum gibt es nicht mehr.');
      if (typeof item.value !== 'number' || !Number.isFinite(item.value) || item.value <= 0 || !item.unit || !(item.what ?? '').trim()) return fail(`Maß für ${room.name} nicht übernommen: Angaben unvollständig.`);
      const by = (item.by ?? '').trim().slice(0, 40), line = `Maß ${at.slice(0, 10)}: ${(item.what ?? '').trim()} ${de(item.value)} ${item.unit} (vom Handy${by ? `, ${by}` : ''}, von Hand eingetippt)`;
      roomStore.set((list) => list.map((r) => (r.id === room.id ? { ...r, note: [r.note, line].filter(Boolean).join('\n') } : r)));
      owner = `raum:${room.id}`; text = `Maß in ${room.name}: ${(item.what ?? '').trim()} ${de(item.value)} ${item.unit}`;
    } else if (item.type === 'erledigt' || item.type === 'geprueft') {
      const room = roomStore.get().find((r) => r.id === item.roomId);
      if (!room) return fail('Meldung vom Rundgang nicht übernommen: Den Raum gibt es nicht mehr.');
      if (item.type === 'geprueft') { checkRoom(room.id, at); return { id: item.id, at, text: `Rundgang: ${room.name} angesehen`, ok: true }; }
      const task = room.tasks.find((t) => t.id === item.taskId);
      if (!task) return fail(`Erledigt-Meldung für ${room.name} nicht übernommen: Den Mangel gibt es nicht mehr.`);
      if (!task.done) toggleRoomTask(room.id, task.id);
      return { id: item.id, at, text: `Erledigt in ${room.name}: ${task.title}`, ok: true };
    } else if (item.type === 'zaehler') {
      const meter = meterStore.get().meters.find((m) => m.id === item.meterId);
      if (!meter) return fail('Zählerstand nicht übernommen: Den Zähler gibt es nicht mehr.');
      const last = meter.readings[meter.readings.length - 1];
      if (typeof item.value !== 'number' || !Number.isFinite(item.value)) return fail(`Zählerstand für ${meter.name} nicht übernommen: kein gültiger Wert.`);
      if (last && item.value < last.value) return fail(`Zählerstand ${de(item.value)} für ${meter.name} nicht übernommen: kleiner als der letzte Stand ${de(last.value)}.`);
      addReading(meter.id, { date: item.date ?? at.slice(0, 10), value: item.value, note: [item.note, 'vom Handy'].filter(Boolean).join(' · ') });
      owner = `zaehler:${meter.id}`; text = `Zählerstand ${meter.name}: ${de(item.value)} ${meter.unit}`;
    } else return fail('Unbekannte Meldung nicht übernommen.');
    if (item.photo) {
      try { await savePhoto({ owner, name: `Handy-${at.slice(0, 10)}.jpg`, createdAt: at, blob: base64ToBlob(item.photo) }); text += ' · mit Foto'; }
      catch { text += ' · Foto ließ sich nicht ablegen'; }
    }
    return { id: item.id, at, text, ok: true };
  } catch (e) {
    return fail(`Meldung nicht übernommen: ${e instanceof Error ? e.message : 'Fehler'}`);
  }
}

let draining: Promise<number> | null = null;
/** Eingang leeren: jede Meldung einmal eintragen, protokollieren, dann im Programm löschen */
export function drainPhoneInbox(api: PhoneApi | null = phoneApi(), savePhoto: typeof putPhotoRaw = putPhotoRaw): Promise<number> {
  if (!api) return Promise.resolve(0);
  draining ??= (async () => {
    let n = 0;
    for (let round = 0; round < 40; round++) {
      const r = await api.inboxList();
      const items = r.value ?? [];
      if (!items.length) break;
      for (const item of items) {
        if (!phoneLogStore.get().some((e) => e.id === item.id)) {
          const entry = await applyPhoneItem(item, savePhoto);
          phoneLogStore.set((log) => [...log, entry].slice(-KEEP));
          n++;
        }
        await api.inboxDone(item.id);
      }
    }
    return n;
  })().finally(() => { draining = null; });
  return draining;
}

/** Beim Start der App: Namen melden (und bei jeder Änderung neu), Eingang abholen, auf neue Meldungen hören */
export function startPhoneSync(api: PhoneApi | null = phoneApi()): () => void {
  if (!api) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const push = () => { clearTimeout(timer); timer = setTimeout(() => { void api.context(phoneContext()).catch(() => {}); }, 400); };
  const drain = () => { void drainPhoneInbox(api).then((n) => { if (n) push(); }).catch(() => {}); };
  push(); drain();
  const offs = [roomStore.subscribe(push), meterStore.subscribe(push), assetStore.subscribe(push), api.onInbox(drain)];
  return () => { clearTimeout(timer); offs.forEach((off) => off()); };
}
