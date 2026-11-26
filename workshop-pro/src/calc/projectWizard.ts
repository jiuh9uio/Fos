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

export type ProjectKind = 'raum' | 'moebel' | 'reparatur' | 'trockenbau' | 'aussen' | 'technik' | 'sonstiges';

export const PROJECT_KINDS: { id: ProjectKind; label: string; text: string }[] = [
  { id: 'raum', label: 'Ein Raum', text: 'Renovieren oder ausbauen: Boden, Wände, Decke – erst skizzieren, dann rechnet die App alle Flächen.' },
  { id: 'moebel', label: 'Ein Möbelstück', text: 'Schrank, Regal, Kommode, Schubkasten – Maße, Zuschnitt, Material.' },
  { id: 'reparatur', label: 'Eine Reparatur', text: 'Etwas tauschen oder instand setzen – Schritt für Schritt nach Anleitung.' },
  { id: 'trockenbau', label: 'Wand oder Decke einziehen', text: 'Trockenbau: Ständerwand, Vorsatzschale, abgehängte Decke.' },
  { id: 'aussen', label: 'Außenbereich', text: 'Terrasse, Wege, Platten auf Stelzlagern.' },
  { id: 'technik', label: 'Haustechnik', text: 'Heizung, Wasser, Elektro – berechnen, ausführen, prüfen.' },
  { id: 'sonstiges', label: 'Etwas anderes', text: 'Freies Projekt – Aufgaben selbst anlegen.' },
];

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
export type RoomWork = 'boden' | 'waende' | 'decke' | 'tapete' | 'sockel' | 'abhaengen' | 'trennwand';
export const ROOM_WORKS: { id: RoomWork; label: string; uses: (f: RoomFigures) => string }[] = [
  { id: 'boden', label: 'Boden verlegen', uses: (f) => `${round(f.floor)} m² Boden` },
  { id: 'waende', label: 'Wände streichen', uses: (f) => `${round(f.wall)} m² Wand` },
  { id: 'decke', label: 'Decke streichen', uses: (f) => `${round(f.ceiling)} m² Decke` },
  { id: 'tapete', label: 'Tapezieren', uses: (f) => `${round(Math.max(f.perimeter - f.openingWidth, 0))} m Wandlänge` },
  { id: 'sockel', label: 'Sockelfliesen', uses: (f) => `${round(f.perimeter - f.doorWidth)} m Sockel` },
  { id: 'abhaengen', label: 'Decke abhängen', uses: (f) => `${round(f.length)} × ${round(f.width)} m` },
  { id: 'trennwand', label: 'Trennwand einziehen', uses: () => 'Trockenbau' },
];
const round = (v: number) => (Math.round(v * 100) / 100).toLocaleString('de-DE');

/* ---------- geführte Schritte ---------- */
/** action: was beim „Los“ vorbereitet wird (Eingaben in den Rechner übernehmen), path: wohin es geht. */
export interface GuidedStep { title: string; hint: string; path?: string; action?: StepAction; category?: string }
export type StepAction = RoomWork | 'skizze' | 'terrasse';

