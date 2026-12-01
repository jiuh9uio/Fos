/**
 * Lichtplaner für LED-Streifen mit Kleinspannung (12 V / 24 V): Abstrahlung bei indirektem Licht, Leistung, Netzteil, Einspeisung, Leitung.
 *
 * Geometrie (reine Strahlengeometrie): Ein Streifen im Abstand d vor der angestrahlten Fläche leuchtet mit dem Abstrahlwinkel θ
 * ein Band der halben Breite d · tan(θ/2) aus. Eine Blende der Höhe k im Abstand e schneidet raumseitig bei d · e / k ab.
 * Elektrik (Ohmsches Gesetz): P = P' · L · I = P / U · Spannungsfall der Zuleitung ΔU = 2 · l · I / (κ · A), Kupfer κ = 56 m/(Ω·mm²).
 * Beleuchtungsstärke (grobe Schätzung, Wirkungsgradverfahren): E ≈ Φ · Anteil aus der Voute · Reflexionsgrad / Raumfläche.
 *
 * RICHTWERTE (keine Norm, keine Herstellerangabe – im Programm als solche gekennzeichnet und änderbar):
 * Netzteil-Reserve 20 % · zulässiger Spannungsfall 3 % · Anteil aus der Voute 60 % · Reflexionsgrade der Oberflächen
 * · Faustregel Lichtpunkte: Abstand zur Fläche ≥ LED-Abstand. Alle Streifenwerte (W/m, lm/m, Winkel, größte Länge je Einspeisung)
 * kommen aus dem Datenblatt und werden vom Nutzer eingetragen.
 */
export const KAPPA_CU = 56;
export const CROSS_SECTIONS = [0.5, 0.75, 1, 1.5, 2.5, 4];
export const SURFACES: { id: string; label: string; rho: number }[] = [
  { id: 'weiss', label: 'Weiß gestrichen', rho: 0.8 }, { id: 'hell', label: 'Helle Farbe', rho: 0.6 }, { id: 'holz', label: 'Helles Holz', rho: 0.4 }, { id: 'dunkel', label: 'Dunkle Fläche', rho: 0.15 },
];
export type Feed = 'ein' | 'beide' | 'mitte';
export interface LightInput {
  /** Streifen laut Datenblatt */ voltage: number; wPerM: number; lmPerM: number; beam: number; ledsPerM: number; maxRun: number;
  /** Verlegung */ length: number; feed: Feed;
  /** Zuleitung Netzteil → Einspeisung (einfache Länge, m), Querschnitt mm², zulässiger Fall in % */ cable: number; area: number; dropLimit: number;
  /** Netzteil-Reserve in % */ reserve: number;
  /** Voute: Abstand Streifen → angestrahlte Fläche, Abstand zur Rückwand, Blende: Höhe über dem Streifen und Abstand vom Streifen (alles mm) */ dist: number; back: number; lipH: number; lipDist: number;
  /** Raum (m) für die Helligkeitsschätzung; Reflexionsgrad 0–1; Anteil des Lichts, der die Voute verlässt 0–1 */ roomL: number; roomW: number; rho: number; outShare: number;
}
export const LIGHT_DEFAULTS: LightInput = { voltage: 12, wPerM: NaN, lmPerM: NaN, beam: 120, ledsPerM: NaN, maxRun: 5, length: NaN, feed: 'ein', cable: 2, area: 1.5, dropLimit: 3, reserve: 20, dist: 80, back: 30, lipH: 30, lipDist: 30, roomL: NaN, roomW: NaN, rho: 0.8, outShare: 0.6 };

const ok = (v: number) => Number.isFinite(v) && v > 0;
const r1 = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

export interface Beam { /** Reichweite auf der Fläche zur Rückwand hin und zum Raum hin (mm, ab Streifenmitte) */ toBack: number; toRoom: number; /** trifft die Rückwand: beleuchtete Höhe an der Rückwand (mm ab der Fläche), sonst 0 */ backWall: number; /** Blende schneidet das Licht ab */ lipCuts: boolean; /** Breite des Lichtbands auf der Fläche */ band: number; /** LED-Abstand mm, Verhältnis Abstand/LED-Abstand */ pitch: number; ratio: number; dots: 'gleichmaessig' | 'grenzwertig' | 'punkte' | 'offen' }
/** Wohin strahlt der Streifen? Streifen leuchtet senkrecht auf die Fläche (z. B. nach oben an die Decke). */
export function beam(i: Pick<LightInput, 'beam' | 'dist' | 'back' | 'lipH' | 'lipDist' | 'ledsPerM'>): Beam | null {
  if (!ok(i.dist) || !(i.beam > 0 && i.beam < 180)) return null;
  const half = i.dist * Math.tan(((i.beam / 2) * Math.PI) / 180);
  const back = Math.max(0, i.back);
  const toBack = Math.min(half, back);
  // was zur Rückwand hin „übrig“ wäre, trifft die Rückwand: beleuchtet von der Fläche abwärts bis zum Randstrahl
  const backWall = half > back && back > 0 ? i.dist - back / Math.tan(((i.beam / 2) * Math.PI) / 180) : half > back ? i.dist : 0;
  const cut = ok(i.lipH) && i.lipDist >= 0 ? (i.dist * i.lipDist) / i.lipH : Infinity;
  const toRoom = Math.min(half, cut);
  const pitch = ok(i.ledsPerM) ? 1000 / i.ledsPerM : NaN, ratio = ok(pitch) ? i.dist / pitch : NaN;
  return { toBack: r1(toBack), toRoom: r1(toRoom), backWall: r1(Math.max(0, backWall)), lipCuts: cut < half, band: r1(toBack + toRoom), pitch: r1(pitch), ratio: r1(ratio, 2), dots: !ok(ratio) ? 'offen' : ratio >= 1 ? 'gleichmaessig' : ratio >= 0.5 ? 'grenzwertig' : 'punkte' };
}

