/**
 * Projektverwaltung: Projekte mit gespeicherten Berechnungen (Eingabedaten je Modul).
 * Gespeichert werden ausschließlich Eingaben – Ergebnisse werden beim Öffnen neu berechnet
 * und bleiben damit immer konsistent zur aktuellen Berechnungslogik.
 */
import type { Expense, OfferLine, ProjectTask, TimeEntry } from '../calc/project';
import { guidedSteps, type ProjectKind, type ProjectZone, type RoomSpec, type RoomWork, type WizardChoice } from '../calc/projectWizard';
import { uid } from '../core/num';
import { settingsStore } from './settings';
import { shoppingStore } from './shopping';
import { createStore, readJson, useStore, writeJson } from './storage';

export const EXPORT_FORMAT = 'workshop-pro-projekt';
export const EXPORT_VERSION = 1;

export interface SavedItem {
  id: string;
  moduleId: string;
  title: string;
  savedAt: string;
  input: unknown;
}

export interface Project {
  id: string;
  name: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  items: SavedItem[];
  /* Projektmanagement (ab 0.6) – alle Felder optional, ältere Projekte bleiben gültig */
  status?: ProjectStatus;
  customer?: string;
  customerAddress?: string;
  tasks?: ProjectTask[];
  times?: TimeEntry[];
  expenses?: Expense[];
  /** laufende Stoppuhr */
  timer?: { start: string; text: string } | null;
  offer?: Offer;
  /** vereinbarter Auftragswert netto (für die Nachkalkulation) */
  orderValue?: number | null;
  /* Projekt-Konfigurator (ab 0.53) */
  kind?: ProjectKind;
  sub?: string;
  works?: RoomWork[];
  room?: RoomSpec;
  /** Verknüpfung mit einem Raum aus „Räume & Mängel“ */
  hotelRoomId?: string;
  guideId?: string;
  /** nur ein Bereich (z. B. „Eingang“), ggf. mit Maßen */
  zone?: ProjectZone;
  /** Projektkosten: geschätzte Arbeitszeit (h) und Stundensatz (€/h) */
  estHours?: number;
  hourRate?: number;
  /** eigene Kostenpositionen (z. B. Entsorgung, Container, Gerätemiete) */
  extraCosts?: import('../calc/projectFlow').ExtraCost[];
  /** Elektro-Konfigurator (Raum renovieren → Elektro) */
  elektro?: import('../calc/elektroConfig').ElektroConfig;
}

export type ProjectStatus = 'anfrage' | 'angebot' | 'auftrag' | 'abgeschlossen';
export const PROJECT_STATUS: Record<ProjectStatus, string> = { anfrage: 'Anfrage', angebot: 'Angebot', auftrag: 'Auftrag', abgeschlossen: 'Abgeschlossen' };

export interface Offer {
  number: string;
  date: string;
  validDays: number;
  subject: string;
  intro: string;
  closing: string;
  vatPercent: number;
  lines: OfferLine[];
}

function normalize(raw: unknown): Project[] {
  if (!Array.isArray(raw)) return [];
  // Ein kaputter Rechenstand darf nie das ganze Projekt kosten: nur den Stand weglassen, das Projekt behalten
  return raw.filter(isProjectShell).map((p) => { const items = (p.items as unknown[]).filter(isItem); return items.length === p.items.length ? p : { ...p, items }; });
}
const isItem = (i: unknown): i is Project['items'][number] => { const x = i as Project['items'][number]; return !!x && typeof x.id === 'string' && typeof x.moduleId === 'string' && typeof x.title === 'string'; };
function isProjectShell(p: unknown): p is Project { const x = p as Project; return !!x && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.items); }

function isProject(p: unknown): p is Project {
  const x = p as Project;
  return !!x && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.items) &&
    x.items.every((i) => !!i && typeof i.id === 'string' && typeof i.moduleId === 'string' && typeof i.title === 'string');
}

export const projectStore = createStore<Project[]>('wp.projects', [], normalize);
export const useProjects = () => useStore(projectStore);

const now = () => new Date().toISOString();

