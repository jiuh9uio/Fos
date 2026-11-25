/**
 * Räumliche Explosionsskizze einer Wandbefestigung: Wand (Aufbau je Wandart), Bohrloch, Dübel bzw. Klebeanker,
 * Bauteil und Schraube in Montagereihenfolge. Schematisch, nicht maßstäblich.
 */
import type { FischerProduct, WallId } from '../data/fischerAnchors';
import { Iso, MarkLegend, type Box, type Mark, type Poly } from './Iso';
import { ISO_CAM, sweepFacets, type Sweep, type V3 } from './Mesh3D';
import { buildAnchor, buildScrew } from './parts';

const W = 80, H = 60, HX = 40, HY = 36;

export function wallBoxes(wall: WallId): { boxes: Box[]; polys: Poly[] } {
  const polys: Poly[] = [];
  let boxes: Box[];
  if (wall === 'gipskarton') {
    boxes = [
      { key: 'platte-hinten', x: 0, y: 0, z: -19, w: W, h: H, d: 2.5, c: 'wall' },
      { key: 'staender-l', x: 6, y: 0, z: -16.5, w: 4, h: H, d: 14, c: 'metal' }, { key: 'staender-r', x: 68, y: 0, z: -16.5, w: 4, h: H, d: 14, c: 'metal' },
      { key: 'platte', x: 0, y: 0, z: -2.5, w: W, h: H, d: 2.5, c: 'wall' },
    ];
  } else if (wall === 'blech') {
    boxes = [{ key: 'profil-hinten', x: 0, y: 0, z: -22, w: W, h: H, d: 1.6, c: 'metal' }, { key: 'profil-unten', x: 0, y: 0, z: -20.4, w: W, h: 1.6, d: 18.8, c: 'metal' }, { key: 'profil-oben', x: 0, y: H - 1.6, z: -20.4, w: W, h: 1.6, d: 18.8, c: 'metal' }, { key: 'blech', x: 0, y: 0, z: -1.6, w: W, h: H, d: 1.6, c: 'metal' }];
  } else if (wall === 'wdvs') {
    boxes = [{ key: 'wand', x: 0, y: 0, z: -40, w: W, h: H, d: 22, c: 'brick' }, { key: 'daemmung', x: 0, y: 0, z: -18, w: W, h: H, d: 16, c: 'ins' }, { key: 'putz', x: 0, y: 0, z: -2, w: W, h: H, d: 2, c: 'plaster' }];
  } else if (wall === 'vollstein') {
    boxes = [];
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) {
      const x0 = Math.max(0, k * 40 - (r % 2 ? 20 : 0)), x1 = Math.min(W, k * 40 - (r % 2 ? 20 : 0) + 38.5);
      if (x1 - x0 > 2) boxes.push({ key: `stein-${r}-${k}`, x: x0, y: r * 15, z: -24, w: x1 - x0, h: 13.6, d: 24, c: 'brick' });
    }
  } else {
    const c = wall === 'beton' ? 'concrete' : wall === 'porenbeton' ? 'plaster' : wall === 'holz' ? 'wood' : 'brick';
    const T = wall === 'holz' ? 18 : 26;
    boxes = [{ key: 'wand', x: 0, y: 0, z: -T, w: W, h: H, d: T, c }];
    if (wall === 'lochstein') {
      // Kammern an der Schnittfläche rechts und auf der Oberseite
      for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) polys.push({ key: `kammer-${r}-${k}`, c: 'cable', shade: 'r', pts: [[W, 4 + r * 11, -23 + k * 8], [W, 4 + r * 11, -18 + k * 8], [W, 12 + r * 11, -18 + k * 8], [W, 12 + r * 11, -23 + k * 8]] });
      for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) polys.push({ key: `kammer-o-${i}-${k}`, c: 'cable', shade: 'l', pts: [[5 + i * 13, H, -23 + k * 8], [14 + i * 13, H, -23 + k * 8], [14 + i * 13, H, -18 + k * 8], [5 + i * 13, H, -18 + k * 8]] });
    }
  }
  return { boxes, polys };
}

/**
 * Teilebild (parts.ts, Kopf oben) als beleuchteter Körper in die Skizze legen: Achse entlang z, Spitze zur Wand bei z0,
 * Kopf zum Betrachter. Maßstab über den Durchmesser (Teile sind mit d = 10 gebaut), höchstens maxLen lang.
 */
