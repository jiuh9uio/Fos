/**
 * Projekt-Konfigurator: Was ist es? → passende Fragen → geführter Ablauf mit Schritten, die direkt in die Rechner führen.
 *
 * Raum-Projekte: Der Grundriss wird mit dem Grundriss-Werkzeug des Bodenplaners skizziert. Daraus ergeben sich
 *   Bodenfläche, Umfang, Wandfläche = Umfang · Raumhöhe − Öffnungen, Deckenfläche = Bodenfläche,
 *   Tapezierlänge = Umfang − Breiten der Öffnungen (Türen und Fenster), Sockellänge = Umfang − Türbreiten.
 * Reine Geometrie aus den Eingaben – keine Norm- oder Herstellerwerte.
 */
import { CalcError } from '../core/num';
import { planGeometry, type FloorPlan } from './floorplan';
import { wallAreaByHeights, type Survey } from './roomSurvey';

export type ProjectKind = 'raum' | 'streichen' | 'verkleiden' | 'trockenbau' | 'moebel' | 'zuschnitt' | 'metall' | 'reparatur' | 'elektro' | 'technik' | 'aussen' | 'sonstiges';

/**
 * Projektarten – wenige, die sich nicht überschneiden (wie die Grundausstattung beim Auto-Konfigurator):
 * alles, was in einem Innenraum gemacht wird, steckt unter „Raum renovieren“ (Boden, Wände, Decke, Türen, Bad,
 * Steckdosen/Schalter, Heizkörper, Trockenbau). Streichen, Trockenbau und Elektro-Kleinarbeiten waren früher eigene
 * Arten – sie bleiben für alte Projekte gültig (hidden), werden aber nicht mehr angeboten.
 */
export const PROJECT_KINDS: { id: ProjectKind; label: string; text: string; hidden?: boolean }[] = [
  { id: 'raum', label: 'Raum renovieren', text: 'Boden, Wände, Decke, Türen, Bad, Steckdosen & Schalter, Heizkörper – ankreuzen, was gemacht wird.' },
  { id: 'verkleiden', label: 'Verkleiden & Unterkonstruktion', text: 'Paneele oder Fassade auf Latten – innen an einer Wand oder außen an der Hauswand.' },
  { id: 'moebel', label: 'Möbel & Einbauten', text: 'Schrank, Regal, Schubkasten – Korpus berechnen, Platten zuschneiden, bohren.' },
  { id: 'zuschnitt', label: 'Zuschneiden', text: 'Platten aufteilen oder Leisten ablängen – mit wenig Verschnitt.' },
  { id: 'metall', label: 'Metallarbeiten', text: 'Profil biegen, Profile ablängen, Gewinde und Schrauben.' },
  { id: 'reparatur', label: 'Etwas reparieren', text: 'Elektrogerät, Armatur, Tür … – Fehler finden, Anleitung, Teile.' },
  { id: 'technik', label: 'Haustechnik', text: 'Heizung, Wasserleitung, neue Stromleitung oder ein Gerät fest anschließen.' },
  { id: 'aussen', label: 'Außenbereich', text: 'Terrasse, Wege, Platten auf Stelzlagern.' },
  { id: 'sonstiges', label: 'Etwas anderes', text: 'Freies Projekt – Aufgaben selbst anlegen.' },
  { id: 'streichen', label: 'Wand oder Decke streichen', text: 'Jetzt unter „Raum renovieren“.', hidden: true },
  { id: 'trockenbau', label: 'Trockenbau', text: 'Jetzt unter „Raum renovieren“ (Wände/Decke).', hidden: true },
  { id: 'elektro', label: 'Elektroarbeiten', text: 'Jetzt unter „Raum renovieren“ (Elektro) bzw. „Haustechnik“.', hidden: true },
];
/**
 * Einstieg nach Gewerk (wie beim Auto-Konfigurator: erst das Gewerk, dann was genau). Jede Auswahl legt Projektart,
 * Unterart bzw. Arbeiten fest – dieselben Projektarten wie oben, nur übersichtlich nach Gewerken sortiert.
 */
