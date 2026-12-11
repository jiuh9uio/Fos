/**
 * Normenverzeichnis: Wegweiser zu einschlägigen Normen – keine Norminhalte.
 * Aufgeführt sind Bezeichnung und Thema in eigenen Worten. Ausgabestände sind bewusst NICHT angegeben,
 * weil sie hier nicht verifiziert werden können; die gültige Ausgabe ist beim Herausgeber zu prüfen.
 * Die Liste stammt aus Fachwissen und wurde nicht einzeln gegen die Normenkataloge abgeglichen.
 */
/** Verbindlichkeit einer Regel – bewusst unterschieden, weil „steht in einer Norm“ nicht „ist Gesetz“ heißt. */
export type NormKind = 'technische Regel' | 'gesetzliche Verpflichtung' | 'Vorschrift der Unfallversicherung' | 'Vorgabe des Netzbetreibers' | 'Herstelleranforderung' | 'Empfehlung';
export type NormStatus = 'nicht verifiziert' | 'verifiziert';
export interface NormEntry {
  id: string; area: string; title: string; note?: string;
  /** Art der Regel; ohne Angabe: technische Regel */ kind?: NormKind;
  /** wofür die Regel gilt – in eigenen Worten */ scope?: string;
  /** Ausgabestand; nur gesetzt, wenn er gegen die Quelle geprüft wurde */ edition?: string;
  /** Datum der letzten Überprüfung gegen die Quelle (JJJJ-MM) */ checked?: string;
  /** wo die gültige Fassung zu beziehen ist */ source?: string;
  /** ohne Angabe: nicht verifiziert */ status?: NormStatus;
}
export interface NormMeta { kind: NormKind; scope: string; edition: string; checked: string; source: string; status: NormStatus }
const publisher = (id: string) => (/VDE/.test(id) ? 'VDE Verlag' : /^(DIN|EN|DIN EN)/.test(id) ? 'DIN Media (ehemals Beuth)' : /^ISO/.test(id) ? 'ISO bzw. DIN Media' : /^VDI/.test(id) ? 'VDI / DIN Media' : 'Herausgeber');
/** Vollständige Angaben zu einem Eintrag. Fehlendes wird offen als „nicht hinterlegt“ ausgewiesen, nie geraten. */
export function normMeta(n: NormEntry): NormMeta {
  const status: NormStatus = n.status === 'verifiziert' && !!n.edition && !!n.checked ? 'verifiziert' : 'nicht verifiziert';
  return { kind: n.kind ?? 'technische Regel', scope: n.scope ?? n.title, edition: n.edition ?? 'nicht hinterlegt – beim Herausgeber prüfen', checked: n.checked ?? 'nicht gegen die Quelle geprüft', source: n.source ?? publisher(n.id), status };
}

export const NORMS_CHECKED = '2026-11 (Zusammenstellung aus Fachwissen, ohne Abgleich mit den Normenkatalogen)';
export const NORM_PUBLISHERS = 'Bezug und gültige Ausgabe: DIN Media (ehemals Beuth) für DIN, DIN EN und DIN ISO; VDE Verlag für VDE-Bestimmungen; ISO für internationale Normen.';

