import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { Box, ReceiptText, Siren, Thermometer, Printer, Crosshair, Car, Zap, Spline, Rows3, Trophy, BookMarked, CalendarCheck, Gauge, KeyRound, DoorOpen, Footprints, Wifi, Axe, Bot, Calculator, Globe, Hammer, Package, Stethoscope, Anvil, Boxes, Cog, Drill, LayoutGrid, Wrench, FolderKanban, Grid2x2, LayoutDashboard, Puzzle, Ruler, Settings, Shapes, Star, Table2, type LucideIcon, ListChecks, PanelsTopLeft, ShoppingCart, BatteryCharging, DraftingCompass, Heater } from 'lucide-react';

/**
 * Zentrale Modulregistrierung. Ein neues Modul benötigt nur einen Eintrag hier
 * (plus Seitenkomponente) – Navigation, Dashboard, Favoriten und Routing folgen automatisch.
 */
export type ModuleStatus = 'fertig' | 'teilweise' | 'geplant' | 'system';

export type ModuleSection = 'Start' | 'Haus & Renovierung' | 'Zuschnitt' | 'Holz' | 'Boden, Wand & Decke' | 'Elektro' | 'Sanitär & Heizung' | 'Metall & Fahrzeug' | 'Geräte, Lager & Betrieb' | 'Protokolle' | 'Wissen' | 'System';

export interface ModuleDef {
  id: string;
  section: ModuleSection;
  path: string;
  title: string;
  icon: LucideIcon;
  status: ModuleStatus;
  description: string;
  /** bei geplanten/teilweisen Modulen: was noch fehlt */
  planned?: string[];
  component: LazyExoticComponent<ComponentType> | null;
}