export interface TradeOption { id: string; label: string; text: string; kind: ProjectKind; sub?: string; works?: RoomWork[]; guideTrades?: string[] }
export const TRADES: { id: string; label: string; text: string; options: TradeOption[] }[] = [
  { id: 'raum', label: 'Raum & Ausbau', text: 'Renovieren, Trockenbau, verkleiden', options: [
    { id: 'raum', label: 'Raum renovieren', text: 'Boden, Wände, Decke, Türen, Bad, Elektro, Heizkörper – ankreuzen, was gemacht wird', kind: 'raum' },
    { id: 'verkleiden-innen', label: 'Wand verkleiden', text: 'Paneele auf Latten, innen', kind: 'verkleiden', sub: 'innen' },
    { id: 'verkleiden-aussen', label: 'Hauswand verkleiden', text: 'Fassade auf Unterkonstruktion, außen', kind: 'verkleiden', sub: 'aussen' },
    { id: 'koffer', label: 'Rohr verkleiden', text: 'Verkofferung mit Gipskarton – Zuschnitt und Einkaufsliste automatisch', kind: 'zuschnitt', sub: 'koffer' },
    { id: 'gipskarton', label: 'Gipskarton zuschneiden', text: 'Teile auf Einmann- oder Zweimannplatten verteilen', kind: 'zuschnitt', sub: 'gipskarton' },
  ] },
  { id: 'holz', label: 'Holz', text: 'Möbelstück, Zuschnitt, Verbindungen, Reparatur', options: [
    { id: 'schrank', label: 'Möbelstück bauen', text: 'Maße festlegen – Teile und Zuschnitt entstehen automatisch', kind: 'moebel', sub: 'korpus' },
    { id: 'regal', label: 'Regal bauen', text: 'Maße festlegen – Zuschnitt automatisch', kind: 'moebel', sub: 'regal' },
    { id: 'schubkasten', label: 'Schubkasten', text: 'Für einen vorhandenen Korpus', kind: 'moebel', sub: 'schubkasten' },
    { id: 'platte', label: 'Platten zuschneiden', text: 'Teile auf Platten verteilen', kind: 'zuschnitt', sub: 'platte' },
    { id: 'leiste', label: 'Leisten ablängen', text: 'Auf Standardlängen verteilen', kind: 'zuschnitt', sub: 'leiste' },
    { id: 'verbindung', label: 'Holzverbindung', text: 'Zinken, Dübel, Lamellen', kind: 'moebel', sub: 'verbindung' },
    { id: 'holz-reparatur', label: 'Holz reparieren', text: 'Tür einstellen oder kürzen, Zarge, Sockelleisten', kind: 'reparatur', sub: 'anleitung', guideTrades: ['Türen & Fenster', 'Boden'] },
  ] },
  { id: 'metall', label: 'Metall', text: 'Profile biegen und ablängen, Gewinde', options: [
    { id: 'profil', label: 'Profil biegen', text: 'L- oder U-Profil um die Ecke', kind: 'metall', sub: 'profil' },
    { id: 'metall-zuschnitt', label: 'Profile ablängen', text: 'Rohre, Winkel, Flachstahl', kind: 'metall', sub: 'zuschnitt' },
    { id: 'gewinde', label: 'Gewinde und Schrauben', text: 'Kernloch, Anzugsmoment', kind: 'metall', sub: 'gewinde' },
  ] },
  { id: 'sanitaer', label: 'Sanitär', text: 'Armatur, WC, Siphon, Fugen, Wasserleitung', options: [
    { id: 'sanitaer-reparatur', label: 'Armatur, WC, Siphon, Fugen', text: 'Nach Anleitung tauschen oder reparieren', kind: 'reparatur', sub: 'anleitung', guideTrades: ['Sanitär'] },
    { id: 'wasser', label: 'Wasserleitung berechnen', text: 'Leitungen, Druckverlust', kind: 'technik', sub: 'wasser' },
  ] },
  { id: 'heizung', label: 'Heizung', text: 'Heizkörper, Thermostat, Heizlast', options: [
    { id: 'heizung-reparatur', label: 'Heizkörper und Thermostat', text: 'Entlüften, Thermostatkopf, tauschen', kind: 'reparatur', sub: 'anleitung', guideTrades: ['Heizung'] },
    { id: 'heizung', label: 'Heizung berechnen', text: 'Heizlast, Heizkörper', kind: 'technik', sub: 'heizung' },
  ] },
  { id: 'elektro', label: 'Elektro', text: 'Steckdosen, Leitungen, Geräte', options: [
    { id: 'schalter', label: 'Steckdosen, Schalter, Leuchten', text: 'Konfigurator mit Preisklasse und Farbe', kind: 'raum', works: ['elektro'] },
    { id: 'leitung', label: 'Neue Stromleitung', text: 'Querschnitt und Absicherung', kind: 'technik', sub: 'leitung' },
    { id: 'anschluss', label: 'Gerät fest anschließen', text: 'z. B. Durchlauferhitzer', kind: 'technik', sub: 'anschluss' },
    { id: 'geraet', label: 'Elektrogerät reparieren', text: 'Kabel, Stecker, Schalter – mit Klemmen und Prüfung', kind: 'reparatur', sub: 'geraet' },
  ] },
  { id: 'aussen', label: 'Außenbereich', text: 'Terrasse, Platten, Wege', options: [
    { id: 'terrasse', label: 'Holzterrasse', text: 'Dielen auf Unterkonstruktion', kind: 'aussen', sub: 'terrasse' },
    { id: 'platten', label: 'Platten auf Stelzlagern', text: 'Grundriss zeichnen, Platten zählen', kind: 'aussen', sub: 'platten' },
  ] },
  { id: 'sonst', label: 'Sonstiges', text: 'Fehler suchen, freies Projekt', options: [
    { id: 'unklar', label: 'Weiß noch nicht, was kaputt ist', text: 'Erst den Fehler eingrenzen', kind: 'reparatur', sub: 'unklar' },
    { id: 'frei', label: 'Freies Projekt', text: 'Aufgaben selbst anlegen', kind: 'sonstiges' },
  ] },
];

/** Unterarten je Projektart (für die Auswahl „Genauer“). */
export const KIND_SUBS: Partial<Record<ProjectKind, { id: string; label: string; text: string }[]>> = {
  streichen: [
    { id: 'waende', label: 'Nur die Wände', text: 'Wandfläche ohne Türen und Fenster' },
    { id: 'decke', label: 'Nur die Decke', text: 'Deckenfläche' },
    { id: 'beides', label: 'Wände und Decke', text: 'Der ganze Raum' },
  ],
  trockenbau: [
    { id: 'staender', label: 'Ständerwand', text: 'Neue Wand aus CW/UW-Profilen, beidseitig beplankt' },
    { id: 'vorsatz', label: 'Vorsatzschale', text: 'Vor eine bestehende Wand, z. B. für Leitungen' },
    { id: 'decke', label: 'Abgehängte Decke', text: 'Unterkonstruktion mit Abhängern und Deckenprofilen' },
  ],
  moebel: [
    { id: 'korpus', label: 'Schrank / Kommode', text: 'Korpus mit Böden und Türen' },
    { id: 'regal', label: 'Regal', text: 'Offener Korpus mit Böden' },
    { id: 'schubkasten', label: 'Schubkasten', text: 'Für einen vorhandenen Korpus' },
    { id: 'verbindung', label: 'Holzverbindung', text: 'Zinken, Dübel, Lamellen' },
  ],
  reparatur: [
    { id: 'geraet', label: 'Elektrogerät', text: 'Kabel, Stecker, Schalter, Anschluss – mit Klemmen & Aderendhülsen' },
    { id: 'anleitung', label: 'Nach Anleitung', text: 'Armatur, Silikon, Tür, Heizkörper …' },
    { id: 'unklar', label: 'Weiß noch nicht, was kaputt ist', text: 'Erst Fehler suchen' },
  ],
  elektro: [
    { id: 'steckdose', label: 'Steckdose tauschen', text: 'Unterputz-Steckdose' },
    { id: 'schalter', label: 'Lichtschalter tauschen', text: 'Aus-, Wechsel-, Serienschalter' },
    { id: 'leuchte', label: 'Leuchte anschließen', text: 'Decken- oder Wandleuchte' },
    { id: 'leitung', label: 'Neue Leitung verlegen', text: 'Querschnitt und Absicherung berechnen' },
    { id: 'anschluss', label: 'Gerät fest anschließen', text: 'z. B. Durchlauferhitzer' },
  ],
  technik: [
    { id: 'heizung', label: 'Heizung', text: 'Heizlast, Heizkörper' },
    { id: 'wasser', label: 'Wasser', text: 'Leitungen, Druckverlust' },
    { id: 'leitung', label: 'Neue Stromleitung', text: 'Querschnitt und Absicherung berechnen' },
    { id: 'anschluss', label: 'Gerät fest anschließen', text: 'z. B. Durchlauferhitzer' },
  ],
  zuschnitt: [
    { id: 'platte', label: 'Platten zuschneiden', text: 'Teile auf Platten verteilen' },
    { id: 'leiste', label: 'Leisten ablängen', text: 'Längen auf Standardlängen verteilen' },
    { id: 'gipskarton', label: 'Gipskarton zuschneiden', text: 'Teile auf Einmann- oder Zweimannplatten verteilen' },
    { id: 'koffer', label: 'Rohr verkleiden', text: 'Verkofferung: Gerüst, Gipskarton, Einkaufsliste' },
  ],
  metall: [
    { id: 'profil', label: 'Profil biegen', text: 'L- oder U-Profil ausklinken und biegen' },
    { id: 'zuschnitt', label: 'Profile ablängen', text: 'Rohre, Winkel, Flachstahl auf Lagerlängen' },
    { id: 'gewinde', label: 'Gewinde und Schrauben', text: 'Kernloch, Anzugsmoment, Schraubenwahl' },
  ],
  verkleiden: [
    { id: 'innen', label: 'Innen an einer Wand', text: 'z. B. Eingang, Wohnzimmerwand – Paneele auf Latten' },
    { id: 'aussen', label: 'Außen an der Hauswand', text: 'Fassade, Holzverschalung – Latten, Dübel für Außenwand' },
  ],
  aussen: [
    { id: 'terrasse', label: 'Holzterrasse', text: 'Dielen auf Unterkonstruktion' },
    { id: 'platten', label: 'Platten auf Stelzlagern', text: 'Grundriss zeichnen, Platten zählen' },
  ],
};
/** Anleitung zur Elektro-Unterart (falls vorhanden). */
export const ELEKTRO_GUIDE: Record<string, string> = { steckdose: 'steckdose', schalter: 'lichtschalter', leuchte: 'leuchte', anschluss: 'durchlauferhitzer' };
/** Werke eines Streich-Projekts. */
export const paintWorks = (sub?: string): RoomWork[] => (sub === 'decke' ? ['decke'] : sub === 'beides' ? ['waende', 'decke'] : ['waende']);
/** Projektarten, bei denen der Raum eingezeichnet wird. */
export const kindHasRoom = (k?: ProjectKind | null) => k === 'raum' || k === 'streichen';


