/**
 * Eigene räumliche Skizzen für Rechner, die sich bisher ein Bild geteilt haben – damit man sie in der Auswahl
 * auf einen Blick unterscheidet. Schematisch; beschriftet wird nur mit Eingabewerten des Rechners.
 */
import type { Box, Dim3, Mark, Poly } from './Iso';

export interface XCtx { v: Record<string, number>; t: (key: string, prefix?: string) => string }
export type XScene = (c: XCtx) => { boxes: Box[]; polys?: Poly[]; dims?: Dim3[]; marks?: Mark[]; note?: string } | null;

const bx = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, key?: string): Box => ({ x, y, z, w, h, d, c, key });
const cy = (x: number, y: number, z: number, dia: number, len: number, c: string, o: Partial<Box> = {}): Box => ({ x: x - dia / 2, y, z: z - dia / 2, w: dia, h: len, d: dia, cyl: 'y', c, ...o });
const cx = (x: number, y: number, z: number, len: number, dia: number, c: string, o: Partial<Box> = {}): Box => ({ x, y: y - dia / 2, z: z - dia / 2, w: len, h: dia, d: dia, cyl: 'x', c, ...o });
const cz = (x: number, y: number, z: number, len: number, dia: number, c: string, o: Partial<Box> = {}): Box => ({ x: x - dia / 2, y: y - dia / 2, z, w: dia, h: dia, d: len, cyl: 'z', c, ...o });
const j = (c: XCtx, ...parts: [string, string?][]) => parts.map(([k, p]) => c.t(k, p ?? '')).filter(Boolean).join(' · ');

/* Bausteine */
const room = (L = 60, B = 44, H = 30): Box[] => [bx(0, -2, 0, L, 2, B, 'floor'), bx(0, 0, -2, L, H, 2, 'wall'), bx(-2, 0, 0, 2, H, B, 'wall')];
const bucket = (x: number, z: number, c = 'plaster', s = 1): Box[] => [cy(x, 0, z, 9 * s, 9 * s, c), cy(x, 9 * s, z, 9.6 * s, 0.8 * s, 'metal')];
const coins = (x: number, z: number, n: number): Box[] => Array.from({ length: n }, (_, i) => cy(x, i * 1.3, z, 7, 1.1, 'ins', { key: `muenze-${x}-${i}` }));
const tiles = (nx: number, nz: number, gap: number, y = 0, c = 'tile'): Box[] => { const o: Box[] = []; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) o.push(bx(i * (14 + gap), y, k * (14 + gap), 14, 1.2, 14, c)); return o; };
const duct = (len = 60, s = 12): Box[] => [bx(0, 0, 0, len, 1, s, 'metal'), bx(0, 1, 0, len, s - 2, 1, 'metal'), bx(0, s - 1, 0, len, 1, s, 'metal')];
const radiator = (n = 9): Box[] => [...Array.from({ length: n }, (_, i) => bx(i * 5, 0, 0, 3.6, 28, 6, 'plaster')), cx(-1, 25, 3, n * 5 + 0.6, 2, 'metal'), cx(-1, 3, 3, n * 5 + 0.6, 2, 'metal')];
const resistor = (x: number, y: number, z: number): Box[] => [cx(x - 6, y, z, 6, 0.8, 'copper'), bx(x, y - 2.2, z - 2.2, 12, 4.4, 4.4, 'ins'), cx(x + 12, y, z, 6, 0.8, 'copper')];
const motor = (x = 0): Box[] => [cx(x, 9, 9, 26, 16, 'tank', { bands: [0.15, 0.3, 0.45, 0.6, 0.75] }), cx(x + 26, 9, 9, 9, 4, 'tool', { spin: true }), bx(x + 3, 0, 2, 4, 2, 14, 'cable'), bx(x + 19, 0, 2, 4, 2, 14, 'cable')];
const meter = (): Box[] => [bx(0, 0, 0, 22, 30, 8, 'plaster'), bx(3, 16, 8, 16, 9, 0.6, 'cable'), cz(11, 8, 8, 0.8, 8, 'metal', { spin: true })];
const tank = (): Box[] => [cx(0, 8, 8, 34, 15, 'tank'), bx(5, -2, 3, 2, 3, 10, 'metal'), bx(27, -2, 3, 2, 3, 10, 'metal')];
const hydCyl = (stroke: number): Box[] => [cx(0, 7, 7, 30, 14, 'tank'), cx(30, 7, 7, stroke, 6, 'tool')];
const pipe = (len = 50, dia = 9, c = 'copper'): Box => cx(0, dia / 2, dia / 2, len, dia, c, { bore: 0.8 });
const block = (c = 'metal'): Box => bx(0, 0, 0, 60, 12, 34, c);