export const NORMS: NormEntry[] = [
  { id: 'ISO 68-1', area: 'Gewinde', title: 'Metrisches ISO-Gewinde – Grundprofil' },
  { id: 'ISO 261 / ISO 262', area: 'Gewinde', title: 'Metrisches ISO-Gewinde – Durchmesser-Steigungs-Übersicht und Auswahlreihe' },
  { id: 'DIN 13-1', area: 'Gewinde', title: 'Metrisches ISO-Gewinde – Nennmaße für Regelgewinde' },
  { id: 'ISO 965-1', area: 'Gewinde', title: 'Metrisches ISO-Gewinde – Toleranzen, Grundlagen' },
  { id: 'DIN 336', area: 'Gewinde', title: 'Durchmesser für Gewindekernlöcher' },
  { id: 'ISO 898-1', area: 'Verbindungselemente', title: 'Mechanische Eigenschaften von Schrauben aus Kohlenstoffstahl und legiertem Stahl – Festigkeitsklassen' },
  { id: 'ISO 3506-1', area: 'Verbindungselemente', title: 'Mechanische Eigenschaften von Schrauben aus nichtrostenden Stählen' },
  { id: 'ISO 4014 / ISO 4017', area: 'Verbindungselemente', title: 'Sechskantschrauben mit Schaft bzw. mit Gewinde bis Kopf', note: 'früher DIN 931 / DIN 933; teils andere Schlüsselweiten' },
  { id: 'ISO 4762', area: 'Verbindungselemente', title: 'Zylinderschrauben mit Innensechskant', note: 'früher DIN 912' },
  { id: 'ISO 10642', area: 'Verbindungselemente', title: 'Senkschrauben mit Innensechskant', note: 'früher DIN 7991' },
  { id: 'ISO 4032', area: 'Verbindungselemente', title: 'Sechskantmuttern', note: 'früher DIN 934' },
  { id: 'ISO 7089 / ISO 7090', area: 'Verbindungselemente', title: 'Flache Scheiben, normale Reihe', note: 'früher DIN 125' },
  { id: 'ISO 273', area: 'Verbindungselemente', title: 'Durchgangslöcher für Schrauben' },
  { id: 'DIN 975 / DIN 976', area: 'Verbindungselemente', title: 'Gewindestangen und Gewindebolzen' },
  { id: 'DIN 571', area: 'Verbindungselemente', title: 'Sechskant-Holzschrauben' },
  { id: 'VDI 2230', area: 'Verbindungselemente', title: 'Systematische Berechnung hochbeanspruchter Schraubenverbindungen', note: 'Richtlinie des VDI; Grundlage des Anzugsmoment-Rechners' },
  { id: 'ISO 286-1', area: 'Toleranzen und Passungen', title: 'ISO-Toleranzsystem für Längenmaße – Grundlagen, Abmaße und Passungen' },
  { id: 'ISO 2768-1', area: 'Toleranzen und Passungen', title: 'Allgemeintoleranzen für Längen- und Winkelmaße', note: 'für Neukonstruktionen teilweise durch ISO 22081 abgelöst – Stand prüfen' },
  { id: 'DIN 68100', area: 'Toleranzen und Passungen', title: 'Toleranzsystem für die Holzbe- und -verarbeitung' },
  { id: 'DIN 18202', area: 'Toleranzen und Passungen', title: 'Toleranzen im Hochbau – Bauwerke' },
  { id: 'EN 312', area: 'Holzwerkstoffe', title: 'Spanplatten – Anforderungen (Plattentypen P1 bis P7)' },
  { id: 'EN 622-5', area: 'Holzwerkstoffe', title: 'Faserplatten – Anforderungen an Platten nach dem Trockenverfahren (MDF)' },
  { id: 'EN 300', area: 'Holzwerkstoffe', title: 'OSB – Definitionen, Klassifizierung und Anforderungen' },
  { id: 'EN 636', area: 'Holzwerkstoffe', title: 'Sperrholz – Anforderungen' },
  { id: 'EN 13986', area: 'Holzwerkstoffe', title: 'Holzwerkstoffe zur Verwendung im Bauwesen – Eigenschaften, Konformität, Kennzeichnung' },
  { id: 'EN 14322', area: 'Holzwerkstoffe', title: 'Melaminbeschichtete Platten zur Verwendung im Innenbereich' },
  { id: 'EN 438', area: 'Holzwerkstoffe', title: 'Dekorative Hochdruck-Schichtpressstoffplatten (HPL)' },
  { id: 'EN 350', area: 'Holz', title: 'Dauerhaftigkeit von Holz und Holzprodukten – Prüfung und Klassifizierung' },
  { id: 'EN 335', area: 'Holz', title: 'Gebrauchsklassen für Holz und Holzprodukte' },
  { id: 'EN 338', area: 'Holz', title: 'Bauholz für tragende Zwecke – Festigkeitsklassen' },
  { id: 'DIN 4074-1', area: 'Holz', title: 'Sortierung von Holz nach der Tragfähigkeit – Nadelschnittholz' },
  { id: 'EN 13556', area: 'Holz', title: 'Nomenklatur der in Europa verwendeten Handelshölzer' },
  { id: 'EN 1995-1-1', area: 'Holz', title: 'Eurocode 5 – Bemessung und Konstruktion von Holzbauten', note: 'mit nationalem Anhang' },
  { id: 'DIN 68861', area: 'Oberflächen', title: 'Möbeloberflächen – Verhalten bei chemischer, Abrieb-, Kratz- und Hitzebeanspruchung (mehrere Teile)' },
  { id: 'ISO 21920-1', area: 'Oberflächen', title: 'Oberflächenbeschaffenheit: Profile – Angabe in der technischen Produktdokumentation', note: 'Nachfolger von ISO 1302' },
  { id: 'ISO 128', area: 'Technische Zeichnungen', title: 'Technische Produktdokumentation – Allgemeine Grundlagen der Darstellung (mehrere Teile)' },
  { id: 'ISO 5455', area: 'Technische Zeichnungen', title: 'Technische Zeichnungen – Maßstäbe' },
  { id: 'ISO 5457', area: 'Technische Zeichnungen', title: 'Formate und Gestaltung von Zeichnungsvordrucken' },
  { id: 'DIN 919-1', area: 'Technische Zeichnungen', title: 'Technische Zeichnungen für die Holzverarbeitung – Grundlagen' },
  { id: 'EN 10025', area: 'Werkstoffbezeichnungen', title: 'Warmgewalzte Erzeugnisse aus Baustählen (mehrere Teile)' },
  { id: 'EN 10027-1', area: 'Werkstoffbezeichnungen', title: 'Bezeichnungssysteme für Stähle – Kurznamen' },
  { id: 'EN 10088-1', area: 'Werkstoffbezeichnungen', title: 'Nichtrostende Stähle – Verzeichnis' },
  { id: 'EN 573', area: 'Werkstoffbezeichnungen', title: 'Aluminium und Aluminiumlegierungen – Zusammensetzung und Bezeichnung (mehrere Teile)' },
  { id: 'EN 847-1', area: 'Werkzeuge und Maschinen', title: 'Maschinen-Werkzeuge für die Holzbearbeitung – Sicherheitstechnische Anforderungen: Fräs- und Hobelwerkzeuge, Kreissägeblätter', note: 'regelt u. a. die Kennzeichnung der Höchstdrehzahl sowie MAN/MEC' },
  { id: 'DIN VDE 0100', area: 'Elektro', title: 'Errichten von Niederspannungsanlagen (Normenreihe)', note: 'u. a. Teil 410 Schutz gegen elektrischen Schlag, Teil 520 Kabel- und Leitungsanlagen, Teil 600 Prüfungen' },
  { id: 'DIN VDE 0298-4', area: 'Elektro', title: 'Strombelastbarkeit von Kabeln und Leitungen für feste Verlegung in und an Gebäuden' },
  { id: 'DIN VDE 0105-100', area: 'Elektro', title: 'Betrieb von elektrischen Anlagen', note: 'enthält die fünf Sicherheitsregeln' },
  { id: 'DIN VDE 0293-308', area: 'Elektro', title: 'Kennzeichnung der Adern von Kabeln und Leitungen durch Farben' },
  { id: 'DIN 18015', area: 'Elektro', title: 'Elektrische Anlagen in Wohngebäuden', note: 'Teil 1 Planungsgrundlagen, Teil 3 Leitungsführung und Installationszonen' },
  { id: 'DIN VDE 0100-410', area: 'Elektro', title: 'Schutz gegen elektrischen Schlag', scope: 'Schutzmaßnahmen in Niederspannungsanlagen: automatische Abschaltung, zusätzlicher Schutz durch RCD, Schutzkleinspannung' },
  { id: 'DIN VDE 0100-430', area: 'Elektro', title: 'Schutz bei Überstrom', scope: 'Schutz von Kabeln und Leitungen bei Überlast und Kurzschluss' },
  { id: 'DIN VDE 0100-420', area: 'Elektro', title: 'Schutz gegen thermische Auswirkungen', scope: 'Brandschutz in elektrischen Anlagen, unter anderem Fehlerlichtbogen-Schutzeinrichtungen (AFDD)' },
  { id: 'DIN VDE 0100-443 / -534', area: 'Elektro', title: 'Überspannungsschutz – Erfordernis und Auswahl der Schutzeinrichtungen', scope: 'Schutz bei Überspannungen durch Blitz und Schalthandlungen; Auswahl und Einbau von Überspannungs-Schutzeinrichtungen (SPD)' },
  { id: 'DIN VDE 0100-520', area: 'Elektro', title: 'Auswahl und Errichtung von Kabel- und Leitungsanlagen', scope: 'Verlegung, Verbindungen und Spannungsfall von Kabeln und Leitungen' },
  { id: 'DIN VDE 0100-540', area: 'Elektro', title: 'Erdungsanlagen und Schutzleiter', scope: 'Erder, Schutzleiter, Schutzpotentialausgleich' },
  { id: 'DIN VDE 0100-600', area: 'Elektro', title: 'Prüfungen – Erstprüfung', scope: 'Besichtigen, Erproben und Messen einer neuen, erweiterten oder geänderten Anlage vor der Inbetriebnahme' },
  { id: 'DIN VDE 0100-701', area: 'Elektro', title: 'Räume mit Badewanne oder Dusche', scope: 'Schutzbereiche und zusätzliche Anforderungen in Bädern' },
  { id: 'DIN EN 50678 (VDE 0701)', area: 'Elektro', title: 'Prüfung elektrischer Geräte nach der Reparatur', scope: 'Nachweis der Wirksamkeit der Schutzmaßnahmen an instand gesetzten Geräten' },
  { id: 'DIN EN 50699 (VDE 0702)', area: 'Elektro', title: 'Wiederholungsprüfung elektrischer Geräte', scope: 'regelmäßige Prüfung ortsveränderlicher und ortsfester Geräte im Betrieb' },
  { id: 'DIN EN 61439', area: 'Elektro', title: 'Niederspannungs-Schaltgerätekombinationen (Normenreihe)', scope: 'Anforderungen an Verteiler und Schaltschränke und an deren Nachweise' },
  { id: 'DIN EN 60529', area: 'Elektro', title: 'Schutzarten durch Gehäuse (IP-Code)', scope: 'Kennzeichnung des Schutzes gegen Berührung, Fremdkörper und Wasser' },
  { id: 'DIN EN 62262', area: 'Elektro', title: 'Schutzarten durch Gehäuse gegen äußere mechanische Beanspruchung (IK-Code)', scope: 'Kennzeichnung der Schlagfestigkeit von Gehäusen' },
  { id: 'DIN 46228-4', area: 'Elektro', title: 'Aderendhülsen mit Kunststoffhülse', scope: 'Maße und Kennfarben isolierter Aderendhülsen', note: 'Hersteller verwenden zum Teil abweichende Farbreihen – nie allein nach Farbe auswählen' },
  { id: 'VDE-AR-N 4100', area: 'Elektro', title: 'Technische Anschlussregeln Niederspannung', kind: 'Vorgabe des Netzbetreibers', scope: 'Anschluss von Kundenanlagen an das Niederspannungsnetz, Zählerplätze', note: 'dazu kommen die Technischen Anschlussbedingungen (TAB) des örtlichen Netzbetreibers', source: 'VDE Verlag; TAB beim örtlichen Netzbetreiber' },
  { id: 'NAV § 13', area: 'Elektro', title: 'Niederspannungsanschlussverordnung – elektrische Anlage hinter dem Hausanschluss', kind: 'gesetzliche Verpflichtung', scope: 'Arbeiten an der Anlage hinter dem Hausanschluss (außer Instandhaltung hinter dem Zähler) nur durch ein in das Installateurverzeichnis eingetragenes Unternehmen', source: 'gesetze-im-internet.de (Bundesrecht)' },
  { id: 'EnWG § 49', area: 'Elektro', title: 'Energiewirtschaftsgesetz – Anforderungen an Energieanlagen', kind: 'gesetzliche Verpflichtung', scope: 'Energieanlagen sind nach den allgemein anerkannten Regeln der Technik zu errichten und zu betreiben; bei Einhaltung der VDE-Regeln wird das vermutet', source: 'gesetze-im-internet.de (Bundesrecht)' },
  { id: 'DGUV Vorschrift 3', area: 'Elektro', title: 'Elektrische Anlagen und Betriebsmittel', kind: 'Vorschrift der Unfallversicherung', scope: 'gilt für Betriebe: Errichten, Ändern und Instandhalten nur durch Elektrofachkräfte oder unter deren Leitung; Prüfung vor Inbetriebnahme und in festgelegten Abständen', source: 'DGUV bzw. zuständige Berufsgenossenschaft' },
  { id: 'DIN 1988-300 / EN 806-3', area: 'Sanitär & Heizung', title: 'Trinkwasser-Installationen – Ermittlung der Rohrdurchmesser' },
  { id: 'DIN 1986-100 / EN 12056', area: 'Sanitär & Heizung', title: 'Entwässerungsanlagen für Gebäude und Grundstücke' },
];

