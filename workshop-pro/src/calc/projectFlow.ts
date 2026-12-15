/**
 * Ablauf eines Projekts – je Projektart ein eigener, sinnvoller Weg aus den Bausteinen der App.
 * Beispiele: Boden im Raum = vermessen → Raum speichern → planen → Zuschnitt → Einkauf → verlegen → Kosten;
 * Heizkörper tauschen = Anleitung → Material → Ausführen → Kosten (ohne Raum vermessen).
 * Jeder Schritt bekommt seinen Stand aus Daten des Projekts (Grundriss, gespeicherte Berechnungen, Einkaufslisten,
 * Kosten) oder aus den abgehakten Aufgaben des geführten Ablaufs. Reine Logik.
 */
import type { ProjectKind, RoomWork } from './projectWizard';

export type FlowState = 'fertig' | 'offen';
export type FlowIcon = 'laser' | 'haus' | 'planen' | 'zuschnitt' | 'einkauf' | 'kosten' | 'werkzeug' | 'suche' | 'buch' | 'blitz' | 'pruefen' | 'bohrer' | 'sicher';
export interface FlowStep { id: string; title: string; text: string; state: FlowState; icon: FlowIcon; href?: string }

export interface FlowInput {
  /** Bodenfläche in m² aus dem Projekt-Grundriss */
  floorArea: number | null;
  hotelRoom: { name: string; floor: string } | null;
  sketched: boolean;
  /** Module mit gespeicherten Berechnungen */
  saved: string[];
  /** Herkunft der Einkaufslisten des Projekts (z. B. „Boden“, „Unterkonstruktion“) */
  sources: string[];
  /** Aufgaben des geführten Ablaufs */
  tasks: { title: string; done: boolean; path?: string }[];
  lists: number; positions: number; fromStock: number;
  material: number; missingPrices: number; hours: number; rate: number;
  /** Summe eigener Kostenpositionen (z. B. Entsorgung, Container) */
  extra?: number;
}

export interface ProjectCost { material: number; labor: number; extra: number; total: number }
/** Eigene Kostenposition im Projekt (Betrag in €, ohne Rechenweg). */
export interface ExtraCost { id: string; text: string; amount: number }
/** Summe der gültigen eigenen Positionen (nur endliche Beträge > 0). */
export function extraSum(list: readonly ExtraCost[] | undefined): number {
  return r2((list ?? []).reduce((a, x) => a + (Number.isFinite(x.amount) && x.amount > 0 ? x.amount : 0), 0));
}
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Projektkosten = Material (laut Einkauf, nach Lagerabzug) + Arbeitszeit × Stundensatz + eigene Positionen. */
export function projectCost(material: number, hours: number, rate: number, extra = 0): ProjectCost {
  const m = Number.isFinite(material) && material > 0 ? material : 0;
  const l = Number.isFinite(hours) && Number.isFinite(rate) && hours > 0 && rate > 0 ? hours * rate : 0;
  const e = Number.isFinite(extra) && extra > 0 ? extra : 0;
  return { material: r2(m), labor: r2(l), extra: r2(e), total: r2(m + l + e) };
}
const eur = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const qm = (v: number) => `${v.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m²`;

/** Bauplan eines Schritts: Stand aus Daten (data) und/oder aus passenden Aufgaben (tasks = Titel-Muster; rest = alle übrigen). */
interface Tpl { id: string; title: string; hint: string; icon: FlowIcon; href?: string; data?: (i: FlowInput) => boolean; tasks?: RegExp; rest?: boolean; text?: (i: FlowInput) => string | null }

