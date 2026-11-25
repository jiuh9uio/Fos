/**
 * Teilebilder im Stil der Bohrerbilder (beleuchtete Körper, siehe Mesh3D): Schrauben, Dübel und Anker, Oberfräser,
 * Kreissägeblatt. Schematisch zur Wiedererkennung der Bauart – keine Maßzeichnung eines bestimmten Produkts.
 * Schrauben und Dübel stehen mit dem Kopf nach oben.
 */
import { faceFront, hexSection, layFlat, smooth, twistSection, type RGB, type Sweep } from './Mesh3D';

const STEEL: RGB = [198, 206, 216], ZINC: RGB = [206, 198, 160], DARK: RGB = [38, 42, 50], NYLON: RGB = [172, 177, 184], RED: RGB = [200, 62, 54], BLUE: RGB = [70, 120, 190], MORTAR: RGB = [226, 138, 62], BLACK: RGB = [56, 60, 68], GOLD: RGB = [214, 172, 78], CARBIDE: RGB = [120, 124, 134];

interface Builder { sweeps: Sweep[]; y: number; add: (key: string, len: number, s: Partial<Sweep> & { radius: Sweep['radius'] }) => void }
function builder(q = 1): Builder {
  const b: Builder = { sweeps: [], y: 0, add: (key, len, s) => {
    b.sweeps.push({ key, cx: 0, cz: 0, y0: b.y, y1: b.y + len, color: STEEL, shine: 0.6, capTop: true, ...s, rings: Math.max(2, Math.round((s.rings ?? 4) * q)), seg: Math.max(12, Math.round((s.seg ?? 48) * q)) });
    b.y += len;
  } };
  return b;
}
const frac = (x: number) => x - Math.floor(x);
/** Gewinde: umlaufender Grat mit der Steigung p auf einem Kern (Anteil core des Außenradius). */
const thread = (len: number, p: number, core: number, sharp = 1) => (th: number, t: number) => { const x = frac(th / (2 * Math.PI) - (t * len) / p); return core + (1 - core) * Math.pow(Math.max(0, 1 - Math.abs(x - 0.5) * 2), sharp); };
const threadRings = (len: number, p: number) => Math.round((len / p) * 7);

/** Sechskant mit der üblichen 30°-Fase oben: die Ecken sind abgedreht, auf jeder Schlüsselfläche entsteht ein Bogen. */
const hexChamfer = (th: number, t: number) => Math.min(hexSection(th), t > 0.7 ? 1 - 0.12 * ((t - 0.7) / 0.3) : 1);

export type ScrewKind = 'spanplatte' | 'holzschraube' | 'maschinenschraube' | 'senkkopf' | 'zylinder' | 'sechskant' | 'gewindestange' | 'stockschraube' | 'blechschraube';

/** Antrieb als dunkle Vertiefung oben im Kopf. */
function drive(b: Builder, r: number, hex: boolean) {
  b.sweeps.push({ key: 'antrieb', cx: 0, cz: 0, y0: b.y - r * 0.05, y1: b.y + r * 0.02, rings: 2, seg: hex ? 6 : 24, radius: () => r, section: hex ? undefined : (th) => 0.35 + 0.65 * Math.pow(Math.abs(Math.cos(2 * th)), 6), color: DARK, capTop: true });
}

