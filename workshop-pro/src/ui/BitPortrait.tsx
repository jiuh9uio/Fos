import { useMemo } from 'react';
import { buildBit } from './bits';
import { FRONT_CAM, sortFacets, sweepFacets, type Cam, type Sweep, type V3 } from './Mesh3D';
import { hull } from './Iso';
import { isLite } from './renderMode';

const flip = (v: V3): V3 => [-v[0], -v[1], v[2]];
/** Frontansicht, um 180° gedreht: der Bohrer steht mit der Spitze nach oben – wie auf einer Bohrertafel. */
const TIP_UP: Cam = { ...FRONT_CAM, view: flip(FRONT_CAM.view), light: flip(FRONT_CAM.light), half: flip(FRONT_CAM.half), right: flip(FRONT_CAM.right), up: flip(FRONT_CAM.up) };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Beliebiger Körper (Liste von Sweeps) als beleuchtetes Bild in Frontansicht. */
export function MeshPortrait({ sweeps, tipUp, label, thumb, kind }: { sweeps: Sweep[]; tipUp?: boolean; label: string; thumb?: boolean; kind?: string }) {
  const view = useMemo(() => {
    const cam = tipUp ? TIP_UP : FRONT_CAM;
    const facets = sortFacets(sweeps.flatMap((s) => sweepFacets(s, cam)));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const groups = new Map<string, [number, number][]>();
    const polys = facets.map((f) => {
      const g = groups.get(f.key ?? '') ?? [];
      const pts = f.pts.map((p) => { const x = dot(p, cam.right), y = -dot(p, cam.up); if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; g.push([x, y]); return `${x.toFixed(2)},${y.toFixed(2)}`; }).join(' ');
      groups.set(f.key ?? '', g);
      return { pts, fill: f.fill, key: f.key };
    });
    // Lehrbuch-Modus: Umriss je Bauteil als schwarze Linie
    const outlines = isLite() ? [...groups.values()].map((g) => hull(g).map((q) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`).join(' ')) : [];
    const pad = Math.max(maxX - minX, maxY - minY) * 0.06;
    return { polys, outlines, box: `${minX - pad} ${minY - pad} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad}` };
  }, [sweeps, tipUp]);
  return (
    <svg className={`bit-portrait ${thumb ? 'thumb' : ''}`} viewBox={view.box} role="img" aria-label={label} data-bit={kind}>
      {view.polys.map((p, i) => <polygon key={i} data-mesh={p.key} points={p.pts} style={{ fill: p.fill, stroke: p.fill }} />)}
      {view.outlines.map((o, i) => <polygon key={`o${i}`} className="bp-outline" points={o} />)}
    </svg>
  );
}

/** Typische Größe der großen Bohrertypen und der Bereich, in dem die Eingabe das Bild verändert. */
const RANGE: Record<string, [number, number, number]> = { forstner: [15, 35, 50], lochsaege: [25, 68, 100], flachfraes: [12, 25, 40], stufen: [12, 20, 32], senker: [8, 16, 25] };

/**
 * Bild eines Bohrers als beleuchteter Körper in Frontansicht. Schematisch zur Wiedererkennung des Bohrertyps;
 * Länge und Durchmesser folgen der Eingabe nur im Verhältnis.
 */
export function BitPortrait({ tool, d, material, thumb, label }: { tool: string; d?: number; material?: 'holz' | 'metall' | 'kunststoff'; thumb?: boolean; label?: string }) {
  const sweeps = useMemo(() => {
    const r = RANGE[tool], given = Number.isFinite(d) && (d as number) > 0 ? (d as number) : NaN;
    const dd = r ? (Number.isFinite(given) && !thumb ? Math.min(Math.max(given, r[0]), r[2]) : r[1]) : Number.isFinite(given) ? Math.min(Math.max(given, 4), 16) : 10;
    return buildBit({ tool, d: dd, material, detail: thumb ? 0.55 : 1, fluteLen: r ? 1 : tool === 'schlangen' ? 7 : 5.5 }).sweeps;
  }, [tool, d, material, thumb]);
  return <MeshPortrait sweeps={sweeps} tipUp thumb={thumb} kind={tool} label={label ?? 'Bild des Bohrers'} />;
}