export function createProject(name: string): Project {
  const p: Project = { id: uid('prj'), name: name.trim() || 'Neues Projekt', notes: '', createdAt: now(), updatedAt: now(), items: [] };
  projectStore.set((list) => [p, ...list]);
  settingsStore.set((s) => ({ ...s, activeProjectId: p.id }));
  return p;
}

export function updateProject(id: string, patch: Partial<Omit<Project, 'id' | 'createdAt' | 'items'>>) {
  projectStore.set((list) => list.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)));
}

export function deleteProject(id: string) {
  projectStore.set((list) => list.filter((p) => p.id !== id));
  for (const k of projectDraftKeys(id)) { try { localStorage.removeItem(k); } catch { /* egal */ } }
  // Einkaufslisten bleiben erhalten, gehören dann aber zu „Ohne Projekt“
  shoppingStore.set((all) => (all.some((l) => l.projectId === id) ? all.map((l) => (l.projectId === id ? { ...l, projectId: null } : l)) : all));
  if (settingsStore.get().activeProjectId === id) settingsStore.set((s) => ({ ...s, activeProjectId: null }));
}

export function duplicateProject(id: string): Project | null {
  const src = projectStore.get().find((p) => p.id === id);
  if (!src) return null;
  const copy: Project = {
    ...structuredClone(src),
    id: uid('prj'),
    name: `${src.name} (Kopie)`,
    createdAt: now(),
    updatedAt: now(),
  };
  copy.items = copy.items.map((i) => ({ ...i, id: uid('itm') }));
  // Ist-Daten (Zeiten, Ausgaben, laufende Uhr) gehören zum Original, nicht zur Kopie
  copy.times = [];
  copy.expenses = [];
  copy.timer = null;
  // Angebot: Positionen übernehmen, aber Nummer und Datum leeren (sonst doppelte Angebotsnummern); neu als Anfrage
  if (copy.offer) copy.offer = { ...copy.offer, number: '', date: '' };
  copy.orderValue = undefined;
  copy.status = 'anfrage';
  copy.tasks = (copy.tasks ?? []).map((t) => ({ ...t, id: uid('auf'), status: 'offen' as const, sub: t.sub?.map((s) => ({ ...s, id: uid('sub'), done: false })) }));
  projectStore.set((list) => [copy, ...list]);
  // Rechner-Stände mitkopieren (ohne Sicherungen)
  for (const k of projectDraftKeys(id)) if (k.startsWith(`wp.pdraft.${id}.`)) { try { const v = localStorage.getItem(k); if (v !== null) localStorage.setItem(`wp.pdraft.${copy.id}.${k.slice(`wp.pdraft.${id}.`.length)}`, v); } catch { /* voll */ } }
  return copy;
}

/** Projekt aus dem Konfigurator: Art, Raumskizze und geführter Ablauf als Aufgaben. Der erste Schritt (Skizze) ist erledigt. */
export function createGuidedProject(name: string, choice: WizardChoice, extra: { room?: RoomSpec; hotelRoomId?: string; notes?: string } = {}): Project {
  const steps = guidedSteps(choice);
  const tasks: ProjectTask[] = steps.map((st) => ({ id: uid('auf'), title: st.title, status: st.action === 'skizze' ? 'erledigt' : 'offen', due: '', who: '', hint: st.hint || undefined, guided: true, path: st.path, action: st.action, category: st.category }));
  const p: Project = {
    id: uid('prj'), name: name.trim() || 'Neues Projekt', createdAt: now(), updatedAt: now(), items: [], status: 'auftrag',
    kind: choice.kind, sub: choice.sub, works: choice.works, guideId: choice.guide?.id, zone: choice.zone?.name ? { ...choice.zone } : undefined, notes: extra.notes ?? '', room: extra.room ? structuredClone(extra.room) : undefined, hotelRoomId: extra.hotelRoomId || undefined, tasks,
  };
  projectStore.set((list) => [p, ...list]);
  settingsStore.set((s) => ({ ...s, activeProjectId: p.id }));
  return p;
}

/** Aktives Projekt; legt bei Bedarf eines an. */
export function ensureActiveProject(): Project {
  const id = settingsStore.get().activeProjectId;
  return projectStore.get().find((p) => p.id === id) ?? createProject('Mein Projekt');
}

