/**
 * Dübel-Berater: Wandarten und passende fischer-Produkte.
 *
 * BEWUSST OHNE LASTWERTE. Die Zuordnung „Produkt ↔ Baustoff“ stammt aus fischer-Produktunterlagen und Händlerseiten
 * (Web-Recherche 2026-11; `verified: true`) bzw. aus Fachwissen (`verified: false`). Empfohlene Lasten hängen von
 * Dübelgröße, Schraube, Baustoff und Randabständen ab und stehen im Datenblatt bzw. in der Zulassung des Produkts –
 * der Berater lässt diesen Wert eintragen und vergleicht nur. Sortimente ändern sich; maßgeblich ist der Hersteller.
 */
import type { LoadClass } from './anchorData';

export type WallId = 'beton' | 'vollstein' | 'lochstein' | 'porenbeton' | 'gipskarton' | 'holz' | 'wdvs' | 'blech';
export interface WallDef { id: WallId; title: string; text: string; drill: string; glue: boolean }
export const WALLS: WallDef[] = [
  { id: 'beton', title: 'Beton', text: 'Sehr hart, feines graues Bohrmehl. Decken, Kellerwände, Fertigteile.', drill: 'Mit Schlag bzw. Bohrhammer bohren, Bohrloch ausblasen.', glue: true },
  { id: 'vollstein', title: 'Vollstein', text: 'Vollziegel, Kalksandstein, Naturstein: gleichmäßiger Widerstand, rotes oder weißes Bohrmehl.', drill: 'Mit Schlag bohren (weiche Ziegel ohne), Bohrloch ausblasen.', glue: true },
  { id: 'lochstein', title: 'Hohlstein / Lochziegel', text: 'Der Bohrer fällt immer wieder durch – innen sind Kammern.', drill: 'Ohne Schlag bohren, damit die dünnen Stege nicht ausbrechen.', glue: true },
  { id: 'porenbeton', title: 'Porenbeton (Gasbeton)', text: 'Sehr weich und leicht, helles Bohrmehl, lässt sich mit dem Fingernagel ritzen.', drill: 'Ohne Schlag bohren; Bohrdurchmesser laut Packung (oft kleiner).', glue: true },
  { id: 'gipskarton', title: 'Hohlraumwand (Gipskarton)', text: 'Klingt hohl, dünne Platte, dahinter Luft und Metallständer.', drill: 'Ohne Schlag bohren. Schweres an die Ständer oder eine Verstärkung hängen.', glue: false },
  { id: 'holz', title: 'Holz', text: 'Holzbalken, Holzständer, Massivholz- oder OSB-Wand.', drill: 'Kein Dübel nötig: Holzschraube direkt eindrehen, bei Hartholz vorbohren.', glue: false },
  { id: 'wdvs', title: 'Gedämmte Fassade', text: 'Putz auf weicher Dämmung, dahinter erst die tragende Wand.', drill: 'Die Dämmung trägt nicht. Schweres muss durch die Dämmung in die Wand dahinter.', glue: true },
  { id: 'blech', title: 'Blech / Metallprofil', text: 'Dünnes Blech, Vierkantrohr, Metallständer – nur von einer Seite erreichbar.', drill: 'Mit HSS-Bohrer ohne Schlag bohren, entgraten.', glue: false },
];

export interface FischerProduct {
  id: string;
  name: string;
  /** Art in einem Satz, Alltagssprache */
  kind: string;
  how: string;
  walls: WallId[];
  classes: LoadClass[];
  /** nach Fachwissen grundsätzlich für Zuglast an der Decke gebräuchlich – Freigabe steht im Datenblatt */
  ceiling?: boolean;
  /** wird eingeklebt (Injektionsmörtel) */
  glue?: boolean;
  /** Darstellung in der Skizze */
  look: 'plug' | 'long' | 'toggle' | 'metal' | 'screwin' | 'bolt' | 'concrete-screw' | 'glue' | 'spiral' | 'none';
  verified: boolean;
}

