/**
 * Holzverbindungen – Nachschlagedaten.
 * Inhalte sind handwerkliches Erfahrungswissen (Werkstattempfehlungen), keine Normvorgaben.
 * Belastbarkeit: Für handwerkliche Möbelverbindungen liegen keine allgemein gültigen, verifizierten
 * Tragfähigkeitswerte vor (abhängig von Holzart, Faserverlauf, Passung, Leim, Ausführung).
 * Deshalb werden bewusst keine Zahlenwerte angegeben, nur qualitative Hinweise.
 */
export interface Joint {
  id: string;
  name: string;
  group: 'Eckverbindung' | 'Rahmenverbindung' | 'Breitenverbindung' | 'Flächenverbindung' | 'Verbinder';
  description: string;
  uses: string[];
  pros: string[];
  cons: string[];
  tools: string[];
  tips: string[];
  errors: string[];
  /** qualitative Einordnung – keine Rechenwerte */
  strength: string;
  /** Faustregeln zur Bemessung (Werkstattempfehlung) */
  rules?: string[];
  /** vorhandener interaktiver Rechner */
  calculator?: 'schwalbenschwanz' | 'finger';
}

export const STRENGTH_NOTE =
  'Keine verifizierten Tragfähigkeitswerte hinterlegt. Die Einordnung ist qualitativ; für tragende Bauteile ist ein Nachweis nach den einschlägigen Bemessungsnormen (z. B. Eurocode 5) durch Fachleute erforderlich.';

