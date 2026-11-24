/**
 * Diagnosebäume: strukturierte Fehlersuche als Entscheidungsbaum.
 * Inhalte sind Erfahrungswissen zur systematischen Eingrenzung – keine Herstellerdiagnose und
 * keine Freigabe. Schritte, die eine Qualifikation voraussetzen, sind gekennzeichnet (`qualified`).
 */
import { HOTEL_TREES } from './diagnosisHotel';

export interface DiagOption { label: string; next?: string; result?: DiagResult }
/** `check`: an dieser Stelle zeigt die Seite eine Live-Prüfung (z. B. Internet erreichbar?). */
export interface DiagNode { id: string; question: string; hint?: string; qualified?: string; check?: 'internet'; options: DiagOption[] }
/** `guide`: passende Anleitung (ID aus guides.ts); `link`: weiterführende Seite der App. */
export interface DiagResult { cause: string; action: string; qualified?: string; guide?: string; link?: { path: string; label: string } }
export interface DiagTree { id: string; title: string; category: string; safety: string; start: string; nodes: DiagNode[] }

const EFK = 'Elektrofachkraft';
const SHK = 'SHK-Fachbetrieb';

/** Feste Reihenfolge der Bereiche auf der Startseite der Fehlersuche. */
export const DIAG_CATEGORIES = ['Elektro & Licht', 'Wasser & Heizung', 'Bad & Sanitär', 'Zimmer & Geräte', 'Internet & Telefon', 'Türen & Fenster', 'Maschinen & Lüftung'] as const;

export const DIAG_NOTE = 'Die Diagnosehilfe grenzt Ursachen systematisch ein. Sie ersetzt weder die Herstellerunterlagen noch die Beurteilung durch eine qualifizierte Person. Vor Arbeiten an elektrischen Anlagen freischalten und Spannungsfreiheit feststellen; an Gas-, Trinkwasser- und Druckanlagen nur im Rahmen der eigenen Qualifikation arbeiten.';

