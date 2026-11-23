/**
 * Schrauben-Nachschlagewerk.
 * Maßtabellen: gebräuchliche Tabellenwerte (Schlüsselweiten ISO 4014/4017 bzw. ältere DIN 931/933,
 * Innensechskant und Kopf ISO 4762, Durchgangslöcher ISO 273 Reihe „mittel“). Aus Fachwissen
 * zusammengestellt, nicht gegen die aktuellen Normausgaben geprüft.
 * Faustregeln für Holzschrauben sind Werkstattregeln, keine Bemessung.
 */
export interface ScrewType {
  id: string;
  name: string;
  description: string;
  drives: string;
  norms: string;
  uses: string[];
  tips: string[];
}

export const SCREW_NOTE = 'Tabellenwerte aus Fachwissen, nicht gegen die aktuelle Normausgabe geprüft. Für Passungen und sicherheitsrelevante Verbindungen die Norm bzw. das Herstellerdatenblatt verwenden.';

export const SCREW_TYPES: ScrewType[] = [
  { id: 'spanplatte', name: 'Spanplattenschraube', description: 'Gehärtete Universalschraube mit scharfem, meist bis zum Kopf oder als Teilgewinde ausgeführtem Gewinde. Die Standardschraube im Holzbau und Möbelbau.', drives: 'TX (Torx), PZ (Pozidriv), seltener PH', norms: 'keine einheitliche Maßnorm; tragende Schrauben mit ETA-Zulassung', uses: ['Spanplatte, MDF, Sperrholz, Massivholz', 'Korpus- und Rahmenverbindungen', 'Beschlagmontage'], tips: ['Teilgewinde zieht Bauteile zusammen (Gewinde nur im Grundholz)', 'In Hartholz und nahe am Rand vorbohren', 'Senkkopf mit Fräsrippen senkt sich in Weichholz selbst'] },
  { id: 'holzschraube', name: 'Holzschraube (klassisch)', description: 'Schraube mit konischem Schaft und grobem Gewinde, heute weitgehend von der Spanplattenschraube abgelöst. Als Sechskant-Holzschraube („Schlüsselschraube“) für schwere Befestigungen üblich.', drives: 'Schlitz, PH/PZ; Sechskant bei Schlüsselschrauben', norms: 'DIN 571 (Sechskant-Holzschrauben), DIN 95/96/97 (Schlitz)', uses: ['Restaurierung, Messingbeschläge', 'Schwere Befestigungen in Holz und mit Dübel in Mauerwerk'], tips: ['Immer vorbohren: Schaft- und Kernloch', 'Messingschrauben mit einer Stahlschraube gleicher Größe vorschneiden'] },
  { id: 'maschinenschraube', name: 'Maschinenschraube (metrisch)', description: 'Schraube mit metrischem ISO-Gewinde für Muttern oder Gewindebohrungen. Festigkeitsklasse auf dem Kopf gekennzeichnet (z. B. 8.8).', drives: 'Sechskant, Innensechskant, TX, Kreuzschlitz', norms: 'ISO 4014 / 4017 (Sechskant), ISO 4762 (Zylinderkopf), ISO 898-1 (Festigkeit)', uses: ['Metallbau, Maschinen', 'Möbelbeschläge mit Einschraub- oder Einschlagmuttern'], tips: ['Durchgangsloch nach Tabelle bohren', 'Unterlegscheibe unter Kopf und Mutter bei weichen Werkstoffen'] },
  { id: 'senkkopf', name: 'Senkkopfschraube', description: 'Kopf mit kegeliger Unterseite, schließt bündig mit der Oberfläche ab. Metrische Senkschrauben haben 90° Senkwinkel.', drives: 'Innensechskant, TX, Kreuzschlitz, Schlitz', norms: 'ISO 10642 (Innensechskant), ISO 7046 (Kreuzschlitz), ISO 2009 (Schlitz)', uses: ['Bündige Befestigung von Beschlägen und Blechen', 'Scharniere, Schienen'], tips: ['Senkung mit 90°-Kegelsenker auf Kopfdurchmesser', 'Senktiefe im Modul „Bohren“ berechnen'] },
  { id: 'zylinder', name: 'Zylinderschraube mit Innensechskant', description: 'Zylindrischer Kopf mit Innensechskant, hohe Vorspannkräfte bei kleinem Kopfdurchmesser. Kopf lässt sich in einer Zylindersenkung versenken.', drives: 'Innensechskant, TX', norms: 'ISO 4762 (früher DIN 912)', uses: ['Maschinen- und Vorrichtungsbau', 'Verdeckte Verschraubung in Senkungen'], tips: ['Kopfhöhe = Gewindedurchmesser', 'Für die Senkung Durchmesser laut Tabelle plus Spiel wählen'] },
  { id: 'sechskant', name: 'Sechskantschraube', description: 'Standardschraube des Stahl- und Maschinenbaus, mit Schaft oder mit Gewinde bis zum Kopf.', drives: 'Außensechskant', norms: 'ISO 4014 (mit Schaft, früher DIN 931), ISO 4017 (Gewinde bis Kopf, früher DIN 933)', uses: ['Stahlbau, Maschinenbau', 'Holzbau mit Scheiben (Bolzenverbindungen)'], tips: ['Schlüsselweiten von ISO und älterer DIN unterscheiden sich bei M10, M12, M14 und M22', 'Im Holzbau große Scheiben verwenden'] },
  { id: 'gewindestange', name: 'Gewindestange', description: 'Durchgehend metrisches Gewinde in Stangenlängen von meist 1 m, 2 m oder 3 m; wird auf Länge gesägt.', drives: 'keiner – Montage mit Muttern', norms: 'DIN 975 (Stangen), DIN 976 (Gewindebolzen)', uses: ['Abhängungen, Durchsteckverbindungen', 'Spannvorrichtungen, Verklebung in Injektionsmörtel'], tips: ['Vor dem Ablängen eine Mutter aufdrehen – beim Abdrehen richtet sie den Gewindeanfang', 'Schnittkante anfasen'] },
  { id: 'stockschraube', name: 'Stockschraube', description: 'Stift mit Holzgewinde auf der einen und metrischem Gewinde auf der anderen Seite, ohne Kopf.', drives: 'Eindrehen mit zwei gekonterten Muttern oder Eindrehwerkzeug', norms: 'keine einheitliche Maßnorm', uses: ['Befestigung an Holz mit lösbarer Mutter (Möbelfüße, Sanitär, Solarmontage)'], tips: ['Holzseite vorbohren', 'Metrisches Gewinde beim Eindrehen nicht mit der Zange fassen'] },
  { id: 'blechschraube', name: 'Blech- und Bohrschraube (selbstschneidend)', description: 'Gehärtete Schraube, die ihr Gewinde in Blech oder Kunststoff selbst formt; Bohrschrauben bohren zusätzlich das Kernloch.', drives: 'TX, PH/PZ, Sechskant mit Bund', norms: 'ISO 7049 / 7050 / 1479 (Blechschrauben), ISO 15480 ff. (Bohrschrauben)', uses: ['Bleche, Profile, Kunststoffgehäuse', 'Trockenbau-Metallprofile'], tips: ['Kernloch nach Herstellertabelle – abhängig von Blechdicke und Werkstoff', 'Bohrleistung der Bohrspitze (max. Blechdicke) beachten'] },
];

