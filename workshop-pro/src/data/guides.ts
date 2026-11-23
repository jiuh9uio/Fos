/**
 * Arbeitsanleitungen für typische Renovierungs- und Tauscharbeiten.
 *
 * Bewusst ohne Zahlenwerte für Anzugsmomente, Drücke oder Querschnitte: Diese stehen in der Anleitung des jeweiligen
 * Produkts bzw. in den Rechnern der App. Wo ein Wert gebraucht wird, verweist der Schritt mit `lookup` auf die
 * Herstellersuche und mit `link` auf den passenden Rechner. Die Abläufe beschreiben die übliche handwerkliche
 * Reihenfolge; maßgeblich bleibt die Montageanleitung des Herstellers.
 */
export type GuideTrade = 'Sanitär' | 'Heizung' | 'Elektro' | 'Wand & Farbe' | 'Boden' | 'Türen & Fenster';
export const GUIDE_TRADES: GuideTrade[] = ['Sanitär', 'Heizung', 'Elektro', 'Wand & Farbe', 'Boden', 'Türen & Fenster'];

export interface GuideStep {
  title: string;
  text: string;
  /** Sicherheits- oder Schadenshinweis */
  warn?: string;
  /** Suchanfrage für einen Herstellerwert (Produktname ergänzt der Nutzer) */
  lookup?: string;
  /** passender Rechner oder Nachschlagebereich in der App */
  link?: { label: string; path: string };
}

export interface Guide {
  id: string;
  trade: GuideTrade;
  title: string;
  summary: string;
  /** Wer die Arbeit ausführen darf bzw. Voraussetzung */
  qualification?: string;
  tools: string[];
  materials: string[];
  steps: GuideStep[];
}

const FACHKRAFT = 'Nur für Elektrofachkräfte. Arbeiten an elektrischen Anlagen dürfen Laien nicht ausführen.';
const FREISCHALTEN: GuideStep = {
  title: 'Freischalten nach den fünf Sicherheitsregeln',
  text: 'Freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit allpolig feststellen, erden und kurzschließen (soweit erforderlich), benachbarte unter Spannung stehende Teile abdecken oder abschranken.',
  warn: 'Spannungsfreiheit mit einem zweipoligen Spannungsprüfer feststellen und den Prüfer vorher und nachher an einer bekannten Spannungsquelle prüfen.',
};
const PRUEFEN: GuideStep = {
  title: 'Prüfen und in Betrieb nehmen',
  text: 'Vor dem Zuschalten Schutzleiterverbindung, Isolationswiderstand und – nach dem Zuschalten – Schleifenimpedanz bzw. RCD-Auslösung messen und Funktion prüfen. Werte dokumentieren.',
  link: { label: 'Elektroprüfung dokumentieren', path: '/pruefung' },
};

