/**
 * Beispiele statt Platzhalter: Damit in Vorschauen nie „{{text}}“ steht, sondern etwas, das so aussieht wie später.
 * Beispiele werden nur angezeigt – gedruckt wird ausschließlich, was eingetippt oder als Datensatz gewählt wurde.
 */
import type { Data, LabelTemplate, SourceId } from './model';
import { SOURCE_FIELDS } from './sources';

/** Beschriftung eines Feldes, z. B. „Größe, z. B. M6 × 20“ → „Größe“ */
export const hintLabel = (hint: string): string => hint.split(', z. B. ')[0].trim();
/** Beispiel eines Feldes, z. B. „Größe, z. B. M6 × 20“ → „M6 × 20“ */
export const hintExample = (hint: string): string => { const i = hint.indexOf('z. B. '); return i < 0 ? '' : hint.slice(i + 6).trim(); };

/** Beispielwerte je Datenfeld (neutral, erkennbar als Beispiel) */
const FIELD_EXAMPLE: Record<string, string> = {
  text: 'Beispieltext', zeile2: 'zweite Zeile', zeile3: 'dritte Zeile',
  inventarnr: '017', kaufdatum: '18.09.2025', garantie: '17.09.2028',
  code: 'G-0001', name: 'Akkuschrauber', art: 'Werkzeug', kategorie: 'Elektrowerkzeug', hersteller: 'Hersteller', modell: 'Modell', seriennummer: '24A-0815', standort: 'Werkstatt, Regal 2', raum: 'Werkstatt', kennung: 'FOS:inv:as_miz3k9q1_2k7',
  pruefart: 'PRÜFUNG', pruefdatum: '01.12.2026', pruefer: 'Name', ergebnis: 'bestanden', naechste: '01.12.2027', notiz: 'Fliesen und Elektro',
  aufgabe: 'Filter wechseln', intervall: 'alle 6 Monate', zuletzt: '01.06.2026', faellig: '01.12.2026',
  nummer: 'ART-0001', lagerplatz: 'Regal A · Fach 3', einheit: 'Stk.', inhalt: 'Spax 4 × 40, Spax 5 × 60',
  bereich: 'Erdgeschoss',
  schutz: 'B16', rcd: 'FI 1', querschnitt: '1,5 mm²', anlage: 'Hauptverteiler', protokoll: '',
};
const SOURCE_EXAMPLE: Partial<Record<SourceId, Data>> = {
  lager: { name: 'Holzschrauben 4 × 40', kategorie: 'Befestigung', kennung: 'FOS:art:art_miz3k9q1_2k7' },
  raum: { name: 'Werkstatt', art: 'Werkstatt', kennung: 'FOS:raum:raum_miz3k9q1_2k7', kurz: 'FOS:R:1K3X9A4', adresse: 'https://beispiel.de/werkstatt/#/raeume?id=raum_miz3k9q1_2k7' },
  projekt: { name: 'Bad Erdgeschoss', kennung: 'FOS:proj:prj_miz3k9q1_2k7' },
  stromkreis: { name: 'F3 Küche Steckdosen' },
  wartung: { name: 'Kompressor' },
  pruefung: { name: 'Verlängerungskabel' },
};

/** Beispieldaten für eine Vorlage: Feldbeispiele aus den Eingabehinweisen, sonst neutrale Werte. */
export function exampleData(t: Pick<LabelTemplate, 'source' | 'hints'>): Data {
  const out: Data = {};
  for (const f of SOURCE_FIELDS[t.source]) out[f] = FIELD_EXAMPLE[f] ?? '';
  Object.assign(out, SOURCE_EXAMPLE[t.source] ?? {});
  for (const [f, h] of Object.entries(t.hints ?? {})) { const e = hintExample(h); if (e) out[f] = e; }
  return out;
}
/** Eingetipptes hat Vorrang; leere Felder zeigen das Beispiel. */
export const withExamples = (vals: Data, example: Data): Data => {
  const out: Data = { ...example };
  for (const [k, v] of Object.entries(vals)) if (v.trim()) out[k] = v;
  return out;
};