export interface MetricRow { d: number; sw: number; swDin?: number; hex: number; headD: number; clearance: number }

/** d = Gewinde, sw = Schlüsselweite ISO, swDin = abweichende ältere DIN-Schlüsselweite, hex = Innensechskant, headD = Kopf-Ø ISO 4762, clearance = Durchgangsloch mittel */
export const METRIC_ROWS: MetricRow[] = [
  { d: 3, sw: 5.5, hex: 2.5, headD: 5.5, clearance: 3.4 },
  { d: 4, sw: 7, hex: 3, headD: 7, clearance: 4.5 },
  { d: 5, sw: 8, hex: 4, headD: 8.5, clearance: 5.5 },
  { d: 6, sw: 10, hex: 5, headD: 10, clearance: 6.6 },
  { d: 8, sw: 13, hex: 6, headD: 13, clearance: 9 },
  { d: 10, sw: 16, swDin: 17, hex: 8, headD: 16, clearance: 11 },
  { d: 12, sw: 18, swDin: 19, hex: 10, headD: 18, clearance: 13.5 },
  { d: 16, sw: 24, hex: 14, headD: 24, clearance: 17.5 },
  { d: 20, sw: 30, hex: 17, headD: 30, clearance: 22 },
  { d: 24, sw: 36, hex: 19, headD: 36, clearance: 26 },
];

export const COMMON_WOOD_SCREW_D = [3, 3.5, 4, 4.5, 5, 6, 8];
export const COMMON_WOOD_SCREW_L = [16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120];
