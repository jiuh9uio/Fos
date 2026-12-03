/**
 * Fehlersuche für den Hotelbetrieb: typische Störungen in Zimmern, Haustechnik und Netz als Entscheidungsbaum.
 * Erfahrungswissen zur Eingrenzung – keine Herstellerdiagnose. Bewusst ohne Grenz- und Sollwerte: Drücke, Temperaturen
 * und Einstellungen stehen an der Anlage bzw. in der Herstellerunterlage. Gas, Trinkwasser-Installation, Kältekreis und
 * Brandmeldeanlage: nur prüfen und melden, Eingriffe durch den Fachbetrieb.
 */
import type { DiagTree } from './diagnosis';

const EFK = 'Elektrofachkraft';
const SHK = 'SHK-Fachbetrieb';
const KAELTE = 'Kältefachbetrieb';
const FREI = 'Vor Arbeiten an Leuchten, Schaltern und Steckdosen freischalten, gegen Wiedereinschalten sichern und Spannungsfreiheit feststellen – nur als Elektrofachkraft.';

export const HOTEL_TREES: DiagTree[] = [
  /* ---------- Elektro ---------- */
  {
    id: 'licht', title: 'Licht geht nicht an', category: 'Elektro & Licht', safety: FREI, start: 'li1',
    nodes: [
      { id: 'li1', question: 'Ist nur eine Leuchte dunkel oder ist im ganzen Raum (oder mehreren Räumen) kein Strom?', options: [{ label: 'Nur diese Leuchte', next: 'li2' }, { label: 'Ganzer Raum / mehrere Räume', next: 'li5' }] },
      { id: 'li2', question: 'Hat das Zimmer einen Kartenschalter (Energiesparschalter) – steckt eine Karte?', options: [{ label: 'Keine Karte gesteckt', result: { cause: 'Der Kartenschalter schaltet die Zimmerstromkreise ab.', action: 'Karte stecken bzw. Gast darauf hinweisen. Reagiert der Kartenschalter nicht, Kartenschalter prüfen lassen.' } }, { label: 'Karte steckt / kein Kartenschalter', next: 'li3' }] },
      { id: 'li3', question: 'Leuchtmittel tauschen (gleiche Fassung, gleiche Leistung bzw. passende LED). Geht es dann?', options: [{ label: 'Ja', result: { cause: 'Leuchtmittel defekt.', action: 'Erledigt. Leuchtmittel-Typ am Raum notieren und im Lager vorhalten.' } }, { label: 'Nein', next: 'li4' }] },
      { id: 'li4', question: 'Ist es eine LED-Leuchte mit eingebautem Treiber (Trafo), oder hat die Leuchte einen eigenen Trafo / Bewegungsmelder?', options: [{ label: 'Ja, Treiber / Trafo / Melder', result: { cause: 'Treiber, Trafo oder Bewegungsmelder defekt – häufigste Ursache bei LED-Leuchten.', action: 'Freischalten, Typ ablesen und Ersatzteil besorgen oder Leuchte tauschen. Anleitung „Deckenleuchte anschließen“.', qualified: EFK, guide: 'leuchte' } }, { label: 'Nein, einfache Leuchte', result: { cause: 'Schalter, Fassung oder Anschlussklemme defekt bzw. gelockert.', action: 'Freischalten und Schalter, Fassung und Klemmen prüfen. Anleitung „Lichtschalter tauschen“.', qualified: EFK, guide: 'lichtschalter' } }] },
      { id: 'li5', question: 'Ist im Verteiler ein Leitungsschutzschalter oder FI-Schalter ausgelöst?', options: [{ label: 'Ja', result: { cause: 'Schutzeinrichtung hat ausgelöst.', action: 'Einmal wieder einschalten. Löst er erneut aus, die Fehlersuche „Sicherung fliegt raus“ bzw. „FI löst aus“ durchgehen.', link: { path: '/diagnose?baum=ls', label: 'Sicherung fliegt raus' } } }, { label: 'Nein, alles eingeschaltet', result: { cause: 'Möglicherweise Ausfall vor dem Verteiler (Hauptsicherung, Netzbetreiber) oder lockere Verbindung im Verteiler.', action: 'Prüfen, ob andere Bereiche Strom haben. Wenn nicht: Netzbetreiber-Störungsnummer anrufen. Sonst Verteiler prüfen lassen.', qualified: EFK } }] },
    ],
  },
  {
    id: 'steckdose', title: 'Steckdose ohne Strom', category: 'Elektro & Licht', safety: FREI, start: 'sd1',
    nodes: [
      { id: 'sd1', question: 'Funktioniert ein anderes Gerät an dieser Steckdose?', hint: 'Zum Beispiel ein Handy-Ladegerät mit Anzeige.', options: [{ label: 'Ja', result: { cause: 'Das angeschlossene Gerät (bzw. sein Kabel oder Netzteil) ist defekt.', action: 'Gerät aus dem Verkehr ziehen, prüfen lassen (Gerätprüfung) oder ersetzen.' } }, { label: 'Nein', next: 'sd2' }] },
      { id: 'sd2', question: 'Hängt die Steckdose an einem Kartenschalter, Schalter oder einer Zeitschaltung?', options: [{ label: 'Ja / möglich', result: { cause: 'Die Steckdose ist geschaltet und gerade aus.', action: 'Karte stecken bzw. Schalter betätigen. Für Dauergeräte (Minibar, Router) eine ungeschaltete Steckdose nutzen.' } }, { label: 'Nein', next: 'sd3' }] },
      { id: 'sd3', question: 'Haben andere Steckdosen im selben Raum Strom?', options: [{ label: 'Ja', result: { cause: 'Steckdose selbst defekt oder Anschluss gelöst (häufig bei durchgeschleiften Steckdosen).', action: 'Freischalten und Steckdose prüfen bzw. tauschen. Anleitung „Steckdose tauschen“.', qualified: EFK, guide: 'steckdose' } }, { label: 'Nein', result: { cause: 'Stromkreis abgeschaltet – Sicherung oder FI ausgelöst.', action: 'Im Verteiler nachsehen und einmal einschalten. Löst er wieder aus: Fehlersuche „Sicherung fliegt raus“.', link: { path: '/diagnose?baum=ls', label: 'Sicherung fliegt raus' } } }] },
    ],
  },
  {
    id: 'ls', title: 'Sicherung (Leitungsschutzschalter) fliegt raus', category: 'Elektro & Licht', safety: 'Messungen und Arbeiten an der Anlage nur als Elektrofachkraft. Nie einen auslösenden Schutzschalter überbrücken oder durch einen größeren ersetzen.', start: 'ls1',
    nodes: [
      { id: 'ls1', question: 'Löst er sofort beim Einschalten aus – auch wenn alle Geräte im Stromkreis ausgesteckt sind?', options: [{ label: 'Ja, sofort und ohne Geräte', result: { cause: 'Kurzschluss in der festen Installation (Leitung, Dose, Leuchte).', action: 'Stromkreis abgeschaltet lassen, Isolationsmessung und Fehlersuche abschnittsweise.', qualified: EFK } }, { label: 'Nur mit Geräten / nach einer Weile', next: 'ls2' }] },
      { id: 'ls2', question: 'Löst er aus, sobald ein bestimmtes Gerät eingeschaltet wird?', options: [{ label: 'Ja, bei einem bestimmten Gerät', result: { cause: 'Das Gerät hat einen Kurzschluss oder einen sehr hohen Einschaltstrom.', action: 'Gerät aus dem Verkehr ziehen und prüfen lassen (Gerätprüfung).' } }, { label: 'Nein, erst nach einiger Zeit', next: 'ls3' }] },
      { id: 'ls3', question: 'Laufen in diesem Stromkreis mehrere große Verbraucher gleichzeitig (Wasserkocher, Heizlüfter, Föhn, Kaffeemaschine)?', options: [{ label: 'Ja', result: { cause: 'Überlast: Die Summe der Verbraucher ist größer, als der Stromkreis tragen darf.', action: 'Verbraucher auf andere Stromkreise verteilen. Heizlüfter im Zimmer nicht zulassen.' } }, { label: 'Nein', result: { cause: 'Möglicherweise schlechte Klemmstelle (Erwärmung) oder alternder Schutzschalter.', action: 'Klemmstellen im Verteiler und Abzweig prüfen (Wärmebild, Verfärbungen), ggf. Schutzschalter tauschen.', qualified: EFK } }] },
    ],
  },
  /* ---------- Bad & Sanitär, Heizung & Lüftung ---------- */
  {
    id: 'warmwasser', title: 'Kein oder nur lauwarmes Warmwasser im Zimmer', category: 'Bad & Sanitär', safety: 'Verbrühungsgefahr bei Arbeiten an Warmwasser. An der Trinkwasser-Installation und an Gasgeräten nichts einstellen – melden.', start: 'ww1',
    nodes: [
      { id: 'ww1', question: 'Betrifft es nur dieses Zimmer oder mehrere / alle?', options: [{ label: 'Nur dieses Zimmer', next: 'ww2' }, { label: 'Mehrere oder alle', next: 'ww4' }] },
      { id: 'ww2', question: 'Kommt warmes Wasser nach längerem Laufenlassen (eine bis zwei Minuten)?', options: [{ label: 'Ja, nach einer Weile', result: { cause: 'Lange Leitung ohne funktionierende Zirkulation zu diesem Strang, oder Zirkulationsventil zu.', action: 'An die Haustechnik bzw. den SHK-Betrieb melden (Zirkulation, Strangventile). Auch wegen der Trinkwasserhygiene wichtig.', qualified: SHK } }, { label: 'Nein, bleibt kalt / lauwarm', next: 'ww3' }] },
      { id: 'ww3', question: 'Ist es an Dusche und Waschbecken gleich?', options: [{ label: 'Nur an einer Armatur', result: { cause: 'Armatur (Thermostat-Kartusche, Rückflussverhinderer) defekt – kaltes Wasser drückt ins Warme.', action: 'Armatur prüfen bzw. Kartusche tauschen. Anleitung „Aufputz-Duscharmatur tauschen“.', guide: 'duscharmatur' } }, { label: 'An allen Armaturen im Zimmer', result: { cause: 'Absperrung zum Zimmer teilweise zu, Durchlauferhitzer im Zimmer gestört, oder Strangproblem.', action: 'Absperrventile prüfen. Bei elektrischem Durchlauferhitzer: Sicherung und Anzeige prüfen. Sonst melden.', guide: 'durchlauferhitzer' } }] },
      { id: 'ww4', question: 'Zeigt der Warmwasserbereiter / Kessel eine Störung oder ist die Speichertemperatur niedrig?', options: [{ label: 'Störung angezeigt', result: { cause: 'Wärmeerzeuger in Störung.', action: 'Störungscode notieren, einmal entstören (nur wenn die Anleitung das vorsieht). Bei Gasgeruch oder wiederholter Störung: SHK-Betrieb rufen.', qualified: SHK, link: { path: '/diagnose?baum=kessel', label: 'Heizkessel / Therme in Störung' } } }, { label: 'Keine Störung, aber zu kalt', result: { cause: 'Speicher wird nicht genug nachgeheizt (hoher Verbrauch am Morgen, Ladepumpe, Regelung).', action: 'Verbrauchsspitzen beobachten, Speichertemperatur und Ladezeiten vom SHK-Betrieb prüfen lassen.', qualified: SHK } }] },
    ],
  },
  {
    id: 'wasserdruck', title: 'Zu wenig Wasserdruck an einer Zapfstelle', category: 'Bad & Sanitär', safety: 'Vor dem Abschrauben von Strahlreglern und Brauseköpfen den Hahn schließen.', start: 'wd1',
    nodes: [
      { id: 'wd1', question: 'Ist nur eine Zapfstelle betroffen?', options: [{ label: 'Ja, nur eine', next: 'wd2' }, { label: 'Nein, mehrere / das ganze Haus', result: { cause: 'Problem vor den Zapfstellen: Hausfilter verschmutzt, Druckminderer, Störung des Versorgers.', action: 'Hauswasserfilter prüfen bzw. rückspülen, beim Versorger nach Störungen fragen, Druckminderer prüfen lassen.', qualified: SHK } }] },
      { id: 'wd2', question: 'Strahlregler (Perlator) bzw. Brausekopf abschrauben – kommt mehr Wasser?', options: [{ label: 'Ja', result: { cause: 'Strahlregler oder Brausekopf verkalkt.', action: 'Entkalken oder tauschen.' } }, { label: 'Nein', next: 'wd3' }] },
      { id: 'wd3', question: 'Sind die Eckventile unter dem Waschbecken ganz offen?', options: [{ label: 'Nein / unsicher', result: { cause: 'Eckventil teilweise geschlossen oder verkalkt.', action: 'Ganz öffnen; lässt es sich schwer drehen oder ist es undicht: Anleitung „Eckventil tauschen“.', guide: 'eckventil' } }, { label: 'Ja, offen', result: { cause: 'Sieb im Anschlussschlauch oder in der Armatur verstopft, oder Kartusche verkalkt.', action: 'Wasser absperren, Schläuche und Siebe reinigen, ggf. Kartusche tauschen. Anleitung „Waschtischarmatur tauschen“.', guide: 'waschtischarmatur' } }] },
    ],
  },
  {
    id: 'kessel', title: 'Heizkessel / Therme in Störung', category: 'Heizung & Lüftung', safety: 'Bei Gasgeruch: kein Licht und keine Schalter betätigen, kein offenes Feuer, Fenster öffnen, Gebäude verlassen, von draußen den Notdienst des Gasversorgers rufen. Am Gasgerät selbst nichts öffnen oder einstellen.', start: 'ke1',
    nodes: [
      { id: 'ke1', question: 'Riecht es nach Gas?', options: [{ label: 'Ja', result: { cause: 'Möglicher Gasaustritt – Gefahr.', action: 'Sofort die Sicherheitshinweise oben befolgen und den Notdienst rufen. Nichts weiter prüfen.', qualified: 'Gasversorger / SHK-Fachbetrieb' } }, { label: 'Nein', next: 'ke2' }] },
      { id: 'ke2', question: 'Zeigt der Kessel einen Störungscode oder eine Störungslampe?', options: [{ label: 'Ja', next: 'ke3' }, { label: 'Nein, aber er heizt nicht', next: 'ke4' }] },
      { id: 'ke3', question: 'Sieht die Bedienungsanleitung für diesen Code ein Entstören (Reset) durch den Betreiber vor?', hint: 'Code notieren – die Bedeutung steht in der Anleitung des Herstellers.', options: [{ label: 'Ja, einmal entstört – läuft wieder', result: { cause: 'Einmalige Störung (z. B. Zündung).', action: 'Code und Uhrzeit im Gerät dokumentieren. Tritt er öfter auf: SHK-Betrieb informieren.' } }, { label: 'Nein, oder Störung kommt wieder', result: { cause: 'Wiederkehrende Störung am Wärmeerzeuger.', action: 'Nicht mehrfach entstören. SHK-Betrieb mit dem Code rufen.', qualified: SHK } }] },
      { id: 'ke4', question: 'Stimmt der Anlagendruck (Zeiger im markierten Bereich des Manometers)?', options: [{ label: 'Zu niedrig', result: { cause: 'Wasser fehlt in der Heizung – der Kessel schaltet zum Schutz ab.', action: 'Nur nachfüllen, wenn die Anleitung das dem Betreiber erlaubt (Füllschlauch, Systemtrennung). Fällt der Druck immer wieder: Leck suchen lassen.', qualified: SHK } }, { label: 'Im Bereich', result: { cause: 'Regelung, Zeitprogramm, Sommerbetrieb oder Außenfühler.', action: 'Betriebsart, Uhrzeit und Zeitprogramm an der Regelung prüfen. Sonst SHK-Betrieb.' } }] },
    ],
  },
  {
    id: 'heizgeraeusch', title: 'Heizung macht Geräusche', category: 'Heizung & Lüftung', safety: 'Heizkörper und Ventile können heiß sein.', start: 'hg1',
    nodes: [
      { id: 'hg1', question: 'Wie klingt es?', options: [{ label: 'Gluckern, Plätschern', result: { cause: 'Luft im Heizkörper oder in der Anlage.', action: 'Heizkörper entlüften, danach Anlagendruck prüfen. Anleitung „Heizkörper entlüften“.', guide: 'heizkoerper-entlueften' } }, { label: 'Pfeifen, Rauschen am Ventil', next: 'hg2' }, { label: 'Knacken beim Aufheizen / Abkühlen', result: { cause: 'Wärmedehnung der Rohre an Halterungen oder Durchführungen.', action: 'Meist harmlos. Bei starkem Knacken Rohrschellen und Durchführungen prüfen lassen.' } }] },
      { id: 'hg2', question: 'Tritt es auf, wenn wenige Heizkörper offen sind (z. B. nachts)?', options: [{ label: 'Ja', result: { cause: 'Zu hoher Differenzdruck: Pumpe fördert zu stark, Anlage nicht hydraulisch abgeglichen.', action: 'Pumpenstufe bzw. Regelung prüfen und hydraulischen Abgleich durch den SHK-Betrieb.', qualified: SHK } }, { label: 'Nein', result: { cause: 'Thermostatventil oder Voreinstellung am Ventil verschmutzt bzw. falsch eingestellt.', action: 'Thermostatkopf abnehmen, Ventilstift gangbar machen; Voreinstellung prüfen lassen. Anleitung „Thermostatkopf tauschen“.', guide: 'thermostatkopf' } }] },
    ],
  },
  {
    id: 'leck', title: 'Wasser auf dem Boden / Leck', category: 'Bad & Sanitär', safety: 'Bei Wasser in der Nähe von Steckdosen oder Geräten: zuerst den Stromkreis abschalten. Dann Wasser absperren.', start: 'le1',
    nodes: [
      { id: 'le1', question: 'Läuft es noch nach, und lässt es sich absperren (Eckventil, Geräteventil, Wohnungs-/Strangventil)?', options: [{ label: 'Abgesperrt – Leck steht', next: 'le2' }, { label: 'Läuft weiter', result: { cause: 'Leck vor der nächsten Absperrung.', action: 'Nächstgelegene größere Absperrung schließen (Strang, Etage, Hauptabsperrung). Zimmer sperren, SHK-Notdienst rufen, Schaden fotografieren.', qualified: SHK } }] },
      { id: 'le2', question: 'Woher kommt das Wasser?', options: [{ label: 'Unter dem Waschbecken (Schlauch, Siphon)', result: { cause: 'Undichter Anschlussschlauch, Eckventil oder Siphon.', action: 'Verbindungen nachziehen (nur handfest), Dichtungen tauschen. Anleitungen „Siphon tauschen“ / „Eckventil tauschen“.', guide: 'siphon' } }, { label: 'Am WC', result: { cause: 'Spülkasten, Anschluss oder Abdichtung am WC undicht.', action: 'Prüfen, ob es Frisch- oder Abwasser ist; Anschlüsse prüfen. Anleitung „WC-Spülkasten läuft nach“.', guide: 'spuelkasten' } }, { label: 'Dusche / Wanne', result: { cause: 'Silikonfuge oder Abdichtung undicht – Wasser läuft dahinter.', action: 'Fuge erneuern und Untergrund trocknen lassen; bei feuchter Wand Abdichtung prüfen lassen. Anleitung „Silikonfuge erneuern“.', guide: 'silikonfuge' } }, { label: 'Aus der Decke / Wand', result: { cause: 'Leck in einer Leitung oder im Bad darüber.', action: 'Zimmer darüber prüfen, Strom im betroffenen Bereich abschalten, SHK-Betrieb rufen.', qualified: SHK } }] },
    ],
  },
  /* ---------- Bad ---------- */
  {
    id: 'wc-verstopft', title: 'WC verstopft', category: 'Bad & Sanitär', safety: 'Handschuhe tragen. Keine Abflussreiniger mischen – gefährliche Gase möglich.', start: 'wv1',
    nodes: [
      { id: 'wv1', question: 'Steigt das Wasser beim Spülen an oder läuft es nur langsam ab?', options: [{ label: 'Steigt an', next: 'wv2' }, { label: 'Läuft langsam ab', next: 'wv2' }] },
      { id: 'wv2', question: 'Mit Saugglocke mehrmals kräftig pumpen – läuft es danach frei ab?', options: [{ label: 'Ja', result: { cause: 'Verstopfung im WC-Bogen.', action: 'Erledigt. Häufen sich Verstopfungen: Hinweisschild für Gäste.' } }, { label: 'Nein', next: 'wv3' }] },
      { id: 'wv3', question: 'Sind andere Abläufe (Dusche, Waschbecken, Nachbarzimmer) auch betroffen?', options: [{ label: 'Ja', result: { cause: 'Verstopfung in der Fall- oder Grundleitung.', action: 'Zimmer betroffener Strang nicht mehr spülen lassen, Rohrreinigung beauftragen.', qualified: 'Rohrreinigungsbetrieb' } }, { label: 'Nein', result: { cause: 'Fremdkörper im WC oder im Anschluss.', action: 'Mit Spirale (WC-Spirale) arbeiten; hilft das nicht, WC abnehmen lassen. Anleitung „WC tauschen“ zeigt den Aufbau.', guide: 'wc-tauschen' } }] },
    ],
  },
  {
    id: 'geruch', title: 'Geruch im Bad', category: 'Bad & Sanitär', safety: 'Bei Gasgeruch: sofort die Fehlersuche „Heizkessel / Therme in Störung“ bzw. die Notfallhinweise befolgen.', start: 'ge1',
    nodes: [
      { id: 'ge1', question: 'Wurde das Bad / die Dusche länger nicht benutzt?', options: [{ label: 'Ja', result: { cause: 'Geruchsverschluss ausgetrocknet.', action: 'Alle Abläufe kurz laufen lassen (auch Bodenablauf). In selten belegten Zimmern regelmäßig spülen.' } }, { label: 'Nein', next: 'ge2' }] },
      { id: 'ge2', question: 'Gluckert es beim Ablaufen, oder riecht es nach Benutzung anderer Bäder?', options: [{ label: 'Ja', result: { cause: 'Entlüftung der Leitung gestört – der Siphon wird leergesaugt.', action: 'Lüftungsventil bzw. Dachentlüftung prüfen lassen.', qualified: SHK } }, { label: 'Nein', next: 'ge3' }] },
      { id: 'ge3', question: 'Läuft der Badlüfter?', options: [{ label: 'Nein', result: { cause: 'Lüfter defekt – Feuchtigkeit und Gerüche bleiben im Bad.', action: 'Fehlersuche „Badlüfter läuft nicht“.', link: { path: '/diagnose?baum=badluefter', label: 'Badlüfter läuft nicht' } } }, { label: 'Ja', result: { cause: 'Verschmutzter Siphon oder Silikonfuge (Ablagerungen, Schimmel).', action: 'Siphon reinigen, Fugen prüfen. Anleitungen „Siphon tauschen“ / „Silikonfuge erneuern“.', guide: 'siphon' } }] },
    ],
  },
  {
    id: 'badluefter', title: 'Badlüfter läuft nicht', category: 'Heizung & Lüftung', safety: FREI, start: 'bl1',
    nodes: [
      { id: 'bl1', question: 'Läuft der Lüfter mit dem Licht oder über einen eigenen Schalter / Feuchtesensor?', options: [{ label: 'Mit dem Licht', next: 'bl2' }, { label: 'Eigener Schalter / Sensor / Dauerbetrieb', next: 'bl2' }] },
      { id: 'bl2', question: 'Hört man ein Brummen, aber das Flügelrad dreht nicht?', options: [{ label: 'Ja, brummt', result: { cause: 'Flügelrad blockiert oder Lager fest.', action: 'Freischalten, Abdeckung ab, Flügelrad und Gitter reinigen. Dreht es schwer: Lüftereinsatz tauschen.', qualified: EFK } }, { label: 'Nein, ganz still', next: 'bl3' }] },
      { id: 'bl3', question: 'Hat der Lüfter einen Nachlauf – läuft er nach dem Ausschalten des Lichts an?', options: [{ label: 'Ja, läuft nur nach', result: { cause: 'Einschaltverzögerung eingestellt (normal bei vielen Modellen).', action: 'Kein Fehler. Verzögerung bei Bedarf am Gerät einstellen.' } }, { label: 'Nein, nie', result: { cause: 'Keine Spannung am Lüfter (Sicherung, Schalter) oder Motor / Steuerung defekt.', action: 'Freischalten, Anschluss und Steuerung prüfen, Einsatz tauschen. Filter gleich mit wechseln.', qualified: EFK } }] },
    ],
  },
  /* ---------- Zimmertechnik ---------- */
  {
    id: 'minibar', title: 'Minibar / Kühlschrank kühlt nicht', category: 'Zimmer & Geräte', safety: 'Kältekreis nicht öffnen. Vor dem Abtauen Stecker ziehen.', start: 'mb1',
    nodes: [
      { id: 'mb1', question: 'Hat das Gerät Strom (Innenlicht, Anzeige)?', options: [{ label: 'Nein', result: { cause: 'Keine Spannung – oft hängt die Minibar am Kartenschalter.', action: 'An eine ungeschaltete Steckdose anschließen, Stecker und Sicherung prüfen. Fehlersuche „Steckdose ohne Strom“.', link: { path: '/diagnose?baum=steckdose', label: 'Steckdose ohne Strom' } } }, { label: 'Ja', next: 'mb2' }] },
      { id: 'mb2', question: 'Ist es eine Absorber-Minibar (lautlos, wird hinten warm) oder ein Kompressorgerät (brummt)?', options: [{ label: 'Absorber (lautlos)', next: 'mb3' }, { label: 'Kompressor (brummt)', next: 'mb4' }] },
      { id: 'mb3', question: 'Wird die Rückseite (Kühlaggregat) warm und ist hinten genug Luft zum Abziehen der Wärme?', options: [{ label: 'Rückseite bleibt kalt', result: { cause: 'Heizpatrone oder Thermostat des Absorbers defekt.', action: 'Gerät austauschen bzw. Herstellerservice – eine Reparatur lohnt selten.' } }, { label: 'Warm, aber Luft fehlt / Schrank eng', result: { cause: 'Die Wärme kann nicht abziehen – Absorber kühlen dann kaum.', action: 'Lüftungsöffnungen im Möbel freimachen, Abstand nach hinten herstellen, Staub entfernen.' } }] },
      { id: 'mb4', question: 'Läuft der Kompressor und ist das Innere stark vereist?', options: [{ label: 'Stark vereist', result: { cause: 'Vereisung, oft durch undichte Türdichtung.', action: 'Abtauen, Türdichtung prüfen und ggf. tauschen.' } }, { label: 'Kompressor läuft nicht / klickt nur', result: { cause: 'Kompressor oder Anlaufrelais defekt, oder Kältemittel fehlt.', action: 'Gerät tauschen bzw. Kältefachbetrieb.', qualified: KAELTE } }] },
    ],
  },
  {
    id: 'klima', title: 'Klimagerät kühlt nicht', category: 'Zimmer & Geräte', safety: 'Kältekreis nicht öffnen. Vor Arbeiten am Innengerät freischalten.', start: 'kl1',
    nodes: [
      { id: 'kl1', question: 'Steht die Fernbedienung auf Kühlen und ist die Solltemperatur unter der Raumtemperatur?', options: [{ label: 'Nein / falscher Modus', result: { cause: 'Bedienung: Modus Heizen, Lüften oder Entfeuchten, oder Sollwert zu hoch.', action: 'Modus „Kühlen“ wählen, Batterien der Fernbedienung prüfen. Gäste-Kurzanleitung ins Zimmer legen.' } }, { label: 'Ja', next: 'kl2' }] },
      { id: 'kl2', question: 'Ist ein Fenster oder die Balkontür offen (Fensterkontakt)?', options: [{ label: 'Ja', result: { cause: 'Fensterkontakt schaltet das Gerät ab.', action: 'Fenster schließen.' } }, { label: 'Nein', next: 'kl3' }] },
      { id: 'kl3', question: 'Sind die Filter im Innengerät sauber?', options: [{ label: 'Verschmutzt', result: { cause: 'Verschmutzte Filter – kaum Luft, Vereisung möglich.', action: 'Filter reinigen (laut Herstelleranleitung), Intervall in die Wartung aufnehmen.', link: { path: '/inventar', label: 'Wartung anlegen' } } }, { label: 'Sauber', result: { cause: 'Außengerät, Kältemittelmenge oder Regelung.', action: 'Prüfen, ob das Außengerät läuft und frei steht; Fehlercode notieren; Kältefachbetrieb.', qualified: KAELTE } }] },
    ],
  },
  {
    id: 'fernseher', title: 'Fernseher: kein Bild oder kein Sender', category: 'Zimmer & Geräte', safety: 'Netzstecker ziehen, bevor Kabel an der Rückseite getauscht werden.', start: 'tv1',
    nodes: [
      { id: 'tv1', question: 'Geht der Fernseher an (Standby-Lampe, Bild/Logo)?', options: [{ label: 'Nein', result: { cause: 'Kein Strom (Kartenschalter, Steckdose) oder Fernbedienung leer.', action: 'Am Gerät selbst einschalten, Batterien tauschen, Steckdose prüfen.', link: { path: '/diagnose?baum=steckdose', label: 'Steckdose ohne Strom' } } }, { label: 'Ja', next: 'tv2' }] },
      { id: 'tv2', question: 'Meldung „Kein Signal“ / „Keine Sender“?', options: [{ label: 'Ja', next: 'tv3' }, { label: 'Nein, Bild ist da, aber falsche Quelle / Menü', result: { cause: 'Falsche Quelle (HDMI statt TV) oder Gast hat das Hotelmenü verstellt.', action: 'Quelle auf TV stellen; bei Hotel-TVs den Hotelmodus laut Herstelleranleitung wiederherstellen.' } }] },
      { id: 'tv3', question: 'Betrifft es mehrere Zimmer?', options: [{ label: 'Ja', result: { cause: 'Zentrale Versorgung gestört (SAT-Anlage, Verstärker, IPTV-Server, Netz).', action: 'Kopfstelle / Verstärker / Netzwerk prüfen; bei IPTV „Internet & Hausnetz“ ansehen.', link: { path: '/internet', label: 'Internet & Hausnetz' } } }, { label: 'Nein, nur hier', result: { cause: 'Antennen- oder Netzwerkkabel lose oder defekt, oder Senderliste gelöscht.', action: 'Kabel an Fernseher und Dose prüfen, Sendersuchlauf bzw. Senderliste laut Hotelmodus neu laden.' } }] },
    ],
  },
  {
    id: 'tuerschloss', title: 'Zimmertür öffnet nicht (Kartenschloss)', category: 'Zimmer & Geräte', safety: 'Bei eingeschlossenen Personen oder Rauch nicht lange suchen: Notöffnung bzw. Notdienst.', start: 'ts1',
    nodes: [
      { id: 'ts1', question: 'Was zeigt das Schloss beim Vorhalten der Karte?', options: [{ label: 'Grün, aber Klinke greift nicht', result: { cause: 'Mechanik: Falle klemmt am Schließblech oder Kupplung defekt.', action: 'Tür andrücken und erneut versuchen; Schließblech und Spalt prüfen. Anleitung „Zimmertür einstellen“.', guide: 'zimmertuer-einstellen' } }, { label: 'Rot', next: 'ts2' }, { label: 'Gar keine Reaktion', result: { cause: 'Batterien des Schlosses leer.', action: 'Notöffnung laut Hersteller (Notschlüssel / Programmiergerät), dann Batterien tauschen und das Tauschintervall in die Wartung aufnehmen.', link: { path: '/inventar', label: 'Wartung anlegen' } } }] },
      { id: 'ts2', question: 'Funktioniert eine neu codierte Karte?', options: [{ label: 'Ja', result: { cause: 'Karte abgelaufen, falsch codiert oder entmagnetisiert (Handy daneben).', action: 'Neue Karte an der Rezeption codieren.' } }, { label: 'Nein', result: { cause: 'Schloss nicht mehr mit dem System abgeglichen (Uhrzeit, Programmierung) oder Leser defekt.', action: 'Schloss mit dem Programmiergerät neu einlesen bzw. Uhrzeit setzen; sonst Herstellerservice.' } }] },
    ],
  },
  {
    id: 'rauchmelder', title: 'Rauchmelder piept', category: 'Zimmer & Geräte', safety: 'Ist Rauch oder Brandgeruch da: das ist ein Alarm, kein Gerätefehler – Brandschutzordnung befolgen. Melder einer Brandmeldeanlage nicht selbst abnehmen.', start: 'rm1',
    nodes: [
      { id: 'rm1', question: 'Ist es ein einzelner Batterie-Melder oder Teil einer Brandmeldeanlage (vernetzt, an der Zentrale)?', options: [{ label: 'Brandmeldeanlage', result: { cause: 'Meldung an der Brandmeldezentrale.', action: 'Anzeige an der Zentrale ablesen und nach der Betriebsanweisung handeln; Errichter bzw. Wartungsfirma informieren.', qualified: 'Fachfirma für Brandmeldeanlagen' } }, { label: 'Einzelner Melder', next: 'rm2' }] },
      { id: 'rm2', question: 'Piept er kurz alle paar Minuten (einzelner Piepton)?', options: [{ label: 'Ja, kurzes Piepen', result: { cause: 'Batterie schwach oder Melder am Ende seiner Lebensdauer.', action: 'Batterie bzw. Melder tauschen (Herstellungsdatum auf dem Melder). Prüfung in die Wartung aufnehmen.', link: { path: '/inventar', label: 'Wartung anlegen' } } }, { label: 'Nein, Dauerton ohne Rauch', result: { cause: 'Fehlalarm durch Dampf (Dusche), Staub oder Insekten.', action: 'Raum lüften, Melder mit der Prüftaste quittieren; bei Wiederholung Melder reinigen oder tauschen, Abstand zur Badtür prüfen.' } }] },
    ],
  },
  /* ---------- Netz ---------- */
  {
    id: 'internet-weg', title: 'Internet im ganzen Haus weg', category: 'Internet & Telefon', safety: 'Beim Neustart der FRITZ!Box fallen Internet, WLAN und Telefon für einige Minuten aus.', start: 'iw1',
    nodes: [
      { id: 'iw1', question: 'Was sagt die Live-Prüfung – ist das Internet von diesem Gerät aus erreichbar?', check: 'internet', options: [{ label: 'Ja, erreichbar', result: { cause: 'Das Internet ist da; das Problem liegt beim einzelnen Gerät oder im WLAN dort.', action: 'Fehlersuche „WLAN im Zimmer schlecht“.', link: { path: '/diagnose?baum=wlan', label: 'WLAN im Zimmer schlecht' } } }, { label: 'Nein', next: 'iw2' }] },
      { id: 'iw2', question: 'Leuchtet an der FRITZ!Box die Lampe „Internet“ bzw. „Power/DSL“ dauerhaft?', options: [{ label: 'Nein, blinkt / aus', next: 'iw3' }, { label: 'Ja, leuchtet', result: { cause: 'Verbindung zum Anbieter steht, aber Netz im Haus oder DNS gestört.', action: 'Unter „Internet & Hausnetz“ die Verbindung neu aufbauen lassen; hilft das nicht, Switch und Kabel zum Router prüfen.', link: { path: '/internet', label: 'Internet & Hausnetz' } } }] },
      { id: 'iw3', question: 'Nach dem Neustart der Box (einige Minuten warten) – wieder da?', options: [{ label: 'Ja', result: { cause: 'Vorübergehende Störung der Box oder der Verbindung.', action: 'Im Ausfallprotokoll festhalten; bei Häufung Anbieter informieren.', link: { path: '/internet', label: 'Ausfallprotokoll' } } }, { label: 'Nein', result: { cause: 'Störung beim Anbieter oder an der Leitung.', action: 'Störungsstelle des Anbieters anrufen (Kundennummer bereithalten), Störungsmeldung auf deren Website prüfen. Gäste informieren.' } }] },
    ],
  },
  {
    id: 'wlan', title: 'WLAN im Zimmer schlecht oder weg', category: 'Internet & Telefon', safety: 'Access Points nicht während des Betriebs verstellen, wenn Gäste im Netz sind – kurz ankündigen.', start: 'wl1',
    nodes: [
      { id: 'wl1', question: 'Betrifft es nur ein Gerät (Gast-Handy) oder alle Geräte im Zimmer?', options: [{ label: 'Nur ein Gerät', result: { cause: 'Gerät hat altes Passwort gespeichert, Energiesparmodus oder hängt am falschen Netz.', action: 'Netz auf dem Gerät „vergessen“ und neu verbinden (QR-Aushang). WLAN-Aushang prüfen.', link: { path: '/internet', label: 'Gäste-WLAN-Aushang' } } }, { label: 'Alle Geräte im Zimmer', next: 'wl2' }] },
      { id: 'wl2', question: 'Ist der nächste Access Point / Repeater an (Lampe) und in der Geräteliste zu sehen?', options: [{ label: 'Aus / nicht zu finden', result: { cause: 'Access Point ohne Strom (Netzteil, PoE-Switch) oder abgestürzt.', action: 'Strom bzw. Netzwerkkabel prüfen, Gerät neu starten. Unter „Geräte im Netz“ nachsehen.', link: { path: '/internet', label: 'Geräte im Netz' } } }, { label: 'Läuft', result: { cause: 'Zu weit entfernt oder dicke Wände, Kanal überlastet.', action: 'Signal im Zimmer messen (Handy-App), Standort oder zusätzlichen Access Point planen; Kanalwahl in der Box automatisch lassen.' } }] },
    ],
  },
  {
    id: 'telefon', title: 'Zimmertelefon ohne Funktion', category: 'Internet & Telefon', safety: 'Bei Ausfall der Notrufmöglichkeit Gäste informieren.', start: 'te1',
    nodes: [
      { id: 'te1', question: 'Ist im Hörer ein Freizeichen?', options: [{ label: 'Kein Ton, Display aus', result: { cause: 'Telefon ohne Strom bzw. Kabel gezogen (IP-Telefone brauchen Netzteil oder PoE).', action: 'Kabel und Netzteil prüfen; bei IP-Telefon in „Geräte im Netz“ nachsehen.', link: { path: '/internet', label: 'Geräte im Netz' } } }, { label: 'Ton ist da, aber Anrufe gehen nicht', next: 'te2' }] },
      { id: 'te2', question: 'Gehen andere Zimmertelefone?', options: [{ label: 'Nein, alle betroffen', result: { cause: 'Telefonanlage oder Anschluss gestört (bei Internettelefonie auch das Internet).', action: 'Internet prüfen, Telefonanlage neu starten; sonst Anbieter / Errichter.', link: { path: '/diagnose?baum=internet-weg', label: 'Internet im ganzen Haus weg' } } }, { label: 'Ja, nur hier', result: { cause: 'Nebenstelle falsch eingestellt oder Telefon defekt.', action: 'Telefon tauschen bzw. Nebenstelle in der Anlage prüfen.' } }] },
    ],
  },
  /* ---------- Türen & Fenster ---------- */
  {
    id: 'fenster-zu', title: 'Fenster lässt sich nicht schließen / kippt', category: 'Türen & Fenster', safety: 'Ein Flügel, der aus dem oberen Lager kippt, kann herausfallen – festhalten und zu zweit arbeiten.', start: 'fz1',
    nodes: [
      { id: 'fz1', question: 'Hängt der Flügel nur noch im unteren Lager (Fehlbedienung: gleichzeitig gekippt und gedreht)?', options: [{ label: 'Ja', result: { cause: 'Fehlbedienungssperre – der Flügel ist aus der Schere gerutscht.', action: 'Flügel oben an den Rahmen drücken, Griff in Kippstellung, dann in Schließstellung drehen. Danach Funktion prüfen.' } }, { label: 'Nein', next: 'fz2' }] },
      { id: 'fz2', question: 'Schleift der Flügel unten oder trifft er die Schließteile nicht?', options: [{ label: 'Ja', result: { cause: 'Flügel abgesackt.', action: 'Am Ecklager bzw. Scherenlager mit Inbus nachstellen (Herstelleranleitung des Beschlags).' } }, { label: 'Nein, Griff geht schwer', result: { cause: 'Beschlag schwergängig oder Griff defekt.', action: 'Beschlag an den beweglichen Teilen ölen bzw. fetten, Griff tauschen. Anleitung „Fensterdichtung erneuern“ für die Dichtung.', guide: 'fensterdichtung' } }] },
    ],
  },
  {
    id: 'rollladen', title: 'Rollladen klemmt oder geht nicht hoch', category: 'Türen & Fenster', safety: 'Elektrische Rollläden vor Arbeiten am Motor oder Schalter freischalten. Panzer nicht mit Gewalt hochdrücken.', start: 'ro1',
    nodes: [
      { id: 'ro1', question: 'Ist der Rollladen per Gurt oder elektrisch?', options: [{ label: 'Gurt', next: 'ro2' }, { label: 'Elektrisch', next: 'ro3' }] },
      { id: 'ro2', question: 'Ist der Gurt gerissen oder ausgefranst, bzw. zieht der Gurtwickler nicht mehr ein?', options: [{ label: 'Ja', result: { cause: 'Gurt verschlissen oder Feder im Gurtwickler schwach.', action: 'Gurt bzw. Gurtwickler tauschen. Anleitung „Rollladengurt tauschen“.', guide: 'rollladengurt' } }, { label: 'Nein, Panzer hängt schief / klemmt', result: { cause: 'Panzer in der Führungsschiene verkantet oder Lamelle ausgehakt.', action: 'Panzer vorsichtig ablassen, Führungsschienen säubern, verschobene Lamellen zurückschieben.' } }] },
      { id: 'ro3', question: 'Hört man den Motor beim Drücken des Schalters?', options: [{ label: 'Ja, er brummt / läuft', result: { cause: 'Panzer blockiert (Frost, Fremdkörper) oder Verbindung Welle–Panzer gelöst.', action: 'Schalter sofort loslassen, Blockade suchen; bei gelösten Aufhängefedern Kasten öffnen lassen.' } }, { label: 'Nein, nichts', result: { cause: 'Keine Spannung, Schalter defekt oder Motor-Thermoschutz hat nach vielen Fahrten abgeschaltet.', action: 'Einige Minuten abkühlen lassen; sonst Sicherung und Schalter prüfen bzw. Motor tauschen.', qualified: EFK } }] },
    ],
  },
  {
    id: 'waschmaschine', title: 'Waschmaschine pumpt nicht ab', category: 'Zimmer & Geräte', safety: 'Netzstecker ziehen und Wasserhahn schließen. Beim Öffnen des Flusensiebs läuft Restwasser aus – Lappen und flache Schale bereitlegen.', start: 'wm1',
    nodes: [
      { id: 'wm1', question: 'Steht das Wasser in der Trommel nach Programmende?', options: [{ label: 'Ja', next: 'wm2' }, { label: 'Nein, aber Wäsche sehr nass', result: { cause: 'Schleudern ausgelassen (Unwucht, kleine Beladung) oder Programm ohne Schleudern.', action: 'Wäsche verteilen und ein Schleuderprogramm starten.' } }] },
      { id: 'wm2', question: 'Flusensieb (unten vorn) öffnen und reinigen – pumpt sie danach ab?', options: [{ label: 'Ja', result: { cause: 'Flusensieb verstopft (Münzen, Haarnadeln, Flusen).', action: 'Erledigt. Sieb regelmäßig reinigen – Intervall in die Wartung aufnehmen.', link: { path: '/inventar', label: 'Wartung anlegen' } } }, { label: 'Nein', result: { cause: 'Ablaufschlauch geknickt oder verstopft, Siphon-Anschluss verstopft oder Laugenpumpe defekt.', action: 'Schlauch und Anschluss prüfen; summt die Pumpe nur, Pumpe tauschen. Anleitung „Waschmaschine anschließen“.', guide: 'waschmaschine' } }] },
    ],
  },
];