export const MODULES: ModuleDef[] = [
  { id: 'dashboard', section: 'Start', path: '/', title: 'Start', icon: LayoutDashboard, status: 'system', description: 'Übersicht', component: lazy(() => import('./DashboardPage')) },
  {
    id: 'zuschnitt', section: 'Zuschnitt', path: '/zuschnitt', title: 'Zuschnitt', icon: Grid2x2, status: 'fertig',
    description: 'Holzplatten, Gipskarton, Leisten und Latten aufteilen – wenig Verschnitt, Reststücke, Maßband',
    planned: ['Freies Nesting ohne Guillotine-Beschränkung', 'Direkter PDF-Export (derzeit über den Druckdialog „Als PDF speichern“)'],
    component: lazy(() => import('./cutting/CuttingPage')),
  },
  {
    id: 'verkofferung', section: 'Boden, Wand & Decke', path: '/verkofferung', title: 'Verkofferung', icon: Box, status: 'fertig',
    description: 'Rohr oder Schacht mit Gipskarton verkleiden: Holzlatten oder Metallprofile, Einkaufsliste und Zuschnitt',
    component: lazy(() => import('./BoxingPage')),
  },
  { id: 'bohren', section: 'Holz', path: '/bohren', title: 'Bohren', icon: Drill, status: 'fertig', description: 'Drehzahl, Vorschub, Zeit, Senktiefe, Volumen', component: lazy(() => import('./DrillingPage')) },
  {
    id: 'fraesen', section: 'Holz', path: '/fraesen', title: 'Fräsen', icon: Cog, status: 'fertig', description: 'Drehzahl mit Höchstdrehzahl-Grenze, Zahnvorschub, Zustellung, Fräsertypen',
    component: lazy(() => import('./MillingPage')),
  },
  {
    id: 'saegen', section: 'Holz', path: '/saegen', title: 'Sägen', icon: Axe, status: 'fertig', description: 'Schnittgeschwindigkeit, Zähne im Eingriff, Zahnformen, Fugenverlust, Gehrungslängen',
    component: lazy(() => import('./SawingPage')),
  },
  { id: 'profilbiegen', section: 'Metall & Fahrzeug', path: '/profil-biegen', title: 'Profil biegen', icon: Spline, status: 'fertig', description: 'L- und U-Profile um die Ecke biegen: Ausklinkung, Biegezone, Zuschnitt, 3D-Ansicht und 1:1-Schablone', component: lazy(() => import('./ProfileBendPage')) },
  { id: 'programme', section: 'Holz', path: '/programme', title: 'Werkstückprogramme', icon: ListChecks, status: 'fertig', description: 'Bohrungen, Lochreihen, Nuten, Falze, Taschen: Programme speichern, hochladen, Schritt für Schritt abarbeiten', component: lazy(() => import('./ProgramsPage')) },
  {
    id: 'verbindungen', section: 'Holz', path: '/holzverbindungen', title: 'Holzverbindungen', icon: Puzzle, status: 'teilweise', description: 'Zinkenrechner mit Zeichnung, Katalog mit 16 Verbindungen',
    planned: ['Zeichnungen und Maßrechner für die übrigen Verbindungen (Schlitz und Zapfen, Dübel, Überblattung …)'],
    component: lazy(() => import('./JointsPage')),
  },
  {
    id: 'gewinde', section: 'Metall & Fahrzeug', path: '/gewinde', title: 'Gewinde & Schrauben', icon: Ruler, status: 'fertig', description: 'ISO-Gewinde, Schrauben, Dübel- und Ankerkatalog, Etikettendruck',
    planned: ['Gewindetoleranzen'],
    component: lazy(() => import('./ThreadsPage')),
  },
  {
    id: 'moebelbau', section: 'Holz', path: '/moebelbau', title: 'Möbelbau', icon: Boxes, status: 'fertig', description: 'Korpus mit Zuschnitt- und Einkaufsliste, Schubkästen, Lochreihen, Scharniere',
    planned: ['Korpusverbinder und Systemzargen (herstellerspezifische Bohrbilder)'],
    component: lazy(() => import('./CabinetPage')),
  },
  { id: 'boden', section: 'Boden, Wand & Decke', path: '/boden', title: 'Boden & Terrasse', icon: LayoutGrid, status: 'fertig', description: 'Grundriss-Planer für Fliesen, Parkett, Laminat und Terrassenplatten – dazu Wandfliesen, Paneele und Holzverkleidung im Muster, mit Türen und Fenstern – jeweils mit Materialliste', component: lazy(() => import('./FloorPage')) },
  { id: 'trockenbau', section: 'Boden, Wand & Decke', path: '/trockenbau', title: 'Trockenbau', icon: PanelsTopLeft, status: 'fertig', description: 'Wände und Decken: Einkaufsliste mit Platten, Profilen, Schrauben, Dübeln, Spachtel', component: lazy(() => import('./DrywallPage')) },
  { id: 'unterkonstruktion', section: 'Boden, Wand & Decke', path: '/unterkonstruktion', title: 'Unterkonstruktion', icon: Rows3, status: 'fertig', description: 'Wand verkleiden: vermessen, Latten-Raster mit Skizze, Zuschnitt, Holz in Standardlängen, Dübel und Paneele', component: lazy(() => import('./BattenPage')) },
  { id: 'haustechnik', section: 'Sanitär & Heizung', path: '/haustechnik', title: 'Haustechnik', icon: Wrench, status: 'fertig', description: 'Sanitär, Heizung, Lüftung, Anzugsmomente, Energie', component: lazy(() => import('./TechnikPage')) },
  { id: 'elektro', section: 'Elektro', path: '/elektro', title: 'Elektro', icon: Zap, status: 'fertig', description: 'Messwerte prüfen: i. O. / n. i. O. für Installation und Geräte, Elektro-Rechner, Leitungsdimensionierung, Klemmen', component: lazy(() => import('./ElektroPage')) },
  { id: 'obd', section: 'Metall & Fahrzeug', path: '/fahrzeug', title: 'Fahrzeug-Diagnose', icon: Car, status: 'fertig', description: 'OBD2: Fehlerspeicher lesen und verstehen, Live-Werte, Prüfbereitschaft – mit ELM327-Adapter am USB-Anschluss', component: lazy(() => import('./ObdPage')) },
  { id: 'bau', section: 'Boden, Wand & Decke', path: '/bau', title: 'Bau & Ausbau', icon: Hammer, status: 'fertig', description: 'Rohbau, Maler, Fliesen, Dach, Türen und Fenster, Garten', component: lazy(() => import('./BauPage')) },
  { id: 'metall', section: 'Metall & Fahrzeug', path: '/metall', title: 'Metall & Mechanik', icon: Anvil, status: 'fertig', description: 'Profilgewichte, Zerspanung, Schweißen, Mechanik, Hydraulik, Druckluft', component: lazy(() => import('./MetallPage')) },
  { id: 'rundgang', section: 'Haus & Renovierung', path: '/rundgang', title: 'Rundgang', icon: Footprints, status: 'fertig', description: 'Raum für Raum durchgehen: mit einem Tipp „in Ordnung“ oder Mangel melden – fürs Tablet', component: lazy(() => import('./RundgangPage')) },
  { id: 'plan', section: 'Haus & Renovierung', path: '/plan', title: 'Hausmeister-Plan', icon: CalendarCheck, status: 'fertig', description: 'Alle Hausmeister-Aufgaben an einer Stelle: wiederkehrende Aufgaben abhaken, fällige Wartungen und Prüfungen der Geräte, Wochenplan drucken, Vorlagen wie Müll, Heizungsdruck, Außenbereich', component: lazy(() => import('./PlanPage')) },
  { id: 'messen', section: 'Haus & Renovierung', path: '/messen', title: 'Messen', icon: Ruler, status: 'fertig', description: 'Wand, Boden oder Raum aufmessen (auch geführt mit Laser) und die Maße in den passenden Rechner übernehmen', component: lazy(() => import('./MeasurePage')) },
  { id: 'laser', section: 'Haus & Renovierung', path: '/laser', title: 'Laser', icon: Crosshair, status: 'fertig', description: 'Entfernungsmesser, digitales Maßband (SOLA CITO) und Kreuzlinienlaser verbinden, einrichten und anlernen', component: lazy(() => import('./LaserPage')) },
  { id: 'raeume', section: 'Haus & Renovierung', path: '/raeume', title: 'Räume & Mängel', icon: DoorOpen, status: 'fertig', description: 'Zimmer und Bereiche, offene Mängel mit passender Anleitung, Material, Kosten, Fotos', component: lazy(() => import('./RoomsPage')) },
  { id: 'internet', section: 'Elektro', path: '/internet', title: 'Internet & Hausnetz', icon: Wifi, status: 'fertig', description: 'Internetverbindung und Ausfallprotokoll, FRITZ!Box, Geräte im Netz, Gäste-WLAN schalten und Aushang, Steckdosen und Smart Home (aus dem PMS)', component: lazy(() => import('./InternetPage')) },
  { id: 'festool', section: 'Geräte, Lager & Betrieb', path: '/festool', title: 'Festool-Akkus', icon: BatteryCharging, status: 'fertig', description: 'Ladestand der Festool-Bluetooth-Akkus und Festool-Geräte in der Nähe (Windows-Programm, nur mithören)', component: lazy(() => import('./FestoolPage')) },
  { id: 'grundriss', section: 'Haus & Renovierung', path: '/grundriss', title: 'Grundriss', icon: DraftingCompass, status: 'fertig', description: 'Etagen zeichnen: Räume mit beliebig vielen Wänden und Winkeln, Maße Wand für Wand, Fläche und Umfang', component: lazy(() => import('./SketchPage')) },
  { id: 'inventar', section: 'Geräte, Lager & Betrieb', path: '/inventar', title: 'Werkstatt & Lager', icon: Package, status: 'fertig', description: 'Werkstattverwaltung: Werkzeuge, Maschinen mit Grenzwerten, Messgeräte, Anlagen mit Wartungsfristen und QR-Codes – dazu Material, Bestände, Mindestbestand und Bestellliste', component: lazy(() => import('./InventoryPage')) },
  { id: 'thermostat', section: 'Sanitär & Heizung', path: '/thermostat', title: 'Thermostatventile', icon: Heater, status: 'fertig', description: 'Heizkörperventil erkennen: alle Anschlüsse mit Skizze und Maßen (M30 × 1,5, M28, Danfoss RA/RAV/RAVL …), passender Thermostatkopf und Adapter', component: lazy(() => import('./ThermostatPage')) },
  { id: 'zaehler', section: 'Sanitär & Heizung', path: '/zaehler', title: 'Zählerstände', icon: Gauge, status: 'fertig', description: 'Strom, Wasser, Gas, Wärme, Öl ablesen – Ablese-Runde, Verbrauch je Monat, Vorjahresvergleich, CSV-Export', component: lazy(() => import('./MetersPage')) },
  { id: 'notfall', section: 'Geräte, Lager & Betrieb', path: '/notfall', title: 'Notfallkarte', icon: Siren, status: 'fertig', description: 'Wo wird Wasser, Gas und Strom abgestellt, wo hängt der Feuerlöscher, wen ruft man an – eine Seite zum Aufhängen', component: lazy(() => import('./EmergencyPage')) },
  { id: 'ausleihe', section: 'Geräte, Lager & Betrieb', path: '/ausleihe', title: 'Schlüssel & Ausleihe', icon: KeyRound, status: 'fertig', description: 'Schlüssel, Transponder, Werkzeug und Geräte ausgeben und zurücknehmen: wer hat was bis wann, Quittung, Schlüsselbuch', component: lazy(() => import('./LoansPage')) },
  { id: 'anleitungen', section: 'Haus & Renovierung', path: '/anleitungen', title: 'Arbeitsanleitungen', icon: BookMarked, status: 'fertig', description: 'Tausch- und Renovierungsarbeiten Schritt für Schritt: Sanitär, Heizung, Elektro, Wand, Boden, Türen', component: lazy(() => import('./GuidesPage')) },
  { id: 'diagnose', section: 'Haus & Renovierung', path: '/diagnose', title: 'Fehlersuche', icon: Stethoscope, status: 'fertig', description: 'Was ist kaputt? Strom, Wasser, Bad, Zimmergeräte, WLAN, Türen – Schritt für Schritt zur Ursache', component: lazy(() => import('./DiagnosisPage')) },
  { id: 'kuehlprotokoll', section: 'Protokolle', path: '/kuehlprotokoll', title: 'Kühlprotokoll', icon: Thermometer, status: 'fertig', description: 'Temperaturen der Kühlgeräte täglich eintragen (Kühlkette, HACCP) – Monatsbogen fürs Hygieneamt, fürs Tablet, Übertragung zum Rechner', component: lazy(() => import('./CoolLogPage')) },
  { id: 'drucken', section: 'Geräte, Lager & Betrieb', path: '/drucken', title: 'Drucken & Etiketten', icon: Printer, status: 'fertig', description: 'Etiketten für Geräte, Lager, Räume, Kabel und Stromkreise drucken, Gefahrstoff-Etiketten mit Warnzeichen (ätzend, giftig, brennbar), Vorlagen gestalten, Drucker verwalten', component: lazy(() => import('./PrintPage')) },
  { id: 'zettel', section: 'Geräte, Lager & Betrieb', path: '/zettel', title: 'Zettel drucken', icon: ReceiptText, status: 'fertig', description: 'Notiz, Einkaufszettel, Aufgaben, Hinweis- und Übergabe-Zettel auf dem Epson-Bondrucker drucken', component: lazy(() => import('./SlipPage')) },
  { id: 'kalkulation', section: 'Geräte, Lager & Betrieb', path: '/kalkulation', title: 'Kalkulation', icon: Calculator, status: 'fertig', description: 'Projektkosten, Angebotspreis netto/brutto, Stundensatz', component: lazy(() => import('./CostingPage')) },
  { id: 'assistent', section: 'Wissen', path: '/assistent', title: 'KI-Assistent', icon: Bot, status: 'fertig', description: 'Fragen in normaler Sprache; rechnet mit den Rechnern der App (eigener API-Schlüssel nötig)', component: lazy(() => import('./AssistantPage')) },
  { id: 'nachschlagen', section: 'Wissen', path: '/nachschlagen', title: 'Nachschlagen', icon: Globe, status: 'fertig', description: 'Gerätesuche (Anleitung, Ersatzteile, Fehler), Websuche, eigene Werte mit Quellen, Normenverzeichnis, Werkstatt-Tabellen', component: lazy(() => import('./LookupPage')) },
  { id: 'geometrie', section: 'Wissen', path: '/geometrie', title: 'Geometrie', icon: Shapes, status: 'fertig', description: 'Flächen, Körper, Winkel, Gehrung, Schifter, Gewicht, Einheiten', component: lazy(() => import('./GeometryPage')) },
  {
    id: 'material', section: 'Wissen', path: '/material', title: 'Werkstoffe', icon: Table2, status: 'fertig', description: 'Hölzer, Plattenwerkstoffe (inkl. Siebdruckplatte), Metalle, Kunststoffe',
    component: lazy(() => import('./MaterialPage')),
  },
  { id: 'einkauf', section: 'Geräte, Lager & Betrieb', path: '/einkauf', title: 'Einkaufszettel', icon: ShoppingCart, status: 'fertig', description: 'Einkaufslisten aus allen Modulen gesammelt, abhaken, drucken, teilen', component: lazy(() => import('./ShoppingPage')) },
  { id: 'projekte', section: 'Geräte, Lager & Betrieb', path: '/projekte', title: 'Projektverwaltung', icon: FolderKanban, status: 'system', description: 'Projekte, gespeicherte Berechnungen, Export und Import', component: lazy(() => import('./ProjectsPage')) },
  { id: 'favoriten', section: 'System', path: '/favoriten', title: 'Favoriten', icon: Star, status: 'system', description: 'Häufig genutzte Rechner', component: lazy(() => import('./FavoritesPage')) },
  { id: 'erfolge', section: 'System', path: '/erfolge', title: 'Erfolge', icon: Trophy, status: 'system', description: 'Punkte, Stufen, Serie und Abzeichen', component: lazy(() => import('../ui/ProgressWidgets')) },
  { id: 'einstellungen', section: 'System', path: '/einstellungen', title: 'Einstellungen', icon: Settings, status: 'system', description: 'Darstellung, Einheiten, Daten', component: lazy(() => import('./SettingsPage')) },
];

