/**
 * Bohrer als Körper (siehe Mesh3D): Formen nach dem üblichen Aufbau der Bohrertypen – Spiralbohrer mit zwei
 * Spannuten und 118°-Spitze, Holzspiralbohrer mit Zentrierspitze und Vorschneidern, Forstnerbohrer mit
 * Umfangsschneide und offenen Spanräumen, Schlangenbohrer mit eingängiger Wendel und Einzugsspitze,
 * Flachfräsbohrer, Lochsäge mit Zahnkranz, Stufenbohrer. Die Spitze zeigt nach unten (y0), der Schaft nach oben.
 * Schematische Darstellung zur Wiedererkennung – keine Maßzeichnung eines bestimmten Produkts.
 */
import { faceFront, hexSection, smooth, twistSection, type RGB, type Sweep } from './Mesh3D';

export type BitTool = 'spiral' | 'holzspiral' | 'forstner' | 'schlangen' | 'flachfraes' | 'lochsaege' | 'stufen' | 'stein' | 'sds' | 'fliese' | 'glas' | 'senker';
export interface BitOptions { tool: string; d: number; depth?: number; material?: 'holz' | 'metall' | 'kunststoff'; cx?: number; cz?: number; y0?: number; /** 1 = volle Auflösung, kleiner = gröber (Vorschaubilder) */ detail?: number; /** feste Nutlänge in Durchmessern (Bild ohne Bezug zur Bohrtiefe) */ fluteLen?: number }
export interface BitBuild { sweeps: Sweep[]; top: number; shankR: number }

const STEEL: RGB = [198, 206, 216], FLUTE: RGB = [34, 38, 46], DARK: RGB = [92, 100, 112], BLACK: RGB = [50, 55, 64], GOLD: RGB = [226, 178, 70], GOLDD: RGB = [150, 108, 30], WHITE: RGB = [228, 232, 238], COBALT: RGB = [196, 160, 92], CARBIDE: RGB = [120, 124, 132];

