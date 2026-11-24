/**
 * „Was ist was?“ – räumliche Übersichten zu Arbeitsanleitungen mit nummerierten Stellen.
 * Die Skizzen zeigen eine typische Ausführung zur Orientierung; Bauart und Lage der Teile weichen je nach Hersteller ab.
 * Bewusst ohne Zahlenwerte: Anzugsmomente und Einstellmaße stehen in der Anleitung des Herstellers.
 */
import { Iso, MarkLegend, type Box, type Mark, type Poly } from './Iso';

interface GuideScene { title: string; boxes: Box[]; polys?: Poly[]; marks: Mark[] }

const radiator = (marks: Mark[]): GuideScene => {
  const n = 12, boxes: Box[] = [{ key: 'wand', x: -12, y: -22, z: -6, w: 96, h: 76, d: 3, c: 'wall' }];
  for (let i = 0; i < n; i++) boxes.push({ key: `glied-${i}`, x: i * 5, y: 0, z: 0, w: 3.8, h: 40, d: 7, c: 'plaster' });
  boxes.push(
    { key: 'halter-l', x: 8, y: 30, z: -3, w: 2, h: 5, d: 3, c: 'metal' }, { key: 'halter-r', x: 48, y: 30, z: -3, w: 2, h: 5, d: 3, c: 'metal' },
    { key: 'ventil', x: 60, y: 33, z: 1.5, w: 7, h: 4, d: 4, cyl: 'x', c: 'copper' },
    { key: 'thermostatkopf', x: 67, y: 31, z: -0.5, w: 9, h: 8, d: 8, cyl: 'x', c: 'tool' },
    { key: 'vorlaufrohr', x: 62, y: -22, z: 2.2, w: 2.6, h: 55, d: 2.6, cyl: 'y', c: 'copper' },
    { key: 'ruecklauf', x: 60, y: 2, z: 1.5, w: 6, h: 4, d: 4, cyl: 'x', c: 'copper' },
    { key: 'ruecklaufrohr', x: 66, y: -22, z: 2.2, w: 2.6, h: 26, d: 2.6, cyl: 'y', c: 'copper' },
    { key: 'entluefter', x: -3, y: 34, z: 2, w: 3, h: 3, d: 3, cyl: 'x', c: 'metal' },
  );
  return { title: 'Heizkörper: Was ist was?', boxes, marks };
};
const M = {
  kopf: { at: [72, 42, 4] as [number, number, number], title: 'Thermostatkopf', text: 'Drehknopf zum Einstellen der Wärme. Sitzt mit einer Überwurfmutter oder Klemmung auf dem Ventil.' },
  ventil: { at: [62, 39, 4] as [number, number, number], title: 'Ventil mit Überwurfmutter (Vorlauf)', text: 'Hier wird der Heizkörper gelöst und wieder angezogen. Immer mit einem zweiten Schlüssel am Ventil gegenhalten, damit sich das Rohr nicht mitdreht.' },
  rueck: { at: [60, 8, 4] as [number, number, number], title: 'Rücklaufverschraubung', text: 'Unten am Heizkörper. Unter der Kappe sitzt die Absperrung – vor dem Lösen zudrehen und die Umdrehungen merken.' },
  luft: { at: [-3, 40, 4] as [number, number, number], title: 'Entlüftungsventil', text: 'Oben an der dem Ventil gegenüberliegenden Seite. Mit dem Vierkantschlüssel langsam öffnen, bis Wasser kommt.' },
  halter: { at: [28, 44, -2] as [number, number, number], title: 'Wandhalter', text: 'Der Heizkörper hängt in den Haltern – beim Abnehmen zu zweit anheben.' },
};