export const FISCHER: FischerProduct[] = [
  { id: 'duopower', name: 'fischer DuoPower', kind: 'Universaldübel', how: 'Spreizt in festem Stein, klappt oder verknotet sich in Hohlräumen und Platten. Der Alleskönner für den Alltag.', walls: ['beton', 'vollstein', 'lochstein', 'porenbeton', 'gipskarton'], classes: ['leicht', 'mittel'], look: 'plug', verified: true },
  { id: 'duopower-lang', name: 'fischer DuoPower Langversion', kind: 'Universaldübel, lang', how: 'Wie der DuoPower, aber länger: greift in Lochstein über mehrere Stege, sitzt tiefer in Porenbeton und überbrückt Putz.', walls: ['lochstein', 'porenbeton', 'vollstein'], classes: ['leicht', 'mittel'], look: 'long', verified: true },
  { id: 'sx-plus', name: 'fischer SX Plus', kind: 'Spreizdübel', how: 'Klassischer Spreizdübel für festen Untergrund: spreizt in vier Richtungen.', walls: ['beton', 'vollstein'], classes: ['leicht', 'mittel'], look: 'plug', verified: true },
  { id: 'ux', name: 'fischer UX', kind: 'Universaldübel', how: 'Spreizt in Vollbaustoff und verknotet sich in Hohlräumen.', walls: ['beton', 'vollstein', 'lochstein', 'gipskarton'], classes: ['leicht', 'mittel'], look: 'plug', verified: true },
  { id: 'duoblade', name: 'fischer DuoBlade', kind: 'Gipskartondübel, selbstbohrend', how: 'Wird ohne Vorbohren direkt in die Gipskartonplatte gedreht. Nur für Leichtes.', walls: ['gipskarton'], classes: ['leicht'], look: 'screwin', verified: true },
  { id: 'duotec', ceiling: true, name: 'fischer DuoTec', kind: 'Kippdübel', how: 'Ein Kippelement legt sich hinter der Platte quer und verteilt die Last auf eine größere Fläche.', walls: ['gipskarton'], classes: ['leicht', 'mittel'], look: 'toggle', verified: true },
  { id: 'duohm', ceiling: true, name: 'fischer DuoHM', kind: 'Metall-Hohlraumdübel', how: 'Metallhülse spreizt hinter der Platte zu einem Stern auf. Die Schraube lässt sich wieder herausdrehen.', walls: ['gipskarton'], classes: ['mittel'], look: 'metal', verified: true },
  { id: 'gb', name: 'fischer Porenbetondübel GB', kind: 'Porenbetondübel', how: 'Wird eingeschlagen; Rippen verdichten den weichen Stein und greifen dahinter.', walls: ['porenbeton'], classes: ['leicht', 'mittel'], look: 'spiral', verified: false },
  { id: 'sxrl', name: 'fischer Langschaftdübel SXRL', kind: 'Rahmendübel mit Schraube', how: 'Langer Dübel mit passender Schraube: wird durch das Bauteil hindurch gesetzt (Latten, Unterkonstruktionen, Rahmen).', walls: ['beton', 'vollstein', 'lochstein', 'porenbeton'], classes: ['mittel'], look: 'long', verified: false },
  { id: 'fbs', ceiling: true, name: 'fischer Betonschraube UltraCut FBS II', kind: 'Betonschraube', how: 'Schneidet ihr Gewinde direkt in den Beton – ohne Dübel, sofort belastbar, wieder lösbar.', walls: ['beton'], classes: ['leicht', 'mittel', 'schwer'], look: 'concrete-screw', verified: true },
  { id: 'faz', ceiling: true, name: 'fischer Bolzenanker FAZ II Plus', kind: 'Bolzenanker aus Stahl', how: 'Stahlanker, der sich beim Anziehen der Mutter im Beton verkeilt. Für Schweres in Beton.', walls: ['beton'], classes: ['mittel', 'schwer'], look: 'bolt', verified: true },
  { id: 'fis', ceiling: true, name: 'fischer Injektionsmörtel FIS V Plus mit Ankerstange', kind: 'Einkleben (2-Komponenten-Mörtel)', how: 'Zwei-Komponenten-Mörtel aus der Kartusche verklebt eine Gewindestange im Bohrloch – ohne Spreizdruck, auch nah am Rand.', walls: ['beton', 'vollstein', 'porenbeton'], classes: ['mittel', 'schwer'], glue: true, look: 'glue', verified: true },
  { id: 'fis-sieb', ceiling: true, name: 'fischer FIS V Plus mit Siebhülse FIS H K', kind: 'Einkleben in Hohlstein', how: 'In Lochstein kommt zuerst eine Siebhülse ins Loch: Der Mörtel quillt durch das Gitter in die Kammern und verzahnt sich dort.', walls: ['lochstein'], classes: ['mittel', 'schwer'], glue: true, look: 'glue', verified: true },
  { id: 'fid', name: 'fischer Dämmstoffdübel FID', kind: 'Dämmstoffdübel', how: 'Grobe Spirale wird direkt in die Dämmplatte gedreht. Nur für sehr Leichtes (Hausnummer, Bewegungsmelder).', walls: ['wdvs'], classes: ['leicht'], look: 'spiral', verified: false },
  { id: 'thermax', name: 'fischer Thermax (Abstandsmontage)', kind: 'Abstandsmontage durch die Dämmung', how: 'Wird durch die Dämmung hindurch in der tragenden Wand eingeklebt; ein Kunststoffkonus unterbricht die Wärmebrücke.', walls: ['wdvs'], classes: ['mittel', 'schwer'], glue: true, look: 'glue', verified: false },
  { id: 'n', name: 'fischer Nageldübel N', kind: 'Nageldübel (Schlagdübel)', how: 'Dübel mit vormontierter Nagelschraube: durch die Latte bohren, einstecken, einschlagen. Schnell für Latten, Leisten und Schellen.', walls: ['beton', 'vollstein'], classes: ['leicht'], look: 'long', verified: true },
  { id: 'fur', name: 'fischer Universal-Rahmendübel FUR', kind: 'Rahmendübel mit Schraube', how: 'Langer Dübel für die Durchsteckmontage von Rahmen, Kanthölzern und Unterkonstruktionen.', walls: ['beton', 'vollstein', 'lochstein', 'porenbeton'], classes: ['mittel'], look: 'long', verified: true },
  { id: 'duoxpand', name: 'fischer DuoXpand', kind: 'Langschaftdübel mit Schraube', how: 'Langer Zwei-Komponenten-Dübel: durch das Bauteil hindurch setzen, spreizt im Stein dahinter.', walls: ['beton', 'vollstein', 'lochstein', 'porenbeton'], classes: ['mittel'], look: 'long', verified: true },
  { id: 'gk', name: 'fischer Gipskartondübel GK / GKM', kind: 'Gipskartondübel, selbstschneidend', how: 'Grobes Gewinde aus Nylon (GK) oder Metall (GKM) wird direkt in die Platte gedreht. Nur für Leichtes.', walls: ['gipskarton'], classes: ['leicht'], look: 'screwin', verified: true },
  { id: 'pd', name: 'fischer Plattendübel PD', kind: 'Plattendübel', how: 'Kurzer Dübel für dünne Platten vor einem Hohlraum.', walls: ['gipskarton'], classes: ['leicht'], look: 'plug', verified: false },
  { id: 'kd', ceiling: true, name: 'fischer Kippdübel KD / KDH', kind: 'Kipp- und Federklappdübel aus Metall', how: 'Ein Metallbalken oder Federflügel klappt hinter der Platte auf. KDH hat einen Haken – typisch für Lampen an Hohldecken.', walls: ['gipskarton'], classes: ['leicht', 'mittel'], look: 'toggle', verified: true },
  { id: 'hm', ceiling: true, name: 'fischer Hohlraum-Metalldübel HM', kind: 'Metall-Hohlraumdübel', how: 'Metallhülse wird mit der Schraube oder einer Zange zusammengezogen und krallt sich hinter der Platte fest.', walls: ['gipskarton'], classes: ['mittel'], look: 'metal', verified: true },
  { id: 'fpx', ceiling: true, name: 'fischer Porenbetonanker FPX-I', kind: 'Porenbetonanker aus Stahl', how: 'Stahlanker mit Innengewinde, der sich im Porenbeton aufspreizt – für Schwereres in Gasbeton.', walls: ['porenbeton'], classes: ['mittel', 'schwer'], look: 'bolt', verified: true },
  { id: 'fna', ceiling: true, name: 'fischer Nagelanker FNA II', kind: 'Nagelanker aus Stahl', how: 'Wird in das Bohrloch eingeschlagen und verkeilt sich. Typisch für Abhängungen an Betondecken.', walls: ['beton'], classes: ['leicht', 'mittel'], look: 'bolt', verified: true },
  { id: 'ea', ceiling: true, name: 'fischer Einschlaganker EA II', kind: 'Einschlaganker mit Innengewinde', how: 'Hülse sitzt bündig im Beton und wird mit einem Setzwerkzeug gespreizt. Danach lässt sich eine Schraube oder Gewindestange ein- und wieder ausdrehen.', walls: ['beton'], classes: ['mittel'], look: 'bolt', verified: true },
  { id: 'fh', ceiling: true, name: 'fischer Hochleistungsanker FH II', kind: 'Schwerlastanker', how: 'Stahlanker mit Spreizhülse für hohe Lasten in Beton.', walls: ['beton'], classes: ['schwer'], look: 'bolt', verified: true },
  { id: 'fza', ceiling: true, name: 'fischer Zykon-Hinterschnittanker FZA', kind: 'Hinterschnittanker', how: 'Greift formschlüssig in eine Hinterschneidung am Bohrlochgrund. Für höchste Lasten – nur mit dem Systemwerkzeug und nach Planung.', walls: ['beton'], classes: ['schwer'], look: 'bolt', verified: true },
  { id: 'fis-em', ceiling: true, name: 'fischer Injektionsmörtel FIS EM Plus', kind: 'Einkleben (Epoxidharzmörtel)', how: 'Epoxidharzmörtel für sehr hohe Lasten in Beton; längere Aushärtezeit als der Universalmörtel.', walls: ['beton'], classes: ['schwer'], glue: true, look: 'glue', verified: false },
  { id: 'blindniet', name: 'Blindniet (herstellerneutral)', kind: 'Niet für Blech', how: 'Wird mit der Nietzange gezogen und bildet auf der Rückseite einen Schließkopf. Nicht wieder lösbar.', walls: ['blech'], classes: ['leicht', 'mittel'], look: 'bolt', verified: false },
  { id: 'nietmutter', name: 'Blindnietmutter (herstellerneutral)', kind: 'Gewinde im Blech', how: 'Gewindehülse wird mit dem Setzgerät gestaucht und klemmt im Blech. Danach lässt sich eine Schraube ein- und ausdrehen.', walls: ['blech'], classes: ['leicht', 'mittel'], ceiling: true, look: 'metal', verified: false },
  { id: 'bohrschraube', name: 'Bohrschraube / Blechschraube', kind: 'Schraube direkt ins Blech', how: 'Bohrt und schneidet ihr Gewinde selbst. Für Leichtes an dünnem Blech und Metallständern.', walls: ['blech'], classes: ['leicht'], look: 'none', verified: false },
  { id: 'holzschraube', ceiling: true, name: 'Holzschraube direkt (z. B. fischer PowerFast II)', kind: 'Kein Dübel', how: 'In Holz hält die Schraube selbst. Länge so wählen, dass etwa zwei Drittel im tragenden Holz sitzen.', walls: ['holz'], classes: ['leicht', 'mittel', 'schwer'], look: 'none', verified: false },
];