/* ---------- Raum ---------- */
export interface Opening { id: string; kind: 'tuer' | 'fenster'; w: number; h: number; count: number }
/** survey: genaues Aufmaß Wand für Wand (schiefe Räume); daraus ist plan berechnet. */
export interface RoomSpec { plan: FloorPlan; height: number; openings: Opening[]; survey?: Survey }

export interface RoomFigures {
  floor: number; // m²
  perimeter: number; // m
  wallGross: number; // m²
  openingArea: number; // m²
  wall: number; // m²
  ceiling: number; // m²
  doorWidth: number; // m
  openingWidth: number; // m
  /** Außenmaß (umschließendes Rechteck), m */
  length: number; width: number;
  rectangular: boolean;
}

export function roomFigures(r: RoomSpec): RoomFigures {
  if (!(r.height > 0)) throw new CalcError('Bitte die Raumhöhe eingeben.');
  for (const o of r.openings) if (!(o.w > 0 && o.h > 0 && o.count >= 1 && Number.isInteger(o.count))) throw new CalcError('Türen und Fenster brauchen Breite, Höhe und eine ganze Anzahl.');
  const g = planGeometry(r.plan, 0);
  const perimeter = g.perimeter / 1000, height = r.height / 1000;
  const openingArea = r.openings.reduce((s, o) => s + (o.w * o.h * o.count) / 1e6, 0);
  // eigene Höhe je Wand (ungleich hohe Decke), sonst Umfang · Raumhöhe
  const byWall = r.survey ? wallAreaByHeights(r.survey.walls, r.survey.heights) : null;
  const wallGross = byWall ?? perimeter * height;
  if (openingArea >= wallGross) throw new CalcError('Türen und Fenster sind zusammen größer als die Wandfläche.');
  const doorWidth = r.openings.filter((o) => o.kind === 'tuer').reduce((s, o) => s + (o.w * o.count) / 1000, 0);
  const openingWidth = r.openings.reduce((s, o) => s + (o.w * o.count) / 1000, 0);
  if (doorWidth >= perimeter) throw new CalcError('Die Türen sind zusammen breiter als der Raumumfang.');
  const b = g.bbox;
  const rectangular = !r.survey && r.plan.rooms.length === 1 && r.plan.cutouts.length === 0 && !r.plan.rooms[0].pts;
  return { floor: g.area / 1e6, perimeter, wallGross, openingArea, wall: wallGross - openingArea, ceiling: g.area / 1e6, doorWidth, openingWidth, length: (b.x1 - b.x0) / 1000, width: (b.y1 - b.y0) / 1000, rectangular };
}

/** Was im Raum gemacht werden soll. */
export type RoomWork = 'boden' | 'waende' | 'decke' | 'tapete' | 'sockel' | 'verkleiden' | 'abhaengen' | 'trennwand' | 'wandfliesen' | 'tueren' | 'fenster' | 'silikon' | 'elektro' | 'heizung' | 'spachteln' | 'vorsatz' | 'tapeteDecke';
/**
 * Was im Raum saniert wird. area = braucht die Raummaße (Grundriss, Höhe, Türen und Fenster); die übrigen
 * Arbeiten (Türen, Fenster, Fugen, Elektro, Heizkörper) gehen ohne Vermessen nach Anleitung.
 */
