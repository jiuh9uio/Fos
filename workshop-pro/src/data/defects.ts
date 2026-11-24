/**
 * Häufige Mängel bei der Begehung eines Hotels – als Schnellwahl beim Rundgang. Zu jedem Mangel die passende
 * Arbeitsanleitung der App (falls vorhanden). Reine Auswahlhilfe, keine Bewertung von Dringlichkeit.
 */
export interface DefectTemplate { id: string; title: string; group: 'Bad & Sanitär' | 'Heizung & Lüftung' | 'Elektro & Licht' | 'Türen & Fenster' | 'Wand & Boden' | 'Sonstiges'; guide?: string; words: string[] }

export const DEFECTS: DefectTemplate[] = [
  { id: 'hahn', title: 'Wasserhahn tropft', group: 'Bad & Sanitär', guide: 'waschtischarmatur', words: ['hahn', 'armatur', 'tropf'] },
  { id: 'abfluss', title: 'Abfluss langsam / riecht', group: 'Bad & Sanitär', guide: 'siphon', words: ['abfluss', 'siphon', 'riecht', 'verstopf'] },
  { id: 'spuelung', title: 'WC-Spülung läuft nach', group: 'Bad & Sanitär', guide: 'spuelkasten', words: ['spülung', 'spülkasten', 'läuft nach'] },
  { id: 'silikon', title: 'Silikonfuge schimmelig / undicht', group: 'Bad & Sanitär', guide: 'silikonfuge', words: ['silikon', 'fuge', 'schimmel'] },
  { id: 'dusche', title: 'Duscharmatur / Brause defekt', group: 'Bad & Sanitär', guide: 'duscharmatur', words: ['dusch', 'brause'] },
  { id: 'eckventil', title: 'Eckventil undicht / klemmt', group: 'Bad & Sanitär', guide: 'eckventil', words: ['eckventil'] },
  { id: 'heizung-kalt', title: 'Heizkörper bleibt kalt / gluckert', group: 'Heizung & Lüftung', guide: 'heizkoerper-entlueften', words: ['heizkörper', 'kalt', 'gluckert', 'entlüft'] },
  { id: 'thermostat', title: 'Thermostatkopf defekt', group: 'Heizung & Lüftung', guide: 'thermostatkopf', words: ['thermostat'] },
  { id: 'luefter', title: 'Badlüfter laut / ohne Funktion', group: 'Heizung & Lüftung', words: ['lüfter', 'ventilator'] },
  { id: 'licht', title: 'Leuchtmittel defekt', group: 'Elektro & Licht', words: ['leuchtmittel', 'birne', 'lampe', 'licht'] },
  { id: 'leuchte', title: 'Leuchte lose / defekt', group: 'Elektro & Licht', guide: 'leuchte', words: ['leuchte'] },
  { id: 'steckdose', title: 'Steckdose lose / defekt', group: 'Elektro & Licht', guide: 'steckdose', words: ['steckdose'] },
  { id: 'schalter', title: 'Lichtschalter defekt', group: 'Elektro & Licht', guide: 'lichtschalter', words: ['schalter'] },
  { id: 'rauchmelder', title: 'Rauchmelder piept / prüfen', group: 'Elektro & Licht', words: ['rauchmelder'] },
  { id: 'tuer', title: 'Tür klemmt / schleift', group: 'Türen & Fenster', guide: 'zimmertuer-einstellen', words: ['tür', 'klemmt', 'schleift', 'schließ'] },
  { id: 'fenster', title: 'Fenster zieht / Dichtung', group: 'Türen & Fenster', guide: 'fensterdichtung', words: ['fenster', 'zieht', 'dichtung'] },
  { id: 'rollladen', title: 'Rollladengurt gerissen', group: 'Türen & Fenster', guide: 'rollladengurt', words: ['rollladen', 'gurt'] },
  { id: 'loch', title: 'Loch / Macke in der Wand', group: 'Wand & Boden', guide: 'loch-spachteln', words: ['loch', 'macke', 'riss', 'dübelloch'] },
  { id: 'streichen', title: 'Wand muss gestrichen werden', group: 'Wand & Boden', guide: 'wand-streichen', words: ['streichen', 'anstrich', 'farbe', 'fleck'] },
  { id: 'sockel', title: 'Sockelleiste lose', group: 'Wand & Boden', guide: 'sockelleisten', words: ['sockelleiste'] },
  { id: 'boden', title: 'Bodenbelag beschädigt', group: 'Wand & Boden', words: ['boden', 'laminat', 'teppich', 'fliese'] },
  { id: 'moebel', title: 'Möbel wackelt / Beschlag lose', group: 'Sonstiges', words: ['möbel', 'schrank', 'beschlag', 'scharnier', 'wackelt'] },
];

/** Passende Arbeitsanleitung zu einem frei formulierten Mangel (erster Treffer über die Stichwörter). */
export function guideForDefect(title: string): string | undefined {
  const t = title.toLowerCase();
  return DEFECTS.find((d) => d.guide && (t === d.title.toLowerCase() || d.words.some((w) => t.includes(w))))?.guide;
}
