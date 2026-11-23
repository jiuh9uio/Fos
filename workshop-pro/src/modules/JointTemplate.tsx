import { createPortal } from 'react-dom';
import type { DovetailSegment } from '../calc/dovetail';
import { tiles, type Tile } from '../calc/template';
import { fmt } from '../core/num';

export interface TemplateSpec {
  title: string;
  /** Unterzeile, z. B. Maße der Verbindung */
  subtitle: string;
  width: number;
  depth: number;
  segments: DovetailSegment[];
  /** Beschriftung der beiden Kanten */
  endLabel: string;
  baseLabel: string;
}

/** Bedruckbare Breite: A4 hoch 210 − 2 × 12 mm Rand, abzüglich Reserve für Druckerränder. */
export const PAGE_WIDTH = 180;

/**
 * Ein Streifen der Schablone. Die SVG-Größe ist in Millimetern angegeben und das Koordinatensystem
 * entspricht 1 Einheit = 1 mm – beim Druck mit 100 % ist die Zeichnung maßhaltig.
 */
export function TemplateStrip({ spec, tile, count }: { spec: TemplateSpec; tile: Tile; count: number }) {
  const w = tile.x1 - tile.x0;
  const top = 16, bottom = 15;
  const H = spec.depth + top + bottom;
  const clip = `clip-${spec.title.replace(/\W/g, '')}-${tile.index}`;
  return (
    <svg className="template-svg" data-template data-x0={tile.x0} data-x1={tile.x1} width={`${w}mm`} height={`${H}mm`} viewBox={`${tile.x0} ${-top} ${w} ${H}`}>
      <defs><clipPath id={clip}><rect x={tile.x0} y={-top} width={w} height={H} /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <rect x={0} y={0} width={spec.width} height={spec.depth} fill="#fff" stroke="#000" strokeWidth={0.25} />
        {spec.segments.map((s, i) => (
          <polygon key={i} data-seg={s.type} points={`${s.x0End},0 ${s.x1End},0 ${s.x1Base},${spec.depth} ${s.x0Base},${spec.depth}`} fill={s.type === 'schwalbe' ? '#fff' : '#d0d0d0'} stroke="#000" strokeWidth={0.25} />
        ))}
        {spec.segments.filter((s) => s.type !== 'schwalbe').map((s, i) => (
          <text key={`t${i}`} x={(s.x0End + s.x1End + s.x0Base + s.x1Base) / 4} y={spec.depth / 2} fontSize={Math.min(3, spec.depth / 5)} textAnchor="middle" dominantBaseline="central">×</text>
        ))}
        {/* Maßlinien an Stirn und Grund */}
        {spec.segments.flatMap((s) => [s.x0End, s.x1End]).filter((x, i, a) => a.indexOf(x) === i).map((x, i) => (
          <g key={`e${x}`}><line x1={x} y1={i % 2 ? -6.2 : -3} x2={x} y2={0} stroke="#000" strokeWidth={0.2} /><text x={x} y={i % 2 ? -7.2 : -4} fontSize={2.4} textAnchor="middle">{fmt(x, 1)}</text></g>
        ))}
        {spec.segments.flatMap((s) => [s.x0Base, s.x1Base]).filter((x, i, a) => a.indexOf(x) === i && x > 0 && x < spec.width).map((x, i) => (
          <g key={`b${x}`}><line x1={x} y1={spec.depth} x2={x} y2={spec.depth + (i % 2 ? 6.2 : 3)} stroke="#000" strokeWidth={0.2} /><text x={x} y={spec.depth + (i % 2 ? 9 : 5.8)} fontSize={2.4} textAnchor="middle">{fmt(x, 1)}</text></g>
        ))}
      </g>
      <text x={tile.x0 + 1} y={-top + 2.8} fontSize={2.8} fontWeight="700">{spec.endLabel}</text>
      <text x={tile.x0 + 1} y={spec.depth + bottom - 1.5} fontSize={2.8} fontWeight="700">{spec.baseLabel}</text>
      {/* Passmarken für das Aneinanderlegen mehrerer Seiten */}
      {count > 1 && [tile.x0, tile.x1].filter((x) => x > 0 && x < spec.width).map((x) => (
        <line key={`p${x}`} x1={x === tile.x0 ? x + 0.15 : x - 0.15} y1={-top} x2={x === tile.x0 ? x + 0.15 : x - 0.15} y2={H - top} stroke="#000" strokeWidth={0.3} strokeDasharray="2 1.5" />
      ))}
    </svg>
  );
}

/** Druckbogen: je Seite ein Streifen mit Kopf, Kontrollmaß und Hinweisen. Wird nur beim Drucken sichtbar. */
export function TemplateSheet({ specs }: { specs: TemplateSpec[] }) {
  const pages = specs.flatMap((spec) => {
    const t = tiles(spec.width, PAGE_WIDTH);
    return t.map((tile) => ({ spec, tile, count: t.length }));
  });
  return createPortal(
    <div className="plan-sheet" aria-hidden>
      {pages.map(({ spec, tile, count }, i) => (
        <section key={i} className="plan-page">
          <header>
            <strong>{spec.title}</strong>{count > 1 && <span> · Teil {tile.index + 1} von {count} (x = {fmt(tile.x0, 1)} bis {fmt(tile.x1, 1)} mm)</span>}
            <div>{spec.subtitle}</div>
          </header>
          <TemplateStrip spec={spec} tile={tile} count={count} />
          <div className="plan-ruler">
            <svg width="100mm" height="6mm" viewBox="0 0 100 6" data-ruler>
              <rect x={0} y={2} width={100} height={0.6} fill="#000" />
              {Array.from({ length: 11 }, (_, k) => <rect key={k} x={k * 10 - (k === 10 ? 0.3 : 0)} y={0.5} width={0.3} height={3.6} fill="#000" />)}
            </svg>
            <span>Kontrollmaß: Diese Linie muss genau 100 mm lang sein. Wenn nicht, im Druckdialog „Tatsächliche Größe“ bzw. Skalierung 100 % wählen.</span>
          </div>
          <footer>Grau mit × = Abfall. Maße in mm ab linker Brettkante. Schablone an der Brettkante anlegen, Punkte durchstechen oder anreißen. {count > 1 ? 'Seiten an den gestrichelten Passmarken deckungsgleich übereinanderlegen (10 mm Überlappung). ' : ''}Vor dem Zuschnitt am Werkstück nachmessen.</footer>
        </section>
      ))}
    </div>,
    document.body,
  );
}

/** Schaltet den Schablonendruck ein (A4 hoch, schmale Ränder) und nach dem Druck wieder aus. */
export function printPlan() {
  const off = () => {
    document.documentElement.classList.remove('print-plan');
    document.getElementById('plan-page-style')?.remove();
    window.removeEventListener('afterprint', off);
  };
  off();
  document.documentElement.classList.add('print-plan');
  const st = document.createElement('style');
  st.id = 'plan-page-style';
  st.textContent = '@page { size: A4 portrait; margin: 12mm; }';
  document.head.appendChild(st);
  window.addEventListener('afterprint', off);
  setTimeout(() => window.print(), 50);
}