export function buildScrew(kind: string, detail = 1): Sweep[] {
  const b = builder(detail), d = 10, R = d / 2;
  const wood = (len: number, p: number, color: RGB, tipFrom = 0.14) => b.add('gewinde', len, { color, rings: threadRings(len, p), seg: 40, section: thread(len, p, 0.62, 1.6), radius: (t) => R * Math.min(1, t / tipFrom), capTop: false });
  const metric = (len: number, color: RGB = STEEL) => b.add('gewinde', len, { color, rings: threadRings(len, d * 0.15), seg: 36, section: thread(len, d * 0.15, 0.84, 1), radius: (t) => R * (t < 0.03 ? 0.9 + (0.1 * t) / 0.03 : 1), capTop: false });
  const shank = (len: number, color: RGB = STEEL, k = 0.74) => b.add('schaft', len, { color, radius: () => R * k, rings: 2, capTop: false });
  const countersunk = (color: RGB) => { b.add('kopf', d * 0.5, { color, rings: 6, radius: (t) => R * (0.74 + 1.26 * t) }); drive(b, R * 1.05, false); };
  if (kind === 'spanplatte') { wood(d * 5.2, d * 0.44, ZINC); shank(d * 0.4, ZINC, 0.66); countersunk(ZINC); }
  else if (kind === 'holzschraube') { wood(d * 3.2, d * 0.5, STEEL, 0.3); shank(d * 2.2, STEEL, 0.92); countersunk(STEEL); }
  else if (kind === 'blechschraube') { wood(d * 3, d * 0.38, STEEL, 0.2); b.add('kopf', d * 0.45, { rings: 6, radius: (t) => R * (1.9 - 0.9 * t * t) }); drive(b, R * 0.75, false); }
  else if (kind === 'senkkopf') { metric(d * 4); countersunk(STEEL); }
  else if (kind === 'zylinder') { metric(d * 3.2, BLACK); shank(d * 0.8, BLACK, 1); b.add('kopf', d, { color: BLACK, rings: 3, seg: 64, radius: () => R * 1.5, section: (th, t) => (t < 0.85 ? 1 + 0.015 * (frac((th * 24) / (2 * Math.PI)) < 0.5 ? 1 : -1) : 1) }); drive(b, R * 0.85, true); }
  else if (kind === 'sechskant' || kind === 'maschinenschraube') { metric(d * (kind === 'sechskant' ? 2.6 : 4)); if (kind === 'sechskant') shank(d * 1.4, STEEL, 1); b.add('bund', d * 0.06, { radius: () => R * 1.55, rings: 2 }); b.add('kopf', d * 0.65, { rings: 8, seg: 96, radius: () => R * 1.85, section: hexChamfer }); }
  else if (kind === 'gewindestange') { metric(d * 6.5); b.sweeps[b.sweeps.length - 1].capTop = true; }
  else if (kind === 'stockschraube') { wood(d * 2.8, d * 0.5, STEEL, 0.25); shank(d * 0.5, STEEL, 0.8); metric(d * 2.6); b.sweeps[b.sweeps.length - 1].capTop = true; }
  else { wood(d * 4.5, d * 0.45, ZINC); countersunk(ZINC); }
  return b.sweeps;
}

