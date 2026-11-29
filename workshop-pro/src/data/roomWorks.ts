/**
 * Was man in einem Raum renovieren oder machen kann – nach Gewerken geordnet. Jede Arbeit startet ein eigenes
 * Projekt in diesem Raum (eigene Rechner-Stände, eigene Aufgaben), vorbelegt mit Projektart, Unterart bzw.
 * Anleitung. Zusammengestellt aus den üblichen Renovierungsarbeiten in Wohnung, Hotel und Gastronomie.
 */
export interface RoomWorkItem {
  id: string;
  label: string;
  text: string;
  /** Projekt-Assistent: Projektart, Unterart, Arbeiten im Raum, Anleitung */
  art: string; sub?: string; werk?: string; anleitung?: string;
}
export interface RoomWorkGroup { id: string; title: string; items: RoomWorkItem[] }

export const ROOM_WORK_GROUPS: RoomWorkGroup[] = [
  { id: 'boden', title: 'Boden', items: [
    { id: 'boden-verlegen', label: 'Boden verlegen', text: 'Laminat, Vinyl, Parkett oder Fliesen – Verlegeplan und Material', art: 'raum', werk: 'boden' },
    { id: 'sockel', label: 'Sockelleisten / Sockelfliesen', text: 'Länge ohne Türen, Gehrungen an den Ecken', art: 'raum', werk: 'sockel' },
  ] },
  { id: 'waende', title: 'Wände', items: [
    { id: 'waende-streichen', label: 'Wände streichen', text: 'Wandfläche ohne Türen und Fenster, Farbe, Vorbereitung', art: 'streichen', sub: 'waende' },
    { id: 'tapezieren', label: 'Tapezieren', text: 'Wandlänge ohne Öffnungen, Bahnen und Rollen', art: 'raum', werk: 'tapete' },
    { id: 'spachteln', label: 'Löcher und Risse schließen', text: 'Spachteln, schleifen, grundieren', art: 'reparatur', sub: 'anleitung', anleitung: 'loch-spachteln' },
    { id: 'verkleiden', label: 'Wand verkleiden (Paneele)', text: 'Unterkonstruktion, Latten, Dübel, Paneele', art: 'verkleiden' },
    { id: 'vorsatz', label: 'Vorsatzschale (Trockenbau)', text: 'Vor eine Wand, z. B. für Leitungen oder Dämmung', art: 'trockenbau', sub: 'vorsatz' },
    { id: 'trennwand', label: 'Trennwand einziehen', text: 'Ständerwand aus Profilen, beidseitig beplankt', art: 'trockenbau', sub: 'staender' },
  ] },
  { id: 'decke', title: 'Decke', items: [
    { id: 'decke-streichen', label: 'Decke streichen', text: 'Deckenfläche, Farbe', art: 'streichen', sub: 'decke' },
    { id: 'komplett-streichen', label: 'Wände und Decke streichen', text: 'Der ganze Raum in einem Zug', art: 'streichen', sub: 'beides' },
    { id: 'decke-abhaengen', label: 'Decke abhängen', text: 'Abhänger, Profile, Platten', art: 'trockenbau', sub: 'decke' },
  ] },
  { id: 'tueren', title: 'Türen & Fenster', items: [
    { id: 'tuer-einstellen', label: 'Zimmertür einstellen', text: 'Schleift oder schließt nicht', art: 'reparatur', sub: 'anleitung', anleitung: 'zimmertuer-einstellen' },
    { id: 'tuerzarge', label: 'Türzarge einbauen', text: 'Neue Tür samt Zarge', art: 'reparatur', sub: 'anleitung', anleitung: 'tuerzarge' },
    { id: 'tuer-kuerzen', label: 'Türblatt kürzen', text: 'z. B. nach neuem Boden', art: 'reparatur', sub: 'anleitung', anleitung: 'tuerblatt-kuerzen' },
    { id: 'fensterdichtung', label: 'Fensterdichtung erneuern', text: 'Zieht es am Fenster?', art: 'reparatur', sub: 'anleitung', anleitung: 'fensterdichtung' },
    { id: 'rollladen', label: 'Rollladengurt wechseln', text: 'Gurt gerissen oder ausgefranst', art: 'reparatur', sub: 'anleitung', anleitung: 'rollladengurt' },
  ] },
  { id: 'bad', title: 'Bad & Sanitär', items: [
    { id: 'silikon', label: 'Silikonfugen erneuern', text: 'Dusche, Wanne, Waschtisch', art: 'reparatur', sub: 'anleitung', anleitung: 'silikonfuge' },
    { id: 'armatur', label: 'Waschtischarmatur tauschen', text: 'Tropft oder ist alt', art: 'reparatur', sub: 'anleitung', anleitung: 'waschtischarmatur' },
    { id: 'duscharmatur', label: 'Duscharmatur tauschen', text: 'Aufputz-Armatur', art: 'reparatur', sub: 'anleitung', anleitung: 'duscharmatur' },
    { id: 'wc', label: 'WC tauschen', text: 'Wandhängendes WC', art: 'reparatur', sub: 'anleitung', anleitung: 'wc-tauschen' },
    { id: 'spuelkasten', label: 'Spülkasten läuft nach', text: 'Füll- oder Ablaufventil', art: 'reparatur', sub: 'anleitung', anleitung: 'spuelkasten' },
  ] },
  { id: 'elektro', title: 'Elektro', items: [
    { id: 'steckdose', label: 'Steckdose tauschen', text: 'Unterputz-Steckdose', art: 'elektro', sub: 'steckdose' },
    { id: 'schalter', label: 'Lichtschalter tauschen', text: 'Aus-, Wechsel-, Serienschalter', art: 'elektro', sub: 'schalter' },
    { id: 'leuchte', label: 'Leuchte anschließen', text: 'Decken- oder Wandleuchte', art: 'elektro', sub: 'leuchte' },
    { id: 'leitung', label: 'Neue Leitung verlegen', text: 'Querschnitt und Absicherung', art: 'elektro', sub: 'leitung' },
  ] },
  { id: 'heizung', title: 'Heizung', items: [
    { id: 'entlueften', label: 'Heizkörper entlüften', text: 'Gluckert oder wird nicht warm', art: 'reparatur', sub: 'anleitung', anleitung: 'heizkoerper-entlueften' },
    { id: 'thermostat', label: 'Thermostatkopf tauschen', text: 'Regelt nicht mehr', art: 'reparatur', sub: 'anleitung', anleitung: 'thermostatkopf' },
    { id: 'heizkoerper', label: 'Heizkörper tauschen', text: 'Alter Heizkörper raus, neuer rein', art: 'reparatur', sub: 'anleitung', anleitung: 'heizkoerper-tauschen' },
  ] },
  { id: 'moebel', title: 'Möbel & Einbauten', items: [
    { id: 'schrank', label: 'Schrank / Einbauschrank', text: 'Korpus, Zuschnitt, Beschläge', art: 'moebel', sub: 'korpus' },
    { id: 'regal', label: 'Regal bauen', text: 'Offener Korpus mit Böden', art: 'moebel', sub: 'regal' },
  ] },
  { id: 'komplett', title: 'Ganzer Raum', items: [
    { id: 'renovieren', label: 'Komplett renovieren', text: 'Boden, Wände und Decke – alle Flächen aus dem Grundriss', art: 'raum', werk: 'boden,waende,decke' },
  ] },
];

/** Adresse zum Projekt-Assistenten mit Vorbelegung. */
export const workUrl = (roomId: string, w: RoomWorkItem) => {
  const q = new URLSearchParams({ neu: '1', raum: roomId, art: w.art });
  if (w.sub) q.set('sub', w.sub);
  if (w.werk) q.set('werk', w.werk);
  if (w.anleitung) q.set('anleitung', w.anleitung);
  return `/projekte?${q.toString()}`;
};