export const GUIDES: Guide[] = [
  {
    id: 'waschtischarmatur', trade: 'Sanitär', title: 'Waschtischarmatur tauschen',
    summary: 'Einhebelmischer am Waschtisch gegen eine neue Armatur wechseln.',
    tools: ['Armaturenschlüssel (Standhahnmutternschlüssel) oder passender Steckschlüssel', 'Maulschlüssel / Rollgabelschlüssel', 'Wasserpumpenzange', 'Eimer und Lappen', 'Taschenlampe'],
    materials: ['Neue Armatur mit Befestigungssatz und Dichtungen', 'Flexible Anschlussschläuche (meist beiliegend)', 'Ggf. neue Eckventile, wenn die alten nicht dicht schließen', 'Ggf. neue Ablaufgarnitur'],
    steps: [
      { title: 'Wasser absperren', text: 'Beide Eckventile unter dem Waschtisch schließen. Armatur öffnen und prüfen, dass kein Wasser mehr nachläuft.', warn: 'Schließen die Eckventile nicht dicht, die Wohnungs- oder Hauptabsperrung schließen und die Eckventile mit tauschen.' },
      { title: 'Anschlussschläuche lösen', text: 'Eimer unterstellen. Überwurfmuttern der Anschlussschläuche an den Eckventilen lösen, Restwasser ablaufen lassen.' },
      { title: 'Alte Armatur ausbauen', text: 'Zugstange der Ablaufgarnitur aushängen. Befestigungsmutter unter dem Waschtisch mit dem Armaturenschlüssel lösen, Armatur nach oben herausziehen.' },
      { title: 'Auflagefläche reinigen', text: 'Kalk und alte Dichtungsreste am Hahnloch entfernen, Fläche trocknen.' },
      { title: 'Neue Armatur vorbereiten', text: 'Anschlussschläuche und Gewindestift von Hand in die Armatur drehen, Sockeldichtung auflegen.', warn: 'Schläuche nicht verdrehen oder knicken und nur handfest plus das in der Anleitung genannte Stück anziehen.' },
      { title: 'Armatur einsetzen und befestigen', text: 'Armatur durch das Hahnloch führen, ausrichten, von unten Dichtung, Scheibe und Mutter aufsetzen und festziehen.', lookup: 'Montageanleitung Anzugsmoment Befestigung Waschtischarmatur' },
      { title: 'Anschließen', text: 'Schläuche an die Eckventile anschließen: warm links, kalt rechts. Zugstange der Ablaufgarnitur einhängen und einstellen.' },
      { title: 'Spülen und Dichtheit prüfen', text: 'Strahlregler abschrauben, Eckventile öffnen, Leitung kurz spülen, Strahlregler wieder aufsetzen. Alle Verbindungen mit trockenem Tuch auf Tropfen prüfen – nach einigen Stunden noch einmal.' },
    ],
  },
  {
    id: 'siphon', trade: 'Sanitär', title: 'Siphon (Geruchsverschluss) tauschen',
    summary: 'Röhren- oder Flaschensiphon unter Waschtisch oder Spüle erneuern.',
    tools: ['Wasserpumpenzange', 'Eimer und Lappen', 'Feinsäge oder Rohrschneider zum Kürzen', 'Entgrater oder Messer'],
    materials: ['Neuer Siphon im passenden Durchmesser', 'Dichtungen (liegen meist bei)', 'Ggf. Wandrosette und Gleitmittel für Dichtungen'],
    steps: [
      { title: 'Durchmesser feststellen', text: 'Durchmesser am Ablaufventil und am Wandanschluss messen und den Siphon passend kaufen.' },
      { title: 'Alten Siphon abbauen', text: 'Eimer unterstellen, Überwurfmuttern am Ablaufventil und am Wandrohr lösen, Siphon abnehmen und entleeren.' },
      { title: 'Anschlüsse reinigen', text: 'Ablaufventil und Wandanschluss von Ablagerungen befreien, Wanddichtung prüfen und bei Bedarf ersetzen.' },
      { title: 'Neuen Siphon anpassen', text: 'Tauchrohr und Wandrohr anhalten, bei Bedarf rechtwinklig kürzen und entgraten.', warn: 'Rohre müssen weit genug in die Dichtungen eintauchen; zu kurz gekürzte Rohre werden undicht.' },
      { title: 'Montieren', text: 'Dichtungen in der richtigen Lage einsetzen (konische Seite zum Rohr), Teile zusammenstecken, Überwurfmuttern von Hand festziehen.' },
      { title: 'Dichtheit prüfen', text: 'Becken füllen und ablaufen lassen, alle Verschraubungen abtasten. Tropft es, Sitz der Dichtung prüfen statt nur fester anzuziehen.' },
    ],
  },
  {
    id: 'eckventil', trade: 'Sanitär', title: 'Eckventil tauschen',
    summary: 'Undichtes oder festsitzendes Eckventil an der Wand erneuern.',
    tools: ['Maulschlüssel / Rollgabelschlüssel', 'Wasserpumpenzange', 'Eimer und Lappen', 'Drahtbürste'],
    materials: ['Neues Eckventil in passender Gewindegröße', 'Gewindedichtmittel für Trinkwasser (Hanf mit Dichtpaste oder Dichtfaden)', 'Ggf. Schubrosette'],
    steps: [
      { title: 'Wasser absperren und entleeren', text: 'Wohnungs- oder Hauptabsperrung schließen, eine tiefer gelegene Zapfstelle öffnen und die Leitung drucklos machen.', warn: 'Ohne druckloses Netz tritt beim Herausdrehen Wasser unter Druck aus.' },
      { title: 'Anschlussschlauch lösen', text: 'Schlauch der Armatur am Eckventil abschrauben, Eimer unterstellen.' },
      { title: 'Altes Eckventil herausdrehen', text: 'Ventil gegen den Uhrzeigersinn aus der Wandscheibe drehen. Dabei nicht an der Wandscheibe hebeln.' },
      { title: 'Gewinde reinigen', text: 'Altes Dichtmittel vollständig aus dem Innengewinde der Wandscheibe entfernen.' },
      { title: 'Neues Ventil eindichten', text: 'Dichtmittel in Einschraubrichtung auf das Außengewinde aufbringen, Ventil einschrauben und so ausrichten, dass der Abgang nach oben zeigt.', warn: 'Nicht zurückdrehen, um auszurichten – sonst wird die Verbindung undicht. Dann neu eindichten.' },
      { title: 'Anschließen und prüfen', text: 'Schlauch anschließen, Absperrung langsam öffnen, Eckventil öffnen und alle Verbindungen auf Dichtheit prüfen.' },
    ],
  },
  {
    id: 'spuelkasten', trade: 'Sanitär', title: 'WC-Spülkasten läuft nach',
    summary: 'Füllventil oder Heberglocke im Spülkasten reinigen oder ersetzen.',
    tools: ['Schraubendreher', 'Wasserpumpenzange', 'Lappen, Bürste', 'Essig- oder Zitronensäurereiniger'],
    materials: ['Ersatzdichtung für die Heberglocke', 'Ggf. neues Füllventil oder neue Heberglocke passend zum Spülkastenmodell'],
    steps: [
      { title: 'Modell feststellen', text: 'Hersteller und Typ des Spülkastens notieren (Aufdruck innen oder auf der Betätigungsplatte), damit Ersatzteile passen.', lookup: 'Ersatzteile Spülkasten Füllventil Heberglocke' },
      { title: 'Wasser absperren', text: 'Eckventil des Spülkastens schließen und spülen, damit der Kasten leer ist.' },
      { title: 'Öffnen', text: 'Aufputz: Deckel abnehmen. Unterputz: Betätigungsplatte nach oben schieben und abnehmen, Schutzplatte und Hebelmechanik aushängen.' },
      { title: 'Ursache eingrenzen', text: 'Läuft Wasser in die Schüssel, ist meist die Dichtung der Heberglocke verkalkt. Läuft der Kasten über den Überlauf, schließt das Füllventil nicht.', link: { label: 'Diagnosehilfe öffnen', path: '/diagnose' } },
      { title: 'Heberglocke ausbauen und reinigen', text: 'Glocke mit einer Drehung entriegeln und herausnehmen, Dichtung und Sitz entkalken, poröse Dichtung ersetzen.' },
      { title: 'Füllventil prüfen', text: 'Füllventil aushängen, Sieb und Membran reinigen. Schließt es danach nicht, das Ventil ersetzen.' },
      { title: 'Zusammenbauen und prüfen', text: 'Teile einsetzen, Wasser öffnen, mehrmals spülen. Wasserstand an der Markierung im Kasten prüfen, Schüssel auf Nachlaufen beobachten.' },
    ],
  },
  {
    id: 'silikonfuge', trade: 'Sanitär', title: 'Silikonfuge erneuern',
    summary: 'Schadhafte oder schimmelige Anschlussfuge an Wanne, Dusche oder Waschtisch ersetzen.',
    tools: ['Fugenmesser oder Cuttermesser', 'Fugenhai / Schaber', 'Kartuschenpresse', 'Fugenglätter', 'Sprühflasche mit Glättmittel'],
    materials: ['Sanitärsilikon in passender Farbe', 'Silikonentferner', 'Rundschnur (Hinterfüllprofil) bei tiefen Fugen', 'Reiniger zum Entfetten', 'Malerkrepp'],
    steps: [
      { title: 'Alte Fuge entfernen', text: 'Fuge an beiden Flanken einschneiden und herausziehen, Reste mit Silikonentferner und Schaber beseitigen.' },
      { title: 'Reinigen und trocknen', text: 'Flanken entfetten und vollständig trocknen lassen. Schimmel am Untergrund vorher behandeln.', warn: 'Auf feuchtem Untergrund haftet Silikon nicht.' },
      { title: 'Wanne füllen', text: 'Bei Bade- und Duschwannen die Wanne vor dem Verfugen mit Wasser füllen, damit die Fuge später nicht abreißt.' },
      { title: 'Hinterfüllen und abkleben', text: 'Tiefe Fugen mit Rundschnur hinterfüllen. Flanken bei Bedarf mit Malerkrepp abkleben.' },
      { title: 'Silikon einbringen', text: 'Düse schräg auf Fugenbreite schneiden, Silikon gleichmäßig und ohne Lufteinschlüsse einspritzen.' },
      { title: 'Glätten', text: 'Fuge mit Glättmittel benetzen und mit dem Fugenglätter in einem Zug abziehen, Krepp sofort entfernen.' },
      { title: 'Aushärten lassen', text: 'Fuge so lange nicht belasten und nicht nass machen, wie auf der Kartusche angegeben. Wanne erst danach entleeren.', lookup: 'Aushärtezeit Sanitärsilikon Datenblatt' },
    ],
  },
  {
    id: 'heizkoerper-entlueften', trade: 'Heizung', title: 'Heizkörper entlüften',
    summary: 'Luft aus gluckernden oder oben kalten Heizkörpern ablassen und den Anlagendruck prüfen.',
    tools: ['Entlüftungsschlüssel (Vierkant)', 'Auffangbecher und Lappen'],
    materials: ['Ggf. Schlauch und Systemtrenner zum Nachfüllen der Anlage'],
    steps: [
      { title: 'Umwälzpumpe ausschalten', text: 'Heizung bzw. Pumpe abschalten und einige Minuten warten, damit sich die Luft oben im Heizkörper sammelt.' },
      { title: 'Thermostat aufdrehen', text: 'Thermostatkopf ganz öffnen.' },
      { title: 'Entlüften', text: 'Becher unter das Entlüftungsventil halten, Ventil langsam öffnen, bis nur noch Wasser austritt, dann schließen.', warn: 'Austretendes Wasser kann heiß sein.' },
      { title: 'Reihenfolge einhalten', text: 'Mit dem untersten Heizkörper beginnen und nach oben arbeiten.' },
      { title: 'Anlagendruck prüfen', text: 'Am Manometer der Heizung prüfen, ob der Druck im vorgegebenen Bereich liegt (Markierung am Manometer bzw. Angabe in der Anlagendokumentation).', lookup: 'Heizungsanlage Fülldruck Bedienungsanleitung' },
      { title: 'Bei Bedarf nachfüllen', text: 'Füllschlauch entlüften, über den Füllhahn langsam Wasser nachfüllen, bis der Solldruck erreicht ist. Danach erneut entlüften.', warn: 'Nachfüllen nur über eine zugelassene Fülleinrichtung mit Systemtrenner und mit Wasser, das den Vorgaben des Kesselherstellers entspricht.' },
      { title: 'Wieder einschalten', text: 'Pumpe einschalten und prüfen, ob alle Heizkörper gleichmäßig warm werden.' },
    ],
  },
  {
    id: 'thermostatkopf', trade: 'Heizung', title: 'Thermostatkopf tauschen',
    summary: 'Alten Thermostatkopf gegen einen neuen oder ein elektronisches Thermostat wechseln – ohne die Anlage zu entleeren.',
    tools: ['Wasserpumpenzange oder Maulschlüssel', 'Schraubendreher', 'Lappen'],
    materials: ['Neuer Thermostatkopf', 'Ggf. Adapter passend zum Ventilunterteil'],
    steps: [
      { title: 'Ventilanschluss feststellen', text: 'Hersteller des Ventilunterteils und Anschlussart (Gewinde- oder Klemmanschluss) prüfen und den passenden Kopf bzw. Adapter besorgen.', lookup: 'Thermostatkopf Adapter Ventilunterteil Kompatibilität' },
      { title: 'Ganz aufdrehen', text: 'Alten Kopf auf die höchste Stufe stellen, damit der Ventilstift entlastet ist.' },
      { title: 'Alten Kopf abnehmen', text: 'Überwurfmutter lösen oder Klemmring öffnen und den Kopf abziehen. Dabei tritt kein Wasser aus.' },
      { title: 'Ventilstift prüfen', text: 'Stift mehrmals eindrücken. Er muss leichtgängig sein und von selbst zurückfedern.', warn: 'Den Stift nicht herausziehen und die Stopfbuchse nicht lösen – dann tritt Heizungswasser aus.' },
      { title: 'Neuen Kopf montieren', text: 'Neuen Kopf ebenfalls ganz geöffnet aufsetzen, Markierung nach vorn ausrichten, Überwurfmutter handfest anziehen.' },
      { title: 'Funktion prüfen', text: 'Kopf zudrehen und wieder öffnen. Der Heizkörper muss abkühlen bzw. warm werden.' },
    ],
  },
  {
    id: 'steckdose', trade: 'Elektro', title: 'Steckdose tauschen',
    summary: 'Schutzkontaktsteckdose in vorhandener Gerätedose erneuern.', qualification: FACHKRAFT,
    tools: ['Zweipoliger Spannungsprüfer', 'Isolierte Schraubendreher', 'Abisolierzange, Seitenschneider', 'Installationstester'],
    materials: ['Steckdoseneinsatz mit Abdeckung und Rahmen', 'Ggf. Verbindungsklemmen', 'Ggf. Aderendhülsen bei feindrähtigen Leitern'],
    steps: [
      FREISCHALTEN,
      { title: 'Alte Steckdose ausbauen', text: 'Abdeckung abschrauben, Spreizkrallen bzw. Geräteschrauben lösen, Einsatz herausziehen und erneut Spannungsfreiheit an den Klemmen feststellen.' },
      { title: 'Leiter und Dose beurteilen', text: 'Aderbelegung notieren. Isolation, Aderenden und Gerätedose auf Wärmespuren und Beschädigung prüfen; verfärbte Aderenden kürzen und neu abisolieren.', warn: 'Fehlt der Schutzleiter (alte Zweileiter-Installation), darf nicht einfach eine Schutzkontaktsteckdose gesetzt werden – die Anlage muss fachgerecht angepasst werden.' },
      { title: 'Anschließen', text: 'Außenleiter und Neutralleiter an die äußeren Klemmen, Schutzleiter an die gekennzeichnete mittlere Klemme. Abisolierlänge laut Aufdruck am Einsatz einhalten.', lookup: 'Steckdoseneinsatz Abisolierlänge Anzugsmoment Schraubklemme Herstellerangabe' },
      { title: 'Einsetzen', text: 'Leiter ohne Quetschen in die Dose legen, Einsatz waagerecht ausrichten und befestigen, Rahmen und Abdeckung montieren.' },
      PRUEFEN,
    ],
  },
  {
    id: 'lichtschalter', trade: 'Elektro', title: 'Lichtschalter tauschen',
    summary: 'Aus-, Wechsel- oder Serienschalter gegen einen neuen Einsatz wechseln.', qualification: FACHKRAFT,
    tools: ['Zweipoliger Spannungsprüfer', 'Isolierte Schraubendreher', 'Abisolierzange', 'Installationstester'],
    materials: ['Schaltereinsatz gleicher Schaltungsart mit Wippe und Rahmen'],
    steps: [
      FREISCHALTEN,
      { title: 'Alten Schalter ausbauen', text: 'Wippe und Rahmen abnehmen, Einsatz lösen und herausziehen, Spannungsfreiheit an den Klemmen feststellen.' },
      { title: 'Schaltung feststellen und Adern kennzeichnen', text: 'Vor dem Abklemmen notieren oder fotografieren, welche Ader an welcher Klemme sitzt (L, Lampendraht, Korrespondierende).', link: { label: 'Schaltpläne nachschlagen', path: '/nachschlagen' } },
      { title: 'Neuen Einsatz anschließen', text: 'Adern entsprechend der Klemmenbezeichnung des neuen Einsatzes anschließen. Bei Wechselschaltung den Außenleiter bzw. Lampendraht an die gemeinsame Klemme, die Korrespondierenden an die Pfeilklemmen.' },
      { title: 'Einsetzen', text: 'Einsatz in die Dose setzen, ausrichten, befestigen, Rahmen und Wippe aufsetzen.' },
      PRUEFEN,
    ],
  },
  {
    id: 'leuchte', trade: 'Elektro', title: 'Deckenleuchte anschließen',
    summary: 'Leuchte an vorhandenem Deckenauslass montieren und anschließen.', qualification: FACHKRAFT,
    tools: ['Zweipoliger Spannungsprüfer', 'Leitungssucher', 'Bohrmaschine mit passendem Bohrer', 'Isolierte Schraubendreher', 'Abisolierzange', 'Leiter'],
    materials: ['Leuchte mit Montagematerial', 'Dübel und Schrauben passend zum Deckenbaustoff', 'Verbindungsklemmen'],
    steps: [
      FREISCHALTEN,
      { title: 'Leitungsverlauf prüfen', text: 'Vor dem Bohren mit dem Leitungssucher den Bereich um den Auslass prüfen.' },
      { title: 'Befestigung setzen', text: 'Halterung anzeichnen, bohren, Dübel passend zum Baustoff setzen und die Halterung verschrauben.', link: { label: 'Dübel auswählen', path: '/gewinde?teil=duebel' }, warn: 'Das Gewicht der Leuchte muss die Befestigung tragen – nicht die Anschlussleitung.' },
      { title: 'Anschließen', text: 'Schutzleiter (grün-gelb) zuerst, dann Neutralleiter (blau) und geschalteten Außenleiter anschließen. Bei Leuchten der Schutzklasse II bleibt der Schutzleiter isoliert in einer eigenen Klemme.' },
      { title: 'Leuchte montieren', text: 'Leitungen ohne Zug und Quetschung verstauen, Leuchte auf die Halterung setzen und sichern.' },
      PRUEFEN,
    ],
  },
  {
    id: 'wand-streichen', trade: 'Wand & Farbe', title: 'Wand streichen',
    summary: 'Wand vorbereiten und deckend mit Dispersionsfarbe streichen.',
    tools: ['Abdeckfolie, Malerkrepp', 'Spachtel', 'Schleifklotz', 'Pinsel und Heizkörperpinsel', 'Farbroller mit Teleskopstange', 'Abstreifgitter'],
    materials: ['Wandfarbe', 'Tiefengrund bei saugendem oder sandendem Untergrund', 'Spachtelmasse', 'Acryl für Anschlussfugen'],
    steps: [
      { title: 'Menge ermitteln', text: 'Wandfläche abzüglich Fenster und Türen berechnen und mit der Ergiebigkeit auf dem Gebinde die Menge für zwei Anstriche bestimmen.', link: { label: 'Farbbedarf berechnen', path: '/bau?rechner=beschichtung' } },
      { title: 'Raum vorbereiten', text: 'Möbel abrücken und abdecken, Boden auslegen, Steckdosenabdeckungen abnehmen, Kanten abkleben.', warn: 'Abdeckungen von Steckdosen und Schaltern nur bei abgeschaltetem Stromkreis abnehmen.' },
      { title: 'Untergrund prüfen', text: 'Wischprobe (kreidet die alte Farbe?), Kratzprobe (haftet sie?) und Wasserprobe (saugt der Untergrund stark?). Lose Schichten entfernen.' },
      { title: 'Ausbessern', text: 'Löcher und Risse spachteln, nach dem Trocknen schleifen und entstauben. Anschlussfugen mit Acryl schließen.' },
      { title: 'Grundieren', text: 'Stark saugende oder sandende Flächen mit Tiefengrund vorbehandeln und trocknen lassen.' },
      { title: 'Ecken und Kanten vorstreichen', text: 'Mit dem Pinsel Ecken, Kanten und Flächen hinter Heizkörpern vorlegen.' },
      { title: 'Fläche rollen', text: 'Nass in nass in Bahnen arbeiten: erst senkrecht auftragen, quer verteilen, senkrecht ohne Druck abrollen. Vom Fenster weg arbeiten.' },
      { title: 'Zweiter Anstrich', text: 'Nach der Trockenzeit laut Gebinde den zweiten Anstrich auftragen. Krepp abziehen, solange die Farbe noch leicht feucht ist.' },
    ],
  },
  {
    id: 'loch-spachteln', trade: 'Wand & Farbe', title: 'Löcher und Risse in der Wand schließen',
    summary: 'Dübellöcher, Ausbrüche und Putzrisse verspachteln.',
    tools: ['Spachtel (schmal und breit)', 'Cuttermesser oder Fugenkratzer', 'Schleifklotz mit feinem Schleifpapier', 'Pinsel, Staubsauger'],
    materials: ['Fertigspachtel oder Füllspachtel zum Anrühren', 'Armierungsgewebe oder Rissband für Risse', 'Tiefengrund'],
    steps: [
      { title: 'Schadstelle öffnen', text: 'Lose Teile entfernen, Dübel herausziehen, Risse V-förmig aufweiten.' },
      { title: 'Entstauben und vornässen', text: 'Stelle aussaugen oder auspinseln; stark saugenden Putz grundieren oder leicht anfeuchten.' },
      { title: 'Füllen', text: 'Spachtelmasse kräftig eindrücken und bündig abziehen. Tiefe Löcher in mehreren Lagen füllen.' },
      { title: 'Risse armieren', text: 'Bei Rissen Gewebeband in die frische Spachtelmasse einbetten und dünn überspachteln.', warn: 'Breite, wiederkehrende oder schräg verlaufende Risse können auf Bewegungen im Bauwerk hinweisen – Ursache klären lassen, bevor überspachtelt wird.' },
      { title: 'Schleifen', text: 'Nach dem Durchtrocknen plan schleifen, entstauben, bei Bedarf fein nachspachteln.' },
      { title: 'Grundieren und streichen', text: 'Gespachtelte Stellen grundieren, damit sie sich im Anstrich nicht abzeichnen, dann streichen.' },
    ],
  },
  {
    id: 'sockelleisten', trade: 'Boden', title: 'Sockelleisten montieren',
    summary: 'Sockelleisten auf Gehrung schneiden und an der Wand befestigen.',
    tools: ['Kapp- und Gehrungssäge', 'Maßband, Bleistift, Winkel', 'Leitungssucher', 'Bohrmaschine / Akkuschrauber oder Montagekleber-Pistole', 'Cuttermesser'],
    materials: ['Sockelleisten', 'Befestigung: Clips, Schrauben mit Dübeln, Stifte oder Montagekleber', 'Ggf. Eck- und Endstücke', 'Acryl für die obere Fuge'],
    steps: [
      { title: 'Menge ermitteln', text: 'Wandlängen messen, Türöffnungen abziehen und die Leisten so einteilen, dass Stöße an unauffälligen Stellen liegen.', link: { label: 'Leisten zuschneiden planen', path: '/zuschnitt?art=leiste' } },
      { title: 'Leitungen prüfen', text: 'Vor dem Bohren oder Nageln den Wandbereich über dem Boden mit dem Leitungssucher prüfen.', warn: 'Im Sockelbereich verlaufen häufig Elektro- und Heizungsleitungen.' },
      { title: 'Ecken schneiden', text: 'Innen- und Außenecken auf Gehrung schneiden; bei nicht rechtwinkligen Ecken den Winkel abnehmen und halbieren.', link: { label: 'Gehrungswinkel berechnen', path: '/saegen' } },
      { title: 'Befestigen', text: 'Mit der längsten Wand beginnen. Leisten je nach System clipsen, schrauben, stiften oder kleben.', warn: 'Bei schwimmend verlegten Böden die Leiste nur an der Wand befestigen, nie am Boden – der Belag muss arbeiten können.' },
      { title: 'Stöße und Abschluss', text: 'Längsstöße schräg schneiden, Enden an Türzargen sauber abschließen, obere Fuge bei Bedarf mit Acryl schließen.' },
    ],
  },
  {
    id: 'zimmertuer-einstellen', trade: 'Türen & Fenster', title: 'Zimmertür einstellen',
    summary: 'Schleifende oder schlecht schließende Zimmertür an Bändern und Schließblech nachstellen.',
    tools: ['Innensechskantschlüssel', 'Schraubendreher', 'Türheber oder Keile', 'Wasserwaage'],
    materials: ['Ggf. Fitschenringe (Unterlegscheiben für Bänder)', 'Ggf. Schmiermittel für Bänder und Falle'],
    steps: [
      { title: 'Fehler feststellen', text: 'Tür langsam schließen und beobachten: Wo schleift sie, wie gleichmäßig ist der Luftspalt, fällt sie von selbst auf oder zu?' },
      { title: 'Höhe korrigieren', text: 'Schleift die Tür am Boden, Türblatt aushängen und je Band einen Fitschenring auflegen – oder bei verstellbaren Bändern die Höhenverstellung nutzen.' },
      { title: 'Seitlich einstellen', text: 'Bei einschraubbaren Bandunterteilen das Rahmenteil ein- oder ausdrehen, um den Spalt auf Band- und Schlossseite auszugleichen. Oberes und unteres Band gegenläufig verstellen, wenn die Tür hängt.' },
      { title: 'Andruck einstellen', text: 'Klappert die Tür oder schließt sie schwer, das Schließblech bzw. dessen verstellbare Zunge nachjustieren.' },
      { title: 'Schmieren und prüfen', text: 'Bänder und Falle leicht schmieren, Tür mehrmals schließen: gleichmäßiger Spalt, Falle rastet ohne Nachdrücken ein.' },
    ],
  },
  {
    id: 'fensterdichtung', trade: 'Türen & Fenster', title: 'Fensterdichtung erneuern',
    summary: 'Verhärtete oder undichte Flügelfalzdichtung am Fenster austauschen.',
    tools: ['Schere oder Cuttermesser', 'Lappen und Reiniger', 'Ggf. Andrückrolle'],
    materials: ['Dichtungsprofil passend zum Fenstersystem (Muster mitnehmen)', 'Ggf. Dichtungskleber für die Stoßstelle'],
    steps: [
      { title: 'Profil bestimmen', text: 'Ein kurzes Stück der alten Dichtung herausziehen und Querschnitt, Nutbreite und Hersteller des Fensters feststellen.', lookup: 'Fensterdichtung Profil Flügelfalzdichtung Ersatz' },
      { title: 'Alte Dichtung entfernen', text: 'Dichtung umlaufend aus der Nut ziehen.' },
      { title: 'Nut reinigen', text: 'Nut und Falz von Schmutz befreien und trocknen.' },
      { title: 'Neue Dichtung einziehen', text: 'Oben in der Mitte beginnen und die Dichtung ohne Zug umlaufend in die Nut drücken. In den Ecken nicht schneiden, sondern herumführen.', warn: 'Unter Zug eingelegte Dichtungen ziehen sich später zusammen und lassen an der Stoßstelle eine Lücke.' },
      { title: 'Stoß schließen', text: 'Dichtung stumpf auf Stoß schneiden, bei Bedarf verkleben.' },
      { title: 'Prüfen', text: 'Fenster schließen: Es muss gleichmäßig anliegen und sich ohne erhöhten Kraftaufwand verriegeln lassen. Sonst Anpressdruck an den Schließzapfen nachstellen.' },
    ],
  },
];

export function guideErrors(g: Guide): string[] {
  const e: string[] = [];
  if (!g.id || !g.title.trim() || !g.summary.trim()) e.push('Titel oder Kurzbeschreibung fehlt.');
  if (g.tools.length === 0) e.push('Werkzeugliste fehlt.');
  if (g.steps.length < 3) e.push('Zu wenige Schritte.');
  g.steps.forEach((s, i) => { if (!s.title.trim() || !s.text.trim()) e.push(`Schritt ${i + 1} ist unvollständig.`); });
  return e;
}