const waschtisch = (marks: Mark[]): GuideScene => ({
  title: 'Waschtisch: Was ist was?',
  boxes: [
    { key: 'wand', x: -30, y: -50, z: -4, w: 60, h: 80, d: 3, c: 'wall' },
    { key: 'becken', x: -22, y: 0, z: 0, w: 44, h: 9, d: 30, c: 'plaster' },
    { key: 'armatur', x: -2.5, y: 9, z: 3, w: 5, h: 12, d: 5, cyl: 'y', c: 'tool' },
    { key: 'auslauf', x: -1.5, y: 17, z: 8, w: 3, h: 3, d: 10, cyl: 'z', c: 'tool' },
    { key: 'schlauch-l', x: -8, y: -30, z: 3, w: 1.6, h: 30, d: 1.6, cyl: 'y', c: 'metal' },
    { key: 'schlauch-r', x: 6, y: -30, z: 3, w: 1.6, h: 30, d: 1.6, cyl: 'y', c: 'metal' },
    { key: 'eckventil-l', x: -9.5, y: -34, z: -1, w: 4.5, h: 4.5, d: 7, cyl: 'z', c: 'tool' },
    { key: 'eckventil-r', x: 4.5, y: -34, z: -1, w: 4.5, h: 4.5, d: 7, cyl: 'z', c: 'tool' },
    { key: 'ablauf', x: -2, y: -8, z: 12, w: 4, h: 8, d: 4, cyl: 'y', c: 'back' },
    { key: 'siphon', x: -4, y: -18, z: 10, w: 8, h: 10, d: 8, cyl: 'y', c: 'back' },
    { key: 'abgang', x: -1.5, y: -14, z: -1, w: 3, h: 3, d: 11, cyl: 'z', c: 'back' },
  ],
  marks,
});
const W = {
  armatur: { at: [0, 24, 6] as [number, number, number], title: 'Armatur', text: 'Wird von unten mit einer Mutter oder Befestigungsplatte am Becken gehalten.' },
  schlauch: { at: [-7, -14, 5] as [number, number, number], title: 'Anschlussschläuche', text: 'Nur handfest und dann ein kleines Stück mit dem Schlüssel – die Dichtung sitzt im Schlauch, kein Hanf, kein Band.' },
  eck: { at: [-7, -31, 7] as [number, number, number], title: 'Eckventile', text: 'Hier wird das Wasser für diesen Waschtisch abgesperrt: im Uhrzeigersinn bis zum Anschlag zudrehen.' },
  siphon: { at: [0, -12, 20] as [number, number, number], title: 'Siphon (Geruchsverschluss)', text: 'Die großen Kunststoffmuttern nur von Hand anziehen. Eimer darunterstellen – es steht Wasser drin.' },
  abgang: { at: [0, -12, 2] as [number, number, number], title: 'Abgang in die Wand', text: 'Das Rohr steckt mit einer Gummimanschette im Wandanschluss.' },
};

const wc: GuideScene = {
  title: 'Wand-WC: Was ist was?',
  boxes: [
    { key: 'wand', x: -30, y: -10, z: -4, w: 60, h: 70, d: 3, c: 'wall' },
    { key: 'druecker', x: -9, y: 40, z: -1, w: 18, h: 11, d: 1.2, c: 'tool' },
    { key: 'wc', x: -10, y: 8, z: 0, w: 20, h: 14, d: 34, c: 'plaster' },
    { key: 'sitz', x: -10, y: 22, z: 4, w: 20, h: 1.5, d: 30, c: 'back' },
    { key: 'bolzen-l', x: -13, y: 15, z: 0, w: 3, h: 3, d: 3, cyl: 'z', c: 'metal' },
    { key: 'bolzen-r', x: 10, y: 15, z: 0, w: 3, h: 3, d: 3, cyl: 'z', c: 'metal' },
  ],
  marks: [
    { n: 1, at: [-11.5, 19, 3], title: 'Befestigung links und rechts', text: 'Zwei Gewindestangen mit Muttern (oft unter Kappen oder seitlich versteckt). Abwechselnd und gleichmäßig anziehen – Keramik bricht, wenn eine Seite zu fest sitzt. Schallschutzmatte nicht vergessen.' },
    { n: 2, at: [0, 46, 0], title: 'Drückerplatte', text: 'Dahinter liegt der Spülkasten mit dem Absperrventil für das Spülwasser.' },
    { n: 3, at: [0, 12, -1], title: 'Zulauf und Ablauf', text: 'Hinter dem WC: oben der kleine Spülrohr-Stutzen, darunter der große Ablaufstutzen. Beide werden abgelängt und mit Gleitmittel eingeschoben.' },
    { n: 4, at: [0, 25, 20], title: 'WC-Sitz', text: 'Wird von oben oder unten durch zwei Löcher in der Keramik verschraubt.' },
  ],
};