export interface Electric { power: number; current: number; psu: number; /** Abschnitte, die jeder einzeln (parallel) eingespeist werden */ segments: number; segLength: number; feedPoints: number; /** Strom und Fall je Zuleitung */ feedCurrent: number; dropV: number; dropPct: number; dropOk: boolean; /** kleinster Querschnitt aus der Liste, der die Grenze hält (0 = keiner) */ minArea: number; /** größte Zuleitungslänge beim gewählten Querschnitt */ maxCable: number; warnings: string[] }
export function electric(i: LightInput): Electric | null {
  if (!ok(i.voltage) || !ok(i.wPerM) || !ok(i.length)) return null;
  const power = i.wPerM * i.length, current = power / i.voltage, warnings: string[] = [];
  const run = ok(i.maxRun) ? i.maxRun : Infinity;
  // ein Einspeisepunkt am Ende versorgt eine Abschnittslänge, in der Mitte oder an beiden Enden zwei
  const perPoint = i.feed === 'ein' ? run : 2 * run;
  const feedPoints = Math.max(1, Math.ceil(i.length / perPoint - 1e-9));
  const segments = i.feed === 'ein' ? feedPoints : Math.max(1, Math.ceil(i.length / run - 1e-9));
  const feedCurrent = current / (i.feed === 'beide' && feedPoints === 1 ? 2 : feedPoints);
  const drop = (a: number) => (2 * i.cable * feedCurrent) / (KAPPA_CU * a);
  const dropV = ok(i.area) && i.cable >= 0 ? drop(i.area) : NaN, dropPct = (dropV / i.voltage) * 100;
  const lim = ok(i.dropLimit) ? i.dropLimit : 3;
  const minArea = CROSS_SECTIONS.find((a) => (drop(a) / i.voltage) * 100 <= lim) ?? 0;
  if (!ok(i.maxRun)) warnings.push('Größte Länge je Einspeisung fehlt – ohne diese Angabe aus dem Datenblatt lässt sich die Zahl der Einspeisungen nicht bestimmen.');
  if (current > 10) warnings.push(`Gesamtstrom ${r1(current)} A: Auf mehrere Netzteile oder auf 24-V-Streifen aufteilen – Steuergeräte (Dimmer, Controller) vertragen je Kanal oft nur wenige Ampere (Datenblatt).`);
  if (Number.isFinite(dropPct) && dropPct > lim) warnings.push(minArea ? `Die Zuleitung ist zu dünn oder zu lang: mindestens ${String(minArea).replace('.', ',')} mm² nehmen oder das Netzteil näher setzen.` : 'Mit üblichen Querschnitten ist die Zuleitung zu lang – Netzteil näher an den Streifen setzen oder 24-V-Streifen verwenden.');
  return { power: r1(power), current: r1(current, 2), psu: r1(power * (1 + (i.reserve >= 0 ? i.reserve : 20) / 100)), segments, segLength: r1(i.length / segments, 2), feedPoints, feedCurrent: r1(feedCurrent, 2), dropV: r1(dropV, 2), dropPct: r1(dropPct), dropOk: Number.isFinite(dropPct) && dropPct <= lim, minArea, maxCable: ok(i.area) && feedCurrent > 0 ? r1(((lim / 100) * i.voltage * KAPPA_CU * i.area) / (2 * feedCurrent)) : 0, warnings };
}

export interface Brightness { flux: number; useful: number; lux: number; area: number }
/** Grobe Schätzung der mittleren Beleuchtungsstärke im Raum bei rein indirektem Licht. */
export function brightness(i: LightInput): Brightness | null {
  if (!ok(i.lmPerM) || !ok(i.length) || !ok(i.roomL) || !ok(i.roomW)) return null;
  const flux = i.lmPerM * i.length, useful = flux * Math.min(1, Math.max(0, i.outShare)) * Math.min(1, Math.max(0, i.rho)), area = i.roomL * i.roomW;
  return { flux: Math.round(flux), useful: Math.round(useful), lux: Math.round(useful / area), area: r1(area, 2) };
}
