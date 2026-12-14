import type { SheetLayout } from '../../calc/cutting/panel';
import { fmt } from '../../core/num';

export const PART_COLORS = ['#f59e0b', '#38bdf8', '#34d399', '#f472b6', '#a78bfa', '#fb923c', '#22d3ee', '#a3e635', '#f87171', '#818cf8'];
export const partColor = (index: number) => PART_COLORS[((index % PART_COLORS.length) + PART_COLORS.length) % PART_COLORS.length];

/**
 * Maßstäbliche Darstellung einer belegten Platte.
 * Die Zeichnung verwendet unmittelbar die Koordinaten des Rechenergebnisses (1 SVG-Einheit = 1 mm),
 * es gibt keine zweite Berechnung – Plan und Grafik können daher nicht auseinanderlaufen.
 */
export interface SheetInteraction {
  /** Nummer des ausgewählten Teils (z. B. „3.2“) */
  selected?: string | null;
  onSelect?: (label: string | null) => void;
  /** bereits gesägte Teile */
  done?: Set<string>;
  /** Schritt-für-Schritt: Anzahl der bereits gezeigten Schnitte (der letzte ist der aktuelle) */
  cutStep?: number | null;
  /** Gipskarton: Längskanten der Platte sind ab Werk gefasst – grün markieren */
  factoryEdges?: boolean;
}

export function SheetSvg({ sheet, trim, partIndex, showCuts, sheetNo, selected = null, onSelect, done, cutStep = null, factoryEdges = false }: { sheet: SheetLayout; trim: number; partIndex: (partId: string) => number; showCuts: boolean; sheetNo: number } & SheetInteraction) {
  const selPart = selected ? sheet.placements.find((p) => p.label === selected)?.partId ?? null : null;
  const cuts = cutStep !== null ? sheet.cuts.slice(0, cutStep) : showCuts ? sheet.cuts : [];
  const { length: L, width: W } = sheet;
  const fs = Math.max(L, W) / 55;
  const stroke = Math.max(L, W) / 900;
  const hatchId = `hatch-${sheetNo}`;
  return (
    <svg className="sheet-svg" viewBox={`0 0 ${L} ${W}`} role="img" aria-label={`Zuschnittplan Platte ${sheetNo}: ${sheet.placements.length} Teile`} preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id={hatchId} width={fs * 1.2} height={fs * 1.2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2={fs * 1.2} className="hatch-line" strokeWidth={stroke} />
        </pattern>
      </defs>
      <rect className="sheet-bg" x={0} y={0} width={L} height={W} strokeWidth={stroke * 2} />
      {trim > 0 && <rect className="sheet-trim" x={trim} y={trim} width={L - 2 * trim} height={W - 2 * trim} strokeWidth={stroke} strokeDasharray={`${fs / 2} ${fs / 2}`} />}
      {sheet.remnants.map((r, i) => (
        <g key={`r${i}`}>
          <rect data-remnant x={r.x} y={r.y} width={r.w} height={r.h} fill={`url(#${hatchId})`} className="remnant" strokeWidth={stroke} />
          {r.w > fs * 9 && r.h > fs * 1.6 && (
            <text x={r.x + r.w / 2} y={r.y + r.h / 2} fontSize={fs * 0.85} className="remnant-label" textAnchor="middle" dominantBaseline="central">
              Rest {fmt(r.w, 1)} × {fmt(r.h, 1)}
            </text>
          )}
        </g>
      ))}
      {sheet.placements.map((p) => {
        const vertical = p.h > p.w * 1.3;
        const long = Math.max(p.w, p.h);
        const short = Math.min(p.w, p.h);
        const full = long > fs * 9 && short > fs * 2.6;
        const cx = p.x + p.w / 2;
        const cy = p.y + p.h / 2;
        return (
          <g key={p.label}>
            <rect
              data-part={p.label} x={p.x} y={p.y} width={p.w} height={p.h} fill={partColor(partIndex(p.partId))} strokeWidth={stroke * (selected === p.label ? 4 : 1)}
              className={`part ${onSelect ? 'pick' : ''} ${selected === p.label ? 'sel' : selected && selPart !== p.partId ? 'dim' : ''} ${done?.has(p.label) ? 'done' : ''}`}
              {...(onSelect ? { role: 'button', tabIndex: 0, 'aria-label': `Teil ${p.label} ${p.name}`, 'aria-pressed': selected === p.label, onClick: () => onSelect(selected === p.label ? null : p.label), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(selected === p.label ? null : p.label); } } } : {})}
            />
            {short > fs * 1.1 && long > fs * 2 && (
              <text x={cx} y={cy} fontSize={Math.min(fs, short * 0.7)} className="part-label" textAnchor="middle" dominantBaseline="central" transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined}>
                <tspan fontWeight="700">{done?.has(p.label) ? '✓ ' : ''}{p.label}</tspan>
                {full && <tspan> · {fmt(p.w, 1)} × {fmt(p.h, 1)}</tspan>}
              </text>
            )}
          </g>
        );
      })}
      {factoryEdges && (
        <g data-factory-edges className="gk-edge">
          <line x1={0} y1={stroke * 3} x2={L} y2={stroke * 3} strokeWidth={stroke * 6} />
          <line x1={0} y1={W - stroke * 3} x2={L} y2={W - stroke * 3} strokeWidth={stroke * 6} />
        </g>
      )}
      {cuts.map((c, ci) => (
        <g key={c.seq} data-cut={c.seq} className={cutStep !== null && ci === cuts.length - 1 ? 'cut-current' : cutStep !== null ? 'cut-past' : undefined}>
          <line x1={c.x1} y1={c.y1} x2={c.x2} y2={c.y2} className="cut-line" strokeWidth={stroke * (cutStep !== null && ci === cuts.length - 1 ? 5 : 2)} strokeDasharray={`${fs / 3} ${fs / 4}`} />
          <circle cx={(c.x1 + c.x2) / 2} cy={(c.y1 + c.y2) / 2} r={fs * 0.75} className="cut-dot" />
          <text x={(c.x1 + c.x2) / 2} y={(c.y1 + c.y2) / 2} fontSize={fs * 0.8} className="cut-label" textAnchor="middle" dominantBaseline="central">{c.seq}</text>
        </g>
      ))}
    </svg>
  );
}