export function saveItem(moduleId: string, title: string, input: unknown): { project: Project; item: SavedItem } {
  const project = ensureActiveProject();
  const item: SavedItem = { id: uid('itm'), moduleId, title: title.trim() || 'Berechnung', savedAt: now(), input: structuredClone(input) };
  projectStore.set((list) => list.map((p) => (p.id === project.id ? { ...p, items: [item, ...p.items], updatedAt: now() } : p)));
  return { project, item };
}

export function deleteItem(projectId: string, itemId: string) {
  projectStore.set((list) => list.map((p) => (p.id === projectId ? { ...p, items: p.items.filter((i) => i.id !== itemId), updatedAt: now() } : p)));
}

export function exportProject(p: Project): string {
  // Rechner-Stände des Projekts (je Modul) gehören dazu – sonst kommt das Projekt auf dem anderen Gerät leer an
  const drafts: Record<string, string> = {};
  const pre = `wp.pdraft.${p.id}.`;
  for (const k of projectDraftKeys(p.id)) if (k.startsWith(pre)) { try { const v = localStorage.getItem(k); if (v !== null) drafts[k.slice(pre.length)] = v; } catch { /* Speicher nicht lesbar */ } }
  return JSON.stringify({ format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: now(), project: p, drafts }, null, 2);
}

/** Importiert ein exportiertes Projekt. Wirft bei ungültigem Format einen Fehler mit deutscher Meldung. */
export function importProject(json: string): Project {
  let data: { format?: string; version?: number; project?: unknown; drafts?: unknown };
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  if (!data || data.format !== EXPORT_FORMAT) throw new Error('Die Datei ist kein Workshop-Pro-Projektexport.');
  if (typeof data.version !== 'number' || data.version > EXPORT_VERSION) throw new Error('Die Datei stammt aus einer neueren App-Version.');
  if (!isProject(data.project)) throw new Error('Die Projektdaten sind unvollständig oder beschädigt.');
  const src = data.project;
  const p: Project = {
    id: uid('prj'),
    name: src.name,
    notes: typeof src.notes === 'string' ? src.notes : '',
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : now(),
    updatedAt: now(),
    items: src.items.map((i) => ({ id: uid('itm'), moduleId: i.moduleId, title: i.title, savedAt: typeof i.savedAt === 'string' ? i.savedAt : now(), input: i.input })),
    status: src.status,
    customer: typeof src.customer === 'string' ? src.customer : undefined,
    customerAddress: typeof src.customerAddress === 'string' ? src.customerAddress : undefined,
    tasks: Array.isArray(src.tasks) ? cleanTasks(src.tasks) : undefined,
    times: Array.isArray(src.times) ? src.times : undefined,
    expenses: Array.isArray(src.expenses) ? src.expenses : undefined,
    offer: src.offer && Array.isArray(src.offer.lines) ? src.offer : undefined,
    orderValue: typeof src.orderValue === 'number' ? src.orderValue : undefined,
    kind: typeof src.kind === 'string' ? src.kind : undefined,
    sub: typeof src.sub === 'string' ? src.sub : undefined,
    works: Array.isArray(src.works) ? src.works : undefined,
    room: src.room && src.room.plan && Array.isArray(src.room.plan.rooms) ? src.room : undefined,
    guideId: typeof src.guideId === 'string' ? src.guideId : undefined,
    hotelRoomId: typeof src.hotelRoomId === 'string' ? src.hotelRoomId : undefined,
    estHours: typeof src.estHours === 'number' && Number.isFinite(src.estHours) ? src.estHours : undefined,
    hourRate: typeof src.hourRate === 'number' && Number.isFinite(src.hourRate) ? src.hourRate : undefined,
    extraCosts: Array.isArray(src.extraCosts) ? src.extraCosts.filter((x: unknown) => !!x && typeof (x as { id?: unknown }).id === 'string').map((x: { id: string; text?: unknown; amount?: unknown }) => ({ id: x.id, text: typeof x.text === 'string' ? x.text : '', amount: typeof x.amount === 'number' && Number.isFinite(x.amount) ? x.amount : 0 })) : undefined,
    elektro: src.elektro && typeof src.elektro === 'object' ? src.elektro : undefined,
    zone: src.zone && typeof src.zone.name === 'string' ? { name: src.zone.name, width: Number.isFinite(src.zone.width) ? src.zone.width : undefined, height: Number.isFinite(src.zone.height) ? src.zone.height : undefined } : undefined,
  };
  projectStore.set((list) => [p, ...list]);
  if (data.drafts && typeof data.drafts === 'object') for (const [mod, v] of Object.entries(data.drafts as Record<string, unknown>)) {
    if (typeof v !== 'string' || !/^[\w.-]{1,80}$/.test(mod)) continue;
    try { JSON.parse(v); localStorage.setItem(`wp.pdraft.${p.id}.${mod}`, v); } catch { /* kaputter oder zu großer Stand: weglassen */ }
  }
  return p;
}