/** Dübel und Anker nach Bauart (look aus der Produktliste des Dübel-Beraters). */
export function buildAnchor(look: string, detail = 1): Sweep[] {
  const b = builder(detail), d = 10, R = d / 2;
  const nut = () => { b.add('scheibe', d * 0.08, { radius: () => R * 1.7, rings: 2 }); b.add('mutter', d * 0.55, { rings: 8, seg: 96, radius: () => R * 1.6, section: hexChamfer }); };
  const stud = (len: number) => b.add('gewinde', len, { rings: threadRings(len, d * 0.16), seg: 36, section: thread(len, d * 0.16, 0.84), radius: () => R * 0.8, capTop: false });
  if (look === 'plug' || look === 'long') {
    // Kunststoffdübel: geschlitzte Spreizzone mit Sperrzähnen, glatter Hals, Kragen
    const len = d * (look === 'long' ? 7 : 4), two = look === 'plug';
    // Zwei-Komponenten-Universaldübel (z. B. DuoPower): grauer Grundkörper, rote Spreizflügel längs der Spreizzone,
    // durchgehender Schlitz, Sägezahnrippen, Sperrzungen gegen Mitdrehen am Hals
    const ang = (th: number, c: number) => Math.abs(Math.atan2(Math.sin(th - c), Math.cos(th - c)));
    const wing = (th: number) => two && (ang(th, 1.15) < 0.45 || ang(th, 1.15 + Math.PI) < 0.45);
    const slot = (th: number) => ang(th, 2.25) < 0.09 || ang(th, 2.25 + Math.PI) < 0.09;
    b.add('spitze', d * 0.35, { color: NYLON, shine: 0.25, rings: 4, seg: 64, radius: (t) => R * (0.5 + 0.45 * t), colorAt: (th) => (wing(th) ? RED : NYLON), capTop: false });
    b.add('spreizzone', len * 0.62, { color: NYLON, shine: 0.25, rings: len * 2.2, seg: 96, radius: () => R, section: (th, t) => (slot(th) ? 0.55 : (wing(th) ? 1.03 : 1) * (0.9 + 0.1 * frac(t * (look === 'long' ? 16 : 9)))), colorAt: (th) => (slot(th) ? DARK : wing(th) ? RED : NYLON), capTop: false });
    b.add('hals', len * 0.3, { color: NYLON, shine: 0.25, radius: () => R * 0.97, rings: 6, seg: 96, section: (th, t) => (ang(th, 0) < 0.07 || ang(th, Math.PI) < 0.07 ? 1 + 0.22 * smooth(0.1, 0.6, t) * (1 - smooth(0.6, 0.75, t)) : 1), capTop: false });
    b.add('kragen', d * 0.1, { color: NYLON, shine: 0.25, radius: () => R * 1.25, rings: 2 });
    if (look === 'long') { b.add('schraubenkopf', d * 0.4, { rings: 5, radius: (t) => R * (0.7 + 0.9 * t) }); drive(b, R * 0.8, false); }
  } else if (look === 'toggle') {
    // Kippdübel: Metallbalken quer, Gewindestange bzw. Schraube, Kragen
    b.sweeps.push({ key: 'kippelement', cx: 0, cz: 0, y0: -d * 1.6, y1: d * 1.6, rings: 2, seg: 20, radius: () => R * 0.55, section: (th) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(th)), 6) + Math.pow(Math.abs(Math.sin(th)) / 0.6, 6), 1 / 6), color: STEEL, shine: 0.6, capTop: true, capBottom: true, xf: (p) => { const r = layFlat(p); return [r[0], r[1] + d * 0.3, r[2]]; } });
    b.y = d * 0.5;
    b.add('gewinde', d * 3.4, { rings: threadRings(d * 3.4, d * 0.14), seg: 28, section: thread(d * 3.4, d * 0.14, 0.82), radius: () => R * 0.42, capTop: false });
    b.add('kragen', d * 0.12, { color: NYLON, shine: 0.25, radius: () => R * 1.3, rings: 2 });
    b.add('schraubenkopf', d * 0.3, { rings: 5, radius: (t) => R * (1 - 0.45 * t * t) }); drive(b, R * 0.45, false);
  } else if (look === 'metal') {
    // Hohlraum-Metalldübel: geschlitzte Hülse, die sich zum Stern aufstellt, Kragen mit Krallen, Schraube
    b.add('mutterteil', d * 0.7, { radius: () => R * 0.8, rings: 2, capTop: false });
    b.add('spreizzone', d * 2.6, { rings: 20, seg: 72, radius: (t) => R * (0.8 + 0.5 * Math.sin(Math.PI * t)), section: (th) => (frac((th * 4) / (2 * Math.PI)) < 0.22 ? 0.55 : 1), colorAt: (th) => (frac((th * 4) / (2 * Math.PI)) < 0.22 ? DARK : STEEL), capTop: false });
    b.add('hals', d * 0.9, { radius: () => R * 0.8, rings: 2, capTop: false });
    b.add('kragen', d * 0.08, { radius: () => R * 1.7, rings: 2, seg: 48, section: (th) => 1 - 0.12 * Math.pow(Math.abs(Math.sin(2 * th)), 8) });
    b.add('schraubenkopf', d * 0.3, { rings: 5, radius: (t) => R * (1.1 - 0.45 * t * t) }); drive(b, R * 0.5, false);
  } else if (look === 'screwin' || look === 'spiral') {
    // selbstschneidender Gipskarton- bzw. Dämmstoffdübel: grobe, hohe Wendel
    const len = d * (look === 'spiral' ? 5 : 2.6), col: RGB = look === 'spiral' ? [228, 230, 234] : STEEL;
    b.add('gewinde', len, { color: col, shine: look === 'spiral' ? 0.2 : 0.6, rings: threadRings(len, d * 0.75), seg: 44, section: thread(len, d * 0.75, 0.42, 2.2), radius: (t) => R * 1.5 * Math.min(1, 0.2 + t * 2.2), capTop: false });
    b.add('kragen', d * 0.14, { color: col, shine: 0.3, radius: () => R * 1.75, rings: 2 }); drive(b, R * 0.7, false);
  } else if (look === 'bolt') {
    // Bolzenanker: Konus und Spreizclip unten, Gewindebolzen, Scheibe und Mutter
    b.add('konus', d * 0.5, { radius: (t) => R * (1 - 0.3 * t), rings: 3, capTop: false });
    b.add('spreizclip', d * 0.9, { color: DARK, radius: () => R * 0.98, rings: 4, seg: 48, section: (th) => (Math.abs(Math.sin(th * 1.5)) < 0.12 ? 0.8 : 1), capTop: false });
    b.add('schaft', d * 1.6, { radius: () => R * 0.8, rings: 2, capTop: false });
    stud(d * 2.2); nut(); stud(d * 0.5); b.sweeps[b.sweeps.length - 1].capTop = true;
  } else if (look === 'concrete-screw') {
    // Betonschraube: grobes, hartes Gewinde mit Sechskantkopf und Bund
    const len = d * 4.2;
    b.add('gewinde', len, { color: BLUE, shine: 0.5, rings: threadRings(len, d * 0.62), seg: 44, section: thread(len, d * 0.62, 0.7, 2.4), radius: (t) => R * Math.min(1, 0.7 + t * 4), capTop: false });
    b.add('bund', d * 0.1, { color: BLUE, radius: () => R * 1.8, rings: 2 });
    b.add('kopf', d * 0.6, { color: BLUE, rings: 8, seg: 96, radius: () => R * 1.5, section: hexChamfer });
  } else if (look === 'glue') {
    // Verbundanker: Gewindestange im Mörtel, oben Scheibe und Mutter
    b.add('moertel', d * 2.6, { color: MORTAR, shine: 0.15, rings: 14, seg: 40, radius: (t) => R * (1.25 + 0.12 * Math.sin(t * 17) + 0.08 * Math.sin(t * 41)), capTop: true });
    b.y -= d * 2.5;
    stud(d * 4.6); nut(); stud(d * 0.4); b.sweeps[b.sweeps.length - 1].capTop = true;
  } else return buildScrew('spanplatte', detail);
  return b.sweeps;
}