/** Sortierung nach Gewerk: oben Haus und Renovierung, dann je Gewerk ein Abschnitt, unten Betrieb und Wissen. */
const SECTION_ORDER: ModuleSection[] = ['Start', 'Haus & Renovierung', 'Zuschnitt', 'Holz', 'Boden, Wand & Decke', 'Elektro', 'Sanitär & Heizung', 'Metall & Fahrzeug', 'Geräte, Lager & Betrieb', 'Protokolle', 'Wissen', 'System'];
const MODULE_ORDER = ['messen', 'laser', 'raeume', 'grundriss', 'rundgang', 'plan', 'anleitungen', 'diagnose', 'zuschnitt', 'saegen', 'bohren', 'fraesen', 'verbindungen', 'moebelbau', 'programme', 'boden', 'trockenbau', 'verkofferung', 'unterkonstruktion', 'bau', 'elektro', 'internet', 'haustechnik', 'thermostat', 'zaehler', 'metall', 'profilbiegen', 'gewinde', 'obd', 'festool', 'inventar', 'ausleihe', 'drucken', 'zettel', 'lager', 'einkauf', 'kalkulation', 'projekte', 'kuehlprotokoll'];
MODULES.sort((a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) || MODULE_ORDER.indexOf(a.id) - MODULE_ORDER.indexOf(b.id));
export const SECTIONS = SECTION_ORDER;