export function buildBit(o: BitOptions): BitBuild {
  const { tool, d } = o, R = d / 2, cx = o.cx ?? 0, cz = o.cz ?? 0, q = o.detail ?? 1, dep = o.depth ?? 0;
  const sweeps: Sweep[] = [];
  let y = o.y0 ?? 0;
  const body = (key: string, len: number, s: Partial<Sweep> & { radius: Sweep['radius'] }) => {
    const rings = Math.max(2, Math.round((s.rings ?? len / (d * 0.07)) * q)), seg = Math.max(12, Math.round((s.seg ?? 48) * q));
    sweeps.push({ key, cx, cz, y0: y, y1: y + len, color: STEEL, shine: 0.6, capTop: true, ...s, rings, seg });
    y += len;
  };
  const hexShank = (len: number, r: number) => body('schaft', len, { radius: () => r * 1.15, section: (th) => hexSection(th), rings: 2, seg: 24 });
  const lead = (Math.PI * d) / Math.tan((30 * Math.PI) / 180); // Drallsteigung bei rund 30° Drallwinkel
  // blanker Steg, dunkle Spannut – wie bei geschliffenen HSS-Bohrern
  const twoTone = (land: RGB, core = 0.34) => (th: number) => (twistSection(core)(th) > 0.86 ? land : FLUTE);
  let shankR = R * 0.98;
  const flute = (min: number) => (o.fluteLen ? o.fluteLen * d : Math.max(dep * 1.15, d * min));

  if (tool === 'forstner') {
    const hh = Math.max(d * 0.42, 8), sp = d * 0.16;
    body('zentrierspitze', sp, { radius: (t) => d * 0.085 * t, section: (th) => 0.8 + 0.2 * Math.cos(th), twist: (t) => t * 9, rings: 8, seg: 16, capTop: false });
    y -= sp * 0.12;
    // Kopf: dünnwandige Umfangsschneide, zwei große offene Spanräume vor den Hauptschneiden, darüber Deckel und Schulter
    const open = (th: number) => { const a = ((th % Math.PI) + Math.PI) % Math.PI; return a > 0.16 * Math.PI && a < 0.6 * Math.PI; };
    shankR = Math.max(Math.min(d * 0.14, 5), d * 0.1);
    body('bohrer', hh, { rings: 18, seg: 96, radius: (t) => (t < 0.74 ? R : R - (R - shankR * 1.7) * smooth(0.74, 1, t)), section: (th, t) => (t < 0.66 && open(th) ? 0.3 : 1), colorAt: (th, t) => (t < 0.66 && open(th) ? FLUTE : STEEL), yOffset: (th, t) => (t < 0.02 && !open(th) ? -d * 0.02 * (((th * 9) / Math.PI) % 1) : 0) });
    const sl = o.fluteLen ? d * 1.5 : Math.max(dep * 0.6, d * 1.5);
    body('schaft', sl * 0.55, { radius: () => shankR, rings: 2, capTop: false });
    // oberes Schaftende mit drei Spannflächen
    body('schaft', sl * 0.45, { radius: () => shankR, rings: 2, seg: 48, section: (th) => { const k = (2 * Math.PI) / 3, m = ((th % k) + k) % k; return Math.min(1, 0.86 / Math.cos(m - k / 2 > 0 ? Math.min(m - k / 2, 0.5) : Math.max(m - k / 2, -0.5))); } });
  } else if (tool === 'flachfraes') {
    const sp = d * 0.5, blade = d * 1.25;
    body('zentrierspitze', sp, { radius: (t) => d * 0.13 * t, section: (th) => 0.22 + 0.78 * Math.abs(Math.cos(th)), rings: 8, seg: 20, capTop: false });
    // Vorschneider an den beiden äußeren Ecken des Blatts
    for (const sgn of [1, -1]) sweeps.push({ key: 'vorschneider', cx: cx + sgn * R * 0.9, cz, y0: y - sp * 0.42, y1: y - sp * 0.2, rings: 3, seg: 10, radius: (t) => d * 0.07 * t, section: (th) => 0.3 + 0.7 * Math.abs(Math.cos(th)), color: STEEL, shine: 0.6 });
    y -= sp * 0.22;
    shankR = Math.max(d * 0.14, 3);
    // flaches Blatt gleicher Dicke; die Schultern laufen schräg auf den Schaft zu, erst ganz oben wird es rund
    const bw = (t: number) => (t < 0.55 ? R : R - (R - shankR * 1.15) * smooth(0.55, 0.93, t));
    const thick = (t: number) => Math.min(1, (R * 0.09) / bw(t));
    const blade2 = (th: number, t: number) => { const k = thick(t), f = 1 / Math.pow(Math.pow(Math.abs(Math.cos(th)), 8) + Math.pow(Math.abs(Math.sin(th)) / k, 8), 1 / 8); return f + (1 - f) * smooth(0.9, 1, t); };
    body('bohrer', blade, { rings: 26, seg: 72, section: blade2, radius: bw, capTop: false });
    // Loch im Blatt (zum Aufhängen bzw. Durchziehen)
    const hy = y - blade * 0.62;
    sweeps.push({ key: 'blattloch', cx: 0, cz: 0, y0: -d * 0.1, y1: d * 0.1, rings: 2, seg: 20, radius: () => d * 0.11, color: [20, 23, 29], capTop: true, capBottom: true, xf: (p) => { const r = faceFront(p); return [r[0] + cx, r[1] + hy, r[2] + cz]; } });
    hexShank(o.fluteLen ? d * 2.4 : Math.max(dep, d * 3), shankR);
  } else if (tool === 'lochsaege') {
    const pilot = d * 0.09, cup = Math.max(d * 0.95, 20), teeth = 18;
    body('zentrierbohrer', d * 0.55, { rings: 16, seg: 20, radius: (t) => pilot * Math.min(1, t / 0.25), section: twistSection(0.4), colorAt: twoTone(STEEL, 0.4), twist: (t) => (2 * Math.PI * t * d * 0.55) / (pilot * 11), capTop: false });
    y -= d * 0.3;
    // Zahnkranz: der untere Rand läuft im Sägezahn
    body('zahnkranz', cup * 0.2, { rings: 3, seg: teeth * 6, color: DARK, radius: () => R, yOffset: (th, t) => (t < 0.01 ? -cup * 0.09 * (1 - (((th * teeth) / (2 * Math.PI)) % 1)) : 0), capTop: false });
    body('bohrer', cup * 0.8, { rings: 16, seg: 96, color: WHITE, shine: 0.3, colorAt: (th, t) => { const m = ((th % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2); return t > 0.22 && t < 0.7 && Math.abs(m - Math.PI / 4 - (t - 0.46) * 0.5) < 0.09 ? [24, 27, 33] : WHITE; }, radius: (t) => R * (t > 0.93 ? 0.985 - 0.06 * smooth(0.93, 1, t) : 0.985) });
    shankR = Math.max(d * 0.12, 4);
    body('aufnahme', d * 0.14, { radius: () => shankR * 1.7, rings: 2, color: DARK });
    hexShank(d * 0.7, shankR);
  } else if (tool === 'stufen') {
    const steps = 7, sl = d * 0.2;
    body('spitze', d * 0.14, { color: GOLD, radius: (t) => R * 0.2 * t, rings: 5, seg: 24, capTop: false });
    const inNut = (th: number) => Math.abs(((((th + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) < 0.3;
    body('bohrer', steps * sl, { color: GOLD, shine: 0.75, rings: steps * 7, seg: 84, section: (th) => (inNut(th) ? 0.6 : 1), colorAt: (th) => (inNut(th) ? GOLDD : GOLD), radius: (t) => { const k = Math.min(steps - 1, Math.floor(t * steps)), f = t * steps - k; return R * (0.2 + (0.8 * k) / (steps - 1)) * (f < 0.14 ? 0.9 + 0.7 * f : 1); } });
    shankR = d * 0.19;
    hexShank(d * 1.1, shankR);
  } else if (tool === 'schlangen') {
    const fl = flute(7), sp = d * 0.42, pitch = d * 1.25;
    body('zentrierspitze', sp, { radius: (t) => d * 0.14 * t, section: (th) => 0.72 + 0.28 * Math.cos(th), twist: (t) => t * 2 * Math.PI * 3.5, rings: 16, seg: 20, capTop: false });
    y -= sp * 0.2;
    // eingängige, breite Wendel um einen dünnen Kern
    const wendel = (th: number) => 0.28 + 0.72 * Math.pow(smooth(0, 1, (Math.cos(th) + 1) / 2), 1.6);
    body('bohrer', fl, { rings: fl / (d * 0.045), seg: 44, radius: (t) => R * Math.min(1, 0.5 + t * 30), section: wendel, colorAt: (th) => (wendel(th) > 0.8 ? STEEL : BLACK), twist: (t) => (2 * Math.PI * t * fl) / pitch });
    shankR = d * 0.3;
    hexShank(d * 1.4, shankR);
  } else if (tool === 'stein' || tool === 'sds') {
    // Steinbohrer: flache Hartmetallplatte, die breiter ist als der Schaft, darunter eine steile Förderwendel
    const fl = flute(tool === 'sds' ? 7 : 6), plate = d * 0.55;
    const flat = (th: number) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(th)), 6) + Math.pow(Math.abs(Math.sin(th)) / 0.22, 6), 1 / 6);
    body('hartmetallplatte', plate, { color: CARBIDE, shine: 0.8, rings: 8, seg: 56, section: flat, radius: (t) => R * 1.08 * (0.12 + 0.88 * smooth(0, 0.55, t)), capTop: false });
    y -= plate * 0.25;
    body('bohrer', fl, { rings: fl / (d * 0.05), seg: 44, section: twistSection(0.5), colorAt: (th) => (twistSection(0.5)(th) > 0.9 ? STEEL : DARK), twist: (t) => (2 * Math.PI * t * fl) / (d * 3.4), radius: () => R * 0.92 });
    if (tool === 'sds') {
      shankR = Math.max(R * 0.95, d * 0.5);
      body('schaft', d * 0.9, { radius: () => shankR, rings: 2, capTop: false });
      // SDS-Aufnahme: zwei offene Nuten (Drehmitnahme) und zwei geschlossene Mulden (Verriegelung)
      body('schaft', d * 2.6, { rings: 18, seg: 64, radius: () => shankR, section: (th, t) => { const a2 = ((th % Math.PI) + Math.PI) % Math.PI; const nut = Math.abs(a2 - Math.PI / 2) < 0.26 && t > 0.3; const mulde = (a2 < 0.24 || a2 > Math.PI - 0.24) && t > 0.4 && t < 0.82; return nut ? 0.74 : mulde ? 0.8 : 1; }, colorAt: (th, t) => { const a2 = ((th % Math.PI) + Math.PI) % Math.PI; return (Math.abs(a2 - Math.PI / 2) < 0.26 && t > 0.3) || ((a2 < 0.24 || a2 > Math.PI - 0.24) && t > 0.4 && t < 0.82) ? DARK : STEEL; } });
    } else body('schaft', d * 2.2, { radius: () => shankR * 0.94, rings: 2 });
  } else if (tool === 'fliese' || tool === 'glas') {
    // Speerspitze aus Hartmetall auf glattem Rundschaft
    const tip = d * 1.5, flat = (th: number) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(th)), 6) + Math.pow(Math.abs(Math.sin(th)) / 0.16, 6), 1 / 6);
    body('hartmetallplatte', tip, { color: tool === 'glas' ? [214, 220, 228] : CARBIDE, shine: 0.85, rings: 14, seg: 56, section: flat, radius: (t) => R * (t < 0.62 ? 0.04 + 0.96 * (t / 0.62) : 1 - 0.35 * smooth(0.62, 1, t)), capTop: false });
    y -= tip * 0.12;
    shankR = R * 0.6;
    body('bohrer', d * 0.5, { radius: (t) => shankR * (1.25 - 0.25 * t), rings: 4, capTop: false });
    body('schaft', d * (o.fluteLen ? 4.5 : 4), { radius: () => shankR, rings: 2 });
  } else if (tool === 'senker') {
    // Kegelsenker 90° mit drei Schneiden
    // (DIN 335): drei deutlich ausgeschliffene Spannuten im Kegel, dahinter verjüngt sich der Kopf zum Schaft
    const hh = R, cut = (th: number) => { const k = (2 * Math.PI) / 3, m = ((th % k) + k) % k; return m < 0.75 ? 0.5 + 0.5 * Math.pow(m / 0.75, 1.6) : 1; };
    body('bohrer', hh, { rings: 12, seg: 96, radius: (t) => R * (0.06 + 0.94 * t), section: cut, colorAt: (th) => (cut(th) < 0.9 ? FLUTE : STEEL), capTop: false });
    shankR = R * 0.45;
    body('bohrer', d * 0.06, { rings: 2, seg: 96, radius: () => R, capTop: false });
    body('bohrer', d * 0.32, { rings: 6, seg: 72, radius: (t) => R - (R - shankR) * smooth(0, 1, t), capTop: false });
    body('schaft', d * 1.5, { radius: () => shankR, rings: 2 });
  } else {
    const fl = flute(5.5), rings = fl / (d * 0.05);
    const tw = (len: number) => (t: number) => (2 * Math.PI * t * len) / lead;
    if (tool === 'holzspiral') {
      const sp = d * 0.34;
      body('zentrierspitze', sp, { radius: (t) => d * 0.1 * t, rings: 6, seg: 16, capTop: false });
      for (const sgn of [1, -1]) sweeps.push({ key: 'vorschneider', cx: cx + sgn * R * 0.84, cz, y0: y - sp * 0.6, y1: y, rings: 4, seg: 12, radius: (t) => d * 0.075 * t, color: STEEL, shine: 0.6 });
      body('bohrer', fl, { rings, section: twistSection(0.3), colorAt: twoTone(STEEL, 0.3), twist: tw(fl), radius: () => R });
    } else {
      // Kegelspitze mit 118°: Höhe = Radius / tan(59°); die Spannuten laufen bis in die Spitze
      const pt = R / Math.tan((59 * Math.PI) / 180), len = pt + fl;
      body('bohrer', len, { rings, section: twistSection(0.34), colorAt: twoTone(o.material === 'metall' ? COBALT : STEEL), twist: tw(len), radius: (t) => R * Math.min(1, (t * len) / pt) });
    }
    body('schaft', d * (o.fluteLen ? 2.6 : 1.6), { radius: () => shankR, rings: 2 });
  }
  return { sweeps, top: y, shankR };
}

