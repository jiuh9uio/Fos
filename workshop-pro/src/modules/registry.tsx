import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { Axe, BookOpen, Bot, ShieldCheck, Calculator, ClipboardList, Globe, Hammer, Package, Stethoscope, Anvil, Boxes, Cog, Drill, LayoutGrid, Wrench, FolderKanban, Grid2x2, LayoutDashboard, Puzzle, Ruler, Settings, Shapes, Star, Table2, type LucideIcon, ListChecks, PanelsTopLeft, ShoppingCart, DoorOpen } from 'lucide-react';

/**
 * Zentrale Modulregistrierung. Ein neues Modul benötigt nur einen Eintrag hier
 * (plus Seitenkomponente) – Navigation, Dashboard, Favoriten und Routing folgen automatisch.
 */
export type ModuleStatus = 'fertig' | 'teilweise' | 'geplant' | 'system';

export type ModuleSection = 'Start' | 'Holz & Werkstatt' | 'Bau & Technik' | 'Betrieb' | 'Wissen' | 'System';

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
  { id: 'dashboard', section: 'Start', path: '/', title: 'Dashboard', icon: LayoutDashboard, status: 'system', description: 'Übersicht', component: lazy(() => import('./DashboardPage')) },
  {
    id: 'zuschnitt', section: 'Holz & Werkstatt', path: '/zuschnitt', title: 'Zuschnitt', icon: Grid2x2, status: 'fertig',
    description: 'Platten- und Leistenzuschnitt optimieren, Verschnitt und Reststücke',
    planned: ['Freies Nesting ohne Guillotine-Beschränkung', 'Direkter PDF-Export (derzeit über den Druckdialog „Als PDF speichern“)'],
    component: lazy(() => import('./cutting/CuttingPage')),
  },
  { id: 'bohren', section: 'Holz & Werkstatt', path: '/bohren', title: 'Bohren', icon: Drill, status: 'fertig', description: 'Drehzahl, Vorschub, Zeit, Senktiefe, Volumen', component: lazy(() => import('./DrillingPage')) },
  {
    id: 'fraesen', section: 'Holz & Werkstatt', path: '/fraesen', title: 'Fräsen', icon: Cog, status: 'fertig', description: 'Drehzahl mit Höchstdrehzahl-Grenze, Zahnvorschub, Zustellung, Fräsertypen',
    component: lazy(() => import('./MillingPage')),
  },
  {
    id: 'saegen', section: 'Holz & Werkstatt', path: '/saegen', title: 'Sägen', icon: Axe, status: 'fertig', description: 'Schnittgeschwindigkeit, Zähne im Eingriff, Zahnformen, Fugenverlust, Gehrungslängen',
    component: lazy(() => import('./SawingPage')),
  },
  { id: 'programme', section: 'Holz & Werkstatt', path: '/programme', title: 'Werkstückprogramme', icon: ListChecks, status: 'fertig', description: 'Bohrungen, Lochreihen, Nuten, Falze, Taschen: Programme speichern, hochladen, Schritt für Schritt abarbeiten', component: lazy(() => import('./ProgramsPage')) },
  { id: 'geraete', section: 'Holz & Werkstatt', path: '/geraete', title: 'Meine Geräte', icon: Drill, status: 'fertig', description: 'Eigene Sägen, Fräsen und Bohrmaschinen mit Grenzwerten für die Gerätevorschläge', component: lazy(() => import('./DevicesPage')) },
  {
    id: 'verbindungen', section: 'Holz & Werkstatt', path: '/holzverbindungen', title: 'Holzverbindungen', icon: Puzzle, status: 'teilweise', description: 'Zinkenrechner mit Zeichnung, Katalog mit 16 Verbindungen',
    planned: ['Zeichnungen und Maßrechner für die übrigen Verbindungen (Schlitz und Zapfen, Dübel, Überblattung …)'],
    component: lazy(() => import('./JointsPage')),
  },
  {
    id: 'gewinde', section: 'Holz & Werkstatt', path: '/gewinde', title: 'Gewinde & Schrauben', icon: Ruler, status: 'fertig', description: 'ISO-Gewinde, Schrauben, Dübel- und Ankerkatalog, Etikettendruck',
    planned: ['Gewindetoleranzen'],
    component: lazy(() => import('./ThreadsPage')),
  },
  {
    id: 'moebelbau', section: 'Holz & Werkstatt', path: '/moebelbau', title: 'Möbelbau', icon: Boxes, status: 'fertig', description: 'Korpus mit Zuschnitt- und Einkaufsliste, Schubkästen, Lochreihen, Scharniere',
    planned: ['Korpusverbinder und Systemzargen (herstellerspezifische Bohrbilder)'],
    component: lazy(() => import('./CabinetPage')),
  },
  { id: 'boden', section: 'Bau & Technik', path: '/boden', title: 'Boden & Terrasse', icon: LayoutGrid, status: 'fertig', description: 'Grundriss-Planer für Fliesen, Parkett, Laminat und Terrassenplatten mit Materialliste', component: lazy(() => import('./FloorPage')) },
  { id: 'trockenbau', section: 'Bau & Technik', path: '/trockenbau', title: 'Trockenbau', icon: PanelsTopLeft, status: 'fertig', description: 'Wände und Decken: Einkaufsliste mit Platten, Profilen, Schrauben, Dübeln, Spachtel', component: lazy(() => import('./DrywallPage')) },
  { id: 'haustechnik', section: 'Bau & Technik', path: '/haustechnik', title: 'Haustechnik', icon: Wrench, status: 'fertig', description: 'SHK, Anzugsmomente, Elektro-Rechner, Leitungsdimensionierung, Ausbau', component: lazy(() => import('./TechnikPage')) },
  { id: 'bau', section: 'Bau & Technik', path: '/bau', title: 'Bau & Ausbau', icon: Hammer, status: 'fertig', description: 'Rohbau, Trockenbau, Maler, Fliesen, Dach, Türen und Fenster, Garten', component: lazy(() => import('./BauPage')) },
  { id: 'metall', section: 'Bau & Technik', path: '/metall', title: 'Metall & Mechanik', icon: Anvil, status: 'fertig', description: 'Profilgewichte, Zerspanung, Schweißen, Mechanik, Hydraulik, Druckluft', component: lazy(() => import('./MetallPage')) },
  { id: 'pruefung', section: 'Bau & Technik', path: '/pruefung', title: 'Elektroprüfung', icon: ShieldCheck, status: 'fertig', description: 'Messprotokolle: Sichtprüfung, Messwerte je Stromkreis, Auswertung, Druck', component: lazy(() => import('./InspectionPage')) },
  { id: 'anleitungen', section: 'Bau & Technik', path: '/anleitungen', title: 'Arbeitsanleitungen', icon: ClipboardList, status: 'fertig', description: 'Tausch- und Renovierungsarbeiten Schritt für Schritt: Sanitär, Heizung, Elektro, Wand, Boden, Türen', component: lazy(() => import('./GuidesPage')) },
  { id: 'diagnose', section: 'Bau & Technik', path: '/diagnose', title: 'Diagnose', icon: Stethoscope, status: 'fertig', description: 'Störungen Schritt für Schritt eingrenzen und am Gerät dokumentieren', component: lazy(() => import('./DiagnosisPage')) },
  { id: 'inventar', section: 'Betrieb', path: '/inventar', title: 'Inventar & Wartung', icon: ClipboardList, status: 'fertig', description: 'Objekte, Anlagen, Werkzeuge, Messgeräte, Wartungsfristen, QR-Codes', component: lazy(() => import('./InventoryPage')) },
  { id: 'lager', section: 'Betrieb', path: '/lager', title: 'Material & Lager', icon: Package, status: 'fertig', description: 'Artikel, Bestände, Mindestbestand, Bestellliste', component: lazy(() => import('./StockPage')) },
  { id: 'kalkulation', section: 'Betrieb', path: '/kalkulation', title: 'Kalkulation', icon: Calculator, status: 'fertig', description: 'Projektkosten, Angebotspreis netto/brutto, Stundensatz', component: lazy(() => import('./CostingPage')) },
  { id: 'assistent', section: 'Wissen', path: '/assistent', title: 'KI-Assistent', icon: Bot, status: 'fertig', description: 'Fragen in normaler Sprache; rechnet mit den Rechnern der App (eigener API-Schlüssel nötig)', component: lazy(() => import('./AssistantPage')) },
  { id: 'nachschlagen', section: 'Wissen', path: '/nachschlagen', title: 'Nachschlagen', icon: Globe, status: 'fertig', description: 'Websuche für Herstellerangaben, eigene Werte-Datenbank mit Quellen', component: lazy(() => import('./LookupPage')) },
  { id: 'geometrie', section: 'Wissen', path: '/geometrie', title: 'Geometrie', icon: Shapes, status: 'fertig', description: 'Flächen, Körper, Winkel, Gehrung, Schifter, Gewicht, Einheiten', component: lazy(() => import('./GeometryPage')) },
  {
    id: 'material', section: 'Wissen', path: '/material', title: 'Materialdatenbank', icon: Table2, status: 'fertig', description: 'Hölzer, Plattenwerkstoffe (inkl. Siebdruckplatte), Metalle, Kunststoffe',
    component: lazy(() => import('./MaterialPage')),
  },
  {
    id: 'normen', section: 'Wissen', path: '/normen', title: 'Normen & Tabellen', icon: BookOpen, status: 'fertig', description: 'Normenverzeichnis als Wegweiser, Werkstatt-Tabellen',
    component: lazy(() => import('./NormsPage')),
  },
  { id: 'raeume', section: 'Betrieb', path: '/raeume', title: 'Räume', icon: DoorOpen, status: 'fertig', description: 'Zimmer und Bereiche: Zustand, Aufgaben und Mängel, Material, Kosten, Fotos', component: lazy(() => import('./RoomsPage')) },
  { id: 'einkauf', section: 'Betrieb', path: '/einkauf', title: 'Einkaufszettel', icon: ShoppingCart, status: 'fertig', description: 'Einkaufslisten aus allen Modulen gesammelt, abhaken, drucken, teilen', component: lazy(() => import('./ShoppingPage')) },
  { id: 'projekte', section: 'Betrieb', path: '/projekte', title: 'Projektverwaltung', icon: FolderKanban, status: 'system', description: 'Projekte, gespeicherte Berechnungen, Export und Import', component: lazy(() => import('./ProjectsPage')) },
  { id: 'favoriten', section: 'System', path: '/favoriten', title: 'Favoriten', icon: Star, status: 'system', description: 'Häufig genutzte Rechner', component: lazy(() => import('./FavoritesPage')) },
  { id: 'einstellungen', section: 'System', path: '/einstellungen', title: 'Einstellungen', icon: Settings, status: 'system', description: 'Darstellung, Einheiten, Daten', component: lazy(() => import('./SettingsPage')) },
];