const TECH_TREES: DiagTree[] = [
  {
    id: 'motor', title: 'Elektromotor startet nicht', category: 'Maschinen & Lüftung',
    safety: 'Messungen unter Spannung und Arbeiten im Klemmenkasten nur durch Elektrofachkräfte. Vor mechanischen Prüfungen freischalten und gegen Wiedereinschalten sichern.',
    start: 'm1',
    nodes: [
      { id: 'm1', question: 'Reagiert der Motor überhaupt (Brummen, Zucken, Schütz zieht an)?', options: [{ label: 'Nein, keine Reaktion', next: 'm2' }, { label: 'Ja, er brummt, läuft aber nicht an', next: 'm5' }, { label: 'Er läuft kurz an und schaltet ab', next: 'm8' }] },
      { id: 'm2', question: 'Sind Sicherung, Leitungsschutzschalter und Hauptschalter eingeschaltet?', hint: 'Auch Not-Aus, Reparaturschalter und Schlüsselschalter prüfen.', options: [{ label: 'Etwas war aus oder ausgelöst', next: 'm3' }, { label: 'Alles eingeschaltet', next: 'm4' }] },
      { id: 'm3', question: 'Löst die Schutzeinrichtung nach dem Wiedereinschalten sofort wieder aus?', options: [{ label: 'Ja, sofort', result: { cause: 'Kurzschluss oder Erdschluss in Motor, Zuleitung oder Schaltgerät.', action: 'Nicht erneut einschalten. Anlage freischalten, Isolations- und Durchgangsmessung von Zuleitung und Wicklung.', qualified: EFK } }, { label: 'Nein, der Motor läuft wieder', result: { cause: 'Einmalige Auslösung, z. B. durch Überlast, Anlaufstrom oder Schalthandlung.', action: 'Beobachten. Bei Wiederholung Stromaufnahme messen und mit dem Typenschild vergleichen; Ursache der Überlast suchen.' } }] },
      { id: 'm4', question: 'Hat der Motorschutzschalter oder das Überlastrelais ausgelöst (Anzeige, Reset-Taste)?', options: [{ label: 'Ja', next: 'm8' }, { label: 'Nein', next: 'm4b' }] },
      { id: 'm4b', question: 'Liegt an den Motorklemmen Spannung an, wenn eingeschaltet ist?', qualified: EFK, options: [{ label: 'Keine oder nicht alle Phasen', result: { cause: 'Unterbrechung im Leistungs- oder Steuerkreis: Schütz, Schalter, Klemmstelle, Steuersicherung, Freigabesignal.', action: 'Steuerkette von der Einspeisung zum Motor Schritt für Schritt messen; Schützspule und Hilfskontakte prüfen.', qualified: EFK } }, { label: 'Alle Phasen vorhanden', result: { cause: 'Motor selbst defekt: Wicklungsunterbrechung, Sternpunkt-/Brückenfehler im Klemmbrett.', action: 'Wicklungswiderstände und Isolationswiderstand messen, Klemmbrettbrücken mit dem Typenschild vergleichen; Motor instand setzen oder tauschen.', qualified: EFK } }] },
      { id: 'm5', question: 'Lässt sich die Welle im freigeschalteten Zustand von Hand drehen?', hint: 'Vorher freischalten und gegen Wiedereinschalten sichern.', options: [{ label: 'Nein, sie ist blockiert', next: 'm6' }, { label: 'Ja, leichtgängig', next: 'm7' }] },
      { id: 'm6', question: 'Dreht die Welle frei, wenn die angetriebene Maschine abgekuppelt ist?', options: [{ label: 'Ja', result: { cause: 'Blockade in der angetriebenen Maschine (Pumpe, Lüfter, Getriebe, Fremdkörper).', action: 'Arbeitsmaschine prüfen und Blockade beseitigen; Lager und Laufrad kontrollieren.' } }, { label: 'Nein', result: { cause: 'Motorlager festgefressen oder Läufer schleift.', action: 'Lager erneuern bzw. Motor instand setzen lassen.' } }] },
      { id: 'm7', question: 'Ist es ein Drehstrommotor oder ein Wechselstrommotor mit Kondensator?', options: [{ label: 'Drehstrommotor', result: { cause: 'Phasenausfall: Der Motor erhält nur zwei Phasen (Sicherung, Schützkontakt, Klemmstelle).', action: 'Sofort ausschalten – Wicklung überhitzt. Alle drei Phasen bis zur Motorklemme messen.', qualified: EFK } }, { label: 'Wechselstrommotor mit Kondensator', result: { cause: 'Anlauf- oder Betriebskondensator defekt, seltener Fliehkraftschalter oder Hilfswicklung.', action: 'Kondensator nach Typenschildangabe prüfen und gleichwertig ersetzen (Kapazität, Spannung).', qualified: EFK } }] },
      { id: 'm8', question: 'Ist die Stromaufnahme im Betrieb höher als der Nennstrom laut Typenschild?', qualified: EFK, options: [{ label: 'Ja, zu hoch', result: { cause: 'Überlast: schwergängige Maschine, zu hohe Förderleistung, Unterspannung oder falsche Schaltung (Stern/Dreieck).', action: 'Mechanik und Betriebspunkt prüfen, Spannung messen, Schaltung mit Typenschild vergleichen. Motorschutz auf Nennstrom einstellen – nicht höher.', qualified: EFK } }, { label: 'Nein, im Rahmen', result: { cause: 'Motorschutz falsch eingestellt oder defekt, zu häufiges Schalten, unzureichende Kühlung (Lüfter, verschmutzte Rippen).', action: 'Einstellung mit dem Typenschild vergleichen, Kühlung reinigen, Schalthäufigkeit prüfen.' } }, { label: 'Kann ich nicht messen', result: { cause: 'Überlast oder Motorschutz – ohne Strommessung nicht unterscheidbar.', action: 'Stromaufnahme messen lassen.', qualified: EFK } }] },
    ],
  },
  {
    id: 'rcd', title: 'Fehlerstrom-Schutzschalter (FI/RCD) löst aus', category: 'Elektro & Licht',
    safety: 'Einen auslösenden Fehlerstrom-Schutzschalter niemals überbrücken oder festhalten. Messungen an der Anlage nur durch Elektrofachkräfte.',
    start: 'r1',
    nodes: [
      { id: 'r1', question: 'Lässt sich der Schalter wieder einschalten?', options: [{ label: 'Nein, er fällt sofort', next: 'r2' }, { label: 'Ja, löst aber später wieder aus', next: 'r4' }] },
      { id: 'r2', question: 'Alle Leitungsschutzschalter hinter dem FI ausschalten. Hält der FI jetzt?', options: [{ label: 'Ja', next: 'r3' }, { label: 'Nein', result: { cause: 'Fehler im FI selbst oder in der Verdrahtung dahinter (z. B. N-Leiter mit Erdverbindung in der Verteilung).', action: 'Verteilung prüfen und Isolationsmessung durchführen.', qualified: EFK } }] },
      { id: 'r3', question: 'Sicherungen einzeln wieder einschalten. Löst der FI bei einem bestimmten Stromkreis aus?', options: [{ label: 'Ja, bei einem Stromkreis', next: 'r3b' }, { label: 'Nein, erst wenn mehrere an sind', result: { cause: 'Summe mehrerer kleiner Ableitströme (viele Netzteile, Geräte mit Filtern) erreicht die Auslöseschwelle.', action: 'Stromkreise auf mehrere FI aufteilen; Ableitströme messen lassen.', qualified: EFK } }] },
      { id: 'r3b', question: 'In diesem Stromkreis alle Geräte ausstecken. Hält der FI dann?', options: [{ label: 'Ja', result: { cause: 'Ein angeschlossenes Gerät hat einen Isolationsfehler (häufig Heizstäbe in Waschmaschine, Boiler, Geschirrspüler; feuchte Außengeräte).', action: 'Geräte einzeln wieder einstecken, bis der FI fällt. Defektes Gerät außer Betrieb nehmen und prüfen lassen.' } }, { label: 'Nein', result: { cause: 'Isolationsfehler in der festen Installation: beschädigte Leitung, feuchte Abzweigdose, Außensteckdose, angebohrte Leitung.', action: 'Stromkreis ausgeschaltet lassen. Isolationsmessung und Fehlersuche in der Installation.', qualified: EFK } }] },
      { id: 'r4', question: 'Tritt die Auslösung in einem erkennbaren Zusammenhang auf?', options: [{ label: 'Bei Regen oder Feuchtigkeit', result: { cause: 'Feuchtigkeit in Außeninstallation, Gartenleitung, Außenleuchte oder Abzweigdose.', action: 'Außenstromkreise einzeln abschalten und beobachten; betroffene Teile trocknen, abdichten oder erneuern.', qualified: EFK } }, { label: 'Wenn ein bestimmtes Gerät läuft', result: { cause: 'Isolationsfehler oder hoher Ableitstrom dieses Geräts, oft erst im warmen Zustand.', action: 'Gerät außer Betrieb nehmen und prüfen lassen.' } }, { label: 'Unregelmäßig, ohne Muster', result: { cause: 'Sporadischer Isolationsfehler, Ableitströme, Überspannungen oder gealterter FI.', action: 'Betroffenen Stromkreis durch Abschalten eingrenzen und Auslösezeitpunkte notieren. Anlage messen lassen.', qualified: EFK } }] },
    ],
  },
  {
    id: 'heizkoerper', title: 'Heizkörper wird nicht warm', category: 'Wasser & Heizung',
    safety: 'Heizungswasser kann heiß sein und unter Druck stehen. Arbeiten am Wärmeerzeuger, an Gasleitungen und am Sicherheitsventil nur durch den Fachbetrieb.',
    start: 'h1',
    nodes: [
      { id: 'h1', question: 'Sind alle Heizkörper kalt oder nur einzelne?', options: [{ label: 'Alle', next: 'h2' }, { label: 'Nur einzelne', next: 'h5' }] },
      { id: 'h2', question: 'Läuft der Wärmeerzeuger (Vorlauf am Kessel warm, keine Störanzeige)?', options: [{ label: 'Störung oder Kessel kalt', result: { cause: 'Störung am Wärmeerzeuger: Brennerstörung, Brennstoffmangel, Regelung, Sicherheitsabschaltung.', action: 'Störcode ablesen, Betriebsart und Brennstoff prüfen, einmal entstören. Bei Wiederholung Fachbetrieb.', qualified: SHK } }, { label: 'Kessel warm', next: 'h3' }] },
      { id: 'h3', question: 'Stimmt der Anlagendruck am Manometer (im grünen bzw. markierten Bereich)?', options: [{ label: 'Zu niedrig', result: { cause: 'Wassermangel: Die Anlage hat Wasser verloren oder das Ausdehnungsgefäß hat zu wenig Vordruck.', action: 'Nach Herstellerangabe nachfüllen und entlüften. Bei wiederholtem Druckverlust Leckage und Ausdehnungsgefäß prüfen lassen.', qualified: SHK } }, { label: 'In Ordnung', next: 'h4' }] },
      { id: 'h4', question: 'Läuft die Umwälzpumpe (Vibration, Anzeige, Rücklauf wird warm)?', options: [{ label: 'Nein', result: { cause: 'Pumpe steht: keine Spannung, blockiert oder defekt; oder die Regelung fordert keine Wärme an (Sommerbetrieb, Zeitprogramm).', action: 'Betriebsart und Zeitprogramm prüfen. Pumpe nach Herstelleranleitung deblockieren; elektrische Prüfung durch Fachkraft.', qualified: SHK } }, { label: 'Ja', result: { cause: 'Mischer oder Umschaltventil steht falsch (z. B. auf Warmwasserbereitung), oder Luft in der Anlage.', action: 'Stellung von Mischer und Umschaltventil prüfen, Anlage entlüften.' } }] },
      { id: 'h5', question: 'Ist der Heizkörper ganz kalt oder nur oben bzw. teilweise?', options: [{ label: 'Oben kalt, unten warm', result: { cause: 'Luft im Heizkörper.', action: 'Bei laufender Anlage entlüften, bis Wasser austritt. Danach Anlagendruck kontrollieren und bei Bedarf nachfüllen.' } }, { label: 'Unten kalt, oben warm', result: { cause: 'Zu geringer Durchfluss oder Schlammablagerungen im Heizkörper.', action: 'Ventil und Rücklaufverschraubung ganz öffnen. Bleibt es dabei: Heizkörper spülen, hydraulischen Abgleich prüfen lassen.' } }, { label: 'Ganz kalt', next: 'h6' }] },
      { id: 'h6', question: 'Thermostatkopf abnehmen: Lässt sich der Ventilstift leicht eindrücken und federt er zurück?', options: [{ label: 'Nein, er sitzt fest', result: { cause: 'Ventilstift festgesessen – häufig nach dem Sommer.', action: 'Stift mit sanftem Druck oder leichten Schlägen gängig machen (nicht herausziehen), bei Bedarf etwas Kriechöl. Hilft das nicht: Ventileinsatz tauschen lassen.' } }, { label: 'Ja, er bewegt sich', result: { cause: 'Rücklaufverschraubung geschlossen, Heizkörper hydraulisch benachteiligt (letzter im Strang) oder Thermostatkopf defekt.', action: 'Rücklaufverschraubung öffnen, anderen Thermostatkopf testen. Werden entfernte Heizkörper generell nicht warm: hydraulischen Abgleich durchführen lassen.' } }] },
    ],
  },
  {
    id: 'pumpe', title: 'Pumpe fördert nicht oder zu wenig', category: 'Wasser & Heizung',
    safety: 'Vor Arbeiten an der Pumpe freischalten, Druck abbauen und abkühlen lassen. Elektrische Prüfungen nur durch Elektrofachkräfte.',
    start: 'p1',
    nodes: [
      { id: 'p1', question: 'Läuft der Pumpenmotor?', options: [{ label: 'Nein', next: 'p2' }, { label: 'Ja, aber es kommt nichts oder zu wenig', next: 'p3' }] },
      { id: 'p2', question: 'Liegt Spannung an und ist die Pumpe freigegeben (Schalter, Schwimmer, Druckschalter, Regelung)?', options: [{ label: 'Keine Freigabe oder keine Spannung', result: { cause: 'Ansteuerung fehlt: Schwimmerschalter hängt, Druckschalter verstellt oder defekt, Sicherung ausgelöst, Trockenlaufschutz aktiv.', action: 'Schaltgeber auf Funktion und freie Beweglichkeit prüfen; Sicherung und Trockenlaufschutz kontrollieren.', qualified: EFK } }, { label: 'Spannung und Freigabe vorhanden', result: { cause: 'Motor oder Laufrad blockiert, Kondensator oder Wicklung defekt.', action: 'Freischalten, Welle bzw. Laufrad auf Leichtgängigkeit prüfen, Fremdkörper entfernen. Sonst weiter mit „Elektromotor startet nicht“.' } }] },
      { id: 'p3', question: 'Ist die Pumpe mit Flüssigkeit gefüllt und entlüftet?', hint: 'Normalsaugende Kreiselpumpen fördern nicht, wenn Luft im Gehäuse steht.', options: [{ label: 'Nein oder unklar', result: { cause: 'Luft in Pumpe oder Saugleitung, Pumpe zieht Luft (undichte Saugleitung, Fußventil undicht, Wasserstand zu niedrig).', action: 'Pumpe und Saugleitung auffüllen und entlüften. Saugseitige Verbindungen und Fußventil auf Dichtheit prüfen.' } }, { label: 'Ja', next: 'p4' }] },
      { id: 'p4', question: 'Dreht die Pumpe in der richtigen Richtung (Drehrichtungspfeil)?', hint: 'Nur bei Drehstrompumpen relevant, z. B. nach Arbeiten am Anschluss.', options: [{ label: 'Falsch herum', result: { cause: 'Falsche Drehrichtung durch vertauschte Phasen.', action: 'Zwei Außenleiter tauschen.', qualified: EFK } }, { label: 'Richtig oder Wechselstrompumpe', next: 'p5' }] },
      { id: 'p5', question: 'Sind alle Schieber offen und Sieb, Filter und Laufrad frei?', options: [{ label: 'Etwas war zu oder verstopft', result: { cause: 'Geschlossene Armatur, verstopfter Saugkorb, Filter oder Rückflussverhinderer.', action: 'Armaturen öffnen, Sieb und Filter reinigen, Rückflussverhinderer auf Gängigkeit prüfen.' } }, { label: 'Alles frei', result: { cause: 'Förderhöhe oder Saughöhe zu groß für die Pumpe, Laufrad verschlissen, oder Leitungswiderstand zu hoch.', action: 'Betriebspunkt mit der Pumpenkennlinie vergleichen (Förderhöhe und Druckverlust lassen sich in der App berechnen). Laufrad und Spaltmaße prüfen.' } }] },
    ],
  },
  {
    id: 'abfluss', title: 'Abfluss läuft schlecht ab oder gluckert', category: 'Bad & Sanitär',
    safety: 'Keine chemischen Rohrreiniger zusammen mit mechanischer Reinigung verwenden – Verätzungsgefahr. Schutzbrille und Handschuhe tragen.',
    start: 'a1',
    nodes: [
      { id: 'a1', question: 'Ist nur eine Ablaufstelle betroffen oder mehrere?', options: [{ label: 'Nur eine', next: 'a2' }, { label: 'Mehrere, auch in anderen Räumen oder Etagen', next: 'a4' }] },
      { id: 'a2', question: 'Läuft es nach dem Reinigen von Sieb und Geruchsverschluss (Siphon) wieder ab?', options: [{ label: 'Ja', result: { cause: 'Verstopfung im Siphon durch Haare, Fett oder Seifenreste.', action: 'Erledigt. Siphon regelmäßig reinigen; Fett nicht in den Ausguss geben.' } }, { label: 'Nein', next: 'a3' }] },
      { id: 'a3', question: 'Gluckert es beim Ablaufen oder wird der Siphon leergesaugt (Geruch)?', options: [{ label: 'Ja', result: { cause: 'Fehlende oder unzureichende Belüftung der Anschlussleitung, zu langes oder zu flaches Leitungsstück.', action: 'Leitungsführung und Lüftung prüfen; gegebenenfalls Belüftungsventil nachrüsten lassen.', qualified: SHK } }, { label: 'Nein, es steht einfach', result: { cause: 'Verstopfung in der Anschlussleitung hinter dem Siphon.', action: 'Mit Rohrreinigungsspirale mechanisch reinigen. Gefälle der Leitung prüfen.' } }] },
      { id: 'a4', question: 'Tritt beim Spülen einer höher gelegenen Stelle Wasser an einer tieferen aus?', options: [{ label: 'Ja', result: { cause: 'Verstopfung in der Fall- oder Grundleitung unterhalb der tiefsten betroffenen Stelle.', action: 'Wasserverbrauch stoppen. Rohrreinigung über die Reinigungsöffnung, gegebenenfalls Kamerabefahrung.', qualified: 'Rohrreinigungs-Fachbetrieb' } }, { label: 'Nein, alle laufen nur langsam', result: { cause: 'Teilverstopfung der Sammelleitung, Ablagerungen oder verstopfte Dachentlüftung.', action: 'Sammelleitung reinigen lassen; Lüftungsleitung über Dach prüfen.', qualified: SHK } }] },
    ],
  },
  {
    id: 'lueftung', title: 'Lüftungsanlage fördert zu wenig Luft', category: 'Maschinen & Lüftung',
    safety: 'Vor dem Öffnen des Geräts freischalten und den Auslauf des Ventilators abwarten. Küchenabluftanlagen: Fettablagerungen sind eine Brandlast – Reinigung und Brandschutzeinrichtungen nach den geltenden Vorschriften durch Fachbetriebe.',
    start: 'l1',
    nodes: [
      { id: 'l1', question: 'Läuft der Ventilator?', options: [{ label: 'Nein', result: { cause: 'Ventilator steht: keine Freigabe, Sicherung, Motorschutz, Keilriemen gerissen, Reparaturschalter aus oder Brandschutzklappe ausgelöst.', action: 'Freigabe, Sicherung, Reparaturschalter und Riemen prüfen; Stellung der Brandschutzklappen kontrollieren. Dann weiter mit „Elektromotor startet nicht“.' } }, { label: 'Ja', next: 'l2' }] },
      { id: 'l2', question: 'Wann wurden die Filter zuletzt gewechselt bzw. gereinigt?', options: [{ label: 'Lange her oder sichtbar verschmutzt', result: { cause: 'Verschmutzte Filter erhöhen den Druckverlust und senken den Volumenstrom.', action: 'Filter wechseln oder reinigen und das Wechselintervall als Wartungsaufgabe hinterlegen.' } }, { label: 'Filter sind sauber', next: 'l3' }] },
      { id: 'l3', question: 'Sind alle Klappen offen und die Luftdurchlässe frei?', hint: 'Absperr- und Drosselklappen, Brandschutzklappen, Wetterschutzgitter, zugestellte Durchlässe.', options: [{ label: 'Etwas war geschlossen oder verlegt', result: { cause: 'Geschlossene oder verstellte Klappe, verlegter Durchlass, verschmutztes Außengitter.', action: 'Klappen in Sollstellung bringen, Gitter reinigen, Durchlässe freiräumen.' } }, { label: 'Alles offen', next: 'l4' }] },
      { id: 'l4', question: 'Hat der Ventilator Riemenantrieb oder Direktantrieb?', options: [{ label: 'Riemenantrieb', result: { cause: 'Riemen rutscht oder ist verschlissen; bei Drehstrom zusätzlich falsche Drehrichtung möglich.', action: 'Riemenspannung und Zustand prüfen, Riemen ersetzen; Drehrichtung mit dem Pfeil vergleichen.' } }, { label: 'Direktantrieb', result: { cause: 'Falsche Drehrichtung, verschmutztes Laufrad, falsche Drehzahlstufe bzw. Reglereinstellung oder Undichtigkeit im Kanalnetz.', action: 'Drehrichtung und Reglereinstellung prüfen, Laufrad reinigen, Kanalnetz auf offene Revisionsöffnungen und lose Verbindungen kontrollieren. Volumenstrom nachmessen.' } }] },
    ],
  },
];