export const ROOM_WORKS: { id: RoomWork; label: string; text: string; area: boolean; uses: (f: RoomFigures) => string }[] = [
  { id: 'boden', label: 'Boden verlegen', text: 'Laminat, Vinyl, Parkett, Fliesen', area: true, uses: (f) => `${round(f.floor)} m² Boden` },
  { id: 'waende', label: 'Wände streichen', text: 'Wandfläche ohne Türen und Fenster', area: true, uses: (f) => `${round(f.wall)} m² Wand` },
  { id: 'decke', label: 'Decke streichen', text: 'Deckenfläche', area: true, uses: (f) => `${round(f.ceiling)} m² Decke` },
  { id: 'tapete', label: 'Wände tapezieren', text: 'Bahnen und Rollen', area: true, uses: (f) => `${round(Math.max(f.perimeter - f.doorWidth, 0))} m Wandlänge (ohne Türen)` },
  { id: 'wandfliesen', label: 'Wandfliesen', text: 'z. B. im Bad – Fliesen und Kleber', area: true, uses: (f) => `${round(f.wall)} m² Wand` },
  { id: 'sockel', label: 'Sockelleisten / -fliesen', text: 'Umfang ohne Türen', area: true, uses: (f) => `${round(f.perimeter - f.doorWidth)} m Sockel` },
  { id: 'verkleiden', label: 'Wand verkleiden (Paneele)', text: 'Unterkonstruktion und Paneele', area: true, uses: (f) => `${round(Math.max(f.length, f.width))} m längste Wand` },
  { id: 'tapeteDecke', label: 'Decke tapezieren', text: 'z. B. Raufaser – Deckenfläche', area: true, uses: (f) => `${round(f.ceiling)} m² Decke` },
  { id: 'vorsatz', label: 'Vorsatzschale', text: 'Trockenbau vor der Wand, z. B. für Leitungen', area: true, uses: () => 'Trockenbau' },
  { id: 'abhaengen', label: 'Decke abhängen', text: 'Trockenbau-Decke', area: true, uses: (f) => `${round(f.length)} × ${round(f.width)} m` },
  { id: 'trennwand', label: 'Trennwand einziehen', text: 'Ständerwand', area: true, uses: () => 'Trockenbau' },
  { id: 'spachteln', label: 'Löcher und Risse spachteln', text: 'Vor dem Streichen oder Tapezieren', area: false, uses: () => 'nach Anleitung' },
  { id: 'tueren', label: 'Türen', text: 'Einstellen, kürzen, Zarge tauschen', area: false, uses: () => 'nach Anleitung' },
  { id: 'fenster', label: 'Fenster', text: 'Dichtungen, Rollladengurt', area: false, uses: () => 'nach Anleitung' },
  { id: 'silikon', label: 'Silikonfugen', text: 'Dusche, Wanne, Waschtisch, Küche', area: false, uses: () => 'nach Anleitung' },
  { id: 'elektro', label: 'Steckdosen, Schalter, Leuchten', text: 'Tauschen oder neu anschließen', area: false, uses: () => 'Klemmen und Prüfung' },
  { id: 'heizung', label: 'Heizkörper', text: 'Entlüften, Thermostat, tauschen', area: false, uses: () => 'nach Anleitung' },
];
/**
 * Bereiche eines Raums für die zweistufige Auswahl: erst den Bereich antippen (Boden, Wände …), dann darunter,
 * was dort gemacht wird. Bereiche mit nur einer Arbeit wählen diese direkt.
 */
export const ROOM_AREAS: { id: string; label: string; text: string; question: string; works: RoomWork[] }[] = [
  { id: 'boden', label: 'Boden', text: 'Neuer Belag, Sockelleisten', question: 'Was wird am Boden gemacht?', works: ['boden', 'sockel'] },
  { id: 'waende', label: 'Wände', text: 'Streichen, tapezieren, fliesen, Trockenbau', question: 'Was wird an den Wänden gemacht?', works: ['waende', 'tapete', 'wandfliesen', 'spachteln', 'vorsatz', 'trennwand'] },
  { id: 'decke', label: 'Decke', text: 'Streichen, tapezieren, abhängen', question: 'Was wird an der Decke gemacht?', works: ['decke', 'tapeteDecke', 'abhaengen'] },
  { id: 'oeffnungen', label: 'Türen & Fenster', text: 'Einstellen, abdichten, tauschen', question: 'Was wird an Türen und Fenstern gemacht?', works: ['tueren', 'fenster'] },
  { id: 'bad', label: 'Bad & Fugen', text: 'Silikonfugen erneuern', question: '', works: ['silikon'] },
  { id: 'elektro', label: 'Elektro', text: 'Steckdosen, Schalter, Leuchten – mit Preisklasse und Farbe', question: '', works: ['elektro'] },
  { id: 'heizung', label: 'Heizung', text: 'Heizkörper entlüften oder tauschen', question: '', works: ['heizung'] },
];

/** Brauchen die gewählten Arbeiten die Raummaße? */
export const worksNeedArea = (works: RoomWork[] = []) => works.some((w) => ROOM_WORKS.find((x) => x.id === w)?.area);
const round = (v: number) => (Math.round(v * 100) / 100).toLocaleString('de-DE');

/* ---------- geführte Schritte ---------- */
/** action: was beim „Los“ vorbereitet wird (Eingaben in den Rechner übernehmen), path: wohin es geht. */
export interface GuidedStep { title: string; hint: string; path?: string; action?: StepAction; category?: string }
export type StepAction = RoomWork | 'skizze' | 'terrasse';
/** Bereich eines Projekts (z. B. „Eingang“), bei Wandverkleidung mit Maßen in mm. */
export interface ProjectZone { name: string; width?: number; height?: number }

export interface WizardChoice {
  kind: ProjectKind;
  works?: RoomWork[];
  /** Möbel: korpus | regal | schubkasten | verbindung; Technik: heizung | wasser | elektro; Außen: terrasse | platten */
  sub?: string;
  guide?: { id: string; title: string; steps: string[] } | null;
  zone?: ProjectZone;
}

/** Bereich eines geführten Schritts (für die Gruppierung im Projekt). */
export function stepCategory(s: GuidedStep): string {
  if (s.category) return s.category;
  if (s.path === '/einkauf' || /material|bereitlegen/i.test(s.title)) return 'Material';
  if (/vorbereiten|untergrund|ursache/i.test(s.title)) return 'Vorbereitung';
  if (/prüfen und dokumentieren|abnehmen|abschließen/i.test(s.title)) return 'Abnahme';
  if (s.action || /berechnen|planen|festlegen|skizziert|eingeben|anleitung|wählen/i.test(s.title)) return 'Planung';
  return 'Ausführung';
}

export function guidedSteps(c: WizardChoice): GuidedStep[] {
  return rawSteps(c).map((s) => ({ ...s, category: stepCategory(s) }));
}

