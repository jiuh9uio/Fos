/**
 * Fachbegriffe in Alltagssprache. Das kleine „?“ neben Feldern und Ergebnissen holt die Erklärung von hier.
 * Regeln: kurz, ohne Fachjargon, keine Normwerte erfinden – nur erklären, was der Begriff bedeutet.
 * Treffer: Der Begriff muss am Wortanfang stehen (auch in Zusammensetzungen: „Kernlochbohrer“ → Kernloch).
 * Kürzel (RCD, DN …) nur als ganzes Wort und in genau dieser Schreibweise.
 */
/** `not`: Beschriftungen, in denen das Wort etwas anderes bedeutet (dann kein Fragezeichen). */
export interface Term { term: string; text: string; example?: string; match: RegExp; not?: RegExp }

const W = (s: string) => new RegExp(`(?<!\\p{L})(?:${s})`, 'iu');

export const GLOSSARY: Term[] = [
  // Netzwerk-Sicherheit
  { term: 'Portfreigabe', match: W('Portfreigaben?'), text: 'Eine Öffnung in der FRITZ!Box: Anfragen aus dem Internet auf einer bestimmten Nummer (Port) werden an ein Gerät im Haus weitergeleitet, z. B. an eine Kamera. Jede Freigabe ist eine Tür von außen – deshalb nur, was du wirklich brauchst.' },
  { term: 'UPnP', match: W('UPnP'), text: 'Eine Funktion, mit der Geräte im Heimnetz die FRITZ!Box selbst bitten können, Ports zum Internet zu öffnen – ohne dass du etwas bestätigst. Bequem für Spiele und Kameras, aber du siehst nicht, was sich öffnet.' },
  { term: 'WPS', match: W('WPS'), text: 'Ein Verfahren, ein Gerät per Knopfdruck oder PIN ins WLAN zu bringen, ohne das Kennwort einzutippen. Bequem, kann aber ein zusätzlicher Weg ins Netz sein – wenn du es nicht nutzt, lieber aus.' },
  { term: 'MyFRITZ!', match: W('MyFRITZ!?'), text: 'Ein Dienst von AVM, mit dem du die FRITZ!Box von unterwegs über das Internet erreichst. Nützlich, macht die Box aber aus dem Internet erreichbar – nur an, wenn du es nutzt.' },
  { term: 'DynDNS', match: W('DynDNS'), text: 'Ein fester Name für einen Internetanschluss, dessen Adresse sich ändert. So findet man die Box von außen immer wieder.' },
  { term: 'HSTS', match: W('HSTS'), text: 'Eine Anweisung einer Webseite an den Browser: „Rede mit mir nur noch verschlüsselt (https).“ Zusätzliche Absicherung, keine Pflicht.' },

  // Gewinde und Schrauben
  { term: 'Steigung', match: W('Steigung(?!swinkel)'), not: /Treppe|Gefälle|Neigung|Steigungen|Steigungshöhe/i, text: 'Beim Gewinde: wie weit die Schraube bei einer ganzen Umdrehung vorwärts wandert. Das ist zugleich der Abstand von einer Gewinderille zur nächsten.', example: 'M8 hat 1,25 mm Steigung' },
  { term: 'Steigung (Treppe)', match: W('Steigungen|Steigungshöhe'), text: 'Bei der Treppe: die Höhe einer einzelnen Stufe, von Stufenoberkante zu Stufenoberkante gemessen. „Steigungen“ ist die Anzahl dieser Stufenhöhen.' },
  { term: 'Steigungswinkel', match: W('Steigungswinkel'), text: 'Wie schräg die Gewinderille um die Schraube herumläuft. Für die Arbeit in der Werkstatt braucht man ihn selten.' },
  { term: 'Kernloch', match: W('Kernloch'), text: 'Das Loch, das man vor dem Gewindeschneiden bohrt. Es ist kleiner als die Schraube, weil der Gewindebohrer die Rillen erst noch hineinschneidet.' },
  { term: 'Flankendurchmesser', match: W('Flankendurchmesser|Flanken-Ø'), text: 'Ein gedachter Durchmesser ungefähr in der Mitte der Gewindezähne. Er dient zum Prüfen und Berechnen von Gewinden – zum Bohren und Schrauben braucht man ihn nicht.' },
  { term: 'Kerndurchmesser', match: W('Kerndurchmesser|Kern-Ø'), text: 'Der Durchmesser am Grund der Gewinderillen – die dünnste Stelle der Schraube bzw. die engste Stelle der Mutter.' },
  { term: 'Spannungsquerschnitt', match: W('Spannungsquerschnitt'), text: 'Die Fläche, mit der man ausrechnet, wie viel Zug eine Schraube aushält. Sie ist etwas kleiner als der volle Querschnitt, weil die Rillen Material wegnehmen.' },
  { term: 'Flankenüberdeckung', match: W('Flankenüberdeckung|Überdeckung'), text: 'Wie tief die Gewindezähne von Schraube und Mutter ineinandergreifen, in Prozent. Ist das Kernloch zu groß, greifen sie weniger – das Gewinde hält dann weniger.' },
  { term: 'Gänge im Eingriff', match: W('Gänge im Eingriff'), text: 'Wie viele Gewindewindungen gleichzeitig tragen. Mehr Gänge verteilen die Last besser.' },
  { term: 'Nutzbare Gewindetiefe', match: W('Nutzbare Gewindetiefe'), text: 'Wie lang das fertige Gewinde im Loch ist – also wie weit die Schraube tragend hineingeht.' },
  { term: 'Gewindetiefe', match: W('Gewindetiefe'), text: 'Wie tief die Rillen eingeschnitten sind, also wie hoch die Gewindezähne sind.' },
  { term: 'Feingewinde', match: W('Feingewinde'), text: 'Gewinde mit kleinerer Steigung als üblich, also feineren Rillen. Lässt sich feiner verstellen und löst sich weniger leicht, braucht aber passende Gegenstücke.' },
  { term: 'Regelgewinde', match: W('Regelgewinde'), text: 'Das normale, gebräuchliche Gewinde. Wenn bei „M8“ nichts weiter steht, ist dieses gemeint.' },
  { term: 'Schlüsselweite', match: W('Schlüsselweite'), text: 'Der Abstand zwischen zwei gegenüberliegenden Flächen am Sechskant – das ist die Größe des passenden Schraubenschlüssels.', example: 'eine M8-Sechskantschraube braucht einen 13er' },
  { term: 'Innensechskant', match: W('Innensechskant|Inbus'), text: 'Sechseckige Vertiefung im Schraubenkopf für einen Inbusschlüssel. Die Zahl ist die Schlüsselgröße in Millimetern.' },
  { term: 'Durchgangsloch', match: W('Durchgangsloch'), text: 'Ein Loch, durch das die Schraube nur hindurchgeht, ohne zu greifen. Es ist etwas größer als die Schraube, damit sie die Teile zusammenziehen kann.' },
  { term: 'Einschraubtiefe', match: W('Einschraubtiefe'), text: 'Wie weit die Schraube im tragenden Teil steckt. Ist sie zu kurz, reißt die Schraube aus.' },
  { term: 'Anbauteil', match: W('Anbauteil'), text: 'Das Teil, das angeschraubt wird. Die Schraube geht hindurch, ihr Gewinde hält aber erst im Teil darunter.' },
  { term: 'Grundholz', match: W('Grundholz'), text: 'Das Teil, in dem das Gewinde der Schraube hält – das tragende Holz unten.' },
  { term: 'Hirnholz', match: W('Hirnholz'), text: 'Die Stirnseite eines Holzstücks, an der man die Jahresringe sieht. Dort halten Schrauben schlechter und das Holz spaltet leichter.' },
  { term: 'Faserrichtung', match: W('Faserrichtung'), text: 'Die Richtung, in der die Holzfasern laufen – längs zum Brett.' },
  { term: 'Vorbohren', match: W('Vorbohr'), text: 'Vor dem Einschrauben ein dünnes Loch bohren. Das verhindert, dass das Holz reißt, und die Schraube geht leichter hinein.' },

  // Zerspanung, Schweißen, Mechanik
  { term: 'Schnittgeschwindigkeit', match: W('Schnittgeschwindigkeit'), text: 'Wie schnell die Schneide am Werkstück entlangfährt, in Metern pro Minute. Der passende Wert hängt von Werkstoff und Werkzeug ab und steht beim Werkzeughersteller.' },
  { term: 'Vorschub', match: W('Vorschub'), text: 'Wie weit das Werkzeug pro Umdrehung (oder pro Zahn) weiterwandert. Mehr Vorschub geht schneller, gibt aber eine rauere Oberfläche und braucht mehr Kraft.' },
  { term: 'Drehzahl', match: W('Drehzahl'), text: 'Wie oft sich Werkzeug oder Werkstück pro Minute dreht (Umdrehungen pro Minute, 1/min).' },
  { term: 'Zustellung', match: W('Zustellung'), text: 'Wie tief das Werkzeug bei einem Durchgang ins Material geht.' },
  { term: 'Hauptzeit', match: W('Hauptzeit'), text: 'Die reine Zeit, in der das Werkzeug tatsächlich schneidet – ohne Einspannen, Messen und Umrüsten.' },
  { term: 'Zeitspanvolumen', match: W('Zeitspanvolumen'), text: 'Wie viel Material pro Minute abgetragen wird, in Kubikzentimetern pro Minute.' },
  { term: 'Rautiefe', match: W('Rautiefe'), text: 'Wie rau eine Oberfläche ist: der Höhenunterschied zwischen Spitzen und Tälern, in Mikrometern (tausendstel Millimeter).' },
  { term: 'Reiben', match: W('Reiben|Reibahle'), text: 'Ein vorgebohrtes Loch mit einer Reibahle auf ein genaues Maß bringen und glätten.' },
  { term: 'Senken', match: W('Senken|Senker'), text: 'Den Lochrand kegelförmig erweitern, damit ein Senkkopf bündig sitzt oder der Grat weg ist.' },
  { term: 'Streckenenergie', match: W('Streckenenergie'), text: 'Wie viel Energie pro Zentimeter Naht beim Schweißen hineingeht. Zu viel macht das Bauteil weich oder krumm, zu wenig gibt eine schlechte Verbindung.' },
  { term: 'Wärmeeinbringung', match: W('Wärmeeinbringung'), text: 'Die Wärme, die beim Schweißen wirklich im Bauteil ankommt – die Streckenenergie, verringert um die Verluste des Verfahrens.' },
  { term: 'Kehlnaht', match: W('Kehlnaht'), text: 'Dreieckige Schweißnaht in einer Ecke, zum Beispiel wenn ein Blech senkrecht auf einem anderen steht.' },
  { term: 'V-Naht', match: W('V-Naht'), text: 'Schweißnaht zwischen zwei Blechen, deren Kanten schräg angeschliffen sind. Die V-förmige Rinne wird zugeschweißt.' },
  { term: 'Drehmoment', match: W('Drehmoment|Anzugsmoment'), text: 'Die Drehkraft: Kraft mal Hebellänge, in Newtonmeter (Nm). Beim Schrauben sagt es, wie fest angezogen wird.' },
  { term: 'Wirkungsgrad', match: W('Wirkungsgrad'), text: 'Welcher Anteil der hineingesteckten Energie nutzbar herauskommt, in Prozent. Der Rest geht meist als Wärme verloren.' },
  { term: 'Übersetzung', match: W('Übersetzung'), text: 'Das Verhältnis zweier Zahnräder oder Riemenscheiben. Dreht das Abtriebsrad langsamer, wird es kräftiger – und umgekehrt.' },
  { term: 'Volumenstrom', match: W('Volumenstrom|Durchfluss'), text: 'Wie viel Flüssigkeit oder Luft in einer bestimmten Zeit fließt, zum Beispiel Liter pro Minute.' },
  { term: 'Hubgeschwindigkeit', match: W('Hubgeschwindigkeit'), text: 'Wie schnell ein Zylinder aus- oder einfährt.' },
  { term: 'Neutrale Faser', match: W('neutrale Faser'), text: 'Die Linie im Inneren eines gebogenen Teils, die beim Biegen weder gestaucht noch gedehnt wird. Ihre Länge ist die richtige Zuschnittlänge.' },
  { term: 'Ausklinkung', match: W('Ausklinkung'), text: 'Ein Stück, das aus einem Profil herausgeschnitten wird, damit es sich sauber um die Ecke biegen lässt.' },
  { term: 'Biegeradius', match: W('Biegeradius|Innenradius'), not: /Rohr|Kanal|Bogen/i, text: 'Wie eng gebogen wird – der Radius auf der Innenseite der Biegung.' },

  // Elektro
  { term: 'Betriebsstrom', match: W('Betriebsstrom'), text: 'Der Strom, den die angeschlossenen Geräte im Betrieb tatsächlich ziehen.' },
  { term: 'cos φ (Leistungsfaktor)', match: /cos ?φ|Leistungsfaktor/iu, text: 'Gibt an, welcher Teil des Stroms wirklich Arbeit leistet. Heizung und Glühlampe: 1. Motoren und manche Netzteile: weniger als 1. Steht oft auf dem Typenschild.' },
  { term: 'Schleifenimpedanz', match: W('Schleifenimpedanz'), text: 'Der Widerstand des ganzen Stromwegs bei einem Fehler – vom Netz über die Leitung und zurück. Ist er klein genug, fließt im Fehlerfall genug Strom, damit die Sicherung schnell abschaltet. Wird nach dem Errichten gemessen.' },
  { term: 'Vorimpedanz', match: W('Vorimpedanz|Schleifenimpedanz bis zum Verteiler'), text: 'Der Teil des Widerstands, der schon bis zum Verteiler vorhanden ist (Netz und Hausanschluss). Gemessen oder vom Netzbetreiber genannt.' },
  { term: 'Spannungsfall', match: W('Spannungsfall'), text: 'Wie viel Spannung auf dem Weg durch die Leitung verloren geht. Lange, dünne Leitungen verlieren mehr – am Gerät kommt dann weniger an.' },
  { term: 'Belastbarkeit', match: W('Belastbarkeit'), not: /Widerstand/i, text: 'Wie viel Strom eine Leitung dauerhaft tragen darf, ohne zu warm zu werden. Hängt von Querschnitt, Verlegeart und Umgebung ab.' },
  { term: 'Verlegeart', match: W('Verlegeart'), text: 'Wie die Leitung verlegt ist, zum Beispiel in der Wand, im Rohr oder auf der Wand. Davon hängt ab, wie gut sie Wärme loswird – und wie viel Strom sie tragen darf.' },
  { term: 'Auslösecharakteristik', match: W('Charakteristik'), text: 'Wie schnell ein Sicherungsautomat bei hohem Strom auslöst. B ist im Haus üblich, C ist für Geräte mit hohem Einschaltstrom wie Motoren.' },
  { term: 'Schutzeinrichtung', match: W('Schutzeinrichtung|Leitungsschutzschalter|Sicherungsautomat'), text: 'Das Gerät, das die Leitung vor Überlast und Kurzschluss schützt – meist der Sicherungsautomat im Verteiler.', example: 'B16' },
  { term: 'Querschnitt', match: W('Querschnitt|Mindestquerschnitt'), text: 'Wie dick eine Ader ist, angegeben als Fläche in mm². Dicker heißt: mehr Strom möglich und weniger Spannungsverlust.', example: '1,5 mm² oder 2,5 mm²' },
  { term: 'Leitfähigkeit κ', match: W('Leitfähigkeit'), text: 'Wie gut ein Material Strom leitet. Kupfer leitet besser als Aluminium.' },
  { term: 'Häufung', match: W('Häufung|gebündelte Stromkreise'), text: 'Liegen mehrere Leitungen dicht beieinander, wärmen sie sich gegenseitig. Dann darf jede einzelne weniger Strom tragen.' },
  { term: 'Isolationswiderstand', match: W('Isolationswiderstand'), text: 'Wie gut die Isolierung zwischen den Adern und gegen Erde ist. Ein hoher Wert ist gut. Wird mit einem Isolationsmessgerät gemessen.' },
  { term: 'Fehlerstrom-Schutzschalter (RCD, FI)', match: /(?<![\p{L}\d])(?:RCD|FI|RCCB)(?![\p{L}])|Fehlerstrom/u, text: 'Schaltet ab, wenn Strom „verloren geht“ – zum Beispiel über einen Menschen zur Erde. Schützt vor gefährlichen Stromschlägen. Die Prüftaste regelmäßig drücken.' },
  { term: 'Schutzleiter (PE)', match: /Schutzleiter|(?<![\p{L}\d])PE(?![\p{L}-])/u, not: /PE-X|PE-HD|PE-Folie|PE-Rohr/i, text: 'Die grün-gelbe Ader. Sie leitet Strom vom Metallgehäuse eines Geräts ab, wenn innen etwas kaputt ist – damit die Sicherung auslöst, statt dass das Gehäuse unter Spannung steht.' },
  { term: 'Ableitstrom', match: W('Ableitstrom'), text: 'Kleiner Strom, der im normalen Betrieb über den Schutzleiter abfließt. Zu viel davon deutet auf einen Fehler hin.' },
  { term: 'Nennstrom', match: W('Nennstrom'), text: 'Der Strom, für den ein Bauteil gebaut ist, zum Beispiel 16 A beim Sicherungsautomaten B16.' },
  { term: 'Auslösestrom', match: W('Auslösestrom'), text: 'Der Strom, bei dem eine Schutzeinrichtung sicher und schnell abschaltet.' },
  { term: 'Kurzschluss', match: W('Kurzschluss'), text: 'Zwei Leiter berühren sich direkt, ohne Gerät dazwischen. Dann fließt sehr viel Strom – die Sicherung muss sofort abschalten.' },
  { term: 'Wirkleistung', match: W('Wirkleistung'), text: 'Die Leistung, die wirklich Arbeit verrichtet – Wärme, Licht, Bewegung. In Watt (W).' },
  { term: 'Scheinleistung', match: W('Scheinleistung'), text: 'Spannung mal Strom, in Voltampere (VA). Danach richten sich Leitung und Sicherung.' },
  { term: 'Blindleistung', match: W('Blindleistung'), text: 'Leistung, die zwischen Netz und Gerät hin- und herpendelt, ohne Arbeit zu verrichten – zum Beispiel bei Motoren. In var.' },
  { term: 'Lichtstrom', match: W('Lichtstrom|Lumen'), text: 'Wie viel Licht eine Lampe insgesamt abgibt, in Lumen (lm).' },
  { term: 'Beleuchtungsstärke', match: W('Beleuchtungsstärke|Lux'), text: 'Wie viel Licht auf einer Fläche ankommt, zum Beispiel auf dem Tisch, in Lux (lx).' },
  { term: 'Farbtemperatur', match: W('Farbtemperatur|Lichtfarbe'), text: 'Wie warm oder kalt das Licht wirkt, in Kelvin. Um 2700 K warmweiß und gemütlich, um 4000 K neutral, um 6500 K kalt wie Tageslicht.' },
  { term: 'Farbwiedergabe', match: /Farbwiedergabe|(?<![\p{L}])CRI(?![\p{L}])|(?<![\p{L}])Ra(?![\p{L}])/u, text: 'Wie natürlich Farben unter der Lampe aussehen. 100 ist das Höchste.' },
  { term: 'IP-Schutzart', match: /(?<![\p{L}])IP[- ]?(?:Schutzart|\d\d)/u, text: 'Wie gut ein Gerät gegen Eindringen geschützt ist: die erste Ziffer gegen Staub und Berührung, die zweite gegen Wasser. Höhere Zahl heißt besser geschützt.', example: 'IP44 = spritzwassergeschützt' },
  { term: 'Schutzklasse', match: W('Schutzklasse'), text: 'Wie ein Gerät gegen Stromschlag geschützt ist: I mit Schutzleiter, II doppelt isoliert (ohne Schutzleiter), III mit ungefährlich kleiner Spannung.' },

  // Bau, Boden, Wand, Heizung
  { term: 'U-Wert', match: /(?<![\p{L}])U-Wert/u, text: 'Wie viel Wärme durch ein Bauteil wie Wand oder Fenster verloren geht. Ein kleiner Wert bedeutet gute Dämmung.' },
  { term: 'Wärmeleitfähigkeit (λ)', match: /Wärmeleitfähigkeit|Lambda|(?<![\p{L}])λ(?![\p{L}])/u, not: /Rohrreibung|Reibungszahl/i, text: 'Wie gut ein Material Wärme leitet. Ein kleiner Wert bedeutet: dämmt besser.' },
  { term: 'Taupunkt', match: W('Taupunkt'), text: 'Die Temperatur, bei der Feuchtigkeit aus der Luft zu Wasser wird – wie bei beschlagenen Scheiben. Liegt sie in der Wand, kann die Wand nass werden und schimmeln.' },
  { term: 'Dampfbremse', match: W('Dampfbremse|Dampfsperre'), text: 'Folie auf der warmen Seite der Dämmung. Sie bremst die Feuchtigkeit aus der Raumluft, damit die Dämmung trocken bleibt.' },
  { term: 'sd-Wert', match: /(?<![\p{L}])sd-Wert/u, text: 'Wie stark eine Schicht Wasserdampf bremst, angegeben als gleich dichte Luftschicht in Metern. Größer heißt dichter.' },
  { term: 'Estrich', match: W('Estrich'), text: 'Die glatte Schicht über dem Rohboden, auf die der Bodenbelag kommt.' },
  { term: 'Ausgleichsmasse', match: W('Ausgleichsmasse'), text: 'Flüssige Spachtelmasse, die Unebenheiten im Boden ausgleicht und von selbst glatt verläuft.' },
  { term: 'Fugenbreite', match: W('Fugenbreite'), text: 'Der Abstand zwischen zwei Fliesen oder Platten, der später mit Fugenmasse gefüllt wird.' },
  { term: 'Verschnitt', match: W('Verschnitt'), text: 'Material, das beim Zuschneiden übrig bleibt und nicht mehr verwendet werden kann. Wird beim Einkauf als Zuschlag eingeplant.' },
  { term: 'Ergiebigkeit', match: W('Ergiebigkeit'), text: 'Wie weit ein Material reicht, zum Beispiel wie viele Quadratmeter man mit einem Liter Farbe streichen kann.' },
  { term: 'Lattung', match: W('Konterlattung|Lattung'), text: 'Holzlatten als Unterbau, zum Beispiel für eine Verkleidung. Konterlattung ist eine zweite Lage quer darunter, damit dahinter Luft zirkulieren kann.' },
  { term: 'Achsabstand', match: W('Achsabstand|Achsmaß'), text: 'Der Abstand von Mitte zu Mitte, zum Beispiel zwischen zwei Latten oder Ständern.' },
  { term: 'Rohdichte', match: W('Rohdichte'), text: 'Wie schwer ein Material pro Kubikmeter ist, mit allen Poren und Hohlräumen.' },
  { term: 'Gefälle', match: W('Gefälle'), text: 'Wie stark etwas abfällt, meist in Prozent: 2 % bedeutet 2 cm Höhenunterschied auf 1 m Länge.' },
  { term: 'Heizlast', match: W('Heizlast'), text: 'Wie viel Heizleistung ein Raum braucht, damit er auch an sehr kalten Tagen warm bleibt.' },
  { term: 'Druckverlust', match: W('Druckverlust'), text: 'Wie viel Druck auf dem Weg durch Rohre, Bögen und Ventile verloren geht.' },
  { term: 'Nennweite (DN)', match: /Nennweite|(?<![\p{L}\d])DN(?![\p{L}])/u, text: 'Die ungefähre Innenweite eines Rohrs in Millimetern.', example: 'DN 20' },
  { term: 'kv-Wert', match: /(?<![\p{L}])[Kk]v(?:-Wert|s)?(?![\p{L}])/u, text: 'Wie viel Wasser durch ein Ventil fließt, wenn 1 bar Druckunterschied anliegt, in Kubikmetern pro Stunde. Größer heißt mehr Durchfluss.' },
  { term: 'Vorlauf', match: W('Vorlauf'), text: 'Das warme Wasser, das von der Heizung zu den Heizkörpern fließt.' },
  { term: 'Rücklauf', match: W('Rücklauf'), text: 'Das abgekühlte Wasser auf dem Weg von den Heizkörpern zurück zur Heizung.' },
  { term: 'Spreizung', match: W('Spreizung'), text: 'Der Temperaturunterschied zwischen Vorlauf und Rücklauf.' },
  { term: 'Hydraulischer Abgleich', match: W('hydraulische[rn]? Abgleich'), text: 'Jeder Heizkörper wird so eingestellt, dass er genau so viel warmes Wasser bekommt, wie er braucht – damit nicht der nächste zu heiß wird und der fernste kalt bleibt.' },

  // Holz
  { term: 'UW-Profil', match: W('UW-Profil(?:e)?|UW'), text: 'U-förmiges Metallprofil aus dem Trockenbau. Es wird an Wand, Boden oder Decke befestigt und nimmt die anderen Profile auf.' },
  { term: 'CW-Profil', match: W('CW-Profil(?:e)?|CW'), text: 'C-förmiges Metallprofil aus dem Trockenbau. Es steckt im UW-Profil und trägt die Platten – als Ständer, Ecke oder Querstück.' },
  { term: 'Revisionsöffnung', match: W('Revisionsöffnung|Revisionsklappe'), text: 'Eine Klappe in der Verkleidung, damit man später an Absperrhähne, Zähler oder Reinigungsöffnungen kommt, ohne die Platte aufzuschneiden.' },
  { term: 'Einmannplatte', match: W('Einmannplatte'), text: 'Umgangssprachlich für eine schmale Gipskartonplatte (etwa 600 oder 625 mm breit), die eine Person allein tragen und anschrauben kann.' },
  { term: 'Zweimannplatte', match: W('Zweimannplatte'), text: 'Umgangssprachlich für die große Gipskartonplatte mit 1250 mm Breite – zum Tragen und Anschrauben braucht man zwei Leute.' },
  { term: 'Gefasste Kante', match: W('gefasst|HRAK|HRK|anfasen'), text: 'Eine Kante, die schräg oder rund abgeflacht ist, damit Spachtel in die Fuge passt. Gipskartonplatten haben das an den Längskanten ab Werk (z. B. HRAK, HRK). Geschnittene Kanten sind scharfkantig und werden mit dem Kantenhobel angefast.', not: /ungefasst/i },
  { term: 'Schnittfuge', match: W('Schnittfuge|Sägeblattstärke'), text: 'Die Breite, die das Sägeblatt beim Schneiden wegnimmt – meist ein paar Millimeter. Beim Zuschnitt muss sie mit eingerechnet werden.' },
  { term: 'Kantenband', match: W('Kantenband|Umleimer'), text: 'Dünner Streifen, der auf die sichtbare Kante einer Platte geklebt wird.' },
  { term: 'Zinken', match: W('Zinken'), text: 'Holzverbindung an Kistenecken, bei der die Teile wie verschränkte Finger ineinandergreifen.' },
  { term: 'Gehrung', match: W('Gehrung'), text: 'Schräger Schnitt, meist 45°, damit zwei Teile eine saubere Ecke bilden – wie beim Bilderrahmen.' },
  { term: 'Nut', match: W('Nut(?![\\p{L}])|Nuten|Nuttiefe|Nutbreite'), text: 'Eine Rille im Holz, in die ein anderes Teil eingesetzt wird.' },
  { term: 'Feder', match: W('Feder(?![\\p{L}])'), not: /Kraft|Arbeit|Schaltung|Federrate|Federkonstante/i, text: 'Eine Leiste, die in eine Nut gesteckt wird und zwei Teile verbindet.' },
  { term: 'Überstand', match: W('Überstand'), text: 'Wie weit ein Teil über ein anderes hinausragt.' },

  // Kalkulation
  { term: 'Zuschlag', match: W('Zuschlag|Aufschlag'), not: /Beton|Mörtel|Steine|Fliesen|Leisten|Kleber|Bedarf|Verschnitt|Kantenband|Dielen|Platten|ohne Zuschlag|mit Zuschlag/i, text: 'Ein Aufschlag in Prozent auf die Kosten, zum Beispiel für Gemeinkosten, Wagnis oder Gewinn.' },
  { term: 'Zuschlag (Material)', match: W('Zuschlag'), not: /Gemeinkosten|Gewinn|Wagnis|Lohn|Preis/i, text: 'Etwas mehr Material, als rechnerisch nötig ist – für Verschnitt, Bruch und Reste. Man kauft lieber etwas mehr, als dass am Ende ein Stück fehlt.', example: '10 % Zuschlag: aus 20 m² werden 22 m²' },
  { term: 'Gemeinkosten', match: W('Gemeinkosten'), text: 'Kosten, die keinem einzelnen Auftrag gehören: Miete, Fahrzeug, Versicherung, Büro.' },
  { term: 'Deckungsbeitrag', match: W('Deckungsbeitrag'), text: 'Was vom Preis übrig bleibt, wenn die Kosten dieses Auftrags (Material, Lohn) bezahlt sind. Davon werden die Gemeinkosten bezahlt – der Rest ist Gewinn.' },
  { term: 'Marge', match: W('Marge'), text: 'Der Gewinnanteil am Verkaufspreis, in Prozent.' },
  { term: 'Netto', match: W('Netto'), not: /Beton|Fläche|menge|verkleiden|bedarf/i, text: 'Preis ohne Mehrwertsteuer.' },
  { term: 'Brutto', match: W('Brutto'), not: /Beton|Fläche|menge|bedarf/i, text: 'Preis mit Mehrwertsteuer – das, was der Kunde bezahlt.' },
  { term: 'Stundensatz', match: W('Stundensatz|Verrechnungssatz'), text: 'Was eine Arbeitsstunde den Kunden kostet. Er deckt Lohn, Lohnnebenkosten, Gemeinkosten und Gewinn.' },
];

const cache = new Map<string, Term | null>();
/** Passenden Begriff zu einer Beschriftung finden – bei mehreren der mit dem längsten Treffer (z. B. „Nutzbare Gewindetiefe“ vor „Gewindetiefe“). */
export function termFor(label: string): Term | undefined {
  if (cache.has(label)) return cache.get(label) ?? undefined;
  let best: Term | null = null, len = 0;
  for (const t of GLOSSARY) {
    if (t.not?.test(label)) continue;
    const m = t.match.exec(label);
    if (m && m[0].length > len) { best = t; len = m[0].length; }
  }
  cache.set(label, best);
  return best ?? undefined;
}