const TASK_STATUS = ['offen', 'laeuft', 'erledigt'];
const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
/** Aufgaben aus einer Importdatei: nur gültige Einträge, Felder geprüft. */
function cleanTasks(raw: unknown[]): ProjectTask[] {
  return raw.filter((t): t is Record<string, unknown> => !!t && typeof t === 'object' && typeof (t as { title?: unknown }).title === 'string').map((t) => ({
    id: uid('auf'), title: t.title as string, status: TASK_STATUS.includes(t.status as string) ? (t.status as ProjectTask['status']) : 'offen',
    due: str(t.due) ?? '', who: str(t.who) ?? '', hint: str(t.hint), guided: t.guided === true || undefined, path: str(t.path), action: str(t.action), category: str(t.category),
    sub: Array.isArray(t.sub) ? t.sub.filter((x) => x && typeof x.title === 'string').map((x) => ({ id: uid('sub'), title: x.title as string, done: x.done === true })) : undefined,
    mark: t.mark && typeof t.mark === 'object' && Number.isFinite((t.mark as { x?: number }).x) && Number.isFinite((t.mark as { y?: number }).y) ? (t.mark as ProjectTask['mark']) : undefined,
  }));
}

/*
 * Arbeitsstand je Modul (Entwurf) – überlebt Neuladen und dient als Übergabe zwischen Modulen.
 * Rechner gehören zum aktiven Projekt: Ist ein Projekt aktiv, hat jeder Rechner dort seinen eigenen Stand
 * (`wp.pdraft.<Projekt>.<Modul>`) – der Boden für Zimmer 101 mischt sich nicht mit dem für das Foyer.
 * Ohne aktives Projekt („frei rechnen“) gilt der allgemeine Stand `wp.draft.<Modul>`.
 * Betriebsmodule (Rundgang, Zähler, Etiketten …) sind nie projektbezogen.
 */
export const PROJECT_SCOPED = new Set([
  'elektro',
  'zuschnitt-platte', 'zuschnitt-leiste', 'zuschnitt-gipskarton', 'verkofferung', 'bohren', 'trockenbau', 'boden-planer', 'gewinde', 'schrauben', 'fraesen', 'saegen', 'geometrie',
  'moebelbau', 'moebelbau-detail', 'moebelbau-einkauf', 'boden', 'haustechnik', 'bau', 'metall', 'kalkulation', 'leitung', 'verbindungen',
  'unterkonstruktion', 'profilbiegen', 'klemmen', 'lichtplaner', 'duebel-berater', 'moebelbau-zuschnitt-sync',
]);
/** Projekt, zu dem der Stand eines Moduls gerade gehört (null = allgemein). */
export const draftScope = (moduleId: string, projectId = settingsStore.get().activeProjectId): string | null =>
  projectId && PROJECT_SCOPED.has(moduleId) ? projectId : null;
export const draftKeyFor = (moduleId: string, scope: string | null) => (scope ? `wp.pdraft.${scope}.${moduleId}` : `wp.draft.${moduleId}`);
const draftKey = (moduleId: string) => draftKeyFor(moduleId, draftScope(moduleId));
export const readDraft = <T,>(moduleId: string, fallback: T): T => readJson(draftKey(moduleId), fallback);
export const writeDraft = (moduleId: string, value: unknown) => writeJson(draftKey(moduleId), value);
/** Stand unter einem festen Schlüssel schreiben (useModuleState: der Stand gehört zu dem Projekt, mit dem er geladen wurde). */
export const writeDraftKey = (key: string, value: unknown) => writeJson(key, value);