const tuer: GuideScene = {
  title: 'Zimmertür: Was ist was?',
  boxes: [
    { key: 'wand-l', x: -22, y: 0, z: 0, w: 20, h: 110, d: 6, c: 'wall' }, { key: 'wand-r', x: 44, y: 0, z: 0, w: 20, h: 110, d: 6, c: 'wall' }, { key: 'sturz', x: -2, y: 100, z: 0, w: 46, h: 10, d: 6, c: 'wall' },
    { key: 'zarge-l', x: -2, y: 0, z: 0, w: 2.5, h: 100, d: 7, c: 'wood2' }, { key: 'zarge-r', x: 41.5, y: 0, z: 0, w: 2.5, h: 100, d: 7, c: 'wood2' }, { key: 'zarge-o', x: 0.5, y: 97.5, z: 0, w: 41, h: 2.5, d: 7, c: 'wood2' },
    { key: 'blatt', x: 1, y: 1, z: 7, w: 40, h: 96, d: 2, c: 'wood' },
    { key: 'band-o', x: -0.5, y: 78, z: 9, w: 2, h: 8, d: 2, cyl: 'y', c: 'metal' }, { key: 'band-u', x: -0.5, y: 14, z: 9, w: 2, h: 8, d: 2, cyl: 'y', c: 'metal' },
    { key: 'druecker', x: 31, y: 48, z: 9, w: 8, h: 2, d: 2, cyl: 'x', c: 'tool' },
  ],
  marks: [
    { n: 1, at: [0.5, 88, 11], title: 'Oberes Band', text: 'Tür aushängen und das Bandteil in der Zarge hinein- oder herausdrehen: Damit kippt die Tür oben zur Schloss- oder Bandseite.' },
    { n: 2, at: [0.5, 24, 11], title: 'Unteres Band', text: 'Wie oben. Beide Bänder gleich weit drehen verschiebt die Tür seitlich, ohne sie zu kippen.' },
    { n: 3, at: [35, 52, 11], title: 'Drücker und Schloss', text: 'Schleift die Falle oder schließt die Tür nicht, zuerst das Schließblech in der Zarge prüfen.' },
    { n: 4, at: [42.5, 50, 6], title: 'Schließblech in der Zarge', text: 'Hier rastet die Falle ein. Viele Schließbleche haben eine verstellbare Zunge für den Anpressdruck.' },
    { n: 5, at: [20, 1, 9], title: 'Bodenluft', text: 'Unten braucht die Tür Luft über dem Bodenbelag – nach neuem Boden gegebenenfalls kürzen.' },
  ],
};

const num = (list: Omit<Mark, 'n'>[]): Mark[] => list.map((m, i) => ({ ...m, n: i + 1 }));
export const GUIDE_SCENES: Record<string, GuideScene> = {
  'heizkoerper-tauschen': radiator(num([M.ventil, M.rueck, M.halter, M.luft, M.kopf])),
  'heizkoerper-entlueften': radiator(num([M.luft, M.kopf, M.rueck])),
  thermostatkopf: radiator(num([M.kopf, M.ventil])),
  waschtischarmatur: waschtisch(num([W.eck, W.schlauch, W.armatur, W.siphon])),
  eckventil: waschtisch(num([W.eck, W.schlauch])),
  siphon: waschtisch(num([W.siphon, W.abgang, W.eck])),
  'wc-tauschen': wc,
  'zimmertuer-einstellen': tuer,
  tuerzarge: tuer,
};

/* ───────── weitere Übersichten ───────── */
const P = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
const wand = (w = 70, h = 60): Box => ({ key: 'wand', x: -w / 2, y: 0, z: -4, w, h, d: 4, c: 'wall' });
const zcyl = (x: number, y: number, z: number, len: number, dia: number, c: string, key: string): Box => ({ key, x: x - dia / 2, y: y - dia / 2, z, w: dia, h: dia, d: len, cyl: 'z', c });

const upDose = (title: string, einsatz: string, marks: Omit<Mark, 'n'>[]): GuideScene => ({
  title,
  boxes: [wand(), zcyl(0, 30, 0, 0.5, 13, 'cable', 'dose'), { key: 'einsatz', x: -6, y: 24, z: 9, w: 12, h: 12, d: 5, c: 'back' }, { key: 'tragring', x: -8, y: 22, z: 14, w: 16, h: 16, d: 0.8, c: 'metal' }, { key: 'rahmen', x: -10, y: 20, z: 24, w: 20, h: 20, d: 1.2, c: 'plaster' }, { key: 'abdeckung', x: -7, y: 23, z: 32, w: 14, h: 14, d: 1.5, c: 'plaster' }],
  marks: num([{ at: P(-9, 39, 0), title: 'Unterputzdose mit den Adern', text: 'Vor dem Öffnen freischalten und Spannungsfreiheit prüfen. Die Adern kommen aus der Wand in diese Dose.' }, { at: P(0, 38, 11), title: einsatz, text: 'Hier sitzen die Klemmen. Belegung vor dem Abklemmen fotografieren oder markieren.' }, { at: P(8, 38, 14), title: 'Tragring', text: 'Wird mit zwei Schrauben an der Dose befestigt; die Krallen nur bei alten Dosen ohne Schraubdome verwenden.' }, { at: P(0, 42, 25), title: 'Rahmen', text: 'Wird gerade ausgerichtet und von der Abdeckung gehalten.' }, ...marks]),
});

