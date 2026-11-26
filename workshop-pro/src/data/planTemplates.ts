/**
 * Vorlagen für typische, wiederkehrende Hausmeister-Aufgaben im Hotel.
 * Die Wiederholung ist ausdrücklich nur ein VORSCHLAG zum Einstieg – kein rechtlich oder normativ
 * vorgeschriebenes Intervall. Verbindlich sind die eigenen Vorgaben des Betriebs, Herstellerangaben
 * und die Festlegungen von Fachfirmen bzw. Betreiber. Prüffristen (z. B. Brandschutz, Trinkwasser)
 * werden hier bewusst nicht abgebildet.
 */
import type { RuleKind } from '../calc/recurrence';

export interface PlanTemplate {
  id: string;
  title: string;
  /** Kategorie für die Gruppierung der Kacheln */
  group: 'Rund ums Haus' | 'Technik' | 'Sicht- und Funktionskontrolle' | 'Innen';
  /** vorgeschlagene Wiederholung */
  kind: RuleKind;
  interval?: number;
  weekdays?: number[];
  day?: number;
  minutes: number;
  note: string;
  /** passende Arbeitsanleitung (ID aus data/guides) */
  guide?: string;
}

export const PLAN_TEMPLATES: PlanTemplate[] = [
  { id: 'muell', group: 'Rund ums Haus', title: 'Müll rausstellen', kind: 'weekly', minutes: 15, note: 'Tonnen an die Straße, danach zurückholen. Abfuhrtage stehen im Abfuhrkalender der Gemeinde.' },
  { id: 'aussen', group: 'Rund ums Haus', title: 'Außenbereich kontrollieren', kind: 'daily', minutes: 15, note: 'Wege, Eingang, Parkplatz, Müllplatz: Stolperstellen, Glas, Abfall, Beleuchtung.' },
  { id: 'matten', group: 'Rund ums Haus', title: 'Schmutzfangmatten am Eingang reinigen', kind: 'weekly', minutes: 10, note: 'Ausschütteln oder absaugen, bei Nässe zum Trocknen tauschen.' },
  { id: 'gruen', group: 'Rund ums Haus', title: 'Rasen mähen / Grünflächen pflegen', kind: 'weekly', minutes: 60, note: 'In der Saison. Im Winter pausieren.' },
  { id: 'dachrinne', group: 'Rund ums Haus', title: 'Dachrinnen und Fallrohre sichtbar prüfen', kind: 'everyNMonths', interval: 6, minutes: 20, note: 'Nur vom Boden aus ansehen: Laub, Überlauf, Undichtigkeiten. Arbeiten auf Leiter oder Dach nur mit Sicherung bzw. durch eine Fachfirma.' },
  { id: 'winter', group: 'Rund ums Haus', title: 'Wege räumen und streuen (Winter)', kind: 'daily', minutes: 30, note: 'Bei Schnee und Glätte. Zeiten und Umfang nach den örtlichen Regelungen. Außerhalb des Winters pausieren.' },
  { id: 'heizdruck', group: 'Technik', title: 'Heizungsdruck ablesen', kind: 'weekly', minutes: 5, note: 'Wert am Manometer notieren. Den richtigen Bereich gibt der Heizungsfachbetrieb bzw. das Anlagenschild an.', guide: 'heizkoerper-entlueften' },
  { id: 'wasserfilter', group: 'Technik', title: 'Hauswasserfilter rückspülen', kind: 'monthly', minutes: 10, note: 'Vorgehen und Abstand laut Bedienungsanleitung des Filterherstellers.' },
  { id: 'pool', group: 'Technik', title: 'Poolwasser prüfen', kind: 'daily', minutes: 15, note: 'Messwerte (z. B. pH, Desinfektion) notieren. Messverfahren und Sollwerte nach Betreiberkonzept bzw. Herstellerangaben.' },
  { id: 'zaehler', group: 'Technik', title: 'Zählerstände ablesen (Strom, Wasser, Gas)', kind: 'monthly', day: 1, minutes: 20, note: 'Am einfachsten mit der Ablese-Runde im Modul „Zählerstände“ – dort wird der Verbrauch gleich mitgerechnet und Auffälliges markiert.' },
  { id: 'technikraum', group: 'Technik', title: 'Technikräume Rundblick', kind: 'weekly', minutes: 15, note: 'Auffälligkeiten? Geräusche, Gerüche, Wasser am Boden, Störungsanzeigen. Nichts abgestellt vor Anlagen.' },
  { id: 'leuchtmittel', group: 'Sicht- und Funktionskontrolle', title: 'Leuchtmittel in Fluren prüfen', kind: 'weekly', minutes: 20, note: 'Ausgefallene Lampen notieren und tauschen lassen bzw. tauschen.' },
  { id: 'notlicht', group: 'Sicht- und Funktionskontrolle', title: 'Notbeleuchtung Sichtkontrolle', kind: 'monthly', minutes: 15, note: 'Nur ansehen: Leuchten vorhanden, sauber, Kontrollanzeigen in Ordnung. Vorgeschriebene Prüfungen und deren Fristen legt der Betreiber mit der Fachfirma fest – sie sind hier nicht abgebildet.' },
  { id: 'fluchtwege', group: 'Sicht- und Funktionskontrolle', title: 'Fluchtwege und Notausgänge frei?', kind: 'daily', minutes: 10, note: 'Sichtkontrolle: nichts abgestellt, Türen gehen auf, Schilder sichtbar. Ersetzt keine vorgeschriebene Prüfung.' },
  { id: 'tueren', group: 'Sicht- und Funktionskontrolle', title: 'Eingangstüren, Schließer und Schlösser prüfen', kind: 'monthly', minutes: 15, note: 'Schließt die Tür sauber? Klemmt etwas? Schlüssel und Karten funktionieren?' },
  { id: 'lueftung', group: 'Innen', title: 'Lüftungsgitter in Bädern reinigen', kind: 'everyNMonths', interval: 3, minutes: 30, note: 'Gitter abnehmen bzw. absaugen. Filter laut Herstellerangabe.' },
  { id: 'werkstatt', group: 'Innen', title: 'Werkstatt aufräumen, Werkzeug prüfen', kind: 'weekly', weekdays: [5], minutes: 30, note: 'Akkus laden, Verbrauchsmaterial nachfüllen, Einkaufsliste ergänzen.' },
];

export const TEMPLATE_GROUPS = [...new Set(PLAN_TEMPLATES.map((t) => t.group))];