const has = (list: string[], ...xs: string[]) => xs.some((x) => list.includes(x));
const T = {
  aufmass: (): Tpl => ({ id: 'aufmass', title: 'Raum vermessen', icon: 'laser', hint: 'Mit dem Laser Wand für Wand messen – die Werte landen direkt im Grundriss', data: (i) => !!i.floorArea || i.sketched, tasks: /skizzier/, text: (i) => (i.floorArea ? `${qm(i.floorArea)} Boden – Maße übernommen` : null) }),
  raum: (): Tpl => ({ id: 'raum', title: 'Raum im Gebäude speichern', icon: 'haus', hint: 'Raum wählen und im Etagen-Grundriss einzeichnen', data: (i) => !!i.hotelRoom && i.sketched, text: (i) => (i.hotelRoom ? `${i.hotelRoom.name}${i.hotelRoom.floor ? `, ${i.hotelRoom.floor}` : ''}${i.sketched ? ' – Grundriss hinterlegt' : ' – Grundriss noch nicht gezeichnet'}` : null) }),
  einkauf: (title = 'Einkaufsliste erstellen', hint = 'Material aus den Rechnern – vorhandener Lagerbestand wird abgezogen'): Tpl => ({ id: 'einkauf', title, icon: 'einkauf', href: '/einkauf', hint, data: (i) => i.lists > 0, tasks: /einkaufen|besorgen|bereitlegen/i, text: (i) => (i.lists ? `${i.positions} ${i.positions === 1 ? 'Position' : 'Positionen'}${i.fromStock ? `, ${i.fromStock} aus dem Lager` : ''}` : null) }),
  kosten: (): Tpl => ({ id: 'kosten', title: 'Projektkosten berechnen', icon: 'kosten', hint: 'Material und Arbeitszeit kalkulieren', data: (i) => projectCost(i.material, i.hours, i.rate, i.extra).total > 0, text: (i) => { const c = projectCost(i.material, i.hours, i.rate, i.extra); return c.total > 0 ? `${eur(c.total)} (Material ${eur(c.material)}${c.labor ? ` + Arbeit ${eur(c.labor)}` : ''}${c.extra ? ` + Sonstiges ${eur(c.extra)}` : ''})${i.missingPrices ? ` – ${i.missingPrices} ${i.missingPrices === 1 ? 'Position' : 'Positionen'} ohne Preis` : ''}` : null; } }),
  ausfuehren: (title = 'Ausführen und abnehmen', hint = 'Arbeitsschritte abhaken, Fotos machen'): Tpl => ({ id: 'ausfuehren', title, icon: 'werkzeug', hint, rest: true }),
};

/** Planungsschritt eines Raumprojekts je nach gewählten Arbeiten. */
const ROOM_PLAN: Record<RoomWork, { label: string; href: string; modules: string[]; sources: string[] }> = {
  boden: { label: 'Boden planen', href: '/boden', modules: ['boden', 'boden-planer'], sources: ['Boden', 'Fliesen'] },
  waende: { label: 'Wandfarbe berechnen', href: '/bau', modules: ['bau'], sources: [] },
  decke: { label: 'Deckenfarbe berechnen', href: '/bau', modules: ['bau'], sources: [] },
  tapete: { label: 'Tapete berechnen', href: '/bau', modules: ['bau'], sources: [] },
  sockel: { label: 'Sockel berechnen', href: '/bau', modules: ['bau'], sources: [] },
  verkleiden: { label: 'Wandverkleidung planen', href: '/unterkonstruktion', modules: ['unterkonstruktion'], sources: ['Unterkonstruktion'] },
  abhaengen: { label: 'Abgehängte Decke', href: '/trockenbau', modules: ['trockenbau'], sources: ['Trockenbau'] },
  trennwand: { label: 'Trennwand planen', href: '/trockenbau', modules: ['trockenbau'], sources: ['Trockenbau'] },
  wandfliesen: { label: 'Wandfliesen berechnen', href: '/bau', modules: ['bau'], sources: [] },
  tueren: { label: 'Türen', href: '/anleitungen?id=zimmertuer-einstellen', modules: [], sources: [] },
  fenster: { label: 'Fenster abdichten', href: '/anleitungen?id=fensterdichtung', modules: [], sources: [] },
  silikon: { label: 'Silikonfugen erneuern', href: '/anleitungen?id=silikonfuge', modules: [], sources: [] },
  elektro: { label: 'Steckdosen, Schalter, Leuchten', href: '/elektro?reiter=verbinden', modules: ['klemmen'], sources: [] },
  heizung: { label: 'Heizkörper prüfen', href: '/anleitungen?id=heizkoerper-entlueften', modules: [], sources: [] },
  spachteln: { label: 'Löcher und Risse spachteln', href: '/anleitungen?id=loch-spachteln', modules: [], sources: [] },
  tapeteDecke: { label: 'Deckentapete berechnen', href: '/bau', modules: ['bau'], sources: [] },
  vorsatz: { label: 'Vorsatzschale planen', href: '/trockenbau', modules: ['trockenbau'], sources: ['Trockenbau'] },
};
/** Aufgabentitel des geführten Ablaufs je Arbeit (für den Stand aus abgehakten Aufgaben). */
const ROOM_TASK: Record<RoomWork, RegExp> = {
  boden: /^Boden planen/, waende: /^Wandfarbe/, decke: /^Deckenfarbe/, tapete: /^Tapete/, sockel: /^Sockel/, verkleiden: /^Wandverkleidung/, abhaengen: /^Abgehängte Decke/, trennwand: /^Trennwand/,
  wandfliesen: /^Wandfliesen/, tueren: /^Türen/, fenster: /^Fenster/, silikon: /^Silikon/, elektro: /^Steckdosen|^Elektro prüfen/, heizung: /^Heizkörper/, spachteln: /^Löcher und Risse/, tapeteDecke: /^Deckentapete/, vorsatz: /^Vorsatzschale/,
};

