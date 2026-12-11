/**
 * Sicherheitszeichen nach ISO 7010: gelbe Warnzeichen (W), rote Brandschutzzeichen (F), grüne Rettungszeichen (E),
 * runde Verbotszeichen (P, rot durchgestrichen) und runde Gebotszeichen (M, blau).
 *
 * Herkunft: Die Bilddateien sind unverändert von Wikimedia Commons übernommen (dort als gemeinfrei bzw. CC0 ausgewiesen), siehe iso7010/QUELLE.md.
 * Die Namen stammen aus den deutschen Beschreibungen auf Wikimedia Commons; wo dort keiner stand, ist es eine eigene Benennung (`own`).
 * Nicht geprüft: Abgleich mit DIN EN ISO 7010 bzw. ASR A1.3 (Bild, Benennung, Größe, Erkennungsweite, Material).
 * Es sind nur Zeichen enthalten, deren Datei beim Bau geladen werden konnte – die Liste ist nicht die vollständige Norm.
 */
import { PT, textWidthMm, type LabelDoc, type LabelEl } from './model';
import { ptTape, safeMm } from './ptouch';
import { wrapText } from './ghs';

export type SignKind = 'warn' | 'verbot' | 'gebot' | 'brand' | 'rettung';
const ALL_KINDS: { id: SignKind; label: string; hint: string }[] = [
  { id: 'warn', label: 'Warnung (gelb)', hint: 'gelbes Dreieck: Vorsicht, hier droht eine Gefahr' },
  { id: 'verbot', label: 'Verbot (rund, rot)', hint: 'roter Kreis mit Schrägstrich: Das darfst du hier nicht' },
  { id: 'gebot', label: 'Gebot (rund, blau)', hint: 'blauer Kreis: Das musst du hier tun oder tragen' },
  { id: 'brand', label: 'Brandschutz (rot)', hint: 'rotes Viereck: hier ist etwas zum Löschen oder Melden' },
  { id: 'rettung', label: 'Rettung (grün)', hint: 'grünes Viereck: Fluchtweg, Erste Hilfe, Notfall-Einrichtung' },
];
interface Meta { code: string; name: string; own?: boolean }
const M = (code: string, name: string, own = false): Meta => ({ code, name, ...(own ? { own } : {}) });
const META: Meta[] = [
  M('W001', 'Allgemeines Warnzeichen'), M('W002', 'Warnung vor explosionsgefährlichen Stoffen'), M('W003', 'Warnung vor radioaktiven Stoffen oder ionisierender Strahlung'),
  M('W004', 'Warnung vor Laserstrahl'), M('W005', 'Warnung vor nicht ionisierender Strahlung'), M('W006', 'Warnung vor magnetischem Feld'),
  M('W007', 'Warnung vor Hindernissen am Boden'), M('W008', 'Warnung vor Absturzgefahr'), M('W009', 'Warnung vor Biogefährdung'),
  M('W010', 'Warnung vor niedriger Temperatur/Frost'), M('W011', 'Warnung vor Rutschgefahr'), M('W012', 'Warnung vor elektrischer Spannung'),
  M('W013', 'Warnung vor Wachhund'), M('W014', 'Warnung vor Flurförderzeugen'), M('W015', 'Warnung vor schwebender Last'),
  M('W016', 'Warnung vor giftigen Stoffen'), M('W017', 'Warnung vor heißer Oberfläche'), M('W018', 'Warnung vor automatischem Anlauf'),
  M('W019', 'Warnung vor Quetschgefahr'), M('W020', 'Warnung vor Hindernissen im Kopfbereich'), M('W021', 'Warnung vor feuergefährlichen Stoffen'),
  M('W022', 'Warnung vor spitzem Gegenstand'), M('W023', 'Warnung vor ätzenden Stoffen'), M('W024', 'Warnung vor Handverletzungen'),
  M('W025', 'Warnung vor gegenläufigen Rollen'), M('W026', 'Warnung vor Gefahren durch das Aufladen von Batterien'), M('W027', 'Warnung vor optischer Strahlung'),
  M('W028', 'Warnung vor brandfördernden Stoffen'), M('W029', 'Warnung vor Gasflaschen'),
  M('F001', 'Feuerlöscher'), M('F002', 'Löschschlauch'), M('F003', 'Feuerleiter'), M('F004', 'Mittel und Geräte zur Brandbekämpfung'),
  M('F005', 'Brandmelder'), M('F006', 'Brandmeldetelefon'), M('F007', 'Brandschutztür'), M('F016', 'Löschdecke', true),
  M('E001', 'Rettungsweg/Notausgang (links)'), M('E002', 'Rettungsweg/Notausgang (rechts)'), M('E003', 'Erste Hilfe'), M('E004', 'Notruftelefon'),
  M('E007', 'Sammelstelle'), M('E008', 'Notausgangsvorrichtung hinter einer Scheibe (einschlagen)', true), M('E009', 'Arzt'),
  M('E010', 'Automatisierter Externer Defibrillator (AED)'), M('E011', 'Augenspüleinrichtung'), M('E012', 'Notdusche'), M('E013', 'Krankentrage'),
  M('E016', 'Notausstieg mit Fluchtleiter'), M('E017', 'Rettungsausstieg'), M('E018', 'Öffnung durch Linksdrehung'), M('E019', 'Öffnung durch Rechtsdrehung'),
  M('E020', 'Not-Halt-Taster', true), M('E022', 'Tür öffnet durch Drücken links', true), M('E023', 'Tür öffnet durch Drücken rechts', true),
  M('P001', 'Allgemeines Verbotszeichen'), M('P002', 'Rauchen verboten'), M('P003', 'Keine offene Flamme; Feuer, offene Zündquelle und Rauchen verboten'),
  M('P004', 'Für Fußgänger verboten'), M('P005', 'Kein Trinkwasser'), M('P006', 'Für Flurförderzeuge verboten'),
  M('P007', 'Kein Zutritt für Personen mit Herzschrittmachern oder implantierten Defibrillatoren'), M('P008', 'Mitführen von Metallteilen oder Uhren verboten'), M('P009', 'Aufsteigen verboten'),
  M('P010', 'Berühren verboten'), M('P011', 'Mit Wasser löschen verboten'), M('P012', 'Keine schwere Last'),
  M('P013', 'Eingeschaltete Mobiltelefone verboten'), M('P014', 'Kein Zutritt für Personen mit Implantaten aus Metall'), M('P015', 'Hineinfassen verboten'),
  M('P016', 'Mit Wasser spritzen verboten'), M('P017', 'Schieben verboten'), M('P018', 'Sitzen verboten'),
  M('P019', 'Aufsteigen verboten', true), M('P020', 'Aufzug im Brandfall nicht benutzen'), M('P021', 'Mitführen von Hunden verboten'),
  M('P022', 'Essen und Trinken verboten'), M('P023', 'Abstellen oder Lagern verboten'), M('P024', 'Betreten der Fläche verboten'),
  M('P025', 'Benutzen des unvollständigen Gerüstes verboten'), M('P026', 'Verbot, dieses Gerät in der Badewanne, Dusche oder über mit Wasser gefülltem Becken zu benutzen'), M('P027', 'Personenbeförderung verboten'),
  M('P028', 'Benutzen von Handschuhen verboten'), M('P029', 'Fotografieren verboten'), M('P030', 'Knoten von Seilen verboten'),
  M('P031', 'Schalten verboten'), M('P032', 'Nicht zulässig für Seitenschleifen'), M('P033', 'Nicht zulässig für Nassschleifen'),
  M('P034', 'Nicht zulässig für Freihand- und handgeführtes Schleifen'), M('P036', 'Kein Zutritt für Kinder'), M('P037', 'Schleppspur verlassen verboten'),
  M('P038', 'Schaukeln im Sessel verboten'), M('P039', 'Heißarbeiten verboten'), M('P040', 'Feuerwerk zünden verboten'),
  M('P041', 'Gegenlehnen verboten'), M('P042', 'Für schwangere Frauen verboten'), M('P043', 'Für Personen im Rauschzustand verboten'),
  M('P044', 'Nutzung von Smartglasses verboten'), M('P045', 'Lagerfeuer verboten'), M('P046', 'Nicht aus Rodelschlitten herausstrecken'),
  M('P047', 'Andere Schlitten rammen verboten'), M('P048', 'Laufen verboten'), M('P049', 'Schwimmen verboten'),
  M('P050', 'Schnorcheln verboten'), M('P051', 'Geräte-Tauchen verboten'), M('P052', 'Kopfsprung verboten'),
  M('P053', 'Segeln verboten'), M('P054', 'Windsurfen verboten'), M('P055', 'Muskelbetriebene Boote verboten'),
  M('P056', 'Maschinenbetriebene Boote verboten'), M('P057', 'Jet-Ski verboten'), M('P058', 'Wasserski-Aktivitäten verboten'),
  M('P059', 'Surfen verboten'), M('P060', 'Tragen von Straßenschuhe verboten'), M('P061', 'In das Wasser springen verboten'),
  M('P062', 'In das Wasser schubsen verboten'), M('P063', 'Body-Boarding verboten'), M('P064', 'Surfen zwischen den rot-gelben Flaggen verboten'),
  M('P065', 'Kitesurfen verboten'), M('P066', 'Parasailing verboten'), M('P067', 'Strandsegeln verboten'),
  M('P068', 'Nicht der direkten Sonneneinstrahlung oder einer heißen Oberfläche aussetzen'), M('P069', 'Nicht von Benutzern zu warten'), M('P070', 'Finger nicht in die Hydromassagedüse stecken'),
  M('P071', 'Barriere übersteigen verboten'), M('P072', 'Abspringen verboten'), M('P073', 'Deckel nicht schließen, solange die Brenner an sind', true),
  M('P074', 'Einbau eines Kindersitzes verboten', true), M('M001', 'Allgemeines Gebotszeichen'), M('M003', 'Gehörschutz benutzen'),
  M('M004', 'Augenschutz benutzen'), M('M005', 'Vor Benutzung erden'), M('M006', 'Netzstecker ziehen'),
  M('M007', 'Weitgehend lichtundurchlässigen Augenschutz benutzen'), M('M008', 'Fußschutz benutzen'), M('M009', 'Handschutz benutzen'),
  M('M010', 'Schutzkleidung benutzen'), M('M011', 'Hände waschen'), M('M012', 'Handlauf benutzen'),
  M('M013', 'Gesichtsschutz benutzen'), M('M014', 'Kopfschutz benutzen'), M('M015', 'Warnweste benutzen'),
  M('M016', 'Maske benutzen'), M('M017', 'Atemschutz benutzen'), M('M018', 'Auffanggurt benutzen'),
  M('M019', 'Schweißmaske benutzen'), M('M020', 'Rückhaltesystem benutzen'), M('M021', 'Vor Wartung und Reparatur freischalten'),
  M('M022', 'Hautschutzmittel benutzen'), M('M023', 'Übergang benutzen'), M('M024', 'Fußgängerweg benutzen'),
  M('M025', 'Kleinkinder durch weitgehend lichtundurchlässige Augenabschirmung schützen'), M('M026', 'Schutzschürze benutzen'), M('M055', 'Außerhalb der Reichweite von Kindern aufbewahren'),
  M('M056', 'Vor und während des Betretens lüften', true), M('M057', 'Für dauernde Lüftung sorgen', true), M('M058', 'Zutritt nur mit Aufsicht', true),
  M('M059', 'Laborkittel tragen', true), M('M060', 'Griff des Wagens festhalten', true), M('M061', 'Hände desinfizieren', true),
  M('M062', 'Oberfläche desinfizieren', true), M('M063', 'Skistockschlaufe vom Handgelenk nehmen', true),
  M('E057', 'Tür öffnet durch Ziehen links', true), M('E058', 'Tür öffnet durch Ziehen rechts', true), M('E059', 'Rettungsleiter'), M('E060', 'Evakuierungsstuhl', true),
];
/**
 * Kurzer Schildtext je Zeichen: eigene, alltagsnahe Formulierung (keine Benennung aus der Norm) – so kurz, dass sie auch auf ein Schriftband passt.
 * Der amtliche Name steht weiter in META und lässt sich in der Oberfläche stattdessen wählen.
 */