export const EXTRA_SCENES: Record<string, XScene> = {
  /* Maler */
  farbe: (c) => ({ boxes: [...room(), ...bucket(14, 30), ...bucket(26, 34, 'tank', 0.8), cx(34, 7, 18, 12, 4, 'ins'), bx(39, 2, 17.4, 1.2, 14, 1.2, 'wood2')], note: `${j(c, ['a', 'Fläche '], ['n', ''])} Anstriche` }),
  tapete: (c) => ({ boxes: [bx(0, 0, -2, 60, 34, 2, 'wall'), ...Array.from({ length: 4 }, (_, i) => bx(i * 11, 0, 0, 10.4, 34, 0.4, i % 2 ? 'ins' : 'floor', `bahn-${i}`)), cx(46, 4, 10, 11, 7, 'floor'), bx(0, -2, 0, 60, 2, 22, 'wood')], note: j(c, ['u', 'Umfang '], ['h', 'Höhe '], ['rb', 'Rolle ']) }),
  beschichtung: (c) => ({ boxes: [bx(0, 0, 0, 60, 2, 40, 'concrete'), bx(0, 2, 0, 34, 0.7, 40, 'tank', 'schicht'), ...bucket(48, 28, 'tank')], note: j(c, ['a', 'Fläche '], ['v', '']) }),
  schichtdicke: (c) => ({ boxes: [bx(0, 0, 0, 50, 6, 30, 'metal'), bx(0, 6, 0, 50, 2.4, 30, 'hot', 'schicht')], dims: [{ a: [52, 6, 30], b: [52, 8.4, 30], text: c.t('d', 'Schicht '), dx: 0.8, dy: 0.3, anchor: 'start' }] }),
  materialkosten: (c) => ({ boxes: [...bucket(8, 10), ...bucket(20, 10), ...bucket(14, 22), ...coins(38, 12, 6), ...coins(47, 18, 3)], note: j(c, ['m', 'Menge '], ['p', '']) }),
  /* Fliesen & Boden */
  fugenmoertel: (c) => ({ boxes: [bx(-1, -1.2, -1, 64, 1.2, 64, 'cable'), ...tiles(4, 4, 2.2)], note: `${j(c, ['a', 'Fläche '], ['fu', 'Fuge '])}` }),
  kleber: (c) => ({ boxes: [bx(0, 0, 0, 62, 2, 46, 'concrete'), ...Array.from({ length: 11 }, (_, i) => bx(2, 2, 3 + i * 3.8, 58, 1, 1.6, 'back', `kamm-${i}`)), ...tiles(2, 2, 0.8, 3)], note: j(c, ['a', 'Fläche '], ['v', '']) }),
  sockel: (c) => ({ boxes: [...room(60, 44, 26), bx(0, 0, 0, 60, 5, 1, 'tile'), bx(0, 0, 1, 1, 5, 43, 'tile')], note: j(c, ['u', 'Umfang '], ['fl', 'Fliese ']) }),
  diagonal: (c) => { const polys: Poly[] = []; for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const mx = 6 + i * 12 + (k % 2) * 6, mz = 6 + k * 9; polys.push({ c: (i + k) % 2 ? 'tile' : 'plaster', shade: 't', pts: [[mx - 6, 2, mz], [mx, 2, mz - 6], [mx + 6, 2, mz], [mx, 2, mz + 6]] }); } return { boxes: [bx(-2, 0, -2, 66, 2, 44, 'concrete')], polys, note: j(c, ['a', 'Fläche '], ['z', 'Zuschlag ']) }; },
  paket: (c) => ({ boxes: [...Array.from({ length: 4 }, (_, i) => bx(0, i * 3.2, 0, 50, 3, 12, i % 2 ? 'wood2' : 'wood', `paket-${i}`)), bx(4, 0, 18, 50, 3, 12, 'wood')], note: j(c, ['a', 'Fläche '], ['pk', 'Paket ']) }),
  /* Rohbau */
  moertel: (c) => { const b: Box[] = []; for (let r = 0; r < 4; r++) { if (r > 0) b.push(bx(0, r * 9 - 1.6, 0, 62, 1.6, 12, 'plaster', `fuge-${r}`)); for (let k = 0; k < 3; k++) b.push(bx(k * 21 + (r % 2 ? 0 : 0), r * 9, 0, 20, 7.4, 12, 'brick')); } b.push(bx(70, 0, 2, 16, 5, 12, 'concrete', 'kuebel'), bx(71, 5, 3, 14, 0.6, 10, 'plaster')); return { boxes: b, note: j(c, ['a', 'Wand '], ['d', 'Dicke ']) }; },
  /* Zerspanung */
  gewindeschneiden: (c) => ({ boxes: [block(), cy(38, 7, 22, 6, 22, 'tool', { helix: 6, spin: true }), bx(28, 29, 20.5, 20, 2.4, 3, 'cable', 'windeisen')], note: j(c, ['d', 'M'], ['p', 'Steigung ']) }),
  'senken-reiben': (c) => ({ boxes: [block(), cy(38, 11, 22, 14, 9, 'tool', { taper: 'start', taperTo: 0.15, spin: true }), cy(38, 20, 22, 6, 16, 'tool')], note: j(c, ['d', 'Ø '], ['vc', 'vc ']) }),
  /* Hydraulik, Druckluft */
  zylinderkraft: (c) => ({ boxes: [...hydCyl(14), bx(44, 2, 2, 5, 10, 10, 'hot', 'last')], note: j(c, ['dk', 'Kolben Ø '], ['p', '']) }),
  hubgeschwindigkeit: (c) => ({ boxes: hydCyl(30), dims: [{ a: [30, -2, 14], b: [60, -2, 14], text: c.t('h', 'Hub '), anchor: 'middle' }], note: j(c, ['q', ''], ['dk', 'Ø ']) }),
  'zylinder-luftverbrauch': (c) => ({ boxes: [...hydCyl(20).map((b) => ({ ...b, c: b.c === 'tank' ? 'metal' : b.c })), cx(-12, 12, 7, 12, 2, 'cable')], note: j(c, ['dk', 'Ø '], ['h', 'Hub '], ['n', '']) }),
  kesselfuellzeit: (c) => ({ boxes: [...tank(), bx(40, -2, 2, 14, 12, 12, 'cable', 'kompressor'), cx(34, 6, 8, 6, 2, 'metal')], note: j(c, ['v', 'Kessel '], ['q', '']) }),
  'kessel-nutzluft': (c) => ({ boxes: [...tank(), cx(34, 8, 8, 14, 2, 'cable'), cx(48, 8, 8, 8, 4, 'tool', { taper: 'end', taperTo: 0.4 })], note: j(c, ['v', 'Kessel '], ['pmax', ''], ['pmin', '']) }),
  /* Sanitär */
  fliessgeschwindigkeit: (c) => ({ boxes: [pipe(44), cx(44, 4.5, 4.5, 14, 6.6, 'tank', { key: 'wasser' })], note: j(c, ['q', ''], ['di', 'innen Ø ']) }),
  'rohr-druckverlust': (c) => ({ boxes: [pipe(64, 7), cy(10, 7, 3.5, 2, 5, 'metal'), cz(10, 14, 3.5, 1.2, 7, 'plaster', { key: 'manometer-1' }), cy(54, 7, 3.5, 2, 5, 'metal'), cz(54, 14, 3.5, 1.2, 7, 'plaster', { key: 'manometer-2' })], note: j(c, ['l', 'Länge '], ['di', 'Ø '], ['q', '']) }),
  heizleistung: (c) => ({ boxes: radiator(), note: j(c, ['q', ''], ['dt', 'ΔT ']) }),
  gefaelle: (c) => ({ boxes: [...Array.from({ length: 5 }, (_, i) => bx(i * 13, 0, 0, 3, 10 - i * 1.8, 8, 'concrete', `stuetze-${i}`)), ...Array.from({ length: 5 }, (_, i) => cx(i * 13 - 2, 13 - i * 1.8, 4, 13, 6, 'back', { key: `rohr-${i}` }))], note: j(c, ['l', 'Länge '], ['g', 'Gefälle ']) }),
  druck: () => ({ boxes: [cy(15, 0, 4, 4, 8, 'copper'), cz(15, 18, 2, 4, 24, 'metal'), cz(15, 18, 6, 0.5, 21, 'plaster', { spin: true })] }),
  einzelwiderstaende: () => ({ boxes: [cx(0, 5, 5, 30, 8, 'copper'), cz(34, 5, 1, 30, 8, 'copper'), bx(29, 0, 0, 10, 10, 10, 'copper', 'bogen'), cy(15, 9, 5, 4, 6, 'metal'), bx(11, 15, 4, 8, 1.6, 2, 'hot', 'ventilgriff')] }),
  pumpe: (c) => ({ boxes: [cx(0, 9, 9, 16, 16, 'hot', { key: 'pumpengehaeuse' }), cx(16, 9, 9, 16, 12, 'tank', { bands: [0.3, 0.6] }), cy(8, 17, 9, 5, 8, 'copper'), cx(-10, 9, 9, 10, 5, 'copper')], note: j(c, ['q', ''], ['h', 'Höhe ']) }),
  rohrbogen: (c) => ({ boxes: [cx(0, 4, 4, 26, 7, 'copper', { bore: 0.8 }), bx(25, 0.5, 0.5, 8, 7, 8, 'copper', 'bogen'), cz(29, 4, 8, 24, 7, 'copper', { bore: 0.8 })], note: j(c, ['r', 'Radius '], ['alpha', '']) }),
  rohrquerschnitt: (c) => ({ boxes: [cx(0, 10, 10, 16, 20, 'copper', { bore: 0.86 })], note: j(c, ['q', ''], ['v', '']) }),
  /* Heizung */
  waermemenge: (c) => ({ boxes: [cy(14, 0, 14, 22, 26, 'tank'), cy(14, 26, 14, 8, 1.4, 'metal'), bx(4, -3, 4, 20, 3, 20, 'hot', 'brenner')], note: j(c, ['v', ''], ['dt', 'ΔT ']) }),
  waermepumpe: (c) => ({ boxes: [bx(0, 0, 0, 40, 28, 14, 'plaster'), cz(14, 14, 14, 0.6, 20, 'cable', { key: 'luefter', spin: true }), bx(30, 4, 14, 6, 20, 0.6, 'metal'), bx(-1, -2, 1, 6, 2, 12, 'concrete'), bx(35, -2, 1, 6, 2, 12, 'concrete')], note: j(c, ['q', 'Wärme '], ['cop', 'COP ']) }),
  heizkosten: (c) => ({ boxes: [...radiator(6), ...coins(40, 4, 7), ...coins(49, 8, 4)], note: j(c, ['m', ''], ['p', '']) }),
  /* Lüftung */
  ventilatorleistung: (c) => ({ boxes: [...duct(40), cx(40, 6, 6, 8, 16, 'tank', { key: 'ventilator', spin: true, bands: [0.5] }), ...duct(20).map((b) => ({ ...b, x: b.x + 48 }))], note: j(c, ['q', ''], ['dp', '']) }),
  lufterwaermung: (c) => ({ boxes: [...duct(60), ...Array.from({ length: 5 }, (_, i) => bx(22 + i * 4, 1, 1, 1.4, 10, 11, 'hot', `register-${i}`))], note: j(c, ['q', ''], ['t1', ''], ['t2', '']) }),
  waermerueckgewinnung: (c) => ({ boxes: [bx(10, 0, 0, 34, 22, 22, 'plaster', 'geraet'), cx(-4, 16, 6, 14, 7, 'metal', { bore: 0.85 }), cx(-4, 6, 16, 14, 7, 'tank', { bore: 0.85 }), cx(44, 16, 16, 14, 7, 'hot', { bore: 0.85 }), cx(44, 6, 6, 14, 7, 'metal', { bore: 0.85 })], note: j(c, ['eta', 'Rückgewinnung ']) }),
  mischluft: (c) => ({ boxes: [cx(0, 5, 5, 30, 9, 'tank', { bore: 0.85 }), cz(34, 5, 10, 22, 9, 'hot', { bore: 0.85 }), bx(29, 0, 0, 10, 10, 10, 'metal'), cx(39, 5, 5, 24, 9, 'metal', { bore: 0.85 })], note: j(c, ['t1', ''], ['t2', '']) }),
  taupunkt: (c) => ({ boxes: [bx(0, 0, 0, 44, 34, 1.6, 'glass'), bx(-2, -2, -1, 48, 2, 4, 'plaster'), ...[[8, 20], [15, 9], [24, 24], [31, 13], [37, 27], [20, 16]].map(([x, y], i) => cz(x, y, 1.6, 0.5, 2.6, 'tank', { key: `tropfen-${i}` }))], note: j(c, ['t', 'Luft '], ['rh', 'Feuchte ']) }),
  luftfeuchte: (c) => ({ boxes: [cz(16, 16, 0, 5, 30, 'plaster'), cz(16, 16, 5, 0.6, 26, 'tile'), bx(15.4, 16, 5.6, 1.2, 11, 0.5, 'hot', 'zeiger'), cz(16, 16, 5.6, 0.8, 3, 'cable')], note: j(c, ['t', ''], ['rh', '']) }),
  kondensation: (c) => ({ boxes: [bx(0, 0, -2, 46, 34, 2, 'wall'), bx(-2, 0, 0, 2, 34, 34, 'wall'), bx(0, -2, 0, 46, 2, 34, 'floor')], polys: [{ key: 'feuchte', c: 'tank', shade: 'l', pts: [[0, 0, 0], [14, 0, 0], [9, 12, 0], [0, 20, 0]] }, { c: 'tank', shade: 'r', pts: [[0, 0, 0], [0, 20, 0], [0, 12, 8], [0, 0, 12]] }], note: j(c, ['to', 'Oberfläche '], ['t', 'Luft ']) }),
  /* Elektro */
  leistung: (c) => ({ boxes: [bx(0, 0, 0, 2, 30, 30, 'wall'), bx(2, 10, 9, 1.4, 12, 12, 'plaster', 'steckdose'), cz(8, 16, 15, 0.1, 0.1, 'cable'), cx(3.4, 16, 15, 7, 8, 'cable', { key: 'stecker' }), cx(10, 16, 15, 20, 2.4, 'cable')], note: j(c, ['u', ''], ['i', ''], ['p', '']) }),
  energiekosten: (c) => ({ boxes: [...meter(), ...coins(34, 6, 6), ...coins(43, 10, 3)], note: j(c, ['p', ''], ['t', ''], ['preis', '']) }),
  motorstrom: (c) => ({ boxes: motor(), note: j(c, ['p', ''], ['u', '']) }),
  typenschild: (c) => ({ boxes: [...motor(), bx(8, -0.6, 10, 10, 0.6, 6, 'plaster', 'schild')], note: j(c, ['p', ''], ['n', '']) }),
  scheinleistung: () => ({ boxes: [bx(0, 0, 0, 40, 1.2, 4, 'tank', 'wirk'), bx(40, 0, 0, 1.2, 26, 4, 'hot', 'blind')], polys: [{ key: 'schein', c: 'ins', shade: 'l', pts: [[0, 0, 4], [40, 26, 4], [41.2, 24.6, 4], [1.6, 0, 4]] }], marks: [{ n: 1, at: [20, -3, 4], title: 'Wirkleistung P', text: 'Das, was tatsächlich Arbeit leistet.' }, { n: 2, at: [45, 13, 4], title: 'Blindleistung Q', text: 'Pendelt zwischen Netz und Verbraucher.' }, { n: 3, at: [18, 16, 4], title: 'Scheinleistung S', text: 'Was die Leitung insgesamt tragen muss.' }] }),
  kompensation: (c) => ({ boxes: [bx(0, 0, 0, 44, 3, 16, 'cable'), ...[8, 22, 36].map((x, i) => cy(x, 3, 8, 10, 24, 'tank', { key: `kondensator-${i}`, bands: [0.9] })), ...[8, 22, 36].map((x) => cy(x, 27, 8, 2, 4, 'copper'))], note: j(c, ['p', ''], ['cos1', ''], ['cos2', '']) }),
  querschnitt: (c) => ({ boxes: [cx(0, 9, 9, 14, 18, 'cable'), ...[0, 1, 2].map((i) => cx(14, 9 + Math.sin(i * 2.1) * 4.5, 9 + Math.cos(i * 2.1) * 4.5, 6, 6.2, 'copper', { key: `ader-${i}` }))], note: j(c, ['l', 'Länge '], ['i', '']) }),
  leitungswiderstand: (c) => ({ boxes: [cx(0, 3, 3, 46, 6, 'tank'), cx(46, 3, 3, 12, 3.4, 'copper')], note: j(c, ['l', 'Länge '], ['a', '']) }),
  'max-laenge': (c) => ({ boxes: [cx(0, 2.5, 2.5, 70, 5, 'cable'), ...[0, 1, 2].map((i) => cx(70, 2.5 + Math.sin(i * 2.1) * 1.3, 2.5 + Math.cos(i * 2.1) * 1.3, 6, 1.6, 'copper', { key: `ader-${i}` }))], dims: [{ a: [0, -3, 5], b: [70, -3, 5], text: 'höchstens so lang', anchor: 'middle' }], note: j(c, ['a', ''], ['i', '']) }),
  abschaltbedingung: (c) => ({ boxes: [bx(0, 0, 0, 10, 34, 20, 'plaster', 'ls-schalter'), bx(10, 14, 7, 5, 8, 6, 'cable', 'hebel'), bx(-2, 12, 6, 2, 10, 8, 'metal', 'hutschiene')], note: j(c, ['in', ''], ['zs', '']) }),
  erdungswiderstand: (c) => ({ boxes: [bx(0, -22, 0, 46, 22, 30, 'earth'), cy(23, -18, 15, 3, 30, 'copper', { key: 'erder' }), bx(21, 10, 13.4, 14, 1.4, 3.2, 'ins', 'erdleitung')], note: j(c, ['idn', ''], ['ul', '']) }),
  reihenschaltung: () => ({ boxes: [...resistor(0, 5, 5), ...resistor(24, 5, 5), ...resistor(48, 5, 5)] }),
  parallelschaltung: () => ({ boxes: [...resistor(10, 5, 2), ...resistor(10, 5, 12), ...resistor(10, 5, 22), cz(4, 5, 2, 20, 0.8, 'copper'), cz(28, 5, 2, 20, 0.8, 'copper')] }),
  spannungsteiler: () => ({ boxes: [...resistor(0, 5, 5), ...resistor(24, 5, 5), cy(21, 5, 5, 0.8, 14, 'hot', { key: 'abgriff' })] }),
  stromteiler: () => ({ boxes: [cx(-12, 5, 9, 16, 1.6, 'copper'), ...resistor(10, 5, 3), ...resistor(10, 5, 15), cz(4, 5, 3, 12, 0.8, 'copper'), cz(28, 5, 3, 12, 0.8, 'copper')] }),
  wirkungsgrad: (c) => ({ boxes: [...motor(), bx(-14, 6, 6, 12, 6, 6, 'tank', 'zugefuehrt'), bx(38, 7.5, 7.5, 8, 3, 3, 'ins', 'abgegeben'), bx(10, 18, 6, 5, 8, 5, 'hot', 'verlust')], note: j(c, ['pzu', 'zugeführt '], ['pab', 'abgegeben ']) }),
  'stern-dreieck': () => ({ boxes: [...[0, 1, 2].map((i) => bx(10 + Math.sin(i * 2.094) * 9 - 2, 12 + Math.cos(i * 2.094) * 9 - 2, 0, 4, 4, 5, 'ins', `stern-${i}`)), bx(9, 11, 0, 2, 2, 5, 'copper'), ...[0, 1, 2].map((i) => bx(44 + Math.sin(i * 2.094 + 1.047) * 9 - 2, 12 + Math.cos(i * 2.094 + 1.047) * 9 - 2, 0, 4, 4, 5, 'tank', `dreieck-${i}`))], marks: [{ n: 1, at: [10, 26, 5], title: 'Stern', text: 'Drei Stränge treffen sich in einem Punkt.' }, { n: 2, at: [44, 26, 5], title: 'Dreieck', text: 'Drei Stränge bilden einen Ring.' }] }),
  neutralleiterstrom: () => ({ boxes: [...['wood2', 'cable', 'back', 'tank'].map((col, i) => cx(0, 3, 3 + i * 7, 56, 5, col, { key: `leiter-${i}` })), ...[0, 1, 2, 3].map((i) => cx(56, 3, 3 + i * 7, 8, 2.6, 'copper'))] }),
  transformator: (c) => ({ boxes: [bx(0, 0, 0, 40, 5, 12, 'cable'), bx(0, 27, 0, 40, 5, 12, 'cable'), bx(0, 5, 0, 6, 22, 12, 'cable'), bx(34, 5, 0, 6, 22, 12, 'cable'), cy(3, 7, 6, 16, 18, 'copper', { key: 'wicklung-1', bands: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] }), cy(37, 9, 6, 14, 14, 'hot', { key: 'wicklung-2', bands: [0.17, 0.34, 0.5, 0.67, 0.84] })], note: j(c, ['u1', ''], ['n1', 'N1 '], ['n2', 'N2 ']) }),
  blindwiderstand: () => ({ boxes: [cx(0, 7, 7, 26, 12, 'copper', { key: 'spule', bands: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] }), bx(38, 0, 0, 1.6, 16, 14, 'metal', 'platte-1'), bx(43, 0, 0, 1.6, 16, 14, 'metal', 'platte-2')] }),
  'elektrische-arbeit': (c) => ({ boxes: meter(), note: j(c, ['p', ''], ['t', '']) }),
  'spannungsfall-dc': (c) => ({ boxes: [bx(0, 0, 0, 16, 14, 22, 'cable', 'batterie'), bx(3, 14, 4, 3, 2, 3, 'hot', 'pluspol'), bx(3, 14, 15, 3, 2, 3, 'metal', 'minuspol'), cx(16, 15, 5.5, 44, 2, 'hot', { key: 'plusleitung' }), cx(16, 15, 16.5, 44, 2, 'cable', { key: 'minusleitung' }), bx(60, 10, 3, 10, 10, 16, 'plaster', 'verbraucher')], note: j(c, ['u', ''], ['l', 'Länge '], ['i', '']) }),
  'led-vorwiderstand': (c) => ({ boxes: [...resistor(0, 5, 5), cx(18, 5, 5, 8, 0.8, 'copper'), cy(30, 2, 5, 5, 6, 'hot', { key: 'led', taper: 'end', taperTo: 0.6 }), cy(28.6, -4, 5, 0.6, 6, 'copper', { key: 'led-bein-1' }), cy(31.4, -4, 5, 0.6, 6, 'copper', { key: 'led-bein-2' })], note: j(c, ['u', ''], ['i', '']) }),
  'widerstand-farbcode': () => ({ boxes: [cx(-8, 5, 5, 8, 0.8, 'copper'), cx(0, 5, 5, 26, 6, 'plaster', { key: 'widerstand', bands: [0.18, 0.32, 0.46, 0.82] }), cx(26, 5, 5, 8, 0.8, 'copper')] }),
  'kondensator-entladung': (c) => ({ boxes: [cy(8, 0, 8, 14, 24, 'tank', { key: 'kondensator', bands: [0.92] }), cy(4, 24, 8, 1.4, 4, 'copper'), cy(12, 24, 8, 1.4, 4, 'copper'), ...resistor(26, 26, 8)], note: j(c, ['c', ''], ['u0', ''], ['r', '']) }),
  'e-auto-laden': (c) => ({ boxes: [bx(0, 0, 0, 2, 34, 30, 'wall'), bx(2, 12, 10, 4, 14, 10, 'plaster', 'wallbox'), cx(6, 16, 15, 16, 1.6, 'cable', { key: 'ladekabel' }), bx(22, 0, 2, 40, 14, 26, 'tank', 'fahrzeug'), bx(28, 14, 6, 26, 8, 18, 'glass', 'kabine')], note: j(c, ['i', ''], ['akku', 'Akku ']) }),
  'akku-laufzeit': (c) => ({ boxes: [...[0, 1, 2, 3].map((i) => bx(i * 9, 0, 0, 8, 20, 14, 'cable', `zelle-${i}`)), bx(2, 20, 4, 3, 2, 3, 'hot', 'plus'), bx(29, 20, 4, 3, 2, 3, 'metal', 'minus'), bx(46, 0, 2, 12, 12, 10, 'plaster', 'verbraucher')], note: j(c, ['u', ''], ['ah', ''], ['p', '']) }),
  /* Energie & Kosten */
  amortisation: (c) => ({ boxes: [...coins(6, 6, 2), ...coins(17, 6, 4), ...coins(28, 6, 7), ...coins(39, 6, 10)], note: j(c, ['k', 'Kosten '], ['e', 'Ersparnis ']) }),
  wasserkosten: (c) => ({ boxes: [cx(0, 6, 8, 14, 6, 'copper'), cy(22, 0, 8, 16, 12, 'tank', { key: 'wasserzaehler' }), cy(22, 12, 8, 13, 1, 'plaster'), cx(30, 6, 8, 14, 6, 'copper')], note: j(c, ['v', ''], ['p', '']) }),
  tropfverlust: (c) => ({ boxes: [bx(0, 0, -2, 30, 34, 2, 'tile'), cz(15, 24, 0, 12, 4, 'tool'), cy(15, 17, 11, 3, 7, 'tool', { key: 'auslauf' }), cy(15, 9, 11, 2.2, 3, 'tank', { key: 'tropfen', taper: 'end', taperTo: 0.2 }), bx(4, -3, 0, 22, 3, 20, 'plaster', 'becken')], note: j(c, ['n', ''], ['t', '']) }),
  /* Geometrie */
  dichte: (c) => ({ boxes: [bx(0, 0, 0, 40, 3, 28, 'cable', 'waage'), bx(2, 3, 2, 36, 1, 24, 'metal'), bx(9, 4, 6, 22, 12, 16, 'wood', 'teil')], note: j(c, ['m', ''], ['l', ''], ['b', ''], ['h', '']) }),
  bedarf: (c) => ({ boxes: [...Array.from({ length: 4 }, (_, i) => bx(0, 0, i * 9, 50, 3, 8, 'wood', `teil-${i}`)), bx(0, 0, 38, 16, 3, 8, 'hot', 'verschnitt')], note: j(c, ['m', 'Menge '], ['z', 'Zuschlag ']) }),
  /* Fräsen, Sägen */
  'fraes-vorschub': (c) => ({ boxes: [bx(0, 0, 0, 62, 10, 12, 'wood'), bx(0, 0, 22, 62, 10, 12, 'wood'), bx(0, 0, 12, 62, 6, 10, 'wood2', 'nutgrund'), cy(44, 5, 17, 9, 20, 'tool', { helix: 1.6, spin: true }), cy(44, 25, 17, 6, 8, 'tool')], note: j(c, ['fz', 'fz '], ['z', 'z '], ['n', 'n ']) }),
  'fraes-zahnvorschub': (c) => ({ boxes: [bx(0, 0, 0, 62, 10, 34, 'wood'), cy(40, 4, 30, 16, 16, 'tool', { helix: 1.2, spin: true }), cy(40, 20, 30, 7, 8, 'tool'), ...[[26, 28], [22, 31], [30, 33], [19, 27]].map(([x, z], i) => bx(x, 10, z, 2.2, 0.6, 1.4, 'chip', `span-${i}`))], note: j(c, ['vf', 'vf '], ['z', 'z '], ['n', 'n ']) }),
  'fraes-zeit': (c) => ({ boxes: [bx(0, 0, 0, 62, 12, 10, 'wood'), bx(0, 0, 24, 62, 12, 10, 'wood'), bx(0, 0, 10, 62, 3, 14, 'wood2', 'durchgang-3'), bx(0, 3, 10, 40, 3, 14, 'floor', 'durchgang-2'), bx(0, 6, 10, 20, 3, 14, 'ins', 'durchgang-1'), cy(48, 4, 17, 12, 18, 'tool', { helix: 1.4, spin: true })], note: j(c, ['t', 'Tiefe '], ['ap', 'je Durchgang '], ['l', 'Länge ']) }),
  'saege-vc': (c) => ({ boxes: [cz(30, 30, 0, 1.2, 56, 'tool', { key: 'blatt', spin: true }), cz(30, 30, 1.2, 0.6, 18, 'metal'), cz(30, 30, 1.8, 0.4, 6, 'cable')], note: j(c, ['d', 'Blatt Ø '], ['n', 'n '], ['z', 'z ']) }),
  'saege-zahnvorschub': (c) => ({ boxes: [bx(0, -2, -6, 70, 2, 44, 'back', 'tisch'), bx(0, 0, 0, 30, 6, 15, 'wood', 'werkstueck-hinten'), bx(0, 0, 17, 30, 6, 15, 'wood', 'werkstueck-vorn'), bx(30, 0, 0, 26, 6, 32, 'wood2', 'noch-nicht-geschnitten'), cz(34, 2, 15.4, 1.2, 26, 'tool', { key: 'blatt', spin: true })], note: j(c, ['vf', 'vf '], ['z', 'z '], ['n', 'n ']) }),
};