function partBox(key: string, sweeps: Sweep[], z0: number, dia: number, maxLen: number): Box {
  const ymin = Math.min(...sweeps.map((w) => Math.min(w.y0, w.y1))), ymax = Math.max(...sweeps.map((w) => Math.max(w.y0, w.y1)));
  const s = Math.min(dia / 10, maxLen / (ymax - ymin));
  const place = (q: V3): V3 => [HX + q[0] * s, HY - q[2] * s, z0 + (q[1] - ymin) * s];
  const mesh = sweeps.flatMap((w) => sweepFacets({ ...w, xf: (p) => place(w.xf ? w.xf(p) : p) }, ISO_CAM));
  let r = 0;
  for (const f of mesh) for (const p of f.pts) r = Math.max(r, Math.abs(p[0] - HX), Math.abs(p[1] - HY));
  return { key, x: HX - r, y: HY - r, z: z0, w: 2 * r, h: 2 * r, d: (ymax - ymin) * s, mesh };
}

/** Teilebilder sind teuer zu beleuchten – je Teil, Lage und Größe nur einmal berechnen. */
const PART_CACHE = new Map<string, Box>();
function cachedPart(id: string, key: string, build: () => Sweep[], z0: number, dia: number, maxLen: number): Box {
  const k = `${id}|${key}|${z0}|${dia}|${maxLen}`;
  let b = PART_CACHE.get(k);
  if (!b) { b = partBox(key, build(), z0, dia, maxLen); PART_CACHE.set(k, b); }
  return b;
}

export function Anchor3D({ wall, product, thumb }: { wall: WallId; product?: FischerProduct; thumb?: boolean }) {
  const { boxes, polys } = wallBoxes(wall);
  const marks: Mark[] = [];
  if (product && !thumb) {
    const zc = (z: number, len: number, dia: number, o: Partial<Box>): Box => ({ x: HX - dia / 2, y: HY - dia / 2, z, w: dia, h: dia, d: len, cyl: 'z', ...o });
    const look = product.look;
    boxes.push(zc(0, 0.4, look === 'glue' ? 9 : 7, { key: 'bohrloch', c: 'cable' }));
    marks.push({ n: 1, at: [HX - 9, HY + 7, 0], title: look === 'none' || look === 'screwin' ? 'Ansatzpunkt' : 'Bohrloch', text: look === 'none' ? 'Bei Hartholz mit dem Kerndurchmesser der Schraube vorbohren.' : look === 'screwin' ? 'Kein Vorbohren – der Dübel bohrt sich selbst in die Platte.' : 'Durchmesser und Tiefe laut Packung. Bohrmehl ausblasen.' });
    let z = 8;
    if (look === 'glue') {
      boxes.push(zc(z, 7, 9, { key: 'moertel', c: 'hot' }));
      marks.push({ n: 2, at: [HX + 7, HY - 7, z + 3], title: 'Zwei-Komponenten-Mörtel', text: 'Wird ins gereinigte Loch gepresst und verklebt die Ankerstange mit der Wand.' });
      z += 12;
      boxes.push(zc(z, 26, 3.6, { key: 'ankerstange', c: 'metal' }));
      marks.push({ n: 3, at: [HX, HY + 6, z + 10], title: 'Ankerstange (Gewindestange)', text: 'Leicht drehend eindrücken. Erst nach der Aushärtezeit belasten.' });
      z += 30;
    } else if (look !== 'none') {
      const long = look === 'long' || look === 'bolt' || look === 'concrete-screw';
      const len = long ? 26 : look === 'screwin' ? 12 : 17, dia = look === 'screwin' || look === 'spiral' ? 8 : look === 'bolt' || look === 'concrete-screw' ? 5 : 6.4;
      // Dübel als Teilebild (wie im Katalog); Kippdübel und Bolzenanker bleiben schematisch, weil ihre Teilebilder
      // Schraube bzw. Mutter schon enthalten, die hier als eigener Montageschritt gezeigt werden
      const real = look !== 'toggle' && look !== 'bolt';
      const part = real ? cachedPart(look, 'duebel', () => buildAnchor(look, 0.4).filter((w) => (look !== 'metal' && look !== 'long') || (w.key !== 'schraubenkopf' && w.key !== 'antrieb')), z, dia, long ? 30 : 20) : null;
      const plen = part ? part.d : len;
      boxes.push(part ?? zc(z, len, dia, { key: 'duebel', c: look === 'metal' || look === 'bolt' || look === 'concrete-screw' ? 'metal' : 'back' }));
      if (look === 'toggle') boxes.push({ key: 'kippelement', x: HX - 9, y: HY - 2, z: z - 3, w: 18, h: 4, d: 3, c: 'metal' });
      marks.push({ n: 2, at: [HX, HY + 9, z + plen / 2], title: product.name, text: product.how });
      z += plen + 6;
    } else z = 6;
    boxes.push({ key: 'bauteil', x: HX - 13, y: HY - 16, z, w: 26, h: 28, d: 3, c: 'wood' });
    marks.push({ n: marks.length + 1, at: [HX + 7, HY - 11, z + 3], title: 'Das Teil, das du aufhängst', text: 'Dicke des Teils zur Schraubenlänge dazurechnen.' });
    z += 9;
    if (look === 'glue' || look === 'bolt') {
      boxes.push(zc(z, 3.5, 8, { key: 'mutter', c: 'tool' }));
      marks.push({ n: marks.length + 1, at: [HX, HY + 7, z + 2], title: 'Scheibe und Mutter', text: 'Mit dem im Datenblatt genannten Drehmoment anziehen.' });
    } else if (look !== 'concrete-screw') {
      const kind = look === 'none' ? 'holzschraube' : 'spanplatte';
      const screw = cachedPart(kind, 'schraube', () => buildScrew(kind, 0.45), z, 4.4, 26);
      boxes.push(screw);
      marks.push({ n: marks.length + 1, at: [HX, HY + 8, z + screw.d * 0.55], title: 'Schraube', text: look === 'none' ? 'Hält direkt im Holz.' : 'Durchmesser und Länge müssen zum Dübel passen – steht auf der Packung.' });
    }
  }
  return (
    <div className={thumb ? undefined : 'anchor-3d'} data-anchor3d={wall}>
      <div className={thumb ? 'd3-stage' : 'd3-stage'}><Iso thumb={thumb} boxes={boxes} polys={polys} marks={marks} label={`Räumliche Skizze: Befestigung in ${wall}${product ? ` mit ${product.name}` : ''}`} note={thumb || !product ? undefined : 'Nummern = Reihenfolge beim Montieren'} /></div>
      {!thumb && <MarkLegend marks={marks} />}
    </div>
  );
}