/** Schnellspannbohrfutter über dem Schaft: Kegelnase, geriffelte Hülse, Bund, Spindel. */
export function buildChuck(o: { cx: number; cz: number; y0: number; shankR: number; d: number }): Sweep[] {
  const cr = Math.max(o.shankR * 2.7, o.d * 0.75), out: Sweep[] = [];
  let y = o.y0 - o.shankR * 1.2;
  const add = (key: string, len: number, s: Partial<Sweep> & { radius: Sweep['radius'] }) => { out.push({ key, cx: o.cx, cz: o.cz, y0: y, y1: y + len, rings: 4, seg: 48, color: STEEL, shine: 0.55, capTop: false, ...s }); y += len; };
  add('futterspitze', cr * 0.75, { rings: 8, radius: (t) => cr * (0.52 + 0.44 * smooth(0, 1, t)) });
  add('futter', cr * 1.3, { color: BLACK, shine: 0.3, rings: 6, seg: 96, radius: () => cr, section: (th) => 1 + 0.022 * (((th * 30) / (2 * Math.PI)) % 1 < 0.5 ? 1 : -1) });
  add('futterbund', cr * 0.18, { rings: 2, radius: () => cr * 0.9 });
  add('futterring', cr * 0.5, { color: DARK, rings: 3, radius: () => cr * 0.98, capTop: true });
  add('spindel', cr * 0.6, { rings: 2, radius: () => cr * 0.42, capTop: true });
  return out;
}
