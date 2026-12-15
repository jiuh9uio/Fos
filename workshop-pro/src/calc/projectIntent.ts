/**
 * Projekt aus freiem Text erkennen: „Rohr im Bad verkleiden, 30 × 25, 2,5 m hoch“ → Rohr verkleiden + Maße + Raum.
 *
 * Läuft komplett lokal über Stichwörter (keine KI, kein Internet). Erkannt wird nur, was im Text steht – Maße, die
 * fehlen, bleiben leer bzw. bei den Startwerten des Assistenten und werden nicht erfunden. Der Nutzer bestätigt den
 * Vorschlag immer selbst.
 */
import { TRADES, type RoomWork, type TradeOption } from './projectWizard';

export interface IntentMatch { opt: TradeOption; score: number; why: string[] }
export interface IntentDims { width?: number; height?: number; depth?: number; length?: number; shelves?: number; doors?: number }
export interface Intent {
  matches: IntentMatch[];
  works: RoomWork[];
  dims: IntentDims;
  /** erkannter Raum aus der Raumliste */
  roomId?: string;
  /** gefundene Maße als Text, z. B. „300 × 250 × 2.500 mm“ */
  dimText: string;
}

const norm = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').replace(/\s+/g, ' ');

/** Stichwörter je Auswahl im Assistenten (Option-ID aus TRADES). Gewicht 2 = eindeutig, 1 = Hinweis. */
const RULES: { opt: string; re: RegExp; w: number; why: string }[] = [
  { opt: 'koffer', re: /verkoffer|koffer|(rohr|rohre|leitung(en)?|schacht|abwasser|fallrohr)\w*\b.*\b(verklei|verdeck|verstec|einbau|zubau)|(verklei|verdeck|verstec)\w*\b.*\b(rohr|schacht|fallrohr)/, w: 3, why: 'Rohr/Schacht verkleiden' },
  { opt: 'gipskarton', re: /gipskarton|gipsplatte|rigips|gkb|gkf|trockenbauplatte|einmannplatte|zweimannplatte/, w: 2, why: 'Gipskarton' },
  { opt: 'schrank', re: /schrank|kommode|korpus|sideboard|unterschrank|hängeschrank|haengeschrank|spind|garderobe/, w: 3, why: 'Schrank/Korpus' },
  { opt: 'regal', re: /regal|bücherbord|buecherbord|wandboard/, w: 3, why: 'Regal' },
  { opt: 'schubkasten', re: /schublade|schubkasten|auszug/, w: 3, why: 'Schubkasten' },
  { opt: 'platte', re: /platten? (zu)?schneiden|zuschnitt|zuschneiden|plattenzuschnitt|spanplatte|mdf|multiplex|osb/, w: 1, why: 'Platten zuschneiden' },
  { opt: 'leiste', re: /leisten?|latten?|kantholz|balken/, w: 1, why: 'Leisten/Latten' },
  { opt: 'verbindung', re: /zinken|holzverbindung|dübelverbindung|lamello|schwalbenschwanz/, w: 3, why: 'Holzverbindung' },
  { opt: 'verkleiden-innen', re: /paneel|wand (mit holz )?verklei|holzverkleidung|wandverkleidung|akustikpaneel/, w: 2, why: 'Wand verkleiden' },
  { opt: 'verkleiden-aussen', re: /fassade|hauswand|aussenwand verklei|holzverschalung|stülpschalung|stuelpschalung/, w: 3, why: 'Hauswand verkleiden' },
  { opt: 'terrasse', re: /holzterrasse|terrassendiele|dielen?.*terrasse|terrasse.*dielen?|wpc/, w: 3, why: 'Holzterrasse' },
  { opt: 'platten', re: /stelzlager|terrassenplatte|feinsteinzeug.*(terrasse|balkon)|balkonplatte/, w: 3, why: 'Platten auf Stelzlagern' },
  { opt: 'profil', re: /profil (um die ecke )?biegen|winkel biegen|ausklinken/, w: 3, why: 'Profil biegen' },
  { opt: 'metall-zuschnitt', re: /(stahl|metall|alu|flachstahl|vierkantrohr|winkelprofil)\w*.*(ablängen|ablaengen|zuschneiden|sägen|saegen)|(ablängen|ablaengen).*(stahl|metall|alu)/, w: 3, why: 'Metall ablängen' },
  { opt: 'gewinde', re: /gewinde|kernloch|anzugsmoment|schraube.*(abgerissen|ausgerissen)/, w: 2, why: 'Gewinde/Schrauben' },
  { opt: 'sanitaer-reparatur', re: /wasserhahn|armatur|\bwc\b|klo|toilette|spülkasten|spuelkasten|siphon|abfluss|tropft|duschkopf|brause/, w: 3, why: 'Sanitär' },
  { opt: 'wasser', re: /wasserleitung (berechnen|verlegen|planen)|druckverlust|trinkwasserleitung/, w: 3, why: 'Wasserleitung' },
  { opt: 'heizung-reparatur', re: /heizkörper|heizkoerper|thermostat|heizung (wird nicht warm|gluckert|entlüften|entlueften)|entlüften|entlueften/, w: 2, why: 'Heizkörper' },
  { opt: 'heizung', re: /heizlast|heizung berechnen|heizkörper (auslegen|berechnen)/, w: 3, why: 'Heizung berechnen' },
  { opt: 'leitung', re: /(neue|neues) (strom)?(leitung|kabel)|stromleitung|kabel verlegen|leitung verlegen|querschnitt/, w: 3, why: 'Neue Stromleitung' },
  { opt: 'anschluss', re: /durchlauferhitzer|herd anschlie|kochfeld anschlie|fest anschlie|wallbox/, w: 3, why: 'Gerät fest anschließen' },
  { opt: 'geraet', re: /(gerät|geraet|lampe|kabel|stecker|toaster|wasserkocher|staubsauger)\w* .*(kaputt|defekt|reparier)|(kaputt|defekt)\w* .*(gerät|geraet|stecker|kabel)/, w: 2, why: 'Elektrogerät reparieren' },
  { opt: 'unklar', re: /geht nicht|funktioniert nicht|weiss nicht|weiß nicht|keine ahnung/, w: 1, why: 'Fehler noch unklar' },
];