export type CutterKind = 'nut' | 'buendig' | 'abrund' | 'fase' | 'vnut';
export const CUTTER_LABEL: Record<CutterKind, string> = { nut: 'Nutfräser', buendig: 'Bündigfräser', abrund: 'Abrundfräser', fase: 'Fasefräser', vnut: 'V-Nut-Fräser' };

/** Oberfräser: Schaft oben, Schneidenteil unten, bei Profilfräsern ein Anlaufkugellager an der Spitze. */
export function buildCutter(kind: CutterKind, detail = 1): Sweep[] {
  const b = builder(detail), s = 4; // Schaftradius (8-mm-Schaft)
  const blades = twistSection(0.42), two = (th: number): RGB => (blades(th) > 0.88 ? STEEL : DARK);
  const bearing = (r: number) => { b.add('schraube', r * 0.25, { color: DARK, radius: () => r * 0.4, rings: 2, capTop: false }); b.add('kugellager', r * 0.9, { radius: () => r, rings: 3, seg: 48, capTop: true }); b.add('kugellager', r * 0.05, { color: DARK, radius: () => r * 0.7, rings: 2 }); };
  if (kind === 'nut') b.add('schneide', 20, { rings: 20, section: blades, colorAt: two, radius: () => 6, twist: (t) => t * 0.5 });
  else if (kind === 'buendig') { bearing(6.3); b.add('schneide', 24, { rings: 20, section: blades, colorAt: two, radius: () => 6.3, twist: (t) => t * 0.4 }); }
  else if (kind === 'abrund') { bearing(4.8); b.add('schneide', 12, { rings: 24, seg: 56, section: blades, colorAt: two, radius: (t) => 4.8 + 9.5 * (1 - Math.sqrt(Math.max(0, 1 - t * t))) }); b.add('schneide', 3, { rings: 3, seg: 56, section: blades, colorAt: two, radius: () => 14.3 }); }
  else if (kind === 'fase') { bearing(4.8); b.add('schneide', 11, { rings: 16, seg: 56, section: blades, colorAt: two, radius: (t) => 4.8 + 11 * t }); b.add('schneide', 3, { rings: 3, seg: 56, section: blades, colorAt: two, radius: () => 15.8 }); }
  else b.add('schneide', 12, { rings: 16, seg: 56, section: blades, colorAt: two, radius: (t) => 0.4 + 11.6 * t });
  b.add('hals', 3, { color: GOLD, shine: 0.5, radius: (t) => (kind === 'nut' || kind === 'buendig' ? 6 : 12) - ((kind === 'nut' || kind === 'buendig' ? 6 : 12) - s) * smooth(0, 1, t), rings: 4, capTop: false });
  b.add('schaft', 26, { radius: () => s, rings: 2 });
  return b.sweeps;
}