/** Hebel-Skizze: Teil an der Wand mit Ausladung; zeigt, wo das Gewicht wirkt, wo es zieht und wo es drückt. */
export function Lever3D({ depth, height, lever, weightKg, tensionKg, topPoints, factor }: { depth: number; height: number; lever: number; weightKg: number; tensionKg: number; topPoints: number; factor: number }) {
  if (!(depth > 0) || !(height > 0)) return null;
  const f = (n: number, d = 0) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',');
  const u = Math.max(depth, height), wd = Math.max(depth, u * 0.12), hh = Math.max(height, u * 0.12), wide = u * 0.9, T = u * 0.14;
  const boxes: Box[] = [
    { key: 'wand', x: -u * 0.35, y: -u * 0.35, z: -T, w: wide + u * 0.7, h: hh + u * 0.75, d: T, c: 'wall' },
    { key: 'teil', x: 0, y: 0, z: 0, w: wide, h: hh, d: wd, c: 'wood' },
    { key: 'last', x: wide * 0.35, y: hh, z: Math.max(0, Math.min(wd - u * 0.16, (lever / depth) * wd - u * 0.08)), w: wide * 0.3, h: u * 0.16, d: u * 0.16, c: 'hot' },
  ];
  const marks: Mark[] = [
    { n: 1, at: [wide * 0.5, hh + u * 0.26, (lever / depth) * wd], title: `Gewicht: ${f(weightKg, 1)} kg drücken hier nach unten`, text: `${f(lever)} mm vor der Wand. Je weiter vorn das Gewicht sitzt, desto länger der Hebel.` },
    { n: 2, at: [wide * 0.12, hh, 0], title: `Oben zieht es aus der Wand: ${f(tensionKg, 1)} kg je Dübel`, text: `Die oberen ${topPoints} Dübel halten zusammen das ${f(factor, 2)}-Fache des Gewichts als Zug.` },
    { n: 3, at: [wide * 0.5, 0, 0], title: 'Unten drückt das Teil gegen die Wand', text: 'Die Unterkante ist der Drehpunkt. Die unteren Dübel tragen vor allem nach unten mit.' },
  ];
  return (
    <div className="anchor-3d lever-3d" data-lever3d>
      <div className="d3-stage"><Iso boxes={boxes} marks={marks} label={`Hebel-Skizze: Teil steht ${f(depth)} mm von der Wand ab, ${f(height)} mm hoch`} note={`steht ${f(depth)} mm ab · ${f(height)} mm hoch`} /></div>
      <MarkLegend marks={marks} />
    </div>
  );
}