const SHORT_RAW = `W001 Achtung!|W002 Explosionsgefahr|W003 Radioaktive Strahlung|W004 Laserstrahl|W005 Elektromagnetische Strahlung|W006 Starkes Magnetfeld|W007 Stolpergefahr|W008 Absturzgefahr|W009 Biogefahr|W010 Kälte – Frostgefahr|W011 Rutschgefahr|W012 Vorsicht, Strom!|W013 Vorsicht, Hund!|W014 Vorsicht, Stapler!|W015 Schwebende Last|W016 Giftig|W017 Heiß – nicht anfassen|W018 Läuft von selbst an|W019 Quetschgefahr|W020 Kopf einziehen|W021 Feuergefährlich|W022 Spitz – Stichgefahr|W023 Ätzend|W024 Vorsicht, Hände!|W025 Einzugsgefahr|W026 Vorsicht beim Batterieladen|W027 Starke Lichtstrahlung|W028 Brandfördernd|W029 Gasflaschen|F001 Feuerlöscher|F002 Löschschlauch|F003 Feuerleiter|F004 Löschgeräte|F005 Brandmelder|F006 Brandmeldetelefon|F007 Brandschutztür|F016 Löschdecke|E001 Notausgang|E002 Notausgang|E003 Erste Hilfe|E004 Notruftelefon|E007 Sammelstelle|E008 Im Notfall Scheibe einschlagen|E009 Arzt|E010 Defibrillator (AED)|E011 Augenspülung|E012 Notdusche|E013 Krankentrage|E016 Notausstieg mit Leiter|E017 Rettungsausstieg|E018 Zum Öffnen nach links drehen|E019 Zum Öffnen nach rechts drehen|E020 Not-Halt|E022 Zum Öffnen drücken|E023 Zum Öffnen drücken|E057 Zum Öffnen ziehen|E058 Zum Öffnen ziehen|E059 Rettungsleiter|E060 Evakuierungsstuhl|P001 Verboten|P002 Rauchen verboten|P003 Feuer und Rauchen verboten|P004 Kein Durchgang|P005 Kein Trinkwasser|P006 Keine Stapler|P007 Kein Zutritt mit Herzschrittmacher|P008 Keine Metallteile oder Uhren|P009 Nicht aufsteigen|P010 Nicht berühren|P011 Nicht mit Wasser löschen|P012 Nicht schwer belasten|P013 Handy ausschalten|P014 Kein Zutritt mit Metall-Implantat|P015 Nicht hineinfassen|P016 Nicht mit Wasser abspritzen|P017 Nicht schieben|P018 Nicht hinsetzen|P019 Nicht aufsteigen|P020 Im Brandfall Aufzug nicht benutzen|P021 Hunde verboten|P022 Essen und Trinken verboten|P023 Nichts abstellen|P024 Nicht betreten|P025 Gerüst nicht benutzen|P026 Nicht in Wanne oder Dusche benutzen|P027 Keine Personen befördern|P028 Keine Handschuhe tragen|P029 Fotografieren verboten|P030 Seile nicht knoten|P031 Nicht schalten|P032 Nicht zum Seitenschleifen|P033 Nicht zum Nassschleifen|P034 Nicht freihand schleifen|P036 Kein Zutritt für Kinder|P037 Schleppspur nicht verlassen|P038 Nicht schaukeln|P039 Keine Heißarbeiten|P040 Kein Feuerwerk|P041 Nicht anlehnen|P042 Für Schwangere verboten|P043 Nicht im Rauschzustand|P044 Keine Datenbrillen|P045 Kein Lagerfeuer|P046 Nichts herausstrecken|P047 Nicht rammen|P048 Nicht rennen|P049 Schwimmen verboten|P050 Schnorcheln verboten|P051 Tauchen verboten|P052 Kein Kopfsprung|P053 Segeln verboten|P054 Windsurfen verboten|P055 Keine Ruder- und Paddelboote|P056 Keine Motorboote|P057 Jet-Ski verboten|P058 Wasserski verboten|P059 Surfen verboten|P060 Keine Straßenschuhe|P061 Nicht ins Wasser springen|P062 Nicht ins Wasser schubsen|P063 Body-Boarding verboten|P064 Hier nicht surfen|P065 Kitesurfen verboten|P066 Parasailing verboten|P067 Strandsegeln verboten|P068 Vor Sonne und Hitze schützen|P069 Nicht selbst warten|P070 Finger nicht in die Düse|P071 Nicht übersteigen|P072 Nicht abspringen|P073 Deckel offen lassen, solange es brennt|P074 Kein Kindersitz|M001 Bitte beachten|M003 Gehörschutz tragen|M004 Schutzbrille tragen|M005 Vor Benutzung erden|M006 Netzstecker ziehen|M007 Dunkle Schutzbrille tragen|M008 Sicherheitsschuhe tragen|M009 Handschuhe tragen|M010 Schutzkleidung tragen|M011 Hände waschen|M012 Handlauf benutzen|M013 Gesichtsschutz tragen|M014 Helm tragen|M015 Warnweste tragen|M016 Maske tragen|M017 Atemschutz tragen|M018 Auffanggurt anlegen|M019 Schweißmaske tragen|M020 Anschnallen|M021 Vor Wartung freischalten|M022 Hautschutz auftragen|M023 Übergang benutzen|M024 Fußweg benutzen|M025 Augen von Kleinkindern schützen|M026 Schürze tragen|M055 Von Kindern fernhalten|M056 Vor dem Betreten lüften|M057 Dauernd lüften|M058 Zutritt nur mit Aufsicht|M059 Laborkittel tragen|M060 Griff festhalten|M061 Hände desinfizieren|M062 Oberfläche desinfizieren|M063 Schlaufe vom Handgelenk nehmen`;
const SHORT: Record<string, string> = Object.fromEntries(SHORT_RAW.split('|').map((x) => [x.slice(0, 4), x.slice(5)]));
/** Kurzer Text zum Zeichen; fehlt einer, der Name des Zeichens. */
export const signText = (code: string): string => SHORT[code] ?? META.find((m) => m.code === code)?.name ?? '';
const FILES = import.meta.glob('./iso7010/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const kindOf = (code: string): SignKind => (code[0] === 'W' ? 'warn' : code[0] === 'P' ? 'verbot' : code[0] === 'M' ? 'gebot' : code[0] === 'F' ? 'brand' : 'rettung');

/** Gerasterte Zeichen (PNG, 1200 Punkte breit) – nur dort, wo die Vektordatei nicht zu bekommen war. */
const RASTER = import.meta.glob('./iso7010/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;

export interface Sign { code: string; kind: SignKind; name: string; own: boolean; svg: string; /** Breite : Höhe */ ratio: number; /** true = Bild aus Punkten statt Vektorgrafik */ raster?: boolean }
/** SVG-Datei für die Einbettung: ohne XML-Vorspann, mit viewBox (falls nur Breite/Höhe angegeben war) und Markierung für die Druckprüfung. */
export function prepareSvg(raw: string): { svg: string; ratio: number } {
  let svg = raw.slice(raw.indexOf('<svg'));
  const tag = /<svg[^>]*>/.exec(svg)?.[0] ?? '<svg>';
  const num = (n: string) => { const m = new RegExp(`\\s${n}="([0-9.]+)(px)?"`).exec(tag); return m ? Number(m[1]) : NaN; };
  const vb = /viewBox="([^"]+)"/.exec(tag)?.[1].trim().split(/[\s,]+/).map(Number);
  let w = vb?.[2] ?? NaN, h = vb?.[3] ?? NaN;
  let newTag = tag;
  if (!vb) { w = num('width'); h = num('height'); if (w > 0 && h > 0) newTag = tag.replace(/<svg\b/, `<svg viewBox="0 0 ${w} ${h}"`); }
  newTag = newTag.replace(/<svg\b/, '<svg data-ghs="1"');
  svg = newTag + svg.slice(tag.length);
  return { svg, ratio: w > 0 && h > 0 ? w / h : 1 };
}
/** Breite und Höhe aus dem Kopf einer PNG-Datei (als data:-Adresse, base64). null, wenn es keine PNG-Datei ist. */
export function pngSize(dataUrl: string): { w: number; h: number } | null {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  let b: string;
  try { b = atob(m[1].slice(0, 44)); } catch { return null; }
  if (b.length < 24 || b.slice(0, 8) !== '\x89PNG\r\n\x1a\n' || b.slice(12, 16) !== 'IHDR') return null;
  const u = (o: number) => ((b.charCodeAt(o) << 24) | (b.charCodeAt(o + 1) << 16) | (b.charCodeAt(o + 2) << 8) | b.charCodeAt(o + 3)) >>> 0;
  const w = u(16), h = u(20);
  return w > 0 && h > 0 ? { w, h } : null;
}
/** Verpackt ein PNG-Bild in eine SVG-Hülle, damit es denselben Weg nimmt wie die Vektorzeichen. */
export function wrapPng(dataUrl: string): { svg: string; ratio: number } | null {
  const d = pngSize(dataUrl);
  if (!d) return null;
  return { svg: `<svg data-ghs="1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.w} ${d.h}"><image width="${d.w}" height="${d.h}" href="${dataUrl}"/></svg>`, ratio: d.w / d.h };
}
/** Alle Zeichen, deren Bilddatei vorhanden ist. Die Vektordatei hat Vorrang vor dem gerasterten Bild. */
export const SIGNS: Sign[] = META.flatMap((m) => {
  const base = { code: m.code, kind: kindOf(m.code), name: m.name, own: !!m.own };
  const raw = FILES[`./iso7010/${m.code}.svg`];
  if (raw && raw.includes('<svg')) return [{ ...base, ...prepareSvg(raw) }];
  const png = RASTER[`./iso7010/${m.code}.png`];
  const wrapped = png ? wrapPng(png) : null;
  return wrapped ? [{ ...base, ...wrapped, raster: true }] : [];
});
/** Gruppen zur Auswahl – nur solche, für die mindestens eine Bilddatei vorhanden ist. */
export const SIGN_KINDS = ALL_KINDS.filter((k) => SIGNS.some((s) => s.kind === k.id));
export const signOf = (code: string) => SIGNS.find((s) => s.code === code);
export const signSrc = (s: Sign) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}`;

export interface SignInput { code: string; /** Text unter dem Zeichen (leer = nur das Zeichen) */ text: string; /** Breite des Zeichens in mm */ width: number }
/** Schildbreiten zur Auswahl – eigene Auswahl handlicher Größen, kein Normwert (die nötige Größe hängt von der Entfernung ab, aus der man es erkennen soll). */
export const SIGN_WIDTHS = [25, 50, 100, 150, 190];
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Schild als Etikett: Zeichen oben, darunter – wenn gewünscht – der Text in fetter Schrift, mittig. */
export function signDoc(input: SignInput): LabelDoc | null {
  const s = signOf(input.code);
  if (!s) return null;
  const w = Math.min(400, Math.max(10, Number.isFinite(input.width) ? input.width : 50)), m = Math.max(1, w * 0.04);
  const imgW = w, imgH = w / s.ratio, W = w + 2 * m;
  const els: LabelEl[] = [{ id: 'sign', type: 'image', x: r2(m), y: r2(m), w: r2(imgW), h: r2(imgH), src: signSrc(s) }];
  let y = m + imgH + m;
  const text = input.text.trim();
  if (text) {
    const pt = Math.max(6, Math.min(48, w * 0.3));
    wrapText(text, pt, w, true).forEach((l, i) => { els.push({ id: `t${i + 1}`, type: 'text', x: r2(m), y: r2(y), w: r2(w), text: l, size: pt, bold: true, align: 'center' }); y += pt * PT * 1.2; });
    y += m * 0.5;
  }
  return { w: r2(W), h: r2(y), elements: els };
}

/** Farben, die als Schrift- oder Bandfarbe zur Auswahl stehen (nur für die Vorschau – die Farbe kommt von der Kassette). */
export type TapeInk = 'schwarz' | 'weiss' | 'rot' | 'blau' | 'gruen' | 'gelb';
export const TAPE_INKS: { id: TapeInk; label: string; rgb: [number, number, number] }[] = [
  { id: 'schwarz', label: 'Schwarz', rgb: [0, 0, 0] }, { id: 'weiss', label: 'Weiß', rgb: [255, 255, 255] }, { id: 'gelb', label: 'Gelb', rgb: [255, 213, 0] },
  { id: 'gruen', label: 'Grün', rgb: [0, 140, 70] }, { id: 'rot', label: 'Rot', rgb: [200, 20, 30] }, { id: 'blau', label: 'Blau', rgb: [0, 80, 160] },
];
export const inkRgb = (id: TapeInk) => TAPE_INKS.find((c) => c.id === id)?.rgb ?? [0, 0, 0];
const lum = (c: number[]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
/** Ist die Schrift heller als das Band? Dann wird das Zeichen umgekehrt gedruckt (helle Flächen bekommen Farbe). */
export const inkLighter = (ink: TapeInk, tape: TapeInk) => lum(inkRgb(ink)) > lum(inkRgb(tape));

export interface SignTapeInput { code: string; text: string; /** Bandbreite in mm */ tapeMm: number; /** Textzeilen neben dem Zeichen: 1 (größte Schrift) bis 3 */ lines: number; invert?: boolean }
export const SIGN_TAPES = [24, 18, 12];
const TAPE_HEAD_MAX_PT = 40;
/**
 * Zeichen auf Schriftband: links das Zeichen in Bandhöhe, rechts der Text in großer, fetter Schrift.
 * Gedruckt wird einfarbig – dunkle Flächen des Zeichens bekommen die Schriftfarbe, helle bleiben bandfarben (bei `invert` umgekehrt).
 */
export function signTapeDoc(input: SignTapeInput): LabelDoc | null {
  const s = signOf(input.code);
  if (!s) return null;
  const tape = ptTape(input.tapeMm), H = input.tapeMm, band = (tape ? safeMm(tape) : H - 2) - 0.3, top = (H - band) / 2, pad = 1, gap = 2;
  const imgW = band * s.ratio;
  const els: LabelEl[] = [{ id: 'sign', type: 'image', x: pad, y: r2(top), w: r2(imgW), h: r2(band), src: signSrc(s), ...(input.invert ? { invert: true } : {}) }];
  let x = pad + imgW;
  const text = input.text.trim().replace(/\s+/g, ' ');
  if (text) {
    const want = Math.max(1, Math.min(3, Math.round(input.lines) || 1));
    // So schmal umbrechen, dass höchstens die gewünschte Zeilenzahl entsteht; weniger Zeilen = größere Schrift.
    let lines = [text], pt = TAPE_HEAD_MAX_PT;
    for (let n = want; n >= 1; n--) {
      const p = Math.min(TAPE_HEAD_MAX_PT, Math.floor((band / (n * PT * 1.2)) * 2) / 2);
      let found: string[] | null = null;
      for (let w = 8; w <= 1000 && !found; w += 2) { const l = wrapText(text, p, w, true); if (l.length <= n && l.every((t) => textWidthMm(t, p, true) <= w + 0.01)) found = l; }
      if (found) { lines = found; pt = Math.min(TAPE_HEAD_MAX_PT, Math.floor((band / (found.length * PT * 1.2)) * 2) / 2); break; }
    }
    const lh = pt * PT * 1.2, tw = Math.max(...lines.map((t) => textWidthMm(t, pt, true)));
    let y = top + (band - lines.length * lh) / 2;
    x += gap;
    lines.forEach((t, i) => { els.push({ id: `t${i + 1}`, type: 'text', x: r2(x), y: r2(y), w: r2(tw + 0.3), text: t, size: pt, bold: true, align: 'left' }); y += lh; });
    x += tw;
  }
  return { w: Math.max(10, r2(x + pad)), h: H, continuous: true, elements: els };
}

/** Längstes Band, das die automatische Schriftgröße anstrebt (mm) – eigene Festlegung, damit das Schild handlich bleibt. */
export const SIGN_TAPE_AUTO_MAX = 90;
/**
 * Automatische Schriftgröße: so wenige Zeilen wie möglich (= größte Schrift), solange das Band nicht länger als SIGN_TAPE_AUTO_MAX wird;
 * passt auch die kleinste Schrift nicht, gilt sie trotzdem (3 Zeilen).
 */
export function autoSignLines(code: string, text: string, tapeMm: number): number {
  if (!text.trim()) return 1;
  for (const n of [1, 2, 3]) { const d = signTapeDoc({ code, text, tapeMm, lines: n }); if (d && d.w <= SIGN_TAPE_AUTO_MAX) return n; }
  return 3;
}
/** Bandfarben, die zur Art des Zeichens passen – in der Reihenfolge, in der sie vorgeschlagen werden (Band, Schrift). */
export const SIGN_TAPE_WISH: Record<SignKind, { tape: TapeInk; ink: TapeInk }[]> = {
  warn: [{ tape: 'gelb', ink: 'schwarz' }],
  verbot: [{ tape: 'rot', ink: 'weiss' }, { tape: 'rot', ink: 'schwarz' }, { tape: 'weiss', ink: 'rot' }],
  gebot: [{ tape: 'blau', ink: 'weiss' }, { tape: 'blau', ink: 'schwarz' }, { tape: 'weiss', ink: 'blau' }],
  brand: [{ tape: 'rot', ink: 'weiss' }, { tape: 'rot', ink: 'schwarz' }, { tape: 'weiss', ink: 'rot' }],
  rettung: [{ tape: 'gruen', ink: 'weiss' }, { tape: 'gruen', ink: 'schwarz' }],
};
