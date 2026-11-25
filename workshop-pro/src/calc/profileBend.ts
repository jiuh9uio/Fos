/**
 * Profile um eine Ecke biegen (L- und U-Profile aus Kunststoff oder dünnem Blech):
 * Ein Schenkel („A“, steht senkrecht zur Biegeachse) wird ausgeklinkt, der andere („B“) bleibt ganz und wird gebogen.
 *
 * Reine Geometrie, keine Werkstoffwerte:
 * - Knickwinkel θ = Richtungsänderung (90° = rechtwinklige Ecke, 45° = halbe Ecke). Eckwinkel = 180° − θ.
 * - r = Innenradius der Biegung (0 = scharfe Kante), gemessen an der innersten Fläche von Schenkel B.
 * - k = Lage der neutralen Faser in Schenkel B (Anteil der Wandstärke von innen). Annahme, vom Nutzer änderbar.
 * - Flache Maße sind entlang der neutralen Faser gemessen – so, wie man am geraden Profil anzeichnet.
 *
 * Schenkel A innen: Über der Biegezone wird Schenkel A ganz entfernt (Breite = Bogenlänge der neutralen Faser),
 * oberhalb der Höhe r weitet sich der Ausschnitt mit je θ/2 zu einer V-Form – nach dem Biegen schließt sich eine Gehrung.
 * Schenkel A außen: Schenkel A wird nur über der Biegezone getrennt; nach dem Biegen öffnet sich ein Spalt.
 */
export type ProfileKind = 'L' | 'U';
export type FlangeSide = 'innen' | 'aussen';

export interface BendInput {
  kind: ProfileKind;
  /** Höhe von Schenkel A, außen gemessen (inkl. Wandstärke von B), mm */
  a: number;
  /** Breite von Schenkel B (der gebogen wird), mm */
  b: number;
  /** Wandstärke von Schenkel A, mm */
  tA: number;
  /** Wandstärke von Schenkel B, mm */
  tB: number;
  /** Knickwinkel in Grad (Richtungsänderung), 0 < θ < 180 */
  angle: number;
  /** Innenradius in mm (0 = scharf) */
  r: number;
  /** neutrale Faser, Anteil von tB ab Innenseite (0…1) */
  k: number;
  side: FlangeSide;
  /** optionale Schenkellängen bis zur Ecke (Außenmaß, Schnitt der Außenflächen), mm */
  L1?: number;
  L2?: number;
}

export interface NotchPoint { x: number; z: number }

export interface BendResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  theta: number; // Bogenmaß
  cornerAngle: number; // Eckwinkel in Grad
  /** Höhe des Ausschnitts in Schenkel A (bis zur Fläche von Schenkel B), mm */
  depth: number;
  /** Breite des Ausschnitts unten (an Schenkel B) = Länge der Biegezone, mm */
  bottomWidth: number;
  /** Breite des Ausschnitts oben an der Schenkelkante, mm */
  topWidth: number;
  /** Höhe, ab der sich der Ausschnitt V-förmig weitet (= r bei innen), mm */
  vStart: number;
  /** Winkel jeder V-Flanke gegen die Senkrechte, Grad */
  flankAngle: number;
  /** Umriss des Ausschnitts, x relativ zur Mitte der Biegestelle, z ab Fläche von Schenkel B nach oben */
  outline: NotchPoint[];
  /** Spalt oben nach dem Biegen (nur Schenkel A außen), mm */
  gapTop: number;
  /** gerade Stücke und Zuschnitt (nur mit L1/L2) */
  straight1: number | null;
  straight2: number | null;
  cutLength: number | null;
  /** Mitte der Biegestelle ab Profilanfang, mm */
  bendCenter: number | null;
}

const rad = (d: number) => (d * Math.PI) / 180;