/** Ablauf je Projektart (Unterart, Arbeiten im Raum, Anleitung). */
export function flowTemplate(kind: ProjectKind | undefined, sub?: string, works: RoomWork[] = [], guideId?: string): Tpl[] {
  const guide = guideId ? `/anleitungen?id=${guideId}` : '/anleitungen';
  switch (kind) {
    case 'raum': {
      // je gewählter Arbeit ein eigener Schritt; vermessen nur bei Flächenarbeiten
      const area = works.some((w) => !['tueren', 'fenster', 'silikon', 'elektro', 'heizung', 'spachteln'].includes(w));
      const cut = works.some((w) => ['boden', 'verkleiden', 'abhaengen', 'trennwand', 'vorsatz'].includes(w));
      const cutSrc = works.flatMap((w) => ROOM_PLAN[w]?.sources ?? []);
      return [
        ...(area ? [T.aufmass(), T.raum()] : []),
        ...works.filter((w) => ROOM_PLAN[w]).map((w): Tpl => {
          const p = ROOM_PLAN[w];
          const icon: FlowIcon = w === 'elektro' ? 'blitz' : ['tueren', 'fenster', 'silikon', 'heizung', 'spachteln'].includes(w) ? 'werkzeug' : 'planen';
          return { id: `w-${w}`, title: p.label, icon, href: p.href, hint: area && p.modules.length ? 'Rechner öffnen – die Raummaße sind schon eingetragen' : 'Anleitung öffnen und abhaken', data: (i) => (p.modules.length ? has(i.saved, ...p.modules) : false) || (p.sources.length ? has(i.sources, ...p.sources) : false), tasks: ROOM_TASK[w] };
        }),
        ...(cut ? [{ id: 'zuschnitt', title: 'Zuschnitt optimieren', icon: 'zuschnitt' as const, href: works.map((w) => ROOM_PLAN[w]).find((p) => p?.sources.length)?.href, hint: 'Belag, Latten oder Platten mit wenig Verschnitt aufteilen', data: (i: FlowInput) => has(i.sources, ...cutSrc) || has(i.saved, 'zuschnitt-platte', 'zuschnitt-gipskarton', 'zuschnitt-leiste', 'boden-planer') }] : []),
        T.einkauf(), T.ausfuehren(), T.kosten(),
      ];
    }
    case 'streichen':
      return [
        T.aufmass(), T.raum(),
        { id: 'farbe', title: 'Farbe berechnen', icon: 'planen', href: '/bau', hint: 'Fläche ist eingetragen – Ergiebigkeit vom Eimer übernehmen', data: (i) => has(i.saved, 'bau'), tasks: /farbe berechnen/i },
        T.einkauf('Material einkaufen', 'Farbe, Abdeckfolie, Klebeband, Rolle, Pinsel'),
        { id: 'vorbereiten', title: 'Ausbessern und vorbereiten', icon: 'werkzeug', href: '/anleitungen?id=loch-spachteln', hint: 'Löcher spachteln, abdecken, abkleben', tasks: /ausbessern|vorbereiten/ },
        T.ausfuehren('Streichen und abnehmen', 'Erst die Decke, dann die Wände'), T.kosten(),
      ];
    case 'verkleiden':
      return [
        ...(sub === 'aussen' ? [{ id: 'aussenwand', title: 'Außenwand prüfen', icon: 'sicher' as const, hint: 'Untergrund, Holzschutz, Hinterlüftung, Dübel für die Außenwand', tasks: /Außenwand prüfen/ }] : []),
        { id: 'flaeche', title: 'Fläche vermessen', icon: 'laser', href: '/unterkonstruktion', hint: 'Breite, Höhe, Türen und Fenster – auch mit dem Laser', data: (i) => has(i.saved, 'unterkonstruktion') || has(i.sources, 'Unterkonstruktion'), tasks: /vermessen/ },
        { id: 'zuschnitt', title: 'Latten in Standardlängen', icon: 'zuschnitt', href: '/unterkonstruktion', hint: 'Zuschnitt aus möglichst wenigen Latten', data: (i) => has(i.sources, 'Unterkonstruktion'), tasks: /zuschneiden/ },
        { id: 'duebel', title: 'Dübel wählen', icon: 'bohrer', href: '/gewinde?teil=duebel', hint: 'Passend zur Wand, mit Schraubenlänge', data: (i) => has(i.saved, 'duebel-berater'), tasks: /Dübel/ },
        T.einkauf('Material einkaufen', 'Latten, Paneele, Dübel, Schrauben, Leisten'), T.ausfuehren('Montieren', 'Latten ausrichten, Paneele und Abschlussleisten'), T.kosten(),
      ];
    case 'trockenbau':
      return [
        { id: 'planen', title: sub === 'decke' ? 'Decke berechnen' : sub === 'vorsatz' ? 'Vorsatzschale berechnen' : 'Ständerwand berechnen', icon: 'planen', href: '/trockenbau', hint: 'Profile, Platten, Schrauben und Spachtel', data: (i) => has(i.saved, 'trockenbau') || has(i.sources, 'Trockenbau'), tasks: /eingeben/ },
        T.einkauf(), T.ausfuehren('Bauen', 'Profile stellen, beplanken, spachteln'), T.kosten(),
      ];
    case 'moebel':
      return [
        { id: 'planen', title: sub === 'schubkasten' ? 'Schubkasten berechnen' : sub === 'verbindung' ? 'Verbindung wählen' : 'Möbel planen', icon: 'planen', href: sub === 'schubkasten' ? '/moebelbau?teil=schubkasten' : sub === 'verbindung' ? '/holzverbindungen' : '/moebelbau', hint: 'Maße festlegen – die Teileliste entsteht automatisch', data: (i) => has(i.saved, 'moebelbau', 'moebelbau-detail', 'verbindungen') || has(i.sources, 'Möbelbau'), tasks: /Maße|berechnen|Verbindung wählen/ },
        ...(sub === 'korpus' || !sub ? [{ id: 'beschlaege', title: 'Lochreihe und Scharniere', icon: 'bohrer' as const, href: '/moebelbau?teil=beschlaege', hint: 'Topfbänder und Bohrabstände', tasks: /Lochreihe/ }] : []),
        { id: 'zuschnitt', title: 'Zuschnitt optimieren', icon: 'zuschnitt', href: '/zuschnitt', hint: 'Teile auf die Platten verteilen, Reststücke nutzen', data: (i) => has(i.saved, 'zuschnitt-platte', 'zuschnitt-gipskarton', 'zuschnitt-leiste'), tasks: /Zuschnitt/ },
        T.einkauf(), { id: 'bohren', title: 'Bohren', icon: 'bohrer', href: '/bohren', hint: 'Richtige Drehzahl für Bohrer und Material', tasks: /Bohren/ },
        T.ausfuehren('Zusammenbauen', 'Montieren, ausrichten, Oberfläche'), T.kosten(),
      ];
    case 'zuschnitt':
      return [
        { id: 'planen', title: sub === 'leiste' ? 'Längen eingeben' : sub === 'koffer' ? 'Verkofferung planen' : 'Teile eingeben', icon: 'planen', href: sub === 'leiste' ? '/zuschnitt?art=leiste' : sub === 'koffer' ? '/verkofferung' : sub === 'gipskarton' ? '/zuschnitt?art=gipskarton' : '/zuschnitt', hint: 'Maße und Stückzahl – die App verteilt sie mit wenig Verschnitt', data: (i) => has(i.saved, 'zuschnitt-platte', 'zuschnitt-gipskarton', 'zuschnitt-leiste', 'verkofferung'), tasks: /eingeben|planen/ },
        T.einkauf(), T.ausfuehren('Zuschneiden', 'Schnitt für Schnitt nach dem Plan'), T.kosten(),
      ];
    case 'metall':
      return [
        { id: 'planen', title: sub === 'zuschnitt' ? 'Längen eingeben' : sub === 'gewinde' ? 'Gewinde wählen' : 'Profil berechnen', icon: 'planen', href: sub === 'zuschnitt' ? '/zuschnitt?art=leiste' : sub === 'gewinde' ? '/gewinde' : '/profil-biegen', hint: 'Maße eintragen – die App rechnet', data: (i) => has(i.saved, 'profilbiegen', 'zuschnitt-leiste', 'gewinde', 'schrauben', 'metall'), tasks: /eingeben|wählen|berechnen/ },
        ...(sub === 'gewinde' ? [{ id: 'bohren', title: 'Kernloch bohren', icon: 'bohrer' as const, href: '/bohren', hint: 'Drehzahl für Bohrer und Werkstoff', tasks: /Kernloch/ }] : []),
        T.einkauf(), T.ausfuehren(sub === 'profil' ? 'Ausklinken und biegen' : sub === 'gewinde' ? 'Gewinde schneiden' : 'Ablängen und entgraten', ''), T.kosten(),
      ];
    case 'reparatur':
      if (sub === 'geraet') return [
        { id: 'sicher', title: 'Sicher machen', icon: 'sicher', hint: 'Stecker ziehen bzw. freischalten', tasks: /Sicher machen/ },
        { id: 'fehler', title: 'Fehler eingrenzen', icon: 'suche', href: '/diagnose', hint: 'Fragen beantworten, bis die Ursache klar ist', tasks: /Fehler eingrenzen/ },
        { id: 'geraet', title: 'Gerät nachschlagen', icon: 'buch', href: '/nachschlagen?reiter=geraet', hint: 'Anleitung, Ersatzteile, Fehlercodes', tasks: /nachschlagen/ },
        { id: 'klemmen', title: 'Klemmen und Aderendhülsen', icon: 'blitz', href: '/elektro?reiter=verbinden', hint: 'Passend zum Querschnitt', data: (i) => has(i.saved, 'klemmen'), tasks: /Klemmen/ },
        T.einkauf('Teile besorgen', 'Ersatzteile, Hülsen, Klemmen'), T.ausfuehren('Reparieren', 'Zugentlastung und Schutzleiter richtig anschließen'),
        { id: 'pruefen', title: 'Prüfen und dokumentieren', icon: 'pruefen', href: '/elektro?reiter=pruefung', hint: 'Messwerte eintragen, Protokoll drucken', tasks: /Prüfen und dokumentieren/ },
        T.kosten(),
      ];
      if (sub === 'anleitung') return [
        { id: 'anleitung', title: 'Anleitung ansehen', icon: 'buch', href: guide, hint: 'Werkzeug, Material, Schritte', tasks: /Anleitung ansehen/ },
        T.einkauf('Material besorgen', 'Was laut Anleitung fehlt'), T.ausfuehren('Schritt für Schritt erledigen', 'Die Schritte der Anleitung abhaken'), T.kosten(),
      ];
      return [
        { id: 'fehler', title: 'Ursache finden', icon: 'suche', href: '/diagnose', hint: 'Fragen beantworten, bis die Ursache eingegrenzt ist', tasks: /Ursache/ },
        T.einkauf('Material besorgen', 'Ersatzteile'), T.ausfuehren('Reparieren und prüfen', ''), T.kosten(),
      ];
    case 'elektro':
      return [
        { id: 'sicher', title: 'Freischalten und sichern', icon: 'sicher', hint: 'Spannungsfreiheit feststellen – nur als Elektrofachkraft', tasks: /Freischalten/ },
        ...(sub === 'leitung' ? [{ id: 'leitung', title: 'Leitung berechnen', icon: 'planen' as const, href: '/elektro?reiter=leitung', hint: 'Querschnitt, Absicherung, Spannungsfall', data: (i: FlowInput) => has(i.saved, 'leitung'), tasks: /Leitung und Absicherung/ }] : []),
        ...(guideId ? [{ id: 'anleitung', title: 'Anleitung ansehen', icon: 'buch' as const, href: guide, hint: 'Schritte und Material', tasks: /Anleitung ansehen/ }] : []),
        { id: 'klemmen', title: 'Klemmen und Aderendhülsen', icon: 'blitz', href: '/elektro?reiter=verbinden', hint: 'Passend zum Querschnitt', data: (i) => has(i.saved, 'klemmen'), tasks: /Klemmen/ },
        T.einkauf('Material besorgen', 'Schalter, Dosen, Klemmen, Hülsen'), T.ausfuehren('Anschließen', 'Schutzleiter prüfen, Abdeckungen montieren'),
        { id: 'pruefen', title: 'Prüfen und dokumentieren', icon: 'pruefen', href: '/elektro?reiter=pruefung', hint: 'Messwerte, Protokoll', tasks: /Prüfen und dokumentieren/ },
        T.kosten(),
      ];
    case 'technik':
      if (sub === 'leitung' || sub === 'anschluss') return flowTemplate('elektro', sub, works, guideId);
      return [
        { id: 'planen', title: sub === 'wasser' ? 'Leitungen berechnen' : 'Heizung berechnen', icon: 'planen', href: sub === 'wasser' ? '/elektro?reiter=leitung' : '/haustechnik', hint: 'Vorabschätzung – ersetzt keine Fachplanung', data: (i) => has(i.saved, 'haustechnik', 'leitung'), tasks: /berechnen/ },
        T.einkauf(), T.ausfuehren('Ausführen', 'Im Rahmen der eigenen Qualifikation'), T.kosten(),
      ];
    case 'aussen':
      return [
        { id: 'planen', title: sub === 'platten' ? 'Fläche und Platten planen' : 'Terrasse planen', icon: 'planen', href: '/boden', hint: 'Maße eintragen, Belag und Unterkonstruktion', data: (i) => has(i.saved, 'boden', 'boden-planer') || has(i.sources, 'Terrasse', 'Boden'), tasks: /planen/ },
        { id: 'zuschnitt', title: sub === 'platten' ? 'Platten aufteilen' : 'Dielen ablängen', icon: 'zuschnitt', href: '/boden', hint: 'Möglichst wenig Verschnitt', data: (i) => has(i.sources, 'Terrasse', 'Boden') },
        T.einkauf(), T.ausfuehren('Untergrund vorbereiten und verlegen', 'Gefälle und Tragfähigkeit vorher klären'), T.kosten(),
      ];
    default:
      return [T.ausfuehren('Aufgaben erledigen', 'Eigene Aufgaben anlegen und abhaken'), T.einkauf(), T.kosten()];
  }
}