/** Tabellen mit exakt definierten oder allgemein gebräuchlichen Werten */
export const PAPER_FORMATS: [string, number, number][] = [['A0', 841, 1189], ['A1', 594, 841], ['A2', 420, 594], ['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['A6', 105, 148]];

export const TOOTH_FORMS: [string, string, string][] = [
  ['WZ – Wechselzahn', 'Zähne abwechselnd links und rechts angeschrägt', 'Massivholz längs und quer, Sperrholz, rohe Platten'],
  ['FZ – Flachzahn', 'gerade Schneide', 'Längsschnitte in Massivholz, Nuten mit ebenem Grund'],
  ['TR/FZ – Trapez-Flachzahn', 'Trapezzahn schneidet vor, Flachzahn räumt nach', 'beschichtete Platten, Kunststoffe, Aluminium und andere NE-Metalle'],
  ['HZ/DZ – Hohlzahn-Dachzahn', 'hohlgeschliffener Zahn mit Dachzahn', 'beidseitig beschichtete Platten ohne Vorritzer'],
  ['Negativer Spanwinkel', 'Zahn steht nach hinten geneigt', 'Kapp- und Zugsägen, Aluminium – das Blatt zieht das Werkstück nicht an'],
];

export const GRIT_STEPS: [string, string][] = [
  ['P60 – P80', 'Grobschliff: Hobelschläge, Leimreste, alte Beschichtung entfernen'],
  ['P100 – P120', 'Zwischenschliff: Riefen des Grobschliffs beseitigen'],
  ['P150 – P180', 'Feinschliff vor Öl, Wachs, Beize oder Lack'],
  ['P220 – P240', 'Feinschliff für Lackaufbau und Hartholz; Lackzwischenschliff ab P240'],
  ['P320 – P400', 'Lackzwischenschliff, Polituraufbau'],
];