/** Arbeiten im Raum (für „Raum renovieren“). */
const WORK_RULES: { work: RoomWork; re: RegExp }[] = [
  { work: 'boden', re: /laminat|vinyl|parkett|teppich|boden (neu|verlegen|legen|erneuern)|bodenbelag|neuer boden|klick/ },
  { work: 'sockel', re: /sockelleiste|fussleiste|fußleiste|sockelfliese/ },
  { work: 'waende', re: /(wände|waende|wand|zimmer|raum|wohnung)\w* .*(streich|malern|weiss|weiß)|(streich|malern|anmalen)\w*.*(wand|wände|waende)|^streichen|\bstreichen\b(?!.*decke)/ },
  { work: 'decke', re: /decke\w* .*(streich|weiss|weiß)|(streich|weiss|weiß)\w* .*decke/ },
  { work: 'tapete', re: /tapezier|tapete|raufaser/ },
  { work: 'wandfliesen', re: /wandfliese|(bad|küche|kueche|wand).*fliesen|fliesen.*(bad|wand)/ },
  { work: 'vorsatz', re: /vorsatzschale|vorwand/ },
  { work: 'abhaengen', re: /decke abh|abgehängt|abgehaengt|abhängen|abhaengen/ },
  { work: 'trennwand', re: /trennwand|ständerwand|staenderwand|wand einziehen|zwischenwand/ },
  { work: 'spachteln', re: /spachtel|risse|löcher|loecher|dübellöcher/ },
  { work: 'tueren', re: /\btür(en)?\b|\btuer(en)?\b|zarge/ },
  { work: 'fenster', re: /fenster|rollladen|rollo/ },
  { work: 'silikon', re: /silikon|fugen (erneuern|neu)|dusche abdichten/ },
  { work: 'elektro', re: /steckdose|lichtschalter|schalter|leuchte|lampe (anschlie|aufhäng|aufhaeng)|deckenlampe/ },
  { work: 'heizung', re: /heizkörper|heizkoerper|thermostat/ },
];

const UNIT: Record<string, number> = { mm: 1, cm: 10, m: 1000 };
const num = (s: string) => Number(s.replace(',', '.'));
/** Zahl mit Einheit in mm. Ohne Einheit: < 10 als Meter, < 400 als cm (übliche Schreibweise), sonst mm. */
const toMm = (v: number, unit?: string) => {
  if (unit && UNIT[unit]) return Math.round(v * UNIT[unit]);
  if (v < 10) return Math.round(v * 1000);
  if (v < 400) return Math.round(v * 10);
  return Math.round(v);
};

