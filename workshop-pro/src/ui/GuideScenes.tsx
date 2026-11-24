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