export const JOINTS: Joint[] = [
  {
    id: 'schwalbenschwanz', name: 'Schwalbenschwanzzinken (offen)', group: 'Eckverbindung', calculator: 'schwalbenschwanz',
    description: 'Formschlüssige Eckverbindung aus trapezförmigen Schwalben und dazu passenden Zinken. In Zugrichtung der Schwalben auch ohne Leim verriegelt.',
    uses: ['Schubkästen', 'Korpusse aus Massivholz', 'Truhen und Kisten'],
    pros: ['Sehr hohe Zugfestigkeit in einer Richtung', 'Große Leimfläche', 'Lässt Massivholz in der Breite gemeinsam arbeiten'],
    cons: ['Zeitaufwendig', 'Hirnholz beidseitig sichtbar', 'Erfordert Übung oder Zinkenfräsgerät'],
    tools: ['Feinsäge / Japansäge', 'Stemmeisen', 'Streichmaß', 'Schmiege oder Zinkenlehre', 'optional: Oberfräse mit Zinkenfräsgerät'],
    tips: ['Schwalben zuerst schneiden, dann auf das Zinkenbrett übertragen (oder umgekehrt – konsequent bleiben)', 'Grundlinie mit dem Streichmaß einschneiden, nicht nur anzeichnen', 'Immer im Abfall sägen', 'Schwalben am ziehenden Teil anordnen (Schubkasten: an den Seiten)'],
    errors: ['Über die Grundlinie gesägt', 'Schräge am falschen Brett', 'Zu stramm gefügt – Zinken spalten das Brett', 'Abfallseite verwechselt'],
    strength: 'Sehr hoch auf Zug in Schwalbenrichtung; quer dazu nur durch Leim gehalten.',
    rules: ['Verhältnis 1:6 für Weichholz, 1:8 für Hartholz (verbreitete Werkstattregel)', 'Mit Randzinken an beiden Kanten beginnen und enden'],
  },
  {
    id: 'halbverdeckt', name: 'Halbverdeckte Zinken', group: 'Eckverbindung',
    description: 'Schwalbenschwanzzinkung, bei der die Schwalben nicht durch das Zinkenbrett hindurchgehen. Von vorn ist keine Verbindung sichtbar.',
    uses: ['Schubkastenvorderstücke', 'Sichtseiten von Korpusmöbeln'],
    pros: ['Front bleibt geschlossen', 'Zugfest wie offene Zinkung'],
    cons: ['Aufwendiger auszustemmen', 'Zinkengrund schwer zugänglich'],
    tools: ['Feinsäge', 'Stemmeisen (auch schräg angeschliffene)', 'Streichmaß', 'optional: Zinkenfräsgerät'],
    tips: ['Verdecktes Maß (Überdeckung) etwa ¼ bis ⅓ der Brettdicke stehen lassen', 'Schwalben zuerst fertigen und übertragen'],
    errors: ['Überdeckung zu dünn – bricht beim Stemmen aus', 'Zinkengrund nicht eben'],
    strength: 'Hoch auf Zug in Schwalbenrichtung.',
  },
  {
    id: 'finger', name: 'Fingerzinken (gerade Zinken)', group: 'Eckverbindung', calculator: 'finger',
    description: 'Eckverbindung aus rechtwinkligen, gleich breiten Fingern. Hält ausschließlich über die große Leimfläche.',
    uses: ['Kisten und Kästen', 'Schubkästen', 'Serienfertigung'],
    pros: ['Maschinell schnell herstellbar', 'Sehr große Leimfläche', 'Dekorativ'],
    cons: ['Kein Formschluss – ohne Leim keine Haltekraft', 'Genaue Teilung erforderlich'],
    tools: ['Tischkreissäge oder Tischfräse mit Fingerzinkenlehre', 'alternativ Oberfräse mit Schablone'],
    tips: ['Fingerbreite etwa gleich der Materialstärke oder kleiner', 'Teilung so wählen, dass an beiden Kanten ein ganzer Finger steht', 'Probestück aus Originalmaterial fräsen'],
    errors: ['Summenfehler der Teilung über die Brettbreite', 'Zu stramme Passung – Leim wird abgestreift'],
    strength: 'Hoch bei sauberer Verleimung; vollständig leimabhängig.',
  },
  {
    id: 'offene-zinken', name: 'Offene Zinken (durchgehend)', group: 'Eckverbindung',
    description: 'Oberbegriff für durchgezinkte Ecken, bei denen Zinken und Schwalben an beiden Flächen sichtbar sind – gerade oder als Schwalbenschwanz.',
    uses: ['Kästen', 'Werkzeugkisten', 'Sichtverbindungen'],
    pros: ['Einfach anzureißen und zu kontrollieren', 'Robust'],
    cons: ['Hirnholz allseitig sichtbar'],
    tools: ['Feinsäge', 'Stemmeisen', 'Streichmaß'],
    tips: ['Zinken 0,5 mm überstehen lassen und nach dem Verleimen bündig hobeln'],
    errors: ['Ungleichmäßige Teilung', 'Ausrisse an der Grundlinie'],
    strength: 'Je nach Form: Schwalbenschwanz formschlüssig, gerade Zinken leimabhängig.',
  },
  {
    id: 'schlitz-zapfen', name: 'Schlitz und Zapfen', group: 'Rahmenverbindung',
    description: 'Klassische Rahmenverbindung: Ein Zapfen am Querstück greift in einen Schlitz bzw. ein Zapfenloch des Längsstücks.',
    uses: ['Rahmen und Türen', 'Gestelle (Tische, Stühle)', 'Fenster'],
    pros: ['Große Langholz-Leimflächen', 'Hohe Verwindungssteifigkeit', 'Mit Holznagel oder Keil auch leimfrei sicherbar'],
    cons: ['Präzises Anreißen nötig', 'Zapfenloch aufwendig'],
    tools: ['Zapfensäge', 'Stemmeisen / Lochbeitel', 'Streichmaß (Zapfenstreichmaß)', 'optional: Langlochbohrer, Oberfräse'],
    tips: ['Zapfendicke etwa ⅓ der Holzdicke', 'Zapfenloch zuerst, Zapfen danach anpassen', 'Bei gestemmten Zapfen 2–3 mm Luft am Grund für Leim'],
    errors: ['Zapfen zu stramm – Rahmenholz reißt', 'Schultern nicht in einer Ebene – Fuge klafft', 'Zapfenloch nicht winklig'],
    strength: 'Hoch; maßgeblich sind Zapfenquerschnitt, Passung und Leimfläche.',
    rules: ['Drittelregel: Zapfendicke ≈ ⅓ der Rahmenholzdicke'],
  },
  {
    id: 'duebel', name: 'Dübelverbindung', group: 'Verbinder',
    description: 'Runde Holzdübel in passgenauen Bohrungen verbinden Ecken, Rahmen und Flächen.',
    uses: ['Korpusbau', 'Rahmen', 'Positionierung bei Breitenverleimung'],
    pros: ['Schnell und unsichtbar', 'Wenig Werkzeug nötig', 'Gut für Plattenwerkstoffe'],
    cons: ['Hohe Bohrgenauigkeit erforderlich', 'Geringere Festigkeit als Zapfen'],
    tools: ['Dübellehre oder Dübelfräse', 'Holzspiralbohrer mit Tiefenanschlag', 'Riffeldübel'],
    tips: ['Dübeldurchmesser etwa ⅓ bis ½ der Materialstärke', 'Bohrtiefe gesamt 2–3 mm größer als Dübellänge', 'Riffeldübel verwenden, damit Leim und Luft entweichen'],
    errors: ['Versatz durch ungenaues Anreißen', 'Bohrung zu tief – Durchbohren der Fläche', 'Zu viel Leim: hydraulischer Druck sprengt das Holz'],
    strength: 'Mittel; abhängig von Dübelanzahl, Durchmesser und Einleimtiefe.',
    rules: ['Gängig: Dübel 8 mm bei 16–19 mm Plattenstärke'],
  },
  {
    id: 'flachduebel', name: 'Flachdübel (Lamello-Formfeder)', group: 'Verbinder',
    description: 'Linsenförmige Buchenholzplättchen in gefrästen Schlitzen. Die Plättchen quellen durch Leimwasser und spannen sich fest. „Lamello“ ist der gebräuchliche Markenname für dieses System.',
    uses: ['Korpusecken', 'Breitenverbindungen', 'Gehrungen', 'Ausrichten von Platten'],
    pros: ['Sehr schnell', 'Längstoleranz erleichtert das Ausrichten', 'Für Platten und Massivholz'],
    cons: ['Flachdübelfräse nötig', 'Geringere Festigkeit als Zapfen oder Domino'],
    tools: ['Flachdübelfräse', 'Flachdübel der Größen 0, 10, 20', 'Weißleim'],
    tips: ['Größte Dübelgröße wählen, die das Material zulässt', 'Dübel trocken lagern – gequollene Dübel passen nicht', 'Bezugsfläche konsequent beibehalten'],
    errors: ['Schlitz zu nah an der Sichtfläche – Abzeichnen nach dem Trocknen', 'Wechselnde Bezugskante'],
    strength: 'Mittel; primär Positionier- und Leimflächenverbinder.',
  },
  {
    id: 'lamello-verbinder', name: 'Lamello-Systemverbinder (P-System)', group: 'Verbinder',
    description: 'Formschlüssige, teils lösbare Verbinder, die in eine profilierte Nut eingeschoben werden. Maße und Fräspositionen sind herstellerspezifisch.',
    uses: ['Zerlegbare Möbel', 'Gehrungsverbindungen', 'Montage ohne Zwingen'],
    pros: ['Selbstspannend bzw. lösbar', 'Schnelle Montage'],
    cons: ['Spezialmaschine und Systemverbinder nötig', 'Herstellerbindung'],
    tools: ['Systemfräse des Herstellers', 'passende Verbinder'],
    tips: ['Ausschließlich nach den Maßblättern des Herstellers arbeiten'],
    errors: ['Fräspositionen aus anderen Systemen übernommen'],
    strength: 'Herstellerangaben maßgeblich – keine allgemeinen Werte hinterlegt.',
  },
  {
    id: 'domino', name: 'Domino-Verbindung', group: 'Verbinder',
    description: 'Längliche Dübel (lose Zapfen) in gefrästen Langlöchern. Kombiniert die Festigkeit eines Zapfens mit der Geschwindigkeit des Dübelns. „Domino“ ist ein Markenname.',
    uses: ['Rahmen und Gestelle', 'Korpusbau', 'Breitenverbindungen'],
    pros: ['Verdrehsicher schon mit einem Dübel', 'Hohe Festigkeit', 'Schnell'],
    cons: ['Spezielle Dübelfräse nötig', 'Systemgebundene Dübelmaße'],
    tools: ['Dübelfräse des Systems', 'passende Dübel'],
    tips: ['Dübeldicke etwa ⅓ der Materialstärke', 'Erstes Langloch passgenau, weitere mit Spiel fräsen'],
    errors: ['Frästiefe nicht an Materialstärke angepasst', 'Alle Löcher passgenau – Summenfehler verhindert das Fügen'],
    strength: 'Hoch; vergleichbar einem losen Zapfen. Konkrete Werte nur vom Hersteller.',
  },
  {
    id: 'ueberblattung', name: 'Überblattung', group: 'Rahmenverbindung',
    description: 'Beide Hölzer werden auf halbe Dicke ausgeklinkt und flächig übereinandergelegt – als Eck-, T- oder Längsverbindung.',
    uses: ['Einfache Rahmen', 'Unterkonstruktionen', 'Zimmermannsmäßige Verbindungen'],
    pros: ['Einfach herzustellen', 'Große Langholz-Leimfläche'],
    cons: ['Schwächt beide Querschnitte um die Hälfte', 'Hirnholz sichtbar'],
    tools: ['Säge', 'Stemmeisen', 'Streichmaß', 'optional: Tischkreissäge, Oberfräse'],
    tips: ['Blattdicke von derselben Bezugsfläche aus anreißen', 'Schultern exakt winklig sägen'],
    errors: ['Blätter nicht auf Mitte – Flächen nicht bündig'],
    strength: 'Mittel; ohne Leim oder Verschraubung kein Zusammenhalt.',
    rules: ['Blattdicke = halbe Holzdicke'],
  },
  {
    id: 'kreuzueberblattung', name: 'Kreuzüberblattung', group: 'Rahmenverbindung',
    description: 'Zwei sich kreuzende Hölzer werden jeweils zur Hälfte ausgeklinkt und ineinandergesteckt.',
    uses: ['Sprossen', 'Kreuzstege', 'Gitter und Regaleinteilungen'],
    pros: ['Bündige Flächen', 'Formschlüssig gegen Verschieben'],
    cons: ['Querschnitt an der Kreuzung halbiert', 'Passung muss exakt sein'],
    tools: ['Säge', 'Stemmeisen', 'Tischkreissäge mit Nutblatt oder Oberfräse'],
    tips: ['Ausklinkungsbreite am Gegenstück abnehmen statt messen', 'Leicht untermaßig beginnen und anpassen'],
    errors: ['Zu stramm – Holz spaltet an der Ausklinkung', 'Zu locker – sichtbare Fugen'],
    strength: 'Mittel; Kerbwirkung an der Ausklinkung beachten.',
  },
  {
    id: 'gehrung', name: 'Gehrungsverbindung', group: 'Eckverbindung',
    description: 'Beide Teile werden im halben Eckwinkel geschnitten; das Profil läuft um die Ecke, Hirnholz bleibt unsichtbar.',
    uses: ['Bilderrahmen', 'Leisten', 'Korpusse mit umlaufendem Furnierbild'],
    pros: ['Sauberes Erscheinungsbild', 'Profile laufen um die Ecke'],
    cons: ['Reine Hirnholzverleimung ist schwach', 'Öffnet sich bei Holzbewegung', 'Braucht Verstärkung'],
    tools: ['Kapp- oder Gehrungssäge', 'Gehrungslade', 'Rahmenspanner', 'Verstärkung: Feder, Flachdübel, Domino'],
    tips: ['Immer mit Feder, Flachdübel o. Ä. verstärken', 'Gegenüberliegende Teile exakt gleich lang schneiden', 'Hirnholz vorleimen'],
    errors: ['Winkelfehler summiert sich über vier Ecken', 'Ungleiche Längen gegenüberliegender Teile'],
    strength: 'Gering ohne Verstärkung; mit Feder oder Dübel mittel.',
  },
  {
    id: 'nut-feder', name: 'Nut-und-Feder-Verbindung', group: 'Breitenverbindung',
    description: 'Eine Feder (angefräst oder lose) greift in eine Nut des Nachbarteils. Richtet aus und vergrößert die Leimfläche.',
    uses: ['Breitenverbindungen', 'Füllungen in Rahmen', 'Rückwände', 'Dielen und Paneele'],
    pros: ['Selbstausrichtend', 'Füllungen können unverleimt arbeiten'],
    cons: ['Profilfräser oder Nutsäge nötig', 'Angefräste Feder kostet Materialbreite'],
    tools: ['Tischkreissäge oder Tischfräse', 'Oberfräse mit Nut- oder Scheibennutfräser'],
    tips: ['Federdicke etwa ⅓ der Materialstärke', 'Nut 1–2 mm tiefer als die Feder lang', 'Massivholzfüllungen nicht verleimen'],
    errors: ['Feder zu stramm – Nutwange bricht', 'Massivholzfüllung verleimt – Rissbildung'],
    strength: 'Mittel; in der Fläche vor allem ausrichtend.',
    rules: ['Drittelregel für Nutbreite / Federdicke'],
  },
  {
    id: 'gratleiste', name: 'Gratleiste', group: 'Flächenverbindung',
    description: 'Eine schwalbenschwanzförmig profilierte Leiste wird quer zur Faser in eine Gratnut eingeschoben. Sie hält Massivholzflächen eben, ohne das Quellen und Schwinden zu behindern.',
    uses: ['Tischplatten', 'Massivholztüren', 'Zeichenbretter'],
    pros: ['Hält die Fläche gerade', 'Lässt Holzbewegung zu', 'Ohne Metallverbinder'],
    cons: ['Aufwendig', 'Leicht konisch zu fertigen'],
    tools: ['Grathobel und Gratsäge oder Oberfräse mit Gratfräser', 'Führungsschiene'],
    tips: ['Leiste und Nut leicht konisch – zieht sich beim Einschlagen fest', 'Nur vorn auf kurzer Länge verleimen', 'Gratleiste aus stehenden Jahrringen'],
    errors: ['Auf ganzer Länge verleimt – Platte reißt', 'Gratnut zu tief – Platte wird geschwächt'],
    strength: 'Dient der Formstabilität, nicht primär der Kraftübertragung.',
    rules: ['Nuttiefe etwa ⅓ der Plattendicke'],
  },
  {
    id: 'gratnut', name: 'Gratnut (Gratverbindung)', group: 'Flächenverbindung',
    description: 'Ein Boden oder eine Zwischenwand wird mit angefrästem Grat in eine schwalbenschwanzförmige Nut der Seite eingeschoben – formschlüssig auf Zug.',
    uses: ['Regalböden in Massivholzseiten', 'Zwischenwände', 'Schubkastenrückwände'],
    pros: ['Zugfest ohne Leim', 'Hält Seiten zusammen', 'Lässt Holzbewegung zu'],
    cons: ['Lange Gratnuten klemmen leicht', 'Genaue Fräseinstellung nötig'],
    tools: ['Oberfräse mit Gratfräser und Führung', 'alternativ Grathobel'],
    tips: ['Nut zuerst mit Nutfräser vorfräsen, dann Gratfräser in einem Durchgang', 'Grat am Probestück einstellen', 'Bei langen Nuten konisch arbeiten'],
    errors: ['Gratfräser in mehreren Tiefenzustellungen – Profil stimmt nicht', 'Zu stramm – lässt sich nicht einschieben'],
    strength: 'Hoch auf Zug quer zur Nut.',
  },
  {
    id: 'falz', name: 'Falzverbindung', group: 'Eckverbindung',
    description: 'Eine Kante wird stufenförmig ausgefälzt; das Gegenstück liegt im Falz. Vergrößert die Leimfläche und verdeckt einen Teil des Hirnholzes.',
    uses: ['Rückwände', 'Einfache Kästen und Schubkästen', 'Rahmenfalze für Glas und Füllungen'],
    pros: ['Schnell herzustellen', 'Positioniert die Teile'],
    cons: ['Geringe Festigkeit ohne Nägel oder Schrauben', 'Überwiegend Hirnholzverleimung'],
    tools: ['Tischkreissäge', 'Oberfräse mit Falzfräser', 'Falzhobel'],
    tips: ['Falztiefe etwa ½ bis ⅔ der Materialstärke', 'Zusätzlich nageln, schrauben oder dübeln'],
    errors: ['Falzgrund nicht rechtwinklig', 'Ausrisse an der Falzkante quer zur Faser'],
    strength: 'Gering bis mittel; in der Regel zusätzliche Verbindungsmittel nötig.',
  },
];