export interface WizardChoice {
  kind: ProjectKind;
  works?: RoomWork[];
  /** Möbel: korpus | regal | schubkasten | verbindung; Technik: heizung | wasser | elektro; Außen: terrasse | platten */
  sub?: string;
  guide?: { id: string; title: string; steps: string[] } | null;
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
      const out: GuidedStep[] = [{ title: 'Raum skizziert', hint: 'Grundriss, Höhe, Türen und Fenster sind erfasst.', action: 'skizze' }];
      const map: Record<RoomWork, GuidedStep> = {
        boden: { title: 'Boden planen', hint: 'Belag wählen und Verlegung ausprobieren – der Grundriss ist schon übernommen.', path: '/boden', action: 'boden' },
        waende: { title: 'Wandfarbe berechnen', hint: 'Wandfläche ist eingetragen – Ergiebigkeit vom Eimer übernehmen.', path: '/bau', action: 'waende' },
        decke: { title: 'Deckenfarbe berechnen', hint: 'Deckenfläche ist eingetragen.', path: '/bau', action: 'decke' },
        tapete: { title: 'Tapete berechnen', hint: 'Wandlänge ohne Türen und Fenster und Raumhöhe sind eingetragen – Rollenmaß vom Etikett.', path: '/bau', action: 'tapete' },
        sockel: { title: 'Sockelfliesen berechnen', hint: 'Umfang und Türbreiten sind eingetragen.', path: '/bau', action: 'sockel' },
        abhaengen: { title: 'Abgehängte Decke planen', hint: 'Raummaße sind als Decke im Trockenbau eingetragen.', path: '/trockenbau', action: 'abhaengen' },
        trennwand: { title: 'Trennwand planen', hint: 'Länge und Höhe der neuen Wand eingeben.', path: '/trockenbau', action: 'trennwand' },
      };
      for (const w of works) out.push(map[w]);
      out.push({ title: 'Material einkaufen', hint: 'Alle Listen aus den Rechnern landen zusammengefasst im Einkauf.', path: '/einkauf' });
      if (works.includes('waende') || works.includes('decke') || works.includes('tapete')) out.push({ title: 'Raum vorbereiten', hint: 'Abdecken, abkleben, Untergrund prüfen.', path: '/anleitungen?id=wand-streichen' });
      out.push({ title: 'Ausführen und abnehmen', hint: 'Arbeiten erledigen, Fotos machen, Projekt abschließen.' });
      return out;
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
        { title: 'Zuschnitt planen', hint: 'Teileliste auf die Platten verteilen, Reststücke nutzen.', path: '/zuschnitt' },
        { title: 'Material einkaufen', hint: 'Platten, Kanten, Beschläge, Schrauben.', path: '/einkauf' },
        { title: 'Bohren und vorbereiten', hint: 'Lochreihen, Topfbänder, Dübel – richtige Drehzahl.', path: '/bohren' },
        { title: 'Zusammenbauen und Oberfläche', hint: 'Montieren, ausrichten, Oberfläche behandeln.' },
      ];
    }
    case 'reparatur': {
      const g = c.guide;
      if (!g) return [{ title: 'Ursache finden', hint: 'Fragen beantworten, bis die Ursache eingegrenzt ist.', path: '/diagnose' }, { title: 'Material besorgen', hint: '', path: '/einkauf' }, { title: 'Reparieren und prüfen', hint: '' }];
      return [
        { title: 'Anleitung ansehen', hint: g.title, path: `/anleitungen?id=${g.id}` },
        { title: 'Werkzeug und Material bereitlegen', hint: 'Liste in der Anleitung; fehlendes Material auf den Einkaufszettel.', path: '/einkauf' },
        ...g.steps.map((s) => ({ title: s, hint: '' })),
      ];
    }
    case 'trockenbau':
      return [
        { title: 'Wände und Decken eingeben', hint: 'Maße eintragen – Profile, Platten, Schrauben und Spachtel werden gerechnet.', path: '/trockenbau' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Profile stellen', hint: 'UW-Anschluss, CW-Ständer im Raster ausrichten.' },
        { title: 'Beplanken und dämmen', hint: '' },
        { title: 'Spachteln und schleifen', hint: '' },
      ];
    case 'aussen':
      return [
        { title: c.sub === 'platten' ? 'Fläche und Platten planen' : 'Terrasse planen', hint: c.sub === 'platten' ? 'Grundriss zeichnen, Platten und Stelzlager zählen.' : 'Maße, Dielen und Unterkonstruktion.', path: '/boden', action: 'terrasse' },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Untergrund vorbereiten', hint: 'Gefälle und Tragfähigkeit vorher klären.' },
        { title: 'Verlegen', hint: '' },
      ];
    case 'technik': {
      const where: Record<string, { label: string; path: string }> = {
        heizung: { label: 'Heizung berechnen', path: '/haustechnik' },
        wasser: { label: 'Leitungen berechnen', path: '/haustechnik?reiter=leitung' },
        elektro: { label: 'Leitung und Absicherung berechnen', path: '/haustechnik' },
      };
      const w = where[c.sub ?? 'heizung'] ?? where.heizung;
      const steps: GuidedStep[] = [
        { title: w.label, hint: 'Vorabschätzung – ersetzt keine Fachplanung.', path: w.path },
        { title: 'Material einkaufen', hint: '', path: '/einkauf' },
        { title: 'Ausführen', hint: c.sub === 'elektro' ? 'Nur als Elektrofachkraft: freischalten, sichern, Spannungsfreiheit feststellen.' : 'Im Rahmen der eigenen Qualifikation.' },
      ];
      if (c.sub === 'elektro') steps.push({ title: 'Prüfen und dokumentieren', hint: 'Messwerte erfassen, Protokoll drucken.', path: '/pruefung' });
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

/** Welche Entwürfe für einen Schritt geschrieben werden: [Modul-ID, neuer Entwurf]. */
export function draftsFor(action: StepAction, room: RoomSpec | undefined, read: (moduleId: string) => unknown): [string, unknown][] {
  if (action === 'terrasse') return [['boden', { ...((read('boden') as Draft) ?? {}), tab: 'terrasse' }]];
  if (!room) return [];
  const f = roomFigures(room);
  switch (action) {
    case 'boden': return [['boden-planer', { ...((read('boden-planer') as Draft) ?? {}), plan: room.plan, offsetX: 0, offsetY: 0 }], ['boden', { ...((read('boden') as Draft) ?? {}), tab: 'planer' }]];
    case 'waende': return [['bau', collectionDraft(read('bau'), 'farbe', { a: r2(f.wall) })]];
    case 'decke': return [['bau', collectionDraft(read('bau'), 'farbe', { a: r2(f.ceiling) })]];
    case 'tapete': return [['bau', collectionDraft(read('bau'), 'tapete', { u: r2(Math.max(f.perimeter - f.openingWidth, 0.01)), h: r2(room.height / 1000) })]];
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
    case 'waende': case 'tapete': return 'waende';
    case 'decke': case 'abhaengen': return 'decke';
    case 'sockel': return 'sockel';
    default: return null;
  }
}
export const ZONE_LABEL: Record<RoomZone, string> = { boden: 'Boden', waende: 'Wände', decke: 'Decke', sockel: 'Sockel entlang der Wände' };