/** Prüft die Struktur eines Baums: alle Verweise auflösbar, keine Schleifen, jeder Pfad endet in einem Ergebnis. */
/** Alle Bäume: Haustechnik/Maschinen plus Hotelbetrieb (Zimmer, Bad, Netz …). */
export const DIAG_TREES: DiagTree[] = [...TECH_TREES, ...HOTEL_TREES];

export function validateTree(t: DiagTree): string[] {
  const errors: string[] = [];
  const byId = new Map(t.nodes.map((n) => [n.id, n]));
  if (byId.size !== t.nodes.length) errors.push('doppelte Knoten-ID');
  if (!byId.has(t.start)) errors.push('Startknoten fehlt');
  const reached = new Set<string>();
  const walk = (id: string, path: string[]) => {
    const n = byId.get(id);
    if (!n) { errors.push(`Verweis auf unbekannten Knoten ${id}`); return; }
    if (path.includes(id)) { errors.push(`Schleife bei ${id}`); return; }
    reached.add(id);
    if (n.options.length < 2) errors.push(`Knoten ${id} hat weniger als zwei Antworten`);
    for (const o of n.options) {
      if (!!o.next === !!o.result) errors.push(`Antwort „${o.label}“ in ${id} braucht genau ein Ziel`);
      if (o.next) walk(o.next, [...path, id]);
    }
  };
  if (byId.has(t.start)) walk(t.start, []);
  for (const n of t.nodes) if (!reached.has(n.id)) errors.push(`Knoten ${n.id} ist nicht erreichbar`);
  return errors;
}