const maschine = (title: string, extra: Omit<Mark, 'n'>[]): GuideScene => ({
  title,
  boxes: [wand(90, 70), { key: 'geraet', x: -15, y: 0, z: 2, w: 30, h: 42, d: 30, c: 'plaster' }, { key: 'hahn', x: 24, y: 48, z: 0, w: 4, h: 4, d: 7, cyl: 'z', c: 'tool' }, { key: 'zulauf', x: 25, y: 20, z: 3, w: 1.6, h: 28, d: 1.6, cyl: 'y', c: 'metal' }, { key: 'siphonanschluss', x: -34, y: 44, z: 0, w: 5, h: 5, d: 7, cyl: 'z', c: 'back' }, { key: 'ablauf', x: -32.5, y: 16, z: 3, w: 2, h: 28, d: 2, cyl: 'y', c: 'back' }, { key: 'steckdose', x: 32, y: 56, z: 0, w: 8, h: 8, d: 1.5, c: 'plaster' }],
  marks: num([{ at: P(26, 55, 6), title: 'Geräte-Absperrhahn (Zulauf)', text: 'Zulaufschlauch nur von Hand anziehen, Sieb und Dichtung müssen drin sein. Hahn nach dem Waschen wieder schließen.' }, { at: P(-31.5, 51, 6), title: 'Ablauf am Siphon', text: 'Schlauch mit Schelle sichern. Er muss in einem Bogen nach oben geführt werden, damit kein Schmutzwasser zurückläuft.' }, { at: P(36, 66, 1), title: 'Eigene Steckdose', text: 'Kein Mehrfachstecker. Stecker erst einstecken, wenn alle Wasseranschlüsse dicht sind.' }, ...extra]),
});

const schichten = (title: string, layers: { c: string; h: number; key: string }[], marks: Omit<Mark, 'n'>[]): GuideScene => {
  const boxes: Box[] = []; let y = 0;
  layers.forEach((l, i) => { boxes.push({ key: l.key, x: 0, y, z: 0, w: 70 - i * 12, h: l.h, d: 46, c: l.c }); y += l.h; });
  return { title, boxes, marks: num(marks) };
};

