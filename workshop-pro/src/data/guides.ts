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
  link: { label: 'Elektroprüfung dokumentieren', path: '/elektro?reiter=pruefung' },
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
      { title: 'Menge ermitteln', text: 'Wandfläche abzüglich Fenster und Türen berechnen und mit der Ergiebigkeit auf dem Gebinde die Menge für zwei Anstriche bestimmen.', link: { label: 'Farbbedarf berechnen', path: '/bau?rechner=farbe' } },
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
      { title: 'Fehler feststellen', text: 'Tür langsam schließen und beobachten: Wo schleift sie, wie gleichmäßig ist der Luftspalt, fällt sie von selbst auf oder zu? Brand- oder Rauchschutztüren (Kennzeichnung im Falz, z. B. „T30“, „RS“) und Türen mit Obentürschließer müssen selbsttätig sicher schließen – dort nur nach Herstellerangabe einstellen, Schließer und Feststellanlagen vom Fachbetrieb.' },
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
  {
    id: 'wc-tauschen', trade: 'Sanitär', title: 'WC tauschen (wandhängend)',
    summary: 'Wandhängendes WC an einem vorhandenen Vorwandelement gegen ein neues wechseln.',
    tools: ['Steck- oder Ringschlüssel für die Befestigungsmuttern', 'Feinsäge oder Rohrschneider', 'Entgrater', 'Wasserwaage', 'Kartuschenpresse', 'Eimer, Schwamm, Lappen'],
    materials: ['WC-Keramik mit Sitz', 'Anschlussgarnitur (Zulauf- und Ablaufstutzen mit Dichtungen)', 'Schallschutzmatte', 'Befestigungssatz mit Abdeckkappen', 'Gleitmittel für Dichtungen', 'Sanitärsilikon'],
    steps: [
      { title: 'Wasser absperren und entleeren', text: 'Eckventil bzw. Absperrung des Spülkastens schließen, spülen und Restwasser aus dem Siphon der Keramik mit dem Schwamm aufnehmen.' },
      { title: 'Altes WC abnehmen', text: 'Silikonfuge aufschneiden, Abdeckkappen abnehmen, Muttern lösen und die Keramik gerade nach vorn von den Gewindestangen ziehen.', warn: 'Die Keramik ist schwer und zerbrechlich – zu zweit arbeiten oder abstützen.' },
      { title: 'Anschlüsse prüfen', text: 'Zulauf- und Ablaufanschluss im Vorwandelement reinigen, Dichtungen kontrollieren, Abstand und Höhe der Gewindestangen mit dem neuen WC vergleichen.' },
      { title: 'Stutzen ablängen', text: 'Zulauf- und Ablaufstutzen nach Herstellerangabe am neuen WC anhalten, anzeichnen, rechtwinklig kürzen und entgraten.', lookup: 'Montageanleitung Wand-WC Anschlussstutzen ablängen Maß', warn: 'Zu kurz gekürzte Stutzen dichten nicht – im Zweifel erst länger lassen und nachschneiden.' },
      { title: 'WC ansetzen', text: 'Dichtungen mit Gleitmittel einstreichen, Stutzen einsetzen, Schallschutzmatte aufstecken, Keramik auf die Gewindestangen schieben.' },
      { title: 'Ausrichten und festziehen', text: 'Mit der Wasserwaage ausrichten, Muttern mit Scheiben wechselseitig gleichmäßig anziehen.', lookup: 'Wand-WC Befestigung Anzugsmoment Herstellerangabe', warn: 'Zu fest angezogen kann die Keramik reißen.' },
      { title: 'Dicht prüfen und verfugen', text: 'Wasser öffnen, mehrmals spülen und Anschlüsse kontrollieren. Schallschutzmatte bündig abschneiden, Fuge zur Wand mit Silikon schließen, unten eine kleine Öffnung lassen, damit Undichtheiten sichtbar werden.' },
      { title: 'Sitz montieren', text: 'WC-Sitz nach Anleitung montieren und ausrichten.' },
    ],
  },
  {
    id: 'duscharmatur', trade: 'Sanitär', title: 'Aufputz-Duscharmatur tauschen',
    summary: 'Aufputz-Brause- oder Thermostatarmatur an vorhandenen Wandanschlüssen wechseln.',
    tools: ['Maulschlüssel / Rollgabelschlüssel', 'Innensechskantschlüssel für S-Anschlüsse', 'Wasserwaage', 'Lappen als Kratzschutz'],
    materials: ['Neue Armatur mit S-Anschlüssen, Rosetten und Dichtungen', 'Gewindedichtmittel für Trinkwasser (Hanf mit Paste oder Dichtfaden)'],
    steps: [
      { title: 'Wasser absperren', text: 'Wohnungs- oder Hauptabsperrung schließen, Armatur öffnen und Leitung drucklos machen.' },
      { title: 'Alte Armatur abnehmen', text: 'Überwurfmuttern an den S-Anschlüssen lösen (Lappen unterlegen), Armatur abnehmen. Müssen die S-Anschlüsse ersetzt werden, diese aus der Wand drehen.' },
      { title: 'Stichmaß prüfen', text: 'Achsabstand der Wandanschlüsse messen und mit dem Stichmaß der neuen Armatur vergleichen; S-Anschlüsse gleichen kleine Abweichungen aus.', lookup: 'Duscharmatur Aufputz Stichmaß Montageanleitung' },
      { title: 'S-Anschlüsse eindichten und ausrichten', text: 'Neue S-Anschlüsse eindichten, einschrauben und so drehen, dass beide waagerecht stehen, gleich weit vorstehen und das Stichmaß stimmt. Rosetten aufschrauben.' },
      { title: 'Armatur montieren', text: 'Dichtungen mit Schmutzfangsieb einlegen, Armatur ansetzen, Überwurfmuttern von Hand anziehen und mit dem Schlüssel nachziehen.', warn: 'Warmwasser liegt links. Bei Thermostaten führt ein vertauschter Anschluss zu Fehlfunktion.' },
      { title: 'Spülen und prüfen', text: 'Wasser öffnen, Verbindungen prüfen, Brauseschlauch anschließen. Bei Thermostaten die Temperatur mit einem Thermometer prüfen und nach Anleitung justieren.' },
    ],
  },
  {
    id: 'waschmaschine', trade: 'Sanitär', title: 'Waschmaschine anschließen',
    summary: 'Waschmaschine aufstellen und an Wasser, Abwasser und Strom anschließen.',
    tools: ['Wasserwaage', 'Maulschlüssel', 'Wasserpumpenzange', 'Schraubendreher'],
    materials: ['Zulaufschlauch (liegt bei, ggf. mit Aquastopp)', 'Schlauchschelle für den Ablauf', 'Ggf. Geräteanschlussventil oder Siphon mit Geräteanschluss'],
    steps: [
      { title: 'Transportsicherung entfernen', text: 'Alle Transportsicherungen an der Rückseite nach Anleitung herausdrehen, Öffnungen mit den Kappen verschließen, Sicherungen aufbewahren.', warn: 'Mit Transportsicherung schleudert die Maschine sich selbst kaputt.' },
      { title: 'Aufstellen und ausrichten', text: 'Maschine auf festem, ebenem Boden aufstellen, mit den Stellfüßen in beide Richtungen ins Wasser bringen und die Kontermuttern festziehen.' },
      { title: 'Zulauf anschließen', text: 'Zulaufschlauch mit Dichtung von Hand an das Geräteanschlussventil und an die Maschine schrauben.', warn: 'Nur an Kaltwasser anschließen, sofern die Anleitung nichts anderes vorsieht. Schlauch nicht knicken.' },
      { title: 'Ablauf anschließen', text: 'Ablaufschlauch am Siphon-Stutzen mit Schelle befestigen oder in ein Standrohr einhängen. Schlauch in der in der Anleitung genannten Höhe führen.', lookup: 'Waschmaschine Ablaufschlauch Höhe Bedienungsanleitung' },
      { title: 'Strom', text: 'Stecker in eine eigene, vorschriftsmäßig abgesicherte Schutzkontaktsteckdose stecken – keine Mehrfachsteckdose oder Verlängerung.' },
      { title: 'Probelauf', text: 'Wasser öffnen, ein kurzes Programm ohne Wäsche starten, Zulauf und Ablauf auf Dichtheit und die Maschine beim Schleudern auf ruhigen Stand prüfen.' },
    ],
  },
  {
    id: 'spuelmaschine', trade: 'Sanitär', title: 'Geschirrspüler anschließen',
    summary: 'Unterbau- oder Standgeschirrspüler an Wasser, Abwasser und Strom anschließen.',
    tools: ['Wasserwaage', 'Schraubendreher', 'Wasserpumpenzange', 'Ggf. Lochsäge für Schlauchdurchführungen'],
    materials: ['Siphon mit Geräteanschluss oder Geräte-Anschlussstutzen', 'Schlauchschelle', 'Ggf. Geräteanschlussventil', 'Ggf. Schlauchverlängerung laut Hersteller'],
    steps: [
      { title: 'Einbaunische prüfen', text: 'Breite, Höhe und Tiefe der Nische mit den Gerätemaßen vergleichen. Durchführungen für Schläuche und Kabel zum Nachbarschrank vorbereiten.' },
      { title: 'Zulauf anschließen', text: 'Zulaufschlauch (mit Aquastopp-Kasten nach oben bzw. laut Anleitung) an das Geräteanschlussventil schrauben.' },
      { title: 'Ablauf anschließen', text: 'Ablaufschlauch am Geräteanschluss des Siphons mit Schelle befestigen und als Bogen nach oben führen, damit kein Schmutzwasser zurückläuft.', warn: 'Den Verschlussstopfen am Siphon-Stutzen vorher entfernen – sonst pumpt das Gerät nicht ab.' },
      { title: 'Einschieben und ausrichten', text: 'Gerät einschieben, ohne Schläuche zu knicken, über die Stellfüße ausrichten und an der Arbeitsplatte bzw. seitlich befestigen.' },
      { title: 'Strom', text: 'An eine zugängliche Schutzkontaktsteckdose anschließen; der Stecker darf nicht hinter dem Gerät liegen.' },
      { title: 'Probelauf', text: 'Wasser öffnen, Kurzprogramm starten, Zulauf, Ablauf und Türdichtung auf Dichtheit prüfen. Bei Bedarf Front montieren und Türfedern nach Anleitung einstellen.' },
    ],
  },
  {
    id: 'heizkoerper-tauschen', trade: 'Heizung', title: 'Heizkörper tauschen',
    summary: 'Heizkörper mit gleichem Nabenabstand gegen einen neuen wechseln.',
    qualification: 'Der Eingriff in die Heizungsanlage setzt Erfahrung voraus. Bei unklarer Absperrung, Fußbodenheizung im selben Kreis oder nötigen Rohränderungen einen Heizungsfachbetrieb beauftragen.',
    tools: ['Rohr- und Maulschlüssel', 'Wasserpumpenzange', 'Wanne, Eimer, Schlauch', 'Entlüftungsschlüssel', 'Wasserwaage', 'Bohrmaschine für neue Halter'],
    materials: ['Neuer Heizkörper mit Haltern, Stopfen und Entlüftungsventil', 'Ggf. neue Verschraubungen / Thermostatventil', 'Gewindedichtmittel (Hanf mit Paste)', 'Dübel und Schrauben passend zum Wandbaustoff'],
    steps: [
      { title: 'Größe und Leistung festlegen', text: 'Nabenabstand, Bauhöhe, Baulänge und Anschlussart des alten Heizkörpers aufnehmen. Die Heizleistung des neuen sollte der Heizlast des Raums entsprechen.', link: { label: 'Heizlast überschlagen', path: '/haustechnik' } },
      { title: 'Heizkörper absperren', text: 'Thermostatventil schließen und die Rücklaufverschraubung mit dem Innensechskant absperren. Ohne absperrbare Rücklaufverschraubung muss der Strang bzw. die Anlage entleert werden.', warn: 'Heizung ausschalten und abkühlen lassen – das Wasser kann heiß sein und steht unter Druck.' },
      { title: 'Entleeren', text: 'Wanne unterstellen, Verschraubung am Rücklauf leicht lösen, Entlüftungsventil öffnen und das Wasser kontrolliert ablaufen lassen.' },
      { title: 'Alten Heizkörper abnehmen', text: 'Verschraubungen ganz lösen, Heizkörper aus den Haltern heben, Anschlüsse nach oben drehen und hinaustragen.', warn: 'Heizkörper sind schwer und enthalten Restwasser – zu zweit tragen.' },
      { title: 'Halter setzen', text: 'Passen die alten Halter nicht, neue Halter nach Montageanleitung anzeichnen, bohren und befestigen.', link: { label: 'Dübel auswählen', path: '/gewinde?teil=duebel' } },
      { title: 'Neuen Heizkörper vorbereiten', text: 'Stopfen, Entlüftungsventil und Anschlussnippel eindichten und einschrauben.' },
      { title: 'Einhängen und anschließen', text: 'Heizkörper einhängen, ausrichten, Verschraubungen ansetzen und festziehen.', lookup: 'Heizkörper Verschraubung Anzugsmoment Herstellerangabe' },
      { title: 'Füllen, entlüften, prüfen', text: 'Rücklauf und Ventil öffnen, entlüften, Anlagendruck prüfen und nachfüllen. Alle Verbindungen kalt und nach dem Aufheizen noch einmal auf Dichtheit prüfen.' },
    ],
  },
  {
    id: 'durchlauferhitzer', trade: 'Elektro', title: 'Elektrischen Durchlauferhitzer tauschen',
    summary: 'Durchlauferhitzer am vorhandenen Festanschluss gegen ein neues Gerät wechseln.',
    qualification: 'Nur für Elektrofachkräfte. Der Wasseranschluss muss zusätzlich fachgerecht ausgeführt werden. Ob das Gerät beim Netzbetreiber angemeldet oder von ihm genehmigt werden muss, vorab klären.',
    tools: ['Zweipoliger Spannungsprüfer', 'Isolierte Schraubendreher', 'Maulschlüssel', 'Wasserwaage, Bohrmaschine', 'Installationstester', 'Eimer und Lappen'],
    materials: ['Durchlauferhitzer mit Montageschablone und Anschlussteilen', 'Ggf. Universal-Montagerahmen oder Rohrbausatz', 'Dübel und Schrauben', 'Dichtungen'],
    steps: [
      { title: 'Leistung und Zuleitung prüfen', text: 'Typenschild des neuen Geräts mit Leiterquerschnitt, Absicherung und Fehlerstromschutz der vorhandenen Zuleitung vergleichen.', link: { label: 'Leitung dimensionieren', path: '/haustechnik' }, warn: 'Ein leistungsstärkeres Gerät darf nicht einfach an die alte Zuleitung – Querschnitt und Absicherung müssen passen.' },
      FREISCHALTEN,
      { title: 'Wasser absperren', text: 'Kaltwasserzulauf am Gerät bzw. die Wohnungsabsperrung schließen, Warmwasserhahn öffnen und Druck ablassen.' },
      { title: 'Altes Gerät abklemmen und abnehmen', text: 'Haube abnehmen, Spannungsfreiheit an der Klemme feststellen, Leiter abklemmen, Wasseranschlüsse lösen, Gerät abnehmen.' },
      { title: 'Neues Gerät montieren', text: 'Mit der Montageschablone anzeichnen, befestigen, Wasseranschlüsse mit neuen Dichtungen herstellen: kalt rechts, warm links.' },
      { title: 'Entlüften', text: 'Wasser öffnen und über den Warmwasserhahn so lange spülen, bis es blasenfrei läuft – bevor Spannung anliegt.', warn: 'Wird ein nicht entlüftetes Gerät eingeschaltet, kann das Heizsystem zerstört werden.' },
      { title: 'Elektrisch anschließen', text: 'Leiter nach Anschlussplan an der Netzklemme anschließen, Schutzleiter zuerst. Leistungsstufe laut Anleitung einstellen, Haube schließen.', lookup: 'Durchlauferhitzer Anschlussplan Netzklemme Anzugsmoment Montageanleitung' },
      PRUEFEN,
    ],
  },
  {
    id: 'laminat-verlegen', trade: 'Boden', title: 'Klick-Laminat oder -Vinyl verlegen',
    summary: 'Schwimmende Verlegung von Klickbelägen auf ebenem Untergrund.',
    tools: ['Stich- oder Kappsäge, bei Vinyl Cuttermesser', 'Zugeisen, Schlagklotz, Hammer', 'Abstandskeile', 'Maßband, Winkel, Bleistift', 'Richtlatte'],
    materials: ['Belag in Paketen', 'Dämmunterlage bzw. Dampfbremsfolie laut Hersteller', 'Sockelleisten', 'Übergangs- und Abschlussprofile', 'Rohrrosetten'],
    steps: [
      { title: 'Menge und Verlegeplan', text: 'Raum aufmessen, Verlegerichtung festlegen (meist längs zum Lichteinfall) und den Bedarf mit Verschnitt ermitteln.', link: { label: 'Verlegeplan mit Einkaufsliste', path: '/boden?muster=schiffsboden' } },
      { title: 'Material akklimatisieren', text: 'Pakete ungeöffnet so lange im Raum lagern, wie der Hersteller vorgibt.', lookup: 'Laminat Akklimatisierung Verlegeanleitung Hersteller' },
      { title: 'Untergrund prüfen', text: 'Untergrund muss eben, trocken, fest und sauber sein. Ebenheit mit der Richtlatte prüfen, Unebenheiten ausgleichen.', link: { label: 'Ausgleichsmasse berechnen', path: '/bau?rechner=ausgleich' } },
      { title: 'Unterlage auslegen', text: 'Auf mineralischen Untergründen zuerst die Dampfbremse mit überlappten, verklebten Stößen, dann die Dämmunterlage Stoß an Stoß.', warn: 'Belag mit integrierter Unterlage nicht zusätzlich dämmen, sofern der Hersteller das nicht vorsieht.' },
      { title: 'Erste Reihe ausrichten', text: 'Mit der Federseite zur Wand beginnen, Abstandskeile setzen und die Reihe schnurgerade ausrichten. Prüfen, dass die letzte Reihe nicht zu schmal wird – sonst die erste Reihe schmaler schneiden.' },
      { title: 'Reihen verlegen', text: 'Das Reststück der vorigen Reihe beginnt die nächste, sofern Mindestlänge und Mindestversatz der Kopfstöße laut Hersteller eingehalten sind. Dielen einwinkeln und verriegeln.' },
      { title: 'Anschlüsse', text: 'An Türzargen den Belag unter die gekürzte Zarge schieben, Heizungsrohre mit Übermaß ausbohren und das Passstück einleimen, an Türen und bei großen Flächen Bewegungsfugen mit Profil ausbilden.', warn: 'Der Belag muss rundum Luft zu allen festen Bauteilen behalten – auch unter Sockelleisten und an Rohren.' },
      { title: 'Abschluss', text: 'Keile entfernen, Sockelleisten an der Wand befestigen, Profile montieren.', link: { label: 'Sockelleisten montieren', path: '/anleitungen?id=sockelleisten' } },
    ],
  },
  {
    id: 'fliesen-verlegen', trade: 'Boden', title: 'Bodenfliesen verlegen',
    summary: 'Fliesen im Dünnbett auf tragfähigem, ebenem Untergrund verlegen und verfugen.',
    tools: ['Fliesenschneider, Winkelschleifer oder Nassschneider', 'Zahnkelle passend zum Format', 'Rührwerk, Eimer', 'Gummihammer, Wasserwaage, Richtlatte', 'Fugbrett, Schwammbrett', 'Schlagschnur'],
    materials: ['Fliesen einer Charge', 'Fliesenkleber', 'Fugenmörtel', 'Grundierung', 'Fliesenkreuze oder Nivelliersystem', 'Silikon für Rand- und Bewegungsfugen', 'Ggf. Abdichtung, Entkopplung, Randdämmstreifen'],
    steps: [
      { title: 'Plan und Menge', text: 'Verband, Fugenbreite und Lage des Rasters festlegen, sodass an den Wänden gleichmäßige Anschnitte entstehen.', link: { label: 'Fliesen-Verlegeplan mit Einkaufsliste', path: '/boden?muster=fliesen' } },
      { title: 'Untergrund vorbereiten', text: 'Untergrund muss tragfähig, eben, trocken und frei von Trennmitteln sein. Grundieren, Unebenheiten ausgleichen, in Nassbereichen abdichten.', warn: 'Estrich muss ausreichend trocken sein; bei beheizten Estrichen vorher das Aufheizprotokoll abarbeiten.' },
      { title: 'Raster anreißen', text: 'Mittelachsen des Raums mit der Schlagschnur anreißen, eine Reihe trocken auslegen und das Raster prüfen.' },
      { title: 'Kleber anmischen', text: 'Kleber nach Anleitung anrühren, Reifezeit einhalten, nur so viel anmischen, wie in der Verarbeitungszeit verlegt wird.', lookup: 'Fliesenkleber technisches Merkblatt Reifezeit offene Zeit Zahnung' },
      { title: 'Verlegen', text: 'Kleber aufziehen und durchkämmen, Fliese mit leichter Schiebebewegung einlegen und andrücken. Bei großen Formaten zusätzlich die Rückseite bestreichen. Fugen mit Kreuzen einhalten, Ebenheit laufend prüfen.' },
      { title: 'Anschnitte', text: 'Randfliesen einmessen, schneiden und einsetzen. Zu Wänden und festen Bauteilen eine Randfuge frei lassen.' },
      { title: 'Verfugen', text: 'Nach der Wartezeit des Klebers Fugen auskratzen, Fugenmörtel diagonal einarbeiten, nach dem Anziehen mit dem Schwammbrett abwaschen.' },
      { title: 'Elastische Fugen', text: 'Rand-, Anschluss- und Bewegungsfugen nach dem Trocknen mit Silikon schließen.', link: { label: 'Silikonfuge ausführen', path: '/anleitungen?id=silikonfuge' } },
    ],
  },
  {
    id: 'tuerzarge', trade: 'Türen & Fenster', title: 'Türzarge einbauen',
    summary: 'Umfassungszarge in eine vorbereitete Wandöffnung setzen und einschäumen.',
    tools: ['Wasserwaage (lang), Zollstock', 'Zargenspreizen oder Türfutterstreben', 'Keile', 'Zwingen', 'Cuttermesser', 'Schaumpistole'],
    materials: ['Zargenbausatz passend zu Wandstärke und Türmaß', 'Holzleim', '2-Komponenten-Zargenschaum', 'Ggf. Acryl für die Anschlussfuge'],
    steps: [
      { title: 'Maße prüfen', text: 'Breite, Höhe und Wandstärke der Öffnung mit dem Zargenmaß vergleichen. Den fertigen Fußboden berücksichtigen.', link: { label: 'Tür- und Zargenmaße', path: '/bau' } },
      { title: 'Zarge zusammenbauen', text: 'Futterbretter und Querstück nach Anleitung verleimen und mit den Eckverbindern verschrauben; rechtwinklig ausrichten.' },
      { title: 'Einstellen und verkeilen', text: 'Zarge in die Öffnung stellen, bandseitig lot- und fluchtgerecht ausrichten und oben verkeilen.' },
      { title: 'Spreizen', text: 'Zargenspreizen auf Höhe der Bänder und des Schließblechs einsetzen, lichtes Maß oben, mittig und unten gleich einstellen. Türblatt probeweise einhängen und Luftspalt prüfen.' },
      { title: 'Ausschäumen', text: 'Zwischen Wand und Futter an den vom Hersteller genannten Punkten (auf Höhe der Bänder und des Schlosses) ausschäumen.', lookup: 'Zargenschaum Verarbeitung Schaumpunkte Aushärtezeit', warn: 'Nur für Zargen geeigneten Schaum verwenden und nicht vollflächig schäumen – sonst drückt er die Zarge zusammen.' },
      { title: 'Aushärten und Bekleidung', text: 'Nach der Aushärtezeit Spreizen entfernen, überstehenden Schaum abschneiden, Zierbekleidung einleimen und aufstecken.' },
      { title: 'Türblatt einhängen', text: 'Türblatt einhängen und an den Bändern einstellen.', link: { label: 'Zimmertür einstellen', path: '/anleitungen?id=zimmertuer-einstellen' } },
    ],
  },
  {
    id: 'tuerblatt-kuerzen', trade: 'Türen & Fenster', title: 'Türblatt kürzen',
    summary: 'Zimmertür unten kürzen, etwa nach einem neuen Bodenbelag.',
    tools: ['Tauchsäge mit Führungsschiene oder Handkreissäge mit Anschlag', 'Feines Sägeblatt', 'Malerkrepp, Bleistift, Winkel', 'Schleifklotz', 'Hobel oder Kantenfräse zum Fasen'],
    materials: ['Kantenumleimer oder Lack zum Versiegeln der Schnittkante', 'Ggf. Einleimer (Rahmenholz) bei Röhrenspantüren'],
    steps: [
      { title: 'Zuerst: Ist es eine Brand- oder Rauchschutztür?', text: 'Kennzeichnung im Falz der Tür bzw. an der Zarge prüfen (Schild oder Prägung, z. B. „T30“, „EI2 30“, „RS“). Zimmertüren zum Flur sind in Hotels und Mehrfamilienhäusern oft solche Türen. Kürzen, Unterschneiden oder Umbauen lässt deren Zulassung erlöschen – dann NICHT selbst kürzen, sondern den Hersteller bzw. einen Fachbetrieb beauftragen. Auch bei Türen mit Obentürschließer erst klären, ob es eine Feuer-/Rauchschutztür ist.' },
      { title: 'Maß nehmen', text: 'Tür einhängen, benötigte Bodenluft anzeichnen und das Kürzungsmaß rundum übertragen.' },
      { title: 'Aufbau der Tür prüfen', text: 'Röhrenspan- und Wabentüren haben unten nur einen schmalen Rahmen. Wird mehr abgeschnitten, als der Rahmen hoch ist, muss ein Holz eingeleimt werden.', lookup: 'Zimmertür kürzbar Maß Herstellerangabe Rahmenholz' },
      { title: 'Schnitt vorbereiten', text: 'Tür aushängen und sicher auflegen. Schnittlinie abkleben und anreißen, Furnier bzw. Beschichtung mit dem Cuttermesser vorritzen.' },
      { title: 'Sägen', text: 'Mit Führungsschiene und feinem Blatt in einem Zug sägen. Die Sichtseite so legen, dass das Sägeblatt in die Oberfläche eintaucht und nicht ausreißt.', link: { label: 'Sägeblatt und Schnittwerte', path: '/saegen' } },
      { title: 'Kante bearbeiten', text: 'Schnittkante schleifen, leicht fasen und versiegeln oder mit Umleimer versehen.' },
      { title: 'Einhängen und prüfen', text: 'Tür einhängen, Bodenluft und freien Lauf prüfen.' },
    ],
  },
  {
    id: 'rollladengurt', trade: 'Türen & Fenster', title: 'Rollladengurt wechseln',
    summary: 'Gerissenen oder ausgefransten Gurt eines Rollladens mit Gurtwickler ersetzen.',
    tools: ['Schraubendreher', 'Schere, Feuerzeug zum Verschmelzen der Schnittkante', 'Zwinge oder Schraubendreher zum Blockieren der Gurtscheibe', 'Leiter'],
    materials: ['Rollladengurt in gleicher Breite und ausreichender Länge', 'Ggf. neuer Gurtwickler'],
    steps: [
      { title: 'Gurtbreite und Länge bestimmen', text: 'Breite des alten Gurts messen. Länge großzügig bemessen: Fensterhöhe mal zwei plus Reserve für Gurtscheibe und Wickler.' },
      { title: 'Rollladen herunterlassen', text: 'Rollladen ganz schließen, damit die Gurtscheibe nicht unter Zug des Panzers steht.' },
      { title: 'Gurtwickler ausbauen und entspannen', text: 'Wickler abschrauben und herausziehen, Feder vorsichtig entspannen und Gurt lösen.', warn: 'Die Feder steht unter Spannung – Wickler festhalten und langsam ablaufen lassen.' },
      { title: 'Rollladenkasten öffnen', text: 'Revisionsdeckel abnehmen. Rollladen hochschieben bzw. Gurtscheibe drehen, bis der Gurt abgewickelt ist, und die Scheibe blockieren.' },
      { title: 'Neuen Gurt an der Gurtscheibe befestigen', text: 'Alten Gurt lösen, neuen Gurt durch die Gurtführung fädeln, an der Scheibe einhängen oder verknoten und in gleicher Richtung aufwickeln lassen.' },
      { title: 'Gurt am Wickler befestigen', text: 'Rollladen schließen, Gurt ablängen, Ende verschmelzen. Feder des Wicklers vorspannen und blockieren, Gurt einhängen, Blockierung lösen.' },
      { title: 'Einbauen und prüfen', text: 'Wickler einschrauben, Rollladen mehrmals ganz öffnen und schließen. Kasten wieder verschließen.' },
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