/** Stand je Schritt aus Daten und Aufgaben. „rest“ = alle Aufgaben, die kein anderer Schritt beansprucht. */
export function evaluateFlow(tpl: Tpl[], i: FlowInput): FlowStep[] {
  const claimed = new Set<number>();
  const own = tpl.map((t) => (t.tasks ? i.tasks.map((x, k) => (t.tasks!.test(x.title) ? k : -1)).filter((k) => k >= 0) : []));
  own.forEach((ks) => ks.forEach((k) => claimed.add(k)));
  return tpl.map((t, n) => {
    const ks = t.rest ? i.tasks.map((_, k) => k).filter((k) => !claimed.has(k)) : own[n];
    const tasks = ks.map((k) => i.tasks[k]);
    const done = (t.data?.(i) ?? false) || (tasks.length > 0 && tasks.every((x) => x.done));
    const progress = tasks.length > 1 && !done ? `${tasks.filter((x) => x.done).length} von ${tasks.length} erledigt` : null;
    const text = t.text?.(i) ?? progress ?? t.hint;
    return { id: t.id, title: t.title, text, state: done ? 'fertig' : 'offen', icon: t.icon, href: t.href ?? tasks.find((x) => x.path)?.path };
  });
}

/** Ablauf eines Projekts. */
export const projectFlow = (kind: ProjectKind | undefined, sub: string | undefined, works: RoomWork[] | undefined, guideId: string | undefined, i: FlowInput) => evaluateFlow(flowTemplate(kind, sub, works ?? [], guideId), i);
/** Nächster offener Schritt (für „als Nächstes“). */
export const nextFlowStep = (steps: FlowStep[]) => steps.find((s) => s.state === 'offen') ?? null;