export function profileBend(i: BendInput): BendResult {
  const errors: string[] = [], warnings: string[] = [];
  const theta = rad(i.angle);
  if (!(i.angle > 0 && i.angle < 180)) errors.push('Der Knickwinkel muss zwischen 0° und 180° liegen.');
  if (!(i.tB > 0) || !(i.tA > 0)) errors.push('Die Wandstärke muss größer als 0 sein.');
  if (!(i.a > i.tB)) errors.push('Schenkel A muss höher sein als die Wandstärke von Schenkel B.');
  if (!(i.b > 0)) errors.push('Die Breite von Schenkel B muss größer als 0 sein.');
  if (i.kind === 'U' && !(i.b > 2 * i.tA)) errors.push('Beim U-Profil muss der Steg breiter sein als beide Wandstärken zusammen.');
  if (!(i.r >= 0)) errors.push('Der Innenradius darf nicht negativ sein.');
  if (!(i.k >= 0 && i.k <= 1)) errors.push('Die Lage der neutralen Faser muss zwischen 0 und 1 liegen.');
  if (i.kind === 'U' && i.side === 'aussen') errors.push('Beim U-Profil zeigen die Seitenwände nach innen – „außen“ geht hier nicht.');

  const depth = i.a - i.tB;
  const neutral = i.r + i.k * i.tB;
  const bottom = neutral * theta;
  const half = Math.tan(theta / 2);
  // Innen: Ausschnitt-Mittelpunkt der Krümmung liegt r über der Fläche von Schenkel B, an der A sitzt.
  const vStart = i.side === 'innen' ? Math.min(i.r, Math.max(depth, 0)) : Math.max(depth, 0);
  const top = i.side === 'innen' ? bottom + 2 * Math.max(depth - i.r, 0) * half : bottom;
  const outline: NotchPoint[] = i.side === 'innen' && depth > i.r
    ? [{ x: -bottom / 2, z: 0 }, { x: bottom / 2, z: 0 }, { x: bottom / 2, z: i.r }, { x: top / 2, z: depth }, { x: -top / 2, z: depth }, { x: -bottom / 2, z: i.r }]
    : [{ x: -bottom / 2, z: 0 }, { x: bottom / 2, z: 0 }, { x: bottom / 2, z: Math.max(depth, 0) }, { x: -bottom / 2, z: Math.max(depth, 0) }];
  // Außen: Schenkel A sitzt an der äußeren Fläche von B (Radius r + tB); oben klafft eine Sehne.
  const gapTop = i.side === 'aussen' ? 2 * (i.r + i.tB + Math.max(depth, 0)) * Math.sin(theta / 2) : 0;

  if (errors.length === 0) {
    if (i.angle > 150) warnings.push('Sehr spitze Ecke: Der Ausschnitt wird sehr breit, die Gehrung sehr lang. Probestück empfohlen.');
    if (i.side === 'innen' && i.r === 0) warnings.push('Scharfe Kante: Schenkel B wird auf einer Linie geknickt. Kunststoff dabei gleichmäßig erwärmen, sonst bricht oder weißt er an der Kante.');
    if (i.r > 0 && i.r >= depth && i.side === 'innen') warnings.push('Der Radius ist größer als der Schenkel hoch ist: Schenkel A wird über der ganzen Biegezone entfernt, es entsteht keine Gehrung.');
  }

  let straight1: number | null = null, straight2: number | null = null, cutLength: number | null = null, bendCenter: number | null = null;
  if (i.L1 !== undefined && i.L2 !== undefined && i.L1 > 0 && i.L2 > 0 && errors.length === 0) {
    const setback = (i.r + i.tB) * half; // Abstand Außenecke (gedachter Schnittpunkt) bis Bogenanfang
    straight1 = i.L1 - setback;
    straight2 = i.L2 - setback;
    if (straight1 < 0 || straight2 < 0) errors.push('Die Schenkellängen sind kürzer als die Biegung selbst. Längen vergrößern oder Radius verkleinern.');
    else {
      cutLength = straight1 + straight2 + bottom;
      bendCenter = straight1 + bottom / 2;
      if (i.side === 'innen' && (top / 2 > bendCenter || top / 2 > cutLength - bendCenter)) warnings.push('Der Ausschnitt reicht bis an ein Profilende – Längen prüfen.');
    }
  }

  return {
    ok: errors.length === 0, errors, warnings, theta, cornerAngle: 180 - i.angle,
    depth: Math.max(depth, 0), bottomWidth: bottom, topWidth: top, vStart, flankAngle: i.side === 'innen' ? i.angle / 2 : 0,
    outline, gapTop, straight1, straight2, cutLength, bendCenter,
  };
}