/**
 * Kreissägeblatt von vorn (Hartmetall-Kreissägeblatt): Stammblatt mit Zahnkörpern und gerundeten Spanräumen,
 * aufgelötete Hartmetallschneiden an der Zahnbrust, Dehnungsschlitze am Rand, Bohrung in der Mitte.
 */
export function buildSawBlade(teeth = 24, detail = 1): Sweep[] {
  const R = 50, z = Math.max(8, Math.min(60, Math.round(teeth)));
  // je Teilung: Zahnbrust radial bei x = 0, Hartmetallschneide, Zahnrücken mit Freiwinkel, gerundeter Spanraum
  const deep = z <= 30 ? 0.13 : 0.085;
  const tooth = (th: number) => {
    const x = frac((th * z) / (2 * Math.PI));
    if (x < 0.14) return 1 - 0.012 * (x / 0.14);
    if (x < 0.5) return 0.988 - 0.035 * ((x - 0.14) / 0.36);
    return 0.953 - (0.953 - (1 - deep)) * Math.sin((Math.PI / 2) * smooth(0.5, 0.97, x));
  };
  const tip = (th: number) => frac((th * z) / (2 * Math.PI)) < 0.14;
  const at = (dz: number, rot = 0, sx = 0, sy = 0) => (p: [number, number, number]): [number, number, number] => { const r = faceFront(p), c = Math.cos(rot), s = Math.sin(rot), x = r[0] + sx, y = r[1] + sy; return [x * c - y * s, x * s + y * c, r[2] + dz]; };
  // flaches Teil auf der Blattfläche: Länge 2·half in radialer Richtung, Breite half·ratio quer dazu, Mitte bei Radius rc, Winkel th
  const plate = (key: string, half: number, ratio: number, rc: number, th: number, color: RGB, shine = 0): Sweep => ({ key, cx: 0, cz: 0, y0: 0.8, y1: 0.86, rings: 2, seg: 20, radius: () => half, section: (a: number) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 6) + Math.pow(Math.abs(Math.sin(a)) / ratio, 6), 1 / 6), color, shine, capTop: true, depthBias: 500, xf: at(0, -th, rc, 0) });
  const pitch = (2 * Math.PI) / z;
  // vier Dehnungsschlitze, jeweils aus einem Spanraum nach innen
  const slots = [0, 1, 2, 3].map((k) => { const n = Math.round((z * (k + 0.5)) / 4), th = (n + 0.985) * pitch, len = R * 0.17, r0 = R * (1 - deep) + 0.6; return plate('dehnungsschlitz', len / 2, 0.11, r0 - len / 2, th, DARK); });
  // aufgelötete Hartmetallschneide an jeder Zahnbrust
  const tips = Array.from({ length: z }, (_, i) => plate('schneide', R * 0.03, Math.min(1.4, (0.13 * pitch * R) / (R * 0.06)), R * 0.965, (i + 0.065) * pitch, CARBIDE, 0.5));
  return [
    { key: 'stammblatt', cx: 0, cz: 0, y0: -0.8, y1: 0.8, rings: 2, seg: Math.max(120, Math.round(z * 18 * detail)), radius: () => R, section: tooth, color: STEEL, colorAt: (th) => (tip(th) ? CARBIDE : STEEL), shine: 0.7, capTop: true, xf: at(0) },
    ...slots,
    ...tips,
    { key: 'flansch', cx: 0, cz: 0, y0: 0.8, y1: 1.4, rings: 2, seg: 48, radius: () => R * 0.3, color: [170, 178, 190], shine: 0.5, capTop: true, depthBias: 500, xf: at(0) },
    { key: 'bohrung', cx: 0, cz: 0, y0: 1.4, y1: 1.5, rings: 2, seg: 32, radius: () => R * 0.12, color: DARK, capTop: true, depthBias: 501, xf: at(0) },
  ];
}
