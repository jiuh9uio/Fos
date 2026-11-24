import { useMemo } from 'react';
import { buildBit } from './bits';
import { FRONT_CAM, sortFacets, sweepFacets, type Cam, type V3 } from './Mesh3D';

const flip = (v: V3): V3 => [-v[0], -v[1], v[2]];
/** Frontansicht, um 180° gedreht: der Bohrer steht mit der Spitze nach oben – wie auf einer Bohrertafel. */
const TIP_UP: Cam = { ...FRONT_CAM, view: flip(FRONT_CAM.view), light: flip(FRONT_CAM.light), half: flip(FRONT_CAM.half), right: flip(FRONT_CAM.right), up: flip(FRONT_CAM.up) };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Bild eines Bohrers als beleuchteter Körper in Frontansicht. Schematisch zur Wiedererkennung des Bohrertyps;
 * Länge und Durchmesser folgen der Eingabe nur im Verhältnis.
 */
export function BitPortrait({ tool, d = 10, material, thumb, label }: { tool: string; d?: number; material?: 'holz' | 'metall' | 'kunststoff'; thumb?: boolean; label?: string }) {
  const view = useMemo(() => {
    // Große Bohrertypen in ihrer typischen Größe zeigen (sonst stimmen Schaft und Kopf im Verhältnis nicht)
    const typical: Record<string, number> = { forstner: 35, lochsaege: 68, flachfraes: 25, stufen: 20 };
    const big = tool in typical;
    const dd = big ? typical[tool] : Number.isFinite(d) && d > 0 ? Math.min(Math.max(d, 4), 16) : 10;
    const { sweeps } = buildBit({ tool, d: dd, material, detail: thumb ? 0.55 : 1, fluteLen: big ? 1 : tool === 'schlangen' ? 7 : 5.5 });
    const facets = sortFacets(sweeps.flatMap((s) => sweepFacets(s, TIP_UP)));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const polys = facets.map((f) => {
      const pts = f.pts.map((p) => { const x = dot(p, TIP_UP.right), y = -dot(p, TIP_UP.up); if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; return `${x.toFixed(2)},${y.toFixed(2)}`; }).join(' ');
      return { pts, fill: f.fill, key: f.key };
    });
    const pad = Math.max(maxX - minX, maxY - minY) * 0.06;
    return { polys, box: `${minX - pad} ${minY - pad} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad}` };
  }, [tool, d, material, thumb]);
  return (
    <svg className={`bit-portrait ${thumb ? 'thumb' : ''}`} viewBox={view.box} role="img" aria-label={label ?? 'Bild des Bohrers'} data-bit={tool}>
      {view.polys.map((p, i) => <polygon key={i} data-mesh={p.key} points={p.pts} style={{ fill: p.fill, stroke: p.fill }} />)}
    </svg>
  );
}