const SECTION_ORDER: ModuleSection[] = ['Start', 'Holz & Werkstatt', 'Bau & Technik', 'Betrieb', 'Wissen', 'System'];
MODULES.sort((a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section));
export const SECTIONS = SECTION_ORDER;

export const CALC_MODULES = MODULES.filter((m) => m.status !== 'system' || m.id === 'projekte');

/** Zuordnung gespeicherter Berechnungen (moduleId) zu Route und Anzeigename. */
export const SAVED_ROUTES: Record<string, { path: string; label: string }> = {
  'zuschnitt-platte': { path: '/zuschnitt', label: 'Plattenzuschnitt' },
  'zuschnitt-leiste': { path: '/zuschnitt?art=leiste', label: 'Leistenzuschnitt' },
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
  bau: { path: '/bau', label: 'Bau & Ausbau' },
  metall: { path: '/metall', label: 'Metall & Mechanik' },
  kalkulation: { path: '/kalkulation', label: 'Kalkulation' },
  leitung: { path: '/haustechnik?reiter=leitung', label: 'Leitungsdimensionierung' },
  verbindungen: { path: '/holzverbindungen', label: 'Holzverbindung' },
};

export const STATUS_LABEL: Record<ModuleStatus, string> = { fertig: 'Verfügbar', teilweise: 'Teilweise verfügbar', geplant: 'Geplant', system: '' };