/* ---------- 3D-Ansicht: Profil in beliebigem Biegezustand φ (0 … θ) ---------- */
export type V3 = [number, number, number];
/** part: B = Außenfläche von Schenkel B, Bt = Fläche, an der A sitzt, Be/Bf = Stirnkanten von B (y = 0 / y = b), A/cut = Schenkel A.
 * layer = feste Zeichenreihenfolge für die Ansicht von oben auf die Biegeebene, Betrachter auf der Seite y = b
 * (0 hinten … 5 vorn). So liegt die Biegeebene unverzerrt vorn und die Winkel erscheinen in wahrer Größe. */
export interface Face { pts: V3[]; part: 'A' | 'B' | 'Bt' | 'Be' | 'Bf' | 'cut'; depth: number; layer: number }

/**
 * Baut das Profil als Flächen. Koordinaten: x = Längsrichtung von Stück 1, y = Breite von Schenkel B (nach hinten),
 * z = Höhe. Gebogen wird in der x-z-Ebene. Beim Teilbiegen bleibt die Länge der neutralen Faser erhalten,
 * der Radius ist dann größer (r' = (r + k·t)·θ/φ − k·t).
 */
export function profileFaces(i: BendInput, phiDeg: number, L1 = 60, L2 = 60, steps = 10): Face[] {
  const theta = rad(i.angle), phi = Math.max(rad(Math.min(phiDeg, i.angle)), 1e-4);
  const neutralLen = (i.r + i.k * i.tB) * theta;
  const rk = neutralLen / phi; // Radius der neutralen Faser jetzt
  const sideSign = i.side === 'innen' ? 1 : -1; // Biegung zu Schenkel A hin (innen) oder von ihm weg
  // Bezugsfläche = Fläche von Schenkel B, an der A sitzt. Innen: Radius ri = rk − k·tB; außen: ri = rk + (1−k)·tB.
  const rA = i.side === 'innen' ? rk - i.k * i.tB : rk + (1 - i.k) * i.tB;
  const rO = i.side === 'innen' ? rA + i.tB : rA - i.tB; // andere Fläche von B
  // Krümmungsmitte: innen oberhalb (+z), außen unterhalb (−z) der A-Fläche.
  const cz = sideSign * rA;
  // Punkt auf einer Fläche mit Radius R im Bogen bei Winkel s (0 … φ), Bogen beginnt bei x = 0.
  const arc = (R: number, s: number): [number, number] => [R * Math.sin(s), cz - sideSign * R * Math.cos(s)];
  const dir2: [number, number] = [Math.cos(phi), sideSign * Math.sin(phi)];
  const end = (R: number) => arc(R, phi);
  const faces: Face[] = [];
  const push = (pts: V3[], part: Face['part'], layer: number) => faces.push({ pts, part, layer, depth: pts.reduce((s, p) => s + p[1], 0) / pts.length });
  const pathB = (R: number, off: number): [number, number][] => {
    const pts: [number, number][] = [[-L1, off]];
    for (let s = 0; s <= steps; s++) pts.push(arc(R, (phi * s) / steps));
    const e = end(R);
    pts.push([e[0] + dir2[0] * L2, e[1] + dir2[1] * L2]);
    return pts;
  };
  const yB0 = 0, yB1 = i.b;
  const faceA = pathB(rA, 0), faceO = pathB(rO, -i.tB);
  // Schenkel B: obere/innere Fläche und untere Fläche als Bänder über y
  for (let s = 0; s < faceA.length - 1; s++) {
    const [p, q] = [faceA[s], faceA[s + 1]];
    push([[p[0], yB0, p[1]], [q[0], yB0, q[1]], [q[0], yB1, q[1]], [p[0], yB1, p[1]]], 'Bt', 2);
    const [u, v] = [faceO[s], faceO[s + 1]];
    push([[u[0], yB0, u[1]], [v[0], yB0, v[1]], [v[0], yB1, v[1]], [u[0], yB1, u[1]]], 'B', 0);
    // Stirnkante vorn (y = 0)
    push([[p[0], yB0, p[1]], [q[0], yB0, q[1]], [v[0], yB0, v[1]], [u[0], yB0, u[1]]], 'Be', 0);
    push([[p[0], yB1, p[1]], [q[0], yB1, q[1]], [v[0], yB1, v[1]], [u[0], yB1, u[1]]], 'Bf', 3);
  }
  // Schenkel A: zwei Stücke in lokalen Koordinaten (u längs, w = Höhe ab A-Fläche, in Richtung von B weg)
  const h = Math.max(i.a - i.tB, 0), half = Math.tan(theta / 2);
  const inner = i.side === 'innen';
  const rLocal = i.r; // Ausschnittgeometrie ist für den Endzustand festgelegt
  const piece1: [number, number][] = inner && h > rLocal
    ? [[-L1, 0], [0, 0], [0, rLocal], [-(h - rLocal) * half, h], [-L1, h]]
    : [[-L1, 0], [0, 0], [0, h], [-L1, h]];
  const piece2: [number, number][] = inner && h > rLocal
    ? [[0, 0], [L2, 0], [L2, h], [(h - rLocal) * half, h], [0, rLocal]]
    : [[0, 0], [L2, 0], [L2, h], [0, h]];
  // Schenkel A zeigt immer nach oben (+z); „außen“ heißt: die Biegung geht nach unten, weg von A.
  const n1: [number, number] = [0, 1];
  const n2: [number, number] = [-sideSign * Math.sin(phi), Math.cos(phi)];
  const e = end(rA);
  const map1 = ([u, w]: [number, number], y: number): V3 => [u + n1[0] * w, y, n1[1] * w];
  const map2 = ([u, w]: [number, number], y: number): V3 => [e[0] + dir2[0] * u + n2[0] * w, y, e[1] + dir2[1] * u + n2[1] * w];
  const flanks = i.kind === 'U' ? [0, i.b - i.tA] : [0];
  for (const y0 of flanks) {
    for (const [poly, map] of [[piece1, map1], [piece2, map2]] as const) {
      const front = poly.map((p) => map(p, y0)), back = poly.map((p) => map(p, y0 + i.tA));
      for (let s = 0; s < poly.length; s++) {
        const t = (s + 1) % poly.length;
        push([front[s], front[t], back[t], back[s]], 'cut', y0 > 0 ? 4 : 1);
      }
      push(front, 'A', y0 > 0 ? 4 : 0);
      push(back, 'A', y0 > 0 ? 5 : 1);
    }
  }
  return faces;
}

/** Außenecke (Schnittpunkt der Außenflächen von B) in der Biegeebene bei Biegezustand φ – für den Winkelbogen. */
export function bendCorner(i: BendInput, phiDeg: number): { x: number; z: number; dir: [number, number] } | null {
  const theta = rad(i.angle), phi = rad(Math.min(phiDeg, i.angle));
  if (phi < rad(2)) return null;
  const rk = ((i.r + i.k * i.tB) * theta) / phi;
  const inner = i.side === 'innen';
  const rA = inner ? rk - i.k * i.tB : rk + (1 - i.k) * i.tB;
  const t = Math.tan(phi / 2);
  return inner ? { x: (rA + i.tB) * t, z: -i.tB, dir: [Math.cos(phi), Math.sin(phi)] } : { x: rA * t, z: 0, dir: [Math.cos(phi), -Math.sin(phi)] };
}
