/**
 * Dübel- und Ankerkatalog: Wirkprinzipien, Eignung nach Untergrund, Montagehinweise.
 *
 * BEWUSST OHNE LASTWERTE: Tragfähigkeiten gelten nur für ein konkretes Produkt in einem konkreten
 * Untergrund nach dessen Zulassung (ETA / abZ) – sie lassen sich nicht allgemein angeben.
 *
 * Produktbeispiele: Herstellerbezeichnungen aus einer Web-Recherche (Stand 2026-11) zur Orientierung.
 * Einträge mit `verified: true` wurden in Hersteller- oder Händlerunterlagen gefunden, die übrigen stammen
 * aus Fachwissen. Sortimente ändern sich; maßgeblich sind Katalog, Montageanleitung und Zulassung des Herstellers.
 */
export type Substrate = 'beton' | 'vollstein' | 'lochstein' | 'porenbeton' | 'platte' | 'daemmung' | 'blech';
export const SUBSTRATES: { id: Substrate; label: string; hint: string }[] = [
  { id: 'beton', label: 'Beton', hint: 'Bohrmehl fein, grau; Hammerbohren. Gerissen/ungerissen ist für Schwerlastanker entscheidend.' },
  { id: 'vollstein', label: 'Vollstein (Vollziegel, Kalksandvollstein, Naturstein)', hint: 'Bohrmehl rot oder weiß, durchgehend gleichmäßiger Bohrwiderstand.' },
  { id: 'lochstein', label: 'Lochstein (Hochlochziegel, KS-Lochstein, Hohlblock)', hint: 'Bohrer fällt abwechselnd durch – ohne Schlag bohren, damit die Stege nicht ausbrechen.' },
  { id: 'porenbeton', label: 'Porenbeton (Gasbeton)', hint: 'Sehr weiches, helles Bohrmehl; ohne Schlag bohren.' },
  { id: 'platte', label: 'Plattenbaustoffe (Gipskarton, Gipsfaser, Spanplatte vor Hohlraum)', hint: 'Dünne Schale mit Hohlraum dahinter; Plattendicke und Hohlraumtiefe messen.' },
  { id: 'daemmung', label: 'Wärmedämm-Verbundsystem / Dämmung', hint: 'Befestigung in der Dämmung nur für sehr leichte Teile; sonst im tragenden Untergrund dahinter verankern.' },
  { id: 'blech', label: 'Blech und Hohlprofile (Metall)', hint: 'Einseitig zugängliche dünnwandige Bauteile.' },
];

export type LoadClass = 'leicht' | 'mittel' | 'schwer';
export const LOAD_LABEL: Record<LoadClass, string> = { leicht: 'leicht (Bilder, Leuchten, Kabelkanäle)', mittel: 'mittel (Regale, Hängeschränke, Heizkörper)', schwer: 'schwer / sicherheitsrelevant (Geländer, Markisen, Vordächer, Maschinen)' };

export interface AnchorProduct { brand: string; name: string; verified: boolean }
export interface AnchorType {
  id: string;
  name: string;
  principle: string;
  substrates: Substrate[];
  loads: LoadClass[];
  mounting: string[];
  notes: string[];
  products: AnchorProduct[];
}

const v = (brand: string, name: string): AnchorProduct => ({ brand, name, verified: true });
const k = (brand: string, name: string): AnchorProduct => ({ brand, name, verified: false });

export const ANCHOR_NOTE = 'Der Katalog nennt keine Lastwerte. Zulässige Lasten, Rand- und Achsabstände, Mindestbauteildicken und Setztiefen stehen in der Zulassung (ETA / abZ) und der Montageanleitung des jeweiligen Produkts – nur diese gelten. Sicherheitsrelevante Befestigungen müssen bemessen werden.';
export const ANCHOR_CHECKED = '2026-11';