function rawSteps(c: WizardChoice): GuidedStep[] {
  switch (c.kind) {
    case 'raum': {
      const works = c.works ?? [];
      const out: GuidedStep[] = worksNeedArea(works) ? [{ title: 'Raum skizziert', hint: 'Grundriss, Höhe, Türen und Fenster sind erfasst.', action: 'skizze' }] : [];
      const map: Record<RoomWork, GuidedStep> = {
        boden: { title: 'Boden planen', hint: 'Belag wählen und Verlegung ausprobieren – der Grundriss ist schon übernommen.', path: '/boden', action: 'boden' },
        waende: { title: 'Wandfarbe berechnen', hint: 'Wandfläche ist eingetragen – Ergiebigkeit vom Eimer übernehmen.', path: '/bau', action: 'waende' },
        decke: { title: 'Deckenfarbe berechnen', hint: 'Deckenfläche ist eingetragen.', path: '/bau', action: 'decke' },
        tapete: { title: 'Tapete berechnen', hint: 'Wandlänge ohne Türen und Raumhöhe sind eingetragen (über und unter Fenstern wird auch tapeziert) – Rollenmaß vom Etikett.', path: '/bau', action: 'tapete' },
        sockel: { title: 'Sockelfliesen berechnen', hint: 'Umfang und Türbreiten sind eingetragen.', path: '/bau', action: 'sockel' },
        verkleiden: { title: 'Wandverkleidung berechnen', hint: 'Längste Wand und Raumhöhe sind eingetragen – Fläche, Türen und Latten-Abstand anpassen.', path: '/unterkonstruktion', action: 'verkleiden' },
        abhaengen: { title: 'Abgehängte Decke planen', hint: 'Raummaße sind als Decke im Trockenbau eingetragen.', path: '/trockenbau', action: 'abhaengen' },
        trennwand: { title: 'Trennwand planen', hint: 'Länge und Höhe der neuen Wand eingeben.', path: '/trockenbau', action: 'trennwand' },
        wandfliesen: { title: 'Wandfliesen berechnen', hint: 'Wandfläche aus der Skizze – Fliesenmaß und Fuge eingeben.', path: '/bau' },
        tueren: { title: 'Türen einstellen oder tauschen', hint: 'Schleifen, Schließen, Zarge – Anleitung öffnen.', path: '/anleitungen?id=zimmertuer-einstellen' },
        fenster: { title: 'Fenster abdichten', hint: 'Dichtungen erneuern, Rollladengurt prüfen.', path: '/anleitungen?id=fensterdichtung' },
        silikon: { title: 'Silikonfugen erneuern', hint: 'Alte Fuge raus, reinigen, neu ziehen.', path: '/anleitungen?id=silikonfuge' },
        elektro: { title: 'Steckdosen, Schalter, Leuchten', hint: 'Stückliste aus dem Elektro-Konfigurator liegt im Einkauf. Nur als Elektrofachkraft: freischalten, sichern; Klemmen passend zum Querschnitt.', path: '/elektro?reiter=verbinden' },
        tapeteDecke: { title: 'Deckentapete berechnen', hint: 'Deckenfläche aus der Skizze – Rollenmaß vom Etikett.', path: '/bau' },
        vorsatz: { title: 'Vorsatzschale planen', hint: 'Länge, Höhe, Abstand zur Wand – Profile und Platten werden gerechnet.', path: '/trockenbau' },
        spachteln: { title: 'Löcher und Risse spachteln', hint: 'Spachteln, schleifen, grundieren.', path: '/anleitungen?id=loch-spachteln' },
        heizung: { title: 'Heizkörper prüfen', hint: 'Entlüften, Thermostatkopf, ggf. tauschen.', path: '/anleitungen?id=heizkoerper-entlueften' },
      };
      for (const w of works) out.push(map[w]);
      out.push({ title: 'Material einkaufen', hint: 'Alle Listen aus den Rechnern landen zusammengefasst im Einkauf.', path: '/einkauf' });
      if (works.includes('elektro')) out.push({ title: 'Elektro prüfen und dokumentieren', hint: 'Messwerte erfassen, Protokoll drucken.', path: '/elektro?reiter=pruefung' });
      if (works.includes('waende') || works.includes('decke') || works.includes('tapete')) out.push({ title: 'Raum vorbereiten', hint: 'Abdecken, abkleben, Untergrund prüfen.', path: '/anleitungen?id=wand-streichen' });
      out.push({ title: 'Ausführen und abnehmen', hint: 'Arbeiten erledigen, Fotos machen, Projekt abschließen.' });
      return out;
    }
    case 'streichen': {
      const works = paintWorks(c.sub);
      return [
        { title: 'Raum skizziert', hint: 'Grundriss, Höhe, Türen und Fenster sind erfasst.', action: 'skizze' },
        ...(works.includes('waende') ? [{ title: 'Wandfarbe berechnen', hint: 'Wandfläche ohne Türen und Fenster ist eingetragen – Ergiebigkeit vom Eimer übernehmen.', path: '/bau', action: 'waende' as const }] : []),
        ...(works.includes('decke') ? [{ title: 'Deckenfarbe berechnen', hint: 'Deckenfläche ist eingetragen.', path: '/bau', action: 'decke' as const }] : []),
        { title: 'Material einkaufen', hint: 'Farbe, Abdeckfolie, Klebeband, Rolle, Pinsel, ggf. Tiefgrund und Spachtel.', path: '/einkauf' },
        { title: 'Löcher und Risse ausbessern', hint: 'Vor dem Streichen spachteln und schleifen.', path: '/anleitungen?id=loch-spachteln' },
        { title: 'Raum vorbereiten', hint: 'Abdecken, abkleben, Untergrund prüfen.', path: '/anleitungen?id=wand-streichen' },
        { title: 'Streichen', hint: works.includes('decke') ? 'Erst die Decke, dann die Wände.' : 'Ecken und Kanten vorstreichen, dann die Fläche rollen.' },
        { title: 'Ausführen und abnehmen', hint: 'Klebeband abziehen, solange die Farbe noch feucht ist; Fotos machen, Projekt abschließen.' },
      ];
    }
    case 'verkleiden': {
      const z = c.zone?.name ? ` (${c.zone.name})` : '';
      const aussen = c.sub === 'aussen';
      return [
        ...(aussen ? [{ title: 'Außenwand prüfen', hint: 'Untergrund und Dämmung prüfen; Holzschutz, Hinterlüftung und Befestigung nach Angaben der Hersteller von Verkleidung und Dübeln.', category: 'Vorbereitung' }] : []),
        { title: `Fläche vermessen und Unterkonstruktion berechnen${z}`, hint: 'Breite, Höhe, Türen und Fenster eintragen – Latten, Zuschnitt, Dübel und Holz in Standardlängen werden gerechnet.', path: '/unterkonstruktion', action: 'verkleiden' },
        { title: 'Material einkaufen', hint: 'Latten, Paneele, Dübel, Schrauben, Abschlussleisten – die Liste kommt aus dem Rechner.', path: '/einkauf' },
        { title: 'Dübel prüfen', hint: 'Passender Dübel für die Wand und Schraubenlänge.', path: '/gewinde?teil=duebel' },
        { title: 'Latten zuschneiden', hint: 'Nach der Zuschnittliste aus dem Rechner.' },
        { title: 'Latten ausrichten und befestigen', hint: 'Mit Wasserwaage oder Laser; Unebenheiten unterfüttern.' },
        { title: 'Paneele montieren', hint: 'Laut Verlegeanleitung des Herstellers.' },
        { title: 'Abschlussleisten und Kanten', hint: '' },
      ];
    }
    case 'moebel': {
      const start: Record<string, GuidedStep> = {
        korpus: { title: 'Maße festlegen', hint: 'Außenmaße, Plattenstärke, Böden und Türen – die Teileliste entsteht automatisch.', path: '/moebelbau' },
        regal: { title: 'Maße festlegen', hint: 'Als Korpus ohne Türen anlegen: Außenmaße, Böden, Rückwand.', path: '/moebelbau' },
        schubkasten: { title: 'Schubkasten berechnen', hint: 'Korpus-Innenmaß und Auszug eingeben.', path: '/moebelbau?teil=schubkasten' },
        verbindung: { title: 'Verbindung wählen', hint: 'Zinken, Dübel, Lamellen – mit Zeichnung und Schablone.', path: '/holzverbindungen' },
      };
      return [
        start[c.sub ?? 'korpus'] ?? start.korpus,
        ...(c.sub === 'korpus' || !c.sub ? [{ title: 'Lochreihe und Scharniere festlegen', hint: 'Topfbänder, Bohrabstände und Lochreihe für die Böden.', path: '/moebelbau?teil=beschlaege' }] : []),
        { title: 'Zuschnitt planen', hint: 'Teileliste auf die Platten verteilen, Reststücke nutzen.', path: '/zuschnitt' },
        { title: 'Material einkaufen', hint: 'Platten, Kanten, Beschläge, Schrauben.', path: '/einkauf' },
        { title: 'Bohren und vorbereiten', hint: 'Lochreihen, Topfbänder, Dübel – richtige Drehzahl.', path: '/bohren' },
        { title: 'Zusammenbauen und Oberfläche', hint: 'Montieren, ausrichten, Oberfläche behandeln.' },
      ];
    }
    case 'reparatur': {
      if (c.sub === 'geraet') return [
        { title: 'Sicher machen', hint: 'Netzstecker ziehen bzw. freischalten; Gerät auf sichtbare Schäden prüfen.' },
        { title: 'Fehler eingrenzen', hint: 'Fragen beantworten, bis die Ursache klar ist.', path: '/diagnose' },
        { title: 'Gerät nachschlagen', hint: 'Typenschild: Hersteller, Modell – Anleitung, Ersatzteile, Fehlercodes.', path: '/nachschlagen?reiter=geraet' },
        { title: 'Klemmen und Aderendhülsen wählen', hint: 'Querschnitt der Leitung eingeben – Aderendhülse, Klemme oder Kabelschuh in der richtigen Farbe.', path: '/elektro?reiter=verbinden' },
        { title: 'Teile einkaufen', hint: 'Ersatzteile, Hülsen, Klemmen, Zugentlastung.', path: '/einkauf' },
        { title: 'Reparieren', hint: 'Zugentlastung und Schutzleiter wieder richtig anschließen.' },
        { title: 'Prüfen und dokumentieren', hint: 'Prüfung nach der Instandsetzung: Messwerte eintragen, Protokoll drucken.', path: '/elektro?reiter=pruefung' },
      ];
      const g = c.guide;
      if (!g) return [{ title: 'Ursache finden', hint: 'Fragen beantworten, bis die Ursache eingegrenzt ist.', path: '/diagnose' }, { title: 'Material besorgen', hint: '', path: '/einkauf' }, { title: 'Reparieren und prüfen', hint: '' }];
      return [
        { title: 'Anleitung ansehen', hint: g.title, path: `/anleitungen?id=${g.id}` },
        { title: 'Werkzeug und Material bereitlegen', hint: 'Liste in der Anleitung; fehlendes Material auf den Einkaufszettel.', path: '/einkauf' },
        ...g.steps.map((s) => ({ title: s, hint: '' })),
      ];
    }
    case 'trockenbau': {
      const first: Record<string, GuidedStep> = {
        staender: { title: 'Ständerwand eingeben', hint: 'Länge, Höhe, Beplankung – Profile, Platten, Schrauben und Spachtel werden gerechnet.', path: '/trockenbau' },
        vorsatz: { title: 'Vorsatzschale eingeben', hint: 'Länge, Höhe, Abstand zur Wand – Material wird gerechnet.', path: '/trockenbau' },
        decke: { title: 'Decke eingeben', hint: 'Raummaße und Beplankung – Abhänger, Profile, Platten werden gerechnet.', path: '/trockenbau' },
      };
      const build: Record<string, GuidedStep[]> = {
        staender: [{ title: 'Profile stellen', hint: 'UW-Profile an Boden und Decke, CW-Ständer im Raster ausrichten.' }, { title: 'Erste Seite beplanken, dann dämmen', hint: 'Leitungen vorher einziehen.' }, { title: 'Zweite Seite beplanken', hint: '' }],
        vorsatz: [{ title: 'Unterkonstruktion stellen', hint: 'Profile ausrichten, ggf. mit Direktabhängern an der Wand halten.' }, { title: 'Leitungen einziehen und dämmen', hint: '' }, { title: 'Beplanken', hint: '' }],
        decke: [{ title: 'Abhänger und Tragprofile setzen', hint: 'Befestigungsmittel passend zum Deckenuntergrund (siehe Dübel-Berater).', path: '/gewinde?teil=duebel' }, { title: 'Grund- und Tragprofile ausrichten', hint: 'Höhe mit Laser oder Schlauchwaage.' }, { title: 'Beplanken', hint: '' }],
      };
      const k = c.sub && first[c.sub] ? c.sub : 'staender';
      return [first[k], { title: 'Material einkaufen', hint: '', path: '/einkauf' }, ...build[k], { title: 'Spachteln und schleifen', hint: '' }];
    }
    case 'aussen':
      return [
        { title: c.sub === 'platten' ? 'Fläche und Platten planen' : 'Terrasse planen', hint: c.sub === 'platten' ? 'Grundriss zeichnen, Platten und Stelzlager zählen.' : 'Maße, Dielen und Unterkonstruktion.', path: '/boden', action: 'terrasse' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Untergrund vorbereiten', hint: 'Gefälle und Tragfähigkeit vorher klären.' },
        { title: 'Verlegen', hint: '' },
      ];
    case 'elektro': {
      const g = c.guide;
      // enthält die Anleitung schon das Freischalten, nicht doppelt aufführen
      const ownSafety = !g?.steps.some((s) => /freischalt/i.test(s));
      return [
        ...(ownSafety ? [{ title: 'Freischalten und sichern', hint: 'Freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit feststellen – nur als Elektrofachkraft.', category: 'Vorbereitung' }] : []),
        ...(c.sub === 'leitung' ? [{ title: 'Leitung und Absicherung berechnen', hint: 'Länge, Strom, Verlegeart – Querschnitt und Spannungsfall.', path: '/elektro?reiter=leitung' }] : []),
        ...(g ? [{ title: 'Anleitung ansehen', hint: g.title, path: `/anleitungen?id=${g.id}` }] : []),
        { title: 'Klemmen und Aderendhülsen wählen', hint: 'Querschnitt eingeben – WAGO-Klemme, Aderendhülse oder Kabelschuh in der richtigen Farbe.', path: '/elektro?reiter=verbinden' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        ...(g ? g.steps.map((s) => ({ title: s, hint: '', category: 'Ausführung' })) : [{ title: 'Ausführen', hint: 'Anschließen, Schutzleiter prüfen, Abdeckungen montieren.' }]),
        { title: 'Prüfen und dokumentieren', hint: 'Messwerte erfassen, Protokoll drucken.', path: '/elektro?reiter=pruefung' },
      ];
    }
    case 'zuschnitt':
      if (c.sub === 'koffer') return [
        { title: 'Verkofferung planen', hint: 'Form, Gerüst und Maße – Teile und Einkaufsliste entstehen automatisch.', path: '/verkofferung' },
        { title: 'Gipskarton zuschneiden', hint: 'Schnittplan, gefasste Kanten, Reststücke zuerst.', path: '/zuschnitt?art=gipskarton' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Gerüst bauen und beplanken', hint: 'Gerüst an Wand und Decke befestigen, Platten anschrauben.' },
        { title: 'Kanten anfasen und spachteln', hint: 'Schnittkanten anfasen, Kantenschutz setzen, Fugen spachteln.' },
      ];
      if (c.sub === 'gipskarton') return [
        { title: 'Teile eingeben', hint: 'Maße und Anzahl – die App verteilt sie auf die Platten und zeigt die gefassten Kanten.', path: '/zuschnitt?art=gipskarton' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Zuschneiden', hint: 'Anritzen, brechen, Schnittkanten anfasen.' },
      ];
      return c.sub === 'leiste' ? [
        { title: 'Längen eingeben', hint: 'Benötigte Längen und Stückzahl – die App verteilt sie auf Standardlängen.', path: '/zuschnitt?art=leiste' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Ablängen', hint: 'Nach der Schnittliste, Fugenverlust des Sägeblatts ist eingerechnet.' },
      ] : [
        { title: 'Teile eingeben', hint: 'Maße, Anzahl, Faserrichtung – die App verteilt sie auf die Platten.', path: '/zuschnitt' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Zuschneiden', hint: 'Schnitt für Schritt nach dem Plan.' },
        { title: 'Kanten und Reststücke', hint: 'Kanten anleimen, brauchbare Reste ins Lager.' },
      ];
    case 'metall':
      if (c.sub === 'zuschnitt') return [
        { title: 'Längen eingeben', hint: 'Benötigte Längen auf Lagerlängen verteilen.', path: '/zuschnitt?art=leiste' },
        { title: 'Gewicht und Material', hint: 'Profilgewichte für Transport und Bestellung.', path: '/metall' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Ablängen und entgraten', hint: '' },
      ];
      if (c.sub === 'gewinde') return [
        { title: 'Gewinde wählen', hint: 'Kernlochbohrer, Steigung, Anzugsmoment.', path: '/gewinde' },
        { title: 'Kernloch bohren', hint: 'Richtige Drehzahl für Bohrer und Werkstoff.', path: '/bohren' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Gewinde schneiden', hint: 'Mit Schneidöl, Span brechen.' },
      ];
      return [
        { title: 'Profil berechnen', hint: 'Ausklinkung, Biegezone, Zuschnittlänge – mit 1:1-Schablone.', path: '/profil-biegen' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Anreißen und ausklinken', hint: 'Schablone ausdrucken und auflegen.' },
        { title: 'Biegen und fixieren', hint: '' },
      ];
    case 'technik': {
      if (c.sub === 'leitung' || c.sub === 'anschluss') return rawSteps({ ...c, kind: 'elektro' });
      const where: Record<string, { label: string; path: string }> = {
        heizung: { label: 'Heizung berechnen', path: '/haustechnik' },
        wasser: { label: 'Leitungen berechnen', path: '/elektro?reiter=leitung' },
        elektro: { label: 'Leitung und Absicherung berechnen', path: '/haustechnik' },
      };
      const w = where[c.sub ?? 'heizung'] ?? where.heizung;
      const steps: GuidedStep[] = [
        { title: w.label, hint: 'Vorabschätzung – ersetzt keine Fachplanung.', path: w.path },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Ausführen', hint: c.sub === 'elektro' ? 'Nur als Elektrofachkraft: freischalten, sichern, Spannungsfreiheit feststellen.' : 'Im Rahmen der eigenen Qualifikation.' },
      ];
      if (c.sub === 'elektro') steps.push({ title: 'Prüfen und dokumentieren', hint: 'Messwerte erfassen, Protokoll drucken.', path: '/elektro?reiter=pruefung' });
      return steps;
    }
    default:
      return [];
  }
}

/* ---------- Übergabe an die Rechner (Entwürfe) ---------- */
type Draft = Record<string, unknown>;
/** Neuer Arbeitsstand eines Sammelrechners (Bau & Ausbau) mit vorbelegten Werten. */
export function collectionDraft(prev: unknown, calcId: string, values: Record<string, number>): Draft {
  const p = (prev && typeof prev === 'object' ? prev : {}) as { values?: Record<string, Record<string, number>> };
  const all = p.values && typeof p.values === 'object' ? p.values : {};
  return { ...p, calcId, values: { ...all, [calcId]: { ...(all[calcId] ?? {}), ...values } } };
}
const r2 = (v: number) => Math.round(v * 100) / 100;

type DraftWall = { id?: string; name?: string; width?: number; height?: number; openings?: unknown[]; join?: string };
/** Unberührtes Beispiel der Unterkonstruktion (3 × 2,5 m, eine Beispiel-Tür) – darf ersetzt werden. */
const isBattenExample = (walls: DraftWall[]) => walls.length === 1 && walls[0].width === 3000 && walls[0].height === 2500 && Array.isArray(walls[0].openings) && walls[0].openings.length === 1
  && JSON.stringify(walls[0].openings[0]).includes('"width":1000') && JSON.stringify(walls[0].openings[0]).includes('"height":2100');
/**
 * Bereich an die Unterkonstruktion übergeben, ohne Eingaben zu überschreiben:
 * leer oder unberührtes Beispiel → eine Wand mit diesen Maßen (ohne Beispiel-Tür; Öffnungen trägt man selbst ein);
 * schon eigene Wände → diese bleiben, der Bereich kommt als weitere Wand dazu – außer es gibt ihn schon (dann null = nichts ändern).
 */
export function battenDraftWithWall(prevRaw: unknown, name: string, width: number, height: number): Record<string, unknown> | null {
  const prev = (prevRaw && typeof prevRaw === 'object' ? { ...(prevRaw as Record<string, unknown>) } : {}) as Record<string, unknown>;
  // alte Einzelwand-Felder in Wand 1 umwandeln, damit sie nichts mehr überschreiben
  const legacy = prev.width !== undefined || prev.height !== undefined || prev.openings !== undefined;
  let walls: DraftWall[] = Array.isArray(prev.walls) ? (prev.walls as DraftWall[]).filter((w) => w && typeof w === 'object') : [];
  if (legacy && !walls.length) walls = [{ id: 'wand-1', name: 'Wand 1', width: Number(prev.width) || undefined, height: Number(prev.height) || undefined, openings: Array.isArray(prev.openings) ? prev.openings : [] }];
  delete prev.width; delete prev.height; delete prev.openings;
  const wall: DraftWall = { id: `wand-${Date.now().toString(36)}`, name, width, height, openings: [] };
  if (!walls.length || isBattenExample(walls)) return { ...prev, walls: [{ ...wall, id: 'wand-1' }] };
  if (walls.some((w) => w.width === width && w.height === height && (w.name ?? '') === name)) return legacy ? { ...prev, walls } : null;
  return { ...prev, walls: [...walls, { ...wall, join: 'getrennt' }] };
}

/** Welche Entwürfe für einen Schritt geschrieben werden: [Modul-ID, neuer Entwurf]. */
export function draftsFor(action: StepAction, room: RoomSpec | undefined, read: (moduleId: string) => unknown, zone?: ProjectZone): [string, unknown][] {
  if (action === 'terrasse') return [['boden', { ...((read('boden') as Draft) ?? {}), tab: 'terrasse' }]];
  // Wandverkleidung: Maße des Bereichs (oder längste Wand und Raumhöhe) an das Modul Unterkonstruktion übergeben
  if (action === 'verkleiden') {
    let width: number, height: number;
    if (zone?.width && zone?.height) { width = Math.round(zone.width); height = Math.round(zone.height); }
    else if (room) { const f = roomFigures(room); width = Math.round(Math.max(f.length, f.width) * 1000); height = Math.round(room.height); }
    else return [];
    const next = battenDraftWithWall(read('unterkonstruktion'), zone?.name?.trim() || 'Wand 1', width, height);
    return next ? [['unterkonstruktion', next]] : [];
  }
  if (!room) return [];
  const f = roomFigures(room);
  switch (action) {
    case 'boden': return [['boden-planer', { ...((read('boden-planer') as Draft) ?? {}), plan: room.plan, offsetX: 0, offsetY: 0 }], ['boden', { ...((read('boden') as Draft) ?? {}), tab: 'planer' }]];
    case 'waende': return [['bau', collectionDraft(read('bau'), 'farbe', { a: r2(f.wall) })]];
    case 'decke': return [['bau', collectionDraft(read('bau'), 'farbe', { a: r2(f.ceiling) })]];
    // Tapete: nur Türen abziehen – über und unter Fenstern werden trotzdem Bahnen geklebt
    case 'tapete': return [['bau', collectionDraft(read('bau'), 'tapete', { u: r2(Math.max(f.perimeter - f.doorWidth, 0.01)), h: r2(room.height / 1000) })]];
    case 'sockel': return [['bau', collectionDraft(read('bau'), 'sockel', { u: r2(f.perimeter), t: r2(f.doorWidth) })]];
    case 'abhaengen': {
      const prev = (read('trockenbau') as Draft) ?? {};
      const el = { id: 'dk-projekt', kind: 'decke', name: 'Decke (aus Projekt)', length: Math.round(f.length * 1000), width: Math.round(f.width * 1000), layers: 1 };
      // vorhandene Wände/Decken bleiben, die Projekt-Decke wird ersetzt bzw. ergänzt
      const others = Array.isArray(prev.elements) ? (prev.elements as { id?: string }[]).filter((e) => e?.id !== el.id) : [];
      return [['trockenbau', { ...prev, elements: [...others, el], selected: el.id }]];
    }
    default: return [];
  }
}

/** Hinweis für nicht rechteckige Räume bei der abgehängten Decke. */
export const ceilingNote = (f: RoomFigures) => (f.rectangular ? '' : 'Der Raum ist nicht rechteckig – für die Decke wurde das umschließende Rechteck eingetragen. Bitte im Trockenbau anpassen.');


/** Welcher Teil des Raums zu einer Aufgabe gehört (für die Markierung in der Skizze). */
export type RoomZone = 'boden' | 'waende' | 'decke' | 'sockel';
export function taskZone(action?: string): RoomZone | null {
  switch (action) {
    case 'boden': return 'boden';
    case 'waende': case 'tapete': case 'verkleiden': return 'waende';
    case 'decke': case 'abhaengen': return 'decke';
    case 'sockel': return 'sockel';
    default: return null;
  }
}
export const ZONE_LABEL: Record<RoomZone, string> = { boden: 'Boden', waende: 'Wände', decke: 'Decke', sockel: 'Sockel entlang der Wände' };