/** Einmalig beim Umstieg: Die bisherigen allgemeinen Stände gehören zum gerade aktiven Projekt – dorthin kopieren, damit nichts verschwindet. */
export function migrateDraftScope(): number {
  try {
    if (localStorage.getItem('wp.draftScope') === '1') return 0;
    const pid = settingsStore.get().activeProjectId;
    let n = 0;
    if (pid) for (const m of PROJECT_SCOPED) {
      const g = localStorage.getItem(`wp.draft.${m}`), k = draftKeyFor(m, pid);
      if (g !== null && localStorage.getItem(k) === null) { localStorage.setItem(k, g); n++; }
    }
    localStorage.setItem('wp.draftScope', '1');
    return n;
  } catch { return 0; }
}
/** Stände eines Projekts (für Löschen/Kopieren). */
function projectDraftKeys(projectId: string): string[] {
  const out: string[] = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.startsWith(`wp.pdraft.${projectId}.`) || k.startsWith(`wp.pdraftBackup.${projectId}.`))) out.push(k); } } catch { /* kein Speicher */ }
  return out;
}

/* Sicherung vor dem Überschreiben: Wird ein Arbeitsstand von außen ersetzt (Projekt-Schritt, gespeicherte Berechnung öffnen,
   Übergabe aus einem anderen Modul), landet der bisherige Stand zuerst hier – bis zu 5 je Modul, im Backup enthalten. */
export interface DraftBackup { at: string; reason: string; value: unknown }
const backupKey = (moduleId: string) => { const sc = draftScope(moduleId); return sc ? `wp.pdraftBackup.${sc}.${moduleId}` : `wp.draftBackup.${moduleId}`; };
export const DRAFT_EVENT = 'wp-draft-replaced';
export function draftBackups(moduleId: string): DraftBackup[] {
  const raw = readJson<unknown>(backupKey(moduleId), []);
  return Array.isArray(raw) ? raw.filter((b): b is DraftBackup => !!b && typeof b === 'object' && typeof (b as DraftBackup).at === 'string' && 'value' in (b as object)) : [];
}
/** Arbeitsstand ersetzen und den bisherigen vorher sichern; ein offenes Modul lädt den neuen Stand sofort. */
export function replaceDraft(moduleId: string, value: unknown, reason: string): boolean {
  const prev = readDraft<unknown>(moduleId, null);
  if (prev !== null && JSON.stringify(prev) !== JSON.stringify(value)) {
    const list = [{ at: new Date().toISOString(), reason, value: prev }, ...draftBackups(moduleId)].slice(0, 5);
    writeJson(backupKey(moduleId), list);
  }
  const ok = writeDraft(moduleId, value);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(DRAFT_EVENT, { detail: moduleId }));
  return ok;
}
/** Gesicherten Stand zurückholen (der aktuelle wird dabei selbst gesichert – also rückgängig zu machen). */
export function restoreDraft(moduleId: string, index: number): boolean {
  const b = draftBackups(moduleId)[index];
  if (!b) return false;
  const rest = draftBackups(moduleId).filter((_, i) => i !== index);
  writeJson(backupKey(moduleId), rest);
  return replaceDraft(moduleId, b.value, 'vor dem Wiederherstellen');
}

/* Reststücklager (projektübergreifend) */
export interface RemnantEntry {
  id: string;
  kind: 'platte' | 'leiste';
  name: string;
  length: number;
  /** nur Platten */
  width: number;
  material: string;
  addedAt: string;
}
export const remnantStore = createStore<RemnantEntry[]>('wp.remnants', [], (raw) => (Array.isArray(raw) ? (raw as RemnantEntry[]).filter((r) => r && typeof r.id === 'string' && r.length > 0) : []));
export const useRemnants = () => useStore(remnantStore);
export function addRemnant(r: Omit<RemnantEntry, 'id' | 'addedAt'>) {
  remnantStore.set((list) => [{ ...r, id: uid('rest'), addedAt: now() }, ...list]);
}
export function removeRemnant(id: string) {
  remnantStore.set((list) => list.filter((r) => r.id !== id));
}