export const ANCHOR_TYPES: AnchorType[] = [
  { id: 'spreiz', name: 'Kunststoff-Spreizdübel', principle: 'Die Schraube spreizt den Dübel im Bohrloch auf; Halt durch Reibung.', substrates: ['beton', 'vollstein'], loads: ['leicht', 'mittel'], mounting: ['Bohrdurchmesser = Dübeldurchmesser', 'Bohrloch reinigen', 'Dübel bündig einsetzen, Schraube eindrehen'], notes: ['In Lochsteinen spreizt er ins Leere – dort Universal- oder Langschaftdübel verwenden'], products: [v('fischer', 'SX Plus'), k('TOX', 'Trika'), k('Würth', 'Zebra Shark')] },
  { id: 'universal', name: 'Universal- / Allzweckdübel', principle: 'Spreizt in Vollbaustoffen und verknotet bzw. klappt in Hohlräumen und Platten.', substrates: ['beton', 'vollstein', 'lochstein', 'porenbeton', 'platte'], loads: ['leicht', 'mittel'], mounting: ['Bohrdurchmesser = Dübeldurchmesser', 'In Loch- und Plattenbaustoffen ohne Schlag bohren', 'Schraube muss lang genug sein, damit der Dübel verknoten kann'], notes: ['Die sinnvolle erste Wahl bei unbekanntem Untergrund'], products: [v('fischer', 'DuoPower'), v('fischer', 'UX'), v('Hilti', 'HUD'), v('TOX', 'TFS'), v('Würth', 'Shark Twist')] },
  { id: 'langschaft', name: 'Langschaft- / Rahmendübel', principle: 'Langer Dübel mit vormontierter Schraube; Durchsteckmontage durch das Anbauteil.', substrates: ['beton', 'vollstein', 'lochstein', 'porenbeton'], loads: ['mittel'], mounting: ['Durch das Anbauteil bohren (Durchsteckmontage)', 'Verankerungstiefe laut Hersteller einhalten', 'In Lochstein ohne Schlag bohren'], notes: ['Für Fenster- und Türrahmen, Unterkonstruktionen, Kanthölzer'], products: [v('Hilti', 'HRD'), k('fischer', 'SXRL / FUR'), k('TOX', 'Rahmendübel')] },
  { id: 'kipp', name: 'Hohlraumdübel aus Kunststoff / Kippdübel', principle: 'Ein Element klappt oder kippt hinter der Platte quer und verteilt die Last auf die Rückseite.', substrates: ['platte'], loads: ['leicht', 'mittel'], mounting: ['Bohrdurchmesser laut Packung', 'Hohlraumtiefe prüfen – der Dübel braucht Platz zum Klappen', 'Plattendicke muss zum Klemmbereich passen'], notes: ['Maßgeblich ist meist die Tragfähigkeit der Platte, nicht des Dübels'], products: [v('fischer', 'DuoTec'), k('TOX', 'Acrobat')] },
  { id: 'metallhohlraum', name: 'Metall-Hohlraumdübel', principle: 'Die Metallhülse wird mit Schraube oder Setzzange zusammengezogen und bildet hinter der Platte einen Spreizstern.', substrates: ['platte'], loads: ['mittel'], mounting: ['Klemmbereich muss zur Plattendicke passen', 'Am besten mit der Hohlraumdübelzange setzen', 'Schraube danach wieder herausdrehbar'], notes: ['Mehrfach lösbar, das Gewinde bleibt in der Wand'], products: [v('Upat', 'UH'), k('fischer', 'HM'), k('TOX', 'Hohlraumdübel Metall')] },
  { id: 'gipskarton', name: 'Gipskartondübel (selbstbohrend)', principle: 'Grobes Außengewinde schneidet sich direkt in die Gipskartonplatte.', substrates: ['platte'], loads: ['leicht'], mounting: ['Ohne Vorbohren mit dem Schrauber eindrehen', 'Nicht überdrehen – die Platte reißt aus'], notes: ['Nur für leichte Lasten und nur in Gipskarton'], products: [k('fischer', 'GK'), k('TOX', 'Spiral')] },
  { id: 'porenbeton', name: 'Porenbetondübel', principle: 'Breite Wendel- oder Spreizflügel verdichten und hintergreifen den weichen Baustoff.', substrates: ['porenbeton'], loads: ['leicht', 'mittel'], mounting: ['Ohne Schlag bohren, meist mit kleinerem Bohrdurchmesser laut Packung', 'Dübel einschlagen oder eindrehen je nach Typ'], notes: ['Normale Spreizdübel halten in Porenbeton schlecht'], products: [k('fischer', 'GB'), k('TOX', 'Porenbetondübel')] },
  { id: 'bolzen', name: 'Bolzenanker (Durchsteckanker)', principle: 'Beim Anziehen der Mutter zieht ein Konus in die Spreizhülse; kraftkontrolliert spreizend.', substrates: ['beton'], loads: ['mittel', 'schwer'], mounting: ['Bohrdurchmesser = Ankerdurchmesser, durch das Anbauteil bohren', 'Bohrloch ausblasen und ausbürsten', 'Mit Drehmomentschlüssel auf das Montagedrehmoment laut Zulassung anziehen'], notes: ['Zulassung nennt, ob für gerissenen Beton geeignet', 'Erzeugt Spreizdruck – Rand- und Achsabstände einhalten'], products: [v('fischer', 'FAZ II Plus'), v('Hilti', 'HST3'), v('TOX', 'S-Fix Pro'), k('Würth', 'W-FAZ')] },
  { id: 'betonschraube', name: 'Betonschraube (Schraubanker)', principle: 'Schneidet ein Gewinde in den Beton; Formschluss ohne Spreizdruck.', substrates: ['beton'], loads: ['mittel', 'schwer'], mounting: ['Bohrdurchmesser laut Hersteller (kleiner als das Schraubengewinde)', 'Bohrloch reinigen, Bohrtiefe einhalten', 'Mit Schlagschrauber oder Drehmoment laut Zulassung eindrehen'], notes: ['Wieder lösbar, geringe Rand- und Achsabstände möglich', 'Einzelne Typen sind auch für Mauerwerk zugelassen – Zulassung prüfen'], products: [v('fischer', 'ULTRACUT FBS II'), v('Hilti', 'HUS4'), k('Würth', 'W-BS')] },
  { id: 'einschlag', name: 'Einschlaganker', principle: 'Innengewindehülse, die mit einem Setzwerkzeug über einen Konus aufgespreizt wird.', substrates: ['beton'], loads: ['mittel'], mounting: ['Exakte Bohrtiefe (Bundbohrer oder Tiefenanschlag)', 'Mit dem passenden Setzwerkzeug bis zum Anschlag verspreizen'], notes: ['Bündig mit der Oberfläche – für Gewindestangen und Abhängungen an Decken'], products: [k('Hilti', 'HKD'), k('fischer', 'EA II')] },
  { id: 'injektion', name: 'Injektionsmörtel mit Gewindestange (Verbundanker)', principle: 'Kunstharzmörtel verklebt die Ankerstange mit dem Bohrloch; spreizdruckfrei.', substrates: ['beton', 'vollstein', 'lochstein', 'porenbeton'], loads: ['mittel', 'schwer'], mounting: ['Bohrloch gründlich reinigen (ausblasen – bürsten – ausblasen)', 'In Lochstein immer mit Siebhülse', 'Mörtelvorlauf verwerfen, vom Bohrlochgrund her blasenfrei verfüllen', 'Aushärtezeit je nach Temperatur abwarten, erst dann belasten'], notes: ['Geeignet für randnahe Befestigungen', 'Mörtel je nach Produkt für Beton oder Mauerwerk zugelassen'], products: [v('fischer', 'FIS V'), v('Hilti', 'HIT-HY 200 (Beton)'), v('Hilti', 'HIT-HY 270 (Mauerwerk)'), v('Hilti', 'HIT-HY 170'), v('TOX', 'Liquix'), k('Würth', 'WIT')] },
  { id: 'hinterschnitt', name: 'Hinterschnittanker', principle: 'Greift formschlüssig in eine Hinterschneidung am Bohrlochgrund.', substrates: ['beton'], loads: ['schwer'], mounting: ['Nur mit dem Systembohrer bzw. Setzwerkzeug des Herstellers'], notes: ['Für höchste und dynamische Lasten; Planung durch Fachplaner'], products: [k('Hilti', 'HDA'), k('fischer', 'FZA')] },
  { id: 'nagel', name: 'Nagel- / Schlagdübel', principle: 'Vormontierter Nagel bzw. Nagelschraube wird eingeschlagen und spreizt den Dübel.', substrates: ['beton', 'vollstein'], loads: ['leicht'], mounting: ['Durch das Anbauteil bohren, Dübel einstecken, einschlagen'], notes: ['Schnelle Serienmontage von Latten, Schellen, Profilen'], products: [v('Upat', 'Nagelanker'), k('fischer', 'N'), k('TOX', 'Attack')] },
  { id: 'daemmstoff', name: 'Dämmstoffdübel', principle: 'Grobe Kunststoffspirale wird direkt in den Dämmstoff gedreht.', substrates: ['daemmung'], loads: ['leicht'], mounting: ['Ohne Vorbohren in die Dämmplatte eindrehen', 'Putzschicht vorher durchstoßen'], notes: ['Nur für sehr leichte Teile (Hausnummer, Bewegungsmelder)', 'Schwerere Teile brauchen Abstandsmontagesysteme im tragenden Untergrund'], products: [k('fischer', 'FID'), k('TOX', 'Thermo')] },
  { id: 'blindniet', name: 'Blindniet', principle: 'Beim Ziehen des Dorns bildet die Niethülse auf der Rückseite einen Schließkopf; der Dorn reißt ab.', substrates: ['blech'], loads: ['leicht', 'mittel'], mounting: ['Bohrdurchmesser = Nietdurchmesser + ca. 0,1 mm', 'Klemmbereich muss zur Gesamtmaterialdicke passen', 'Werkstoffpaarung beachten (Kontaktkorrosion)'], notes: ['Nicht lösbar; einseitig setzbar'], products: [k('Gesipa', 'Blindniete'), k('Würth', 'Blindniete')] },
  { id: 'nietmutter', name: 'Blindnietmutter', principle: 'Gewindehülse wird mit einem Setzgerät gestaucht und klemmt sich im Blech fest.', substrates: ['blech'], loads: ['leicht', 'mittel'], mounting: ['Bohrdurchmesser laut Hersteller', 'Klemmbereich zur Blechdicke wählen', 'Mit passendem Gewindedorn setzen'], notes: ['Schafft ein belastbares Gewinde in dünnem Blech'], products: [k('Gesipa', 'Blindnietmuttern'), k('Würth', 'Blindnietmuttern')] },
];

/** Übliche Zuordnung Dübeldurchmesser → Schraubendurchmesser bei Kunststoffdübeln (Packungsangabe maßgeblich). */
export const PLUG_SCREW: { plug: number; screwMin: number; screwMax: number }[] = [
  { plug: 5, screwMin: 3, screwMax: 4 }, { plug: 6, screwMin: 4, screwMax: 5 }, { plug: 8, screwMin: 4.5, screwMax: 6 },
  { plug: 10, screwMin: 6, screwMax: 8 }, { plug: 12, screwMin: 8, screwMax: 10 }, { plug: 14, screwMin: 10, screwMax: 12 },
];