Object.assign(GUIDE_SCENES, {
  steckdose: upDose('Steckdose: Was ist was?', 'Steckdoseneinsatz', [{ at: P(0, 36, 34), title: 'Abdeckung', text: 'Wird mit der mittleren Schraube gehalten – zuerst lösen.' }]),
  lichtschalter: upDose('Lichtschalter: Was ist was?', 'Schaltereinsatz', [{ at: P(0, 36, 34), title: 'Wippe', text: 'Lässt sich vorsichtig mit einem flachen Schraubendreher abhebeln.' }]),
  leuchte: {
    title: 'Deckenleuchte: Was ist was?',
    boxes: [{ key: 'decke', x: -35, y: 40, z: -25, w: 70, h: 4, d: 50, c: 'wall' }, { key: 'auslass', x: -3, y: 36, z: -3, w: 6, h: 4, d: 6, cyl: 'y', c: 'cable' }, { key: 'klemme', x: -4, y: 30, z: -2, w: 8, h: 3, d: 4, c: 'back' }, { key: 'baldachin', x: -7, y: 22, z: -7, w: 14, h: 5, d: 14, cyl: 'y', c: 'plaster' }, { key: 'pendel', x: -0.6, y: 6, z: -0.6, w: 1.2, h: 16, d: 1.2, cyl: 'y', c: 'cable' }, { key: 'schirm', x: -9, y: -4, z: -9, w: 18, h: 10, d: 18, cyl: 'y', c: 'ins' }],
    marks: num([{ at: P(8, 40, 0), title: 'Deckenauslass', text: 'Hier kommen die Adern aus der Decke. Vor allem anderen freischalten und Spannungsfreiheit prüfen.' }, { at: P(8, 31, 0), title: 'Anschlussklemme', text: 'Schutzleiter (grün-gelb) immer anschließen, wenn die Leuchte eine Klemme dafür hat.' }, { at: P(10, 25, 0), title: 'Baldachin', text: 'Deckt Klemme und Haken ab. Erst hochschieben, wenn alles angeschlossen und geprüft ist.' }, { at: P(0, 44, 12), title: 'Haken oder Dübel in der Decke', text: 'Muss das Gewicht der Leuchte allein tragen – nicht am Kabel aufhängen.' }]),
  },
  spuelkasten: {
    title: 'Spülkasten: Was ist was?',
    boxes: [wand(60, 60), { key: 'kasten', x: -20, y: 10, z: 0, w: 40, h: 36, d: 2, c: 'back' }, { key: 'kasten-boden', x: -20, y: 10, z: 2, w: 40, h: 2, d: 12, c: 'back' }, { key: 'fuellventil', x: -15, y: 12, z: 5, w: 5, h: 28, d: 5, cyl: 'y', c: 'tank' }, { key: 'schwimmer', x: -17, y: 22, z: 3, w: 9, h: 7, d: 9, cyl: 'y', c: 'tool' }, { key: 'ablaufglocke', x: 2, y: 12, z: 4, w: 10, h: 24, d: 8, cyl: 'y', c: 'plaster' }, { key: 'eckventil', x: -26, y: 38, z: 0, w: 4, h: 4, d: 6, cyl: 'z', c: 'tool' }],
    marks: num([{ at: P(-12, 44, 8), title: 'Füllventil mit Schwimmer', text: 'Lässt Wasser nachlaufen, bis der Schwimmer oben ist. Läuft es dauernd nach, ist meist hier die Dichtung verschlissen oder der Schwimmer verstellt.' }, { at: P(7, 40, 8), title: 'Ablaufglocke (Heberglocke)', text: 'Hebt sich beim Spülen. Rinnt Wasser in die Schüssel, ist die Dichtung unten an der Glocke verkalkt oder hart.' }, { at: P(-24, 45, 6), title: 'Absperrventil', text: 'Vor dem Arbeiten zudrehen und einmal spülen, dann ist der Kasten leer.' }]),
  },
  duscharmatur: {
    title: 'Duscharmatur: Was ist was?',
    boxes: [wand(70, 70), zcyl(-9, 30, 0, 6, 5, 'tool', 's-anschluss-l'), zcyl(9, 30, 0, 6, 5, 'tool', 's-anschluss-r'), zcyl(-9, 30, 2, 1, 9, 'plaster', 'rosette-l'), zcyl(9, 30, 2, 1, 9, 'plaster', 'rosette-r'), { key: 'armatur', x: -15, y: 27, z: 10, w: 30, h: 6, d: 6, cyl: 'x', c: 'tool' }, { key: 'schlauchabgang', x: -1.5, y: 20, z: 11.5, w: 3, h: 7, d: 3, cyl: 'y', c: 'metal' }],
    marks: num([{ at: P(-9, 36, 6), title: 'S-Anschlüsse (Exzenter)', text: 'Werden in die Wandanschlüsse eingedichtet. Durch Drehen stellst du den Abstand und die Waagerechte ein.' }, { at: P(9, 37, 3), title: 'Rosetten', text: 'Decken die Wandöffnung ab – vor der Armatur aufstecken.' }, { at: P(-12, 34, 14), title: 'Überwurfmuttern der Armatur', text: 'Hier wird die Armatur angezogen: mit Dichtung, ohne Hanf. Schlüssel mit Tuch unterlegen, damit das Chrom nicht verkratzt.' }, { at: P(0, 19, 14), title: 'Schlauchanschluss', text: 'Brauseschlauch mit Dichtung nur handfest.' }]),
  },
  waschmaschine: maschine('Waschmaschine: Was ist was?', [{ at: P(0, 46, 17), title: 'Transportsicherungen', text: 'Hinten am Gerät: vor dem ersten Lauf entfernen und aufheben. Danach das Gerät mit den Füßen waagerecht ausrichten und die Kontermuttern anziehen.' }]),
  spuelmaschine: maschine('Geschirrspüler: Was ist was?', [{ at: P(0, 46, 17), title: 'Gerät ausrichten und befestigen', text: 'Mit den Stellfüßen waagerecht stellen und unter der Arbeitsplatte bzw. seitlich gegen Kippen sichern.' }]),
  durchlauferhitzer: {
    title: 'Durchlauferhitzer: Was ist was?',
    boxes: [wand(60, 70), { key: 'geraet', x: -12, y: 26, z: 0, w: 24, h: 34, d: 9, c: 'plaster' }, { key: 'kaltwasser', x: 4, y: 4, z: 3, w: 2.4, h: 22, d: 2.4, cyl: 'y', c: 'tank' }, { key: 'warmwasser', x: -6.4, y: 4, z: 3, w: 2.4, h: 22, d: 2.4, cyl: 'y', c: 'hot' }, { key: 'zuleitung', x: -1, y: 60, z: 1, w: 2, h: 8, d: 2, cyl: 'y', c: 'cable' }],
    marks: num([{ at: P(0, 66, 3), title: 'Elektrische Zuleitung', text: 'Fest angeschlossen, eigener Stromkreis. Vor dem Öffnen freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit prüfen.' }, { at: P(5.2, 14, 6), title: 'Kaltwasser-Zulauf (rechts, blau)', text: 'Mit Absperrung. Vor dem ersten Einschalten Gerät vollständig entlüften: Warmwasser so lange laufen lassen, bis keine Luft mehr kommt.' }, { at: P(-5.2, 14, 6), title: 'Warmwasser-Abgang (links, rot)', text: 'Geht zur Zapfstelle.' }, { at: P(0, 44, 10), title: 'Gerätehaube', text: 'Darunter Klemmleiste und Sicherheitsdruckbegrenzer. Anschlussleistung muss zu Leitung und Absicherung passen.' }]),
  },
  'laminat-verlegen': {
    title: 'Laminat und Vinyl: Was ist was?',
    boxes: [{ key: 'estrich', x: 0, y: 0, z: 0, w: 76, h: 3, d: 50, c: 'concrete' }, { key: 'wand', x: 0, y: 0, z: -3, w: 76, h: 26, d: 3, c: 'wall' }, { key: 'unterlage', x: 0, y: 3, z: 3, w: 66, h: 1, d: 47, c: 'ins' }, { key: 'diele-1', x: 0, y: 4, z: 3, w: 54, h: 2, d: 11, c: 'wood' }, { key: 'diele-2', x: 0, y: 4, z: 14.4, w: 36, h: 2, d: 11, c: 'wood2' }, { key: 'diele-3', x: 0, y: 4, z: 25.8, w: 48, h: 2, d: 11, c: 'wood' }, { key: 'keil', x: 20, y: 4, z: 0.5, w: 4, h: 3, d: 2.5, c: 'hot' }],
    marks: num([{ at: P(22, 9, 2), title: 'Dehnfuge mit Keilen', text: 'Rundum Abstand zur Wand lassen (Maß laut Hersteller). Die Keile kommen am Ende wieder heraus, die Sockelleiste deckt die Fuge ab.' }, { at: P(62, 5, 30), title: 'Trittschall- und Dampfbremse', text: 'Unterlage laut Hersteller; auf Estrich meist mit Folie, Bahnen dicht stoßen.' }, { at: P(40, 7, 20), title: 'Versatz der Stöße', text: 'Kopffugen von Reihe zu Reihe versetzen – Mindestmaß steht in der Verlegeanleitung.' }, { at: P(10, 7, 8), title: 'Erste Reihe', text: 'Mit der Federseite zur Wand beginnen und schnurgerade ausrichten – sie bestimmt alles Weitere.' }]),
  },
  'fliesen-verlegen': schichten('Fliesenboden: Aufbau', [{ c: 'concrete', h: 5, key: 'untergrund' }, { c: 'plaster', h: 1, key: 'grundierung' }, { c: 'back', h: 2, key: 'kleber' }, { c: 'tile', h: 2.4, key: 'fliese' }], [{ at: P(64, 5, 30), title: 'Untergrund', text: 'Fest, eben, trocken und sauber. Unebenheiten vorher ausgleichen.' }, { at: P(52, 6, 30), title: 'Grundierung', text: 'Passend zum Untergrund; im Nassbereich zusätzlich abdichten.' }, { at: P(40, 8, 30), title: 'Fliesenkleber', text: 'Mit der Zahnkelle aufkämmen. Zahnung und offene Zeit stehen auf dem Sack.' }, { at: P(20, 11, 20), title: 'Fliesen und Fugen', text: 'Mit Fugenkreuzen verlegen, nach dem Abbinden verfugen. An Wänden und Übergängen elastisch (Silikon) statt mit Mörtel.' }]),
  sockelleisten: {
    title: 'Sockelleisten: Was ist was?',
    boxes: [{ key: 'boden', x: 0, y: 0, z: 0, w: 70, h: 2, d: 40, c: 'wood' }, { key: 'wand-a', x: 0, y: 0, z: -3, w: 70, h: 30, d: 3, c: 'wall' }, { key: 'wand-b', x: -3, y: 0, z: -3, w: 3, h: 30, d: 43, c: 'wall' }, { key: 'leiste-a', x: 0, y: 2, z: 0, w: 70, h: 6, d: 1.5, c: 'plaster' }, { key: 'leiste-b', x: 0, y: 2, z: 1.5, w: 1.5, h: 6, d: 38.5, c: 'plaster' }],
    marks: num([{ at: P(1, 10, 1), title: 'Innenecke', text: 'Beide Leisten auf Gehrung schneiden – vorher den Wandwinkel prüfen, Ecken sind selten genau rechtwinklig.' }, { at: P(40, 10, 2), title: 'Befestigung', text: 'Clips, Montagekleber oder Schrauben. Die Leiste gehört an die Wand, nicht auf den schwimmenden Boden.' }, { at: P(40, 3, 6), title: 'Dehnfuge darunter', text: 'Die Leiste verdeckt die Fuge zwischen Boden und Wand – sie darf den Boden nicht einklemmen.' }]),
  },
  silikonfuge: {
    title: 'Silikonfuge: Was ist was?',
    boxes: [{ key: 'wanne', x: 0, y: 0, z: 0, w: 70, h: 12, d: 34, c: 'plaster' }, { key: 'wand', x: 0, y: 0, z: -4, w: 70, h: 44, d: 4, c: 'tile' }, { key: 'band-oben', x: 0, y: 14.5, z: 0, w: 46, h: 2.5, d: 0.3, c: 'ins' }, { key: 'band-unten', x: 0, y: 12, z: 2.5, w: 46, h: 0.3, d: 2.5, c: 'ins' }],
    polys: [{ key: 'fuge', c: 'back', shade: 't', pts: [[0, 14, 0], [70, 14, 0], [70, 12, 2], [0, 12, 2]] }],
    marks: num([{ at: P(56, 13.5, 1), title: 'Die Fuge', text: 'Altes Silikon restlos entfernen, Flanken reinigen, entfetten und ganz trocknen lassen – sonst haftet das neue nicht.' }, { at: P(20, 17, 0.5), title: 'Malerkrepp', text: 'Ober- und unterhalb abkleben. Sofort nach dem Glätten abziehen, solange das Silikon noch nass ist.' }, { at: P(35, 8, 30), title: 'Wanne vorher füllen', text: 'Bade- oder Duschwanne mit Wasser belasten: Die Fuge wird in gedehntem Zustand gezogen und reißt später nicht.' }]),
  },
  'wand-streichen': {
    title: 'Wand streichen: Was ist was?',
    boxes: [{ key: 'boden', x: 0, y: -2, z: 0, w: 70, h: 2, d: 30, c: 'ins' }, { key: 'wand', x: 0, y: 0, z: -4, w: 70, h: 50, d: 4, c: 'wall' }, { key: 'farbe', x: 0, y: 6, z: 0, w: 38, h: 44, d: 0.4, c: 'tank' }, { key: 'sockel', x: 0, y: 0, z: 0, w: 70, h: 6, d: 1.2, c: 'plaster' }, { key: 'krepp', x: 0, y: 6, z: 1.2, w: 70, h: 1.2, d: 0.2, c: 'hot' }],
    marks: num([{ at: P(50, 7, 1.6), title: 'Abkleben', text: 'Sockelleisten, Rahmen und Schalter abkleben. Krepp abziehen, solange die Farbe noch leicht feucht ist.' }, { at: P(4, 46, 0.6), title: 'Erst die Ränder', text: 'Ecken und Kanten mit dem Pinsel vorstreichen, dann die Fläche mit der Rolle – nass in nass.' }, { at: P(24, 28, 0.6), title: 'Fläche in Bahnen', text: 'Von oben nach unten, Bahn für Bahn überlappend, zum Schluss in eine Richtung abrollen.' }, { at: P(40, 0, 20), title: 'Boden abdecken', text: 'Malervlies oder Folie – rutschfest verlegen.' }]),
  },
  'loch-spachteln': {
    title: 'Loch in der Wand: Was ist was?',
    boxes: [wand(60, 46), zcyl(-8, 26, 0, 0.5, 6, 'cable', 'loch'), { key: 'spachtelstelle', x: 6, y: 20, z: 0, w: 12, h: 12, d: 0.5, c: 'plaster' }, { key: 'spachtel', x: 14, y: 8, z: 6, w: 14, h: 1, d: 10, c: 'tool' }],
    marks: num([{ at: P(-8, 32, 0.6), title: 'Loch vorbereiten', text: 'Lose Teile und alten Dübel entfernen, Staub auspinseln, Ränder leicht anfeuchten oder grundieren.' }, { at: P(12, 34, 0.8), title: 'Füllen und abziehen', text: 'Spachtelmasse satt eindrücken, etwas überstehen lassen. Tiefe Löcher in zwei Lagen.' }, { at: P(21, 12, 12), title: 'Schleifen', text: 'Nach dem Durchtrocknen plan schleifen, entstauben, dann grundieren und streichen.' }]),
  },
  fensterdichtung: {
    title: 'Fensterdichtung: Was ist was?',
    boxes: [{ key: 'rahmen-u', x: 0, y: 0, z: 0, w: 60, h: 5, d: 7, c: 'plaster' }, { key: 'rahmen-l', x: 0, y: 5, z: 0, w: 5, h: 50, d: 7, c: 'plaster' }, { key: 'rahmen-r', x: 55, y: 5, z: 0, w: 5, h: 50, d: 7, c: 'plaster' }, { key: 'rahmen-o', x: 0, y: 55, z: 0, w: 60, h: 5, d: 7, c: 'plaster' }, { key: 'dichtung-u', x: 5, y: 5, z: 6, w: 50, h: 1.2, d: 1.2, c: 'cable' }, { key: 'dichtung-r', x: 53.8, y: 6.2, z: 6, w: 1.2, h: 48.8, d: 1.2, c: 'cable' }, { key: 'fluegel', x: 20, y: 8, z: 14, w: 32, h: 44, d: 4, c: 'glass' }],
    marks: num([{ at: P(30, 7.5, 7.5), title: 'Dichtung in der Nut', text: 'Sitzt im Falz von Rahmen oder Flügel. Ein Stück der alten Dichtung mitnehmen – das Profil muss genau passen.' }, { at: P(30, 62, 4), title: 'Oben in der Mitte beginnen', text: 'Dichtung ohne Zug eindrücken, nicht dehnen. Der Stoß gehört nach oben, nie in eine Ecke.' }, { at: P(56, 6, 7.5), title: 'Ecken', text: 'In einem Stück um die Ecke führen, nicht schneiden.' }]),
  },
  'tuerblatt-kuerzen': tuer,
  rollladengurt: {
    title: 'Rollladengurt: Was ist was?',
    boxes: [wand(50, 80), { key: 'kasten', x: -22, y: 66, z: 0, w: 44, h: 14, d: 10, c: 'plaster' }, { key: 'gurtscheibe', x: 14, y: 68, z: 2, w: 4, h: 10, d: 10, cyl: 'x', c: 'tool' }, { key: 'gurt', x: 15.3, y: 18, z: 2, w: 1.4, h: 50, d: 0.5, c: 'cable' }, { key: 'wickler', x: 12, y: 6, z: 0, w: 8, h: 14, d: 3, c: 'back' }],
    marks: num([{ at: P(16, 82, 8), title: 'Gurtscheibe im Rollladenkasten', text: 'Hier ist der Gurt oben befestigt. Rollladen ganz herunterlassen, bevor du den Kasten öffnest.' }, { at: P(16, 24, 3), title: 'Gurtwickler', text: 'Achtung Federspannung: Feder vor dem Ausbau festhalten und langsam entspannen, beim Einbau wieder vorspannen.' }, { at: P(18, 44, 3), title: 'Gurt', text: 'Breite und Länge des alten Gurts messen. Der neue darf sich nicht verdrehen.' }]),
  },
} satisfies Record<string, GuideScene>);

export function GuideScene3D({ id }: { id: string }) {
  const s = GUIDE_SCENES[id];
  if (!s) return null;
  return (
    <div className="guide-scene" data-guide-scene={id}>
      <div className="d3-stage"><Iso boxes={s.boxes} polys={s.polys} marks={s.marks} label={`Räumliche Übersicht: ${s.title}`} /></div>
      <MarkLegend marks={s.marks} />
    </div>
  );
}