export const CALC_MODULES = MODULES.filter((m) => m.status !== 'system' || m.id === 'projekte');

/** Zuordnung gespeicherter Berechnungen (moduleId) zu Route und Anzeigename. */
export const SAVED_ROUTES: Record<string, { path: string; label: string }> = {
  'zuschnitt-platte': { path: '/zuschnitt', label: 'Plattenzuschnitt' },
  'zuschnitt-leiste': { path: '/zuschnitt?art=leiste', label: 'Leistenzuschnitt' },
  'zuschnitt-gipskarton': { path: '/zuschnitt?art=gipskarton', label: 'Gipskarton-Zuschnitt' },
  verkofferung: { path: '/verkofferung', label: 'Verkofferung' },
  bohren: { path: '/bohren', label: 'Bohren' },
  trockenbau: { path: '/trockenbau', label: 'Trockenbau' },
  'boden-planer': { path: '/boden', label: 'Bodenplaner' },
  gewinde: { path: '/gewinde', label: 'Gewinde' },
  schrauben: { path: '/gewinde?teil=schrauben', label: 'Holzschraube' },
  fraesen: { path: '/fraesen', label: 'Fräsen' },
  saegen: { path: '/saegen', label: 'Sägen' },
  geometrie: { path: '/geometrie', label: 'Geometrie' },
  moebelbau: { path: '/moebelbau', label: 'Korpus' },
  'moebelbau-detail': { path: '/moebelbau?teil=schubkasten', label: 'Möbelbau-Details' },
  boden: { path: '/boden', label: 'Boden & Terrasse' },
  haustechnik: { path: '/haustechnik', label: 'Haustechnik' },
  elektro: { path: '/elektro?reiter=rechner', label: 'Elektro-Rechner' },
  bau: { path: '/bau', label: 'Bau & Ausbau' },
  metall: { path: '/metall', label: 'Metall & Mechanik' },
  kalkulation: { path: '/kalkulation', label: 'Kalkulation' },
  leitung: { path: '/elektro?reiter=leitung', label: 'Leitungsdimensionierung' },
  lichtplaner: { path: '/elektro?reiter=licht', label: 'Lichtplaner' },
  verbindungen: { path: '/holzverbindungen', label: 'Holzverbindung' },
  unterkonstruktion: { path: '/unterkonstruktion', label: 'Unterkonstruktion' },
  profilbiegen: { path: '/profil-biegen', label: 'Profil biegen' },
  klemmen: { path: '/elektro?reiter=verbinden', label: 'Klemmen & Crimpen' },
  'duebel-berater': { path: '/gewinde?teil=duebel', label: 'Dübel-Berater' },
};