/** Maße aus dem Text: „80 x 200 x 60 cm“, „2,5 m hoch“, „80 breit“, „4 Böden“, „2 Türen“. */
export function parseDims(text: string): { list: number[]; named: IntentDims } {
  const t = norm(text);
  const named: IntentDims = {};
  const n = '(\\d+(?:[.,]\\d+)?)\\s*(mm|cm|m)?\\b';
  const kw: [keyof IntentDims, RegExp][] = [
    ['width', new RegExp(`${n}\\s*(breit|breite)|(breit|breite)\\s*(von\\s*)?${n}`)],
    ['height', new RegExp(`${n}\\s*(hoch|höhe|hoehe)|(hoch|höhe|hoehe)\\s*(von\\s*)?${n}`)],
    ['depth', new RegExp(`${n}\\s*(tief|tiefe)|(tief|tiefe)\\s*(von\\s*)?${n}`)],
    ['length', new RegExp(`${n}\\s*(lang|länge|laenge)|(lang|länge|laenge)\\s*(von\\s*)?${n}`)],
  ];
  for (const [k, re] of kw) {
    const m = re.exec(t);
    if (!m) continue;
    const v = m[1] ?? m[6], u = m[1] ? m[2] : m[7];
    if (v) named[k] = toMm(num(v), u);
  }
  const shelves = /(\d+)\s*(fachböden|fachboeden|böden|boeden|fächer|faecher|einlegeböden)/.exec(t);
  if (shelves) named.shelves = Number(shelves[1]);
  const doors = /(\d+|eine|zwei|drei|vier)\s*(türen|tueren|tür|tuer)\b/.exec(t);
  if (doors) named.doors = ({ eine: 1, zwei: 2, drei: 3, vier: 4 } as Record<string, number>)[doors[1]] ?? Number(doors[1]);
  // „80 x 200 x 60 cm“ – gemeinsame Einheit am Ende gilt für alle
  const list: number[] = [];
  const seq = /(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?(?:\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?)?/.exec(t);
  if (seq) {
    const vals = [seq[1], seq[3], seq[5]].filter(Boolean) as string[];
    const units = [seq[2], seq[4], seq[6]];
    const last = units.filter(Boolean).at(-1);
    vals.forEach((v, i) => list.push(toMm(num(v), units[i] ?? last)));
  }
  return { list, named };
}

export function recognizeProject(text: string, rooms: { id: string; name: string }[] = []): Intent {
  const t = norm(text);
  const all = TRADES.flatMap((g) => g.options);
  const scores = new Map<string, IntentMatch>();
  for (const r of RULES) {
    if (!r.re.test(t)) continue;
    const opt = all.find((o) => o.id === r.opt);
    if (!opt) continue;
    const e = scores.get(opt.id) ?? { opt, score: 0, why: [] };
    e.score += r.w; e.why.push(r.why);
    scores.set(opt.id, e);
  }
  const works = WORK_RULES.filter((w) => w.re.test(t)).map((w) => w.work);
  // Möbel schlagen „Leisten“ und „Platten“ (Schrank aus Spanplatte ist ein Schrank); Heizkörper tauschen im Raum ist Raum
  if (scores.has('schrank') || scores.has('regal') || scores.has('koffer')) { scores.delete('platte'); scores.delete('leiste'); }
  if (scores.has('koffer')) scores.delete('gipskarton');
  if (scores.has('verkleiden-innen') || scores.has('verkleiden-aussen')) scores.delete('leiste');
  // Arbeiten im Raum: ab zwei Arbeiten oder einer Flächenarbeit ist „Raum renovieren“ der passende Weg
  const areaWorks = works.filter((w) => !['tueren', 'fenster', 'silikon', 'elektro', 'heizung', 'spachteln'].includes(w));
  if (works.length >= 2 || areaWorks.length >= 1) {
    const raum = all.find((o) => o.id === 'raum')!;
    scores.set('raum', { opt: raum, score: 1.5 + works.length, why: [`im Raum: ${works.length} Arbeit${works.length > 1 ? 'en' : ''}`] });
  } else if (works.includes('elektro') && !scores.has('leitung') && !scores.has('anschluss') && !scores.has('geraet')) {
    const sch = all.find((o) => o.id === 'schalter')!;
    scores.set('schalter', { opt: sch, score: 2, why: ['Steckdosen/Schalter'] });
  }
  const matches = [...scores.values()].sort((a, b) => b.score - a.score).slice(0, 4);

  const { list, named } = parseDims(text);
  const top = matches[0]?.opt.id;
  const dims: IntentDims = { ...named };
  if (list.length) {
    // Reihenfolge der „a × b × c“-Angabe je Projekt: Möbel B × H × T, Koffer B × T × Länge
    const order: (keyof IntentDims)[] = top === 'koffer' ? ['width', 'depth', 'length'] : ['width', 'height', 'depth'];
    list.forEach((v, i) => { const k = order[i]; if (k && dims[k] === undefined) dims[k] = v; });
  }
  if (top === 'koffer' && dims.length === undefined && dims.height !== undefined) { dims.length = dims.height; delete dims.height; }
  const room = rooms.filter((r) => r.name.trim().length >= 2 && t.includes(norm(r.name.trim()))).sort((a, b) => b.name.length - a.name.length)[0];
  const shown = [dims.width, top === 'koffer' ? dims.depth : dims.height, top === 'koffer' ? dims.length : dims.depth].filter((x): x is number => x !== undefined);
  return { matches, works, dims, roomId: room?.id, dimText: shown.length ? `${shown.map((x) => x.toLocaleString('de-DE')).join(' × ')} mm` : '' };
}
