import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { Axe, BookOpen, Globe, Boxes, Cog, Drill, LayoutGrid, Wrench, FolderKanban, Grid2x2, LayoutDashboard, Puzzle, Ruler, Settings, Shapes, Star, Table2, type LucideIcon } from 'lucide-react';

/**
 * Zentrale Modulregistrierung. Ein neues Modul benötigt nur einen Eintrag hier
 * (plus Seitenkomponente) – Navigation, Dashboard, Favoriten und Routing folgen automatisch.
 */
export type ModuleStatus = 'fertig' | 'teilweise' | 'geplant' | 'system';

export interface ModuleDef {
  id: string;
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
  { id: 'dashboard', path: '/', title: 'Dashboard', icon: LayoutDashboard, status: 'system', description: 'Übersicht', component: lazy(() => import('./DashboardPage')) },
  {
    id: 'zuschnitt', path: '/zuschnitt', title: 'Zuschnitt', icon: Grid2x2, status: 'fertig',
    description: 'Platten- und Leistenzuschnitt optimieren, Verschnitt und Reststücke',
    planned: ['Freies Nesting ohne Guillotine-Beschränkung', 'Direkter PDF-Export (derzeit über den Druckdialog „Als PDF speichern“)'],
    component: lazy(() => import('./cutting/CuttingPage')),
  },
  { id: 'bohren', path: '/bohren', title: 'Bohren', icon: Drill, status: 'fertig', description: 'Drehzahl, Vorschub, Zeit, Senktiefe, Volumen', component: lazy(() => import('./DrillingPage')) },
  {
    id: 'fraesen', path: '/fraesen', title: 'Fräsen', icon: Cog, status: 'fertig', description: 'Drehzahl mit Höchstdrehzahl-Grenze, Zahnvorschub, Zustellung, Fräsertypen',
    component: lazy(() => import('./MillingPage')),
  },
  {
    id: 'saegen', path: '/saegen', title: 'Sägen', icon: Axe, status: 'fertig', description: 'Schnittgeschwindigkeit, Zähne im Eingriff, Zahnformen, Fugenverlust, Gehrungslängen',
    component: lazy(() => import('./SawingPage')),
  },
  {
    id: 'verbindungen', path: '/holzverbindungen', title: 'Holzverbindungen', icon: Puzzle, status: 'teilweise', description: 'Zinkenrechner mit Zeichnung, Katalog mit 16 Verbindungen',
    planned: ['Zeichnungen und Maßrechner für die übrigen Verbindungen (Schlitz und Zapfen, Dübel, Überblattung …)'],
    component: lazy(() => import('./JointsPage')),
  },
  {
    id: 'gewinde', path: '/gewinde', title: 'Gewinde & Schrauben', icon: Ruler, status: 'fertig', description: 'ISO-Gewinde, Schrauben-Nachschlagewerk, Etikettendruck für Schraubenkästen',
    planned: ['Gewindetoleranzen'],
    component: lazy(() => import('./ThreadsPage')),
  },
  {
    id: 'moebelbau', path: '/moebelbau', title: 'Möbelbau', icon: Boxes, status: 'fertig', description: 'Korpus mit Zuschnittliste, Schubkästen, Lochreihen, Scharniere',
    planned: ['Korpusverbinder und Systemzargen (herstellerspezifische Bohrbilder)'],
    component: lazy(() => import('./CabinetPage')),
  },
  { id: 'boden', path: '/boden', title: 'Boden & Terrasse', icon: LayoutGrid, status: 'fertig', description: 'Fischgrät- und Dielenverlegeplan aus dem Raumaufmaß, Terrassenplanung', component: lazy(() => import('./FloorPage')) },
  { id: 'haustechnik', path: '/haustechnik', title: 'Haustechnik', icon: Wrench, status: 'fertig', description: 'SHK, Anzugsmomente, Elektro-Rechner, Leitungsdimensionierung, Ausbau', component: lazy(() => import('./TechnikPage')) },
  { id: 'nachschlagen', path: '/nachschlagen', title: 'Nachschlagen', icon: Globe, status: 'fertig', description: 'Websuche für Herstellerangaben, eigene Werte-Datenbank mit Quellen', component: lazy(() => import('./LookupPage')) },
  { id: 'geometrie', path: '/geometrie', title: 'Geometrie', icon: Shapes, status: 'fertig', description: 'Flächen, Körper, Winkel, Gehrung, Schifter, Gewicht, Einheiten', component: lazy(() => import('./GeometryPage')) },
  {
    id: 'material', path: '/material', title: 'Materialdatenbank', icon: Table2, status: 'fertig', description: 'Hölzer, Plattenwerkstoffe (inkl. Siebdruckplatte), Metalle, Kunststoffe',
    component: lazy(() => import('./MaterialPage')),
  },
  {
    id: 'normen', path: '/normen', title: 'Normen & Tabellen', icon: BookOpen, status: 'fertig', description: 'Normenverzeichnis als Wegweiser, Werkstatt-Tabellen',
    component: lazy(() => import('./NormsPage')),
  },
  { id: 'projekte', path: '/projekte', title: 'Projektverwaltung', icon: FolderKanban, status: 'system', description: 'Projekte, gespeicherte Berechnungen, Export und Import', component: lazy(() => import('./ProjectsPage')) },
  { id: 'favoriten', path: '/favoriten', title: 'Favoriten', icon: Star, status: 'system', description: 'Häufig genutzte Rechner', component: lazy(() => import('./FavoritesPage')) },
  { id: 'einstellungen', path: '/einstellungen', title: 'Einstellungen', icon: Settings, status: 'system', description: 'Darstellung, Einheiten, Daten', component: lazy(() => import('./SettingsPage')) },
];

export const CALC_MODULES = MODULES.filter((m) => m.status !== 'system');

/** Zuordnung gespeicherter Berechnungen (moduleId) zu Route und Anzeigename. */
export const SAVED_ROUTES: Record<string, { path: string; label: string }> = {
  'zuschnitt-platte': { path: '/zuschnitt', label: 'Plattenzuschnitt' },
  'zuschnitt-leiste': { path: '/zuschnitt?art=leiste', label: 'Leistenzuschnitt' },
  bohren: { path: '/bohren', label: 'Bohren' },
  gewinde: { path: '/gewinde', label: 'Gewinde' },
  schrauben: { path: '/gewinde?teil=schrauben', label: 'Holzschraube' },
  fraesen: { path: '/fraesen', label: 'Fräsen' },
  saegen: { path: '/saegen', label: 'Sägen' },
  geometrie: { path: '/geometrie', label: 'Geometrie' },
  moebelbau: { path: '/moebelbau', label: 'Korpus' },
  'moebelbau-detail': { path: '/moebelbau?teil=schubkasten', label: 'Möbelbau-Details' },
  boden: { path: '/boden', label: 'Boden & Terrasse' },
  haustechnik: { path: '/haustechnik', label: 'Haustechnik' },
  leitung: { path: '/haustechnik?reiter=leitung', label: 'Leitungsdimensionierung' },
  verbindungen: { path: '/holzverbindungen', label: 'Holzverbindung' },
};

export const STATUS_LABEL: Record<ModuleStatus, string> = { fertig: 'Verfügbar', teilweise: 'Teilweise verfügbar', geplant: 'Geplant', system: '' };