/**
 * Einfache Startseite: wenige Aufgaben in Alltagssprache statt einer Wand aus Modulen.
 * Jede Aufgabe führt zu höchstens fünf Zielen mit einem Satz Erklärung.
 */
export interface TaskDef { id: string; title: string; hint: string; icon: LucideIcon; tone: string; goals: { module: string; path?: string; label: string; text: string }[] }
export const TASKS: TaskDef[] = [
  { id: 'haus', title: 'Haus & Zimmer', hint: 'Heute dran, Rundgang, Mängel, Internet', icon: Footprints, tone: 'betrieb', goals: [
    { module: 'projekte', path: '/projekte?neu=1', label: 'Neues Projekt starten', text: 'Raum, Möbelstück, Reparatur? Antippen – die App führt Schritt für Schritt, ein Raum wird zuerst skizziert.' },
    { module: 'plan', label: 'Was ist heute dran?', text: 'Wiederkehrende Aufgaben abhaken – Müll, Heizungsdruck, Außenbereich, Wochenplan zum Ausdrucken.' },
    { module: 'rundgang', label: 'Rundgang starten', text: 'Raum für Raum: „in Ordnung“ antippen oder Mangel melden – mit Foto.' },
    { module: 'raeume', label: 'Offene Mängel', text: 'Alle Mängel aller Räume, dringende zuerst, mit passender Anleitung.' },
    { module: 'grundriss', label: 'Grundriss zeichnen', text: 'Etage für Etage: Räume mit allen Wänden und Winkeln einzeichnen – Fläche und Umfang sofort.' },
  ] },
  { id: 'verwalten', title: 'Verwalten', hint: 'Zähler, Schlüssel, Werkzeuge, Wartung', icon: KeyRound, tone: 'betrieb', goals: [
    { module: 'zaehler', path: '/zaehler?ansicht=runde', label: 'Zähler ablesen', text: 'Strom, Wasser, Gas: Zähler für Zähler den Stand eintippen – Verbrauch und Auffälliges sofort sehen.' },
    { module: 'ausleihe', label: 'Schlüssel ausgeben', text: 'Wer hat welchen Schlüssel oder welches Werkzeug? Ausgeben, zurücknehmen, Überfälliges sehen.' },
    { module: 'inventar', path: '/inventar?neu=werkzeug', label: 'Werkzeug oder Akku hinzufügen', text: 'Marke eintragen, was es ist und welches Akku-System – Akkus, Ladegeräte und Geräte stehen dann zusammen.' },
    { module: 'inventar', label: 'Werkstatt verwalten', text: 'Werkzeuge, Maschinen, Messgeräte und Anlagen: was ist fällig, Störungen, Seriennummern, Prüfprotokolle, QR-Etiketten.' },
    { module: 'drucken', label: 'Etiketten drucken', text: 'Geräte, Lagerplätze, Räume, Kabel und Sicherungen beschriften – auf Etikettendrucker, Bürodrucker oder als PDF.' },
  ] },
  { id: 'zuschneiden', title: 'Zuschneiden', hint: 'Platten, Gipskarton, Leisten, Verkofferung', icon: Grid2x2, tone: 'holz', goals: [
    { module: 'zuschnitt', label: 'Platten aufteilen', text: 'Teile eingeben – die App zeigt, wie sie auf die Platte passen und führt Schnitt für Schnitt.' },
    { module: 'zuschnitt', path: '/zuschnitt?art=leiste', label: 'Leisten und Latten ablängen', text: 'Längen eingeben – so wenig Reststücke wie möglich.' },
    { module: 'verkofferung', label: 'Rohr verkleiden (Verkofferung)', text: 'Form und Maße wählen – Gipskarton-Zuschnitt und Einkaufsliste kommen automatisch.' },
    { module: 'saegen', label: 'Säge einstellen', text: 'Sägeblatt, Überstand, Gehrungslängen.' },
    { module: 'profilbiegen', label: 'Profil um die Ecke biegen', text: 'L- oder U-Profil ausklinken und biegen – wie viel wegkommt und wo gebogen wird.' },
  ] },
  { id: 'bohren', title: 'Bohren & Fräsen', hint: 'Drehzahl, Lochbilder, Nuten', icon: Drill, tone: 'holz', goals: [
    { module: 'bohren', label: 'Bohren', text: 'Welche Drehzahl für welchen Bohrer und welches Material.' },
    { module: 'fraesen', label: 'Fräsen', text: 'Drehzahl und Vorschub für Oberfräse und Tischfräse.' },
    { module: 'programme', label: 'Werkstück mit Löchern und Nuten', text: 'Einmal anlegen, dann Schritt für Schritt abarbeiten.' },
    { module: 'inventar', path: '/inventar?reiter=maschinen', label: 'Maschinen für Zuschnitt', text: 'Sägen, Fräsen und Bohrmaschinen mit ihren Grenzwerten – die App schlägt die passende vor. Steht in „Werkstatt & Lager“ beim Reiter „Maschinen“.' },
    { module: 'festool', label: 'Akkus prüfen (Festool)', text: 'Ladestand aller Bluetooth-Akkus auf einen Blick – leere zuerst.' },
  ] },
  { id: 'moebel', title: 'Möbel bauen', hint: 'Schrank, Schubkasten, Verbindungen', icon: Boxes, tone: 'holz', goals: [
    { module: 'moebelbau', label: 'Schrank / Korpus', text: 'Außenmaße eingeben – Zuschnittliste und Einkaufsliste kommen automatisch.' },
    { module: 'verbindungen', label: 'Holzverbindungen', text: 'Zinken berechnen, Verbindungen nachschlagen.' },
    { module: 'gewinde', label: 'Schrauben, Dübel, Gewinde', text: 'Die richtige Schraube und das richtige Vorbohrmaß.' },
  ] },
  { id: 'ausbau', title: 'Boden, Wand & Decke', hint: 'Fliesen, Parkett, Trockenbau, Farbe', icon: LayoutGrid, tone: 'bau', goals: [
    { module: 'messen', label: 'Wand, Boden oder Raum messen', text: 'Aufmessen – auch geführt mit Laser – und die Maße direkt in den passenden Rechner übernehmen.' },
    { module: 'boden', label: 'Boden oder Terrasse verlegen', text: 'Raum zeichnen, Belag wählen – Verlegeplan und Materialliste.' },
    { module: 'trockenbau', label: 'Trockenbau-Wand oder -Decke', text: 'Maße eingeben – fertige Einkaufsliste für den Baumarkt.' },
    { module: 'unterkonstruktion', label: 'Wand verkleiden (Paneele)', text: 'Fläche vermessen – Latten, Zuschnitt, Holz in Standardlängen, Dübel.' },
    { module: 'bau', label: 'Streichen, Mauern, Beton, Dach', text: 'Wie viel Farbe, Putz, Beton oder Steine gebraucht werden.' },
  ] },
  { id: 'reparieren', title: 'Reparieren & Tauschen', hint: 'Anleitungen, Störungen, Internet', icon: Wrench, tone: 'bau', goals: [
    { module: 'anleitungen', label: 'Anleitung Schritt für Schritt', text: 'Armatur, Heizkörper, Steckdose, Tür … zum Abhaken.' },
    { module: 'diagnose', label: 'Etwas geht nicht', text: 'Fragen beantworten und die Störung eingrenzen.' },
    { module: 'nachschlagen', path: '/nachschlagen?reiter=geraet', label: 'Gerät nachschlagen', text: 'Hersteller und Seriennummer eingeben – Anleitung, Ersatzteile, Fehlercodes.' },
    { module: 'haustechnik', label: 'Heizung und Wasser berechnen', text: 'Leitungen, Rohre, Heizlast und mehr.' },
    { module: 'internet', label: 'Internet & WLAN', text: 'Ist das Internet da? Ausfälle, FRITZ!Box-Meldungen, Geräte im Netz, WLAN-Aushang.' },
  ] },
  { id: 'elektro', title: 'Elektro, Fahrzeug & Laser', hint: 'Prüfen, Auto auslesen, Laser verbinden', icon: Zap, tone: 'bau', goals: [
    { module: 'elektro', label: 'Messwert in Ordnung?', text: 'Geführt messen oder Wert eintippen – sofort i. O. oder n. i. O., für Installation und Geräte.' },
    { module: 'elektro', path: '/elektro?reiter=pruefung', label: 'Elektroprüfung', text: 'Messprotokoll je Stromkreis: geführte Messung, Auswertung, Druck.' },
    { module: 'elektro', path: '/elektro?reiter=verbinden', label: 'Kabel anschließen und verbinden', text: 'Querschnitt wählen – welche Aderendhülse, WAGO-Klemme oder welcher Kabelschuh (rot, blau, gelb).' },
    { module: 'laser', label: 'Laser verbinden', text: 'Entfernungsmesser und Kreuzlinienlaser verbinden und einrichten.' },
    { module: 'obd', label: 'Auto auslesen (OBD2)', text: 'Fehlerspeicher lesen und verstehen, Live-Werte, Prüfbereitschaft – mit USB-Adapter.' },
  ] },
  { id: 'protokolle', title: 'Protokolle & Aushänge', hint: 'Kühlprotokoll, Notfallkarte, Zettel', icon: Thermometer, tone: 'betrieb', goals: [
    { module: 'kuehlprotokoll', label: 'Kühlschränke messen', text: 'Temperatur jedes Kühlgeräts eintippen – Abweichungen mit Maßnahme, alles mit Uhrzeit und Kürzel.' },
    { module: 'kuehlprotokoll', path: '/kuehlprotokoll?ansicht=bogen', label: 'Monatsbogen drucken', text: 'Das Kühlprotokoll eines Monats je Gerät – zum Abheften oder als PDF fürs Hygieneamt.' },
    { module: 'kuehlprotokoll', path: '/kuehlprotokoll?ansicht=uebertragen', label: 'Tablet und Rechner abgleichen', text: 'Messungen vom Tablet als Datei auf den Rechner bringen – ohne Cloud, nichts doppelt.' },
    { module: 'notfall', label: 'Notfallkarte ausfüllen', text: 'Haupthahn, Sicherungen, Feuerlöscher und Notdienste auf einer Seite – ausfüllen, drucken, aufhängen.' },
    { module: 'zettel', label: 'Zettel drucken', text: 'Notiz, Einkaufszettel, Aufgaben oder Hinweis wie „Defekt“ – schnell auf dem Bondrucker.' },
  ] },
  { id: 'einkauf', title: 'Einkaufen & Lager', hint: 'Einkaufszettel, Bestand, Kosten', icon: ShoppingCart, tone: 'betrieb', goals: [
    { module: 'thermostat', label: 'Welcher Thermostat passt?', text: 'Heizkörperventil erkennen – mit Skizze und Maßen, dazu der passende Adapter.' },
    { module: 'einkauf', label: 'Einkaufszettel', text: 'Alle Listen aus der App an einem Ort – abhaken, drucken, teilen.' },
    { module: 'inventar', path: '/inventar?reiter=lager', label: 'Material und Lager', text: 'Was ist da, was muss nachbestellt werden.' },
    { module: 'kalkulation', label: 'Kosten ausrechnen', text: 'Material, Stunden, Preis.' },
    { module: 'projekte', label: 'Projekte', text: 'Gespeicherte Berechnungen, Aufgaben, Zeiten.' },
  ] },
  { id: 'rechnen', title: 'Rechnen & Nachschlagen', hint: 'Flächen, Gewichte, Tabellen', icon: Calculator, tone: 'wissen', goals: [
    { module: 'geometrie', label: 'Flächen, Winkel, Gehrung', text: 'Rechteck, Dreieck, Kreis, Gefälle, Gewicht.' },
    { module: 'metall', label: 'Metall', text: 'Profilgewichte, Schweißen, Zerspanung, Hydraulik.' },
    { module: 'material', label: 'Materialien', text: 'Hölzer, Platten, Metalle, Kunststoffe mit Kennwerten.' },
    { module: 'nachschlagen', path: '/nachschlagen?reiter=normen', label: 'Tabellen und Normen', text: 'Werkstatt-Tabellen und Wegweiser zu Normen.' },
    { module: 'assistent', label: 'Einfach fragen', text: 'Frage in normaler Sprache stellen (eigener Schlüssel nötig).' },
  ] },
];

export const STATUS_LABEL: Record<ModuleStatus, string> = { fertig: 'Verfügbar', teilweise: 'Teilweise verfügbar', geplant: 'Geplant', system: '' };