export const GLUE_STEPS = [
  'Bohren mit Durchmesser und Tiefe laut Kartusche bzw. Datenblatt.',
  'Bohrloch gründlich reinigen: ausblasen – ausbürsten – ausblasen. Staub ist der häufigste Grund für Versagen.',
  'In Hohlstein zuerst die Siebhülse einstecken.',
  'Die ersten Hübe aus der Kartusche verwerfen, bis der Mörtel gleichmäßig gefärbt ist.',
  'Loch vom Grund her füllen, Ankerstange leicht drehend eindrücken – Mörtel muss am Rand austreten.',
  'Aushärtezeit laut Kartusche abwarten (hängt von der Temperatur ab). Erst danach das Bauteil montieren und belasten.',
];

/**
 * Gängige Größen von Kunststoff-Universaldübeln (Durchmesser × Länge in mm). 5×25 bis 10×50 als DuoPower-Größen in
 * Händlerlisten gefunden (11/2026), 12×60 und 14×70 aus Fachwissen. Maßgeblich ist die Packung.
 */
export const PLUG_SIZES: { d: number; l: number }[] = [{ d: 5, l: 25 }, { d: 6, l: 30 }, { d: 8, l: 40 }, { d: 10, l: 50 }, { d: 12, l: 60 }, { d: 14, l: 70 }];
