import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { ShopItem } from '../calc/shopping';
import { plankRows, type Room } from '../calc/flooring';
import { layPattern, type PatternId } from '../calc/parquet';
import { CalcError, fmt } from '../core/num';
import { Card, Errors } from '../ui/components';
import { ShopActions, ShopItems, useChecked } from '../ui/ShoppingList';

export function attempt<T>(fn: () => T): { value?: T; error?: string } {
  try {
    return { value: fn() };
  } catch (e) {
    if (e instanceof CalcError) return { error: e.message };
    throw e;
  }
}

/** Einheitliche Plan-Karte für Fliesen, Parkett und Dielen: Zeichnung, Legende, Versatzregler, große Kennzahlen. */
export function PlanFrame({ children, full, cutLabel, size, sliders, slidersOpen, summary }: { children: ReactNode; full: string; cutLabel: string; size: string; sliders?: ReactNode; slidersOpen?: boolean; summary: { label: string; value: ReactNode }[] }) {
  return (
    <div className="plan-frame">
      {children}
      <div className="plan-legend">
        <span><i className="lg-full" /> {full}</span>
        <span><i className="lg-cut" /> {cutLabel}</span>
        <span className="plan-size">{size}</span>
      </div>
      {sliders && (
        <details className="advanced no-print" open={slidersOpen}>
          <summary>Versatz mit Reglern einstellen</summary>
          {sliders}
        </details>
      )}
      <div className="plan-summary">{summary.map((x) => <div key={x.label}><span>{x.label}</span><b>{x.value}</b></div>)}</div>
    </div>
  );
}

/** Einkaufsliste unter einem Verlegeplan: abhaken, kopieren, auf den gemeinsamen Einkaufszettel legen. */
export function ShopCard({ title, source, items, error, children }: { title: string; source: string; items: ShopItem[] | null; error?: string; children?: ReactNode }) {
  const [checked, toggle] = useChecked(`wp.draft.haken-${source}`);
  return (
    <Card title="Einkaufsliste" className="shop-card" actions={items && <ShopActions title={title} source={source} items={items} />}>
      {children}
      {error && <Errors errors={[error]} />}
      {items && <><p className="print-only"><strong>{title}</strong></p><ShopItems items={items} checked={checked} onToggle={toggle} /></>}
    </Card>
  );
}

export function Slider({ label, value, min, max, onChange, unit = 'mm' }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="field slider">
      <span className="field-label">{label} <output>{fmt(value, 0)} {unit}</output></span>
      <input type="range" aria-label={label} min={min} max={max} step={5} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}


/** Pfad der Fliesen-Schnellrechner unter „Bau & Ausbau“ (Reiter „Fliesen & Boden“, Rechner „Fliesenbedarf“). */
export const TILE_QUICK_CALC_PATH = '/bau?rechner=fliesen';

/** Verweis auf die Fliesen-Schnellrechner (Gegenstück zum Verweis „Boden & Terrasse planen“ dort). */
export function TileQuickCalcLink() {
  return (
    <Link to={TILE_QUICK_CALC_PATH} className="choice more-link no-print">
      <span><strong>Schnellrechner Fliesen</strong><span className="muted small">Fliesenbedarf, Kleber, Fugenmörtel und Sockel nur aus der Fläche – unter „Bau & Ausbau“, gleiche Formeln wie hier.</span></span>
      <ChevronRight size={20} aria-hidden />
    </Link>
  );
}

const THUMB_ROOM: Room = { length: 900, width: 600, cutLength: 0, cutWidth: 0 };
const thumbCache = new Map<string, { pts: string; tone: number }[]>();

function thumbPolys(key: string): { pts: string; tone: number }[] {
  const hit = thumbCache.get(key);
  if (hit) return hit;
  let out: { pts: string; tone: number }[];
  if (key === 'schiffsboden') {
    const r = plankRows({ room: THUMB_ROOM, gap: 0, plankLength: 380, plankWidth: 50, direction: 'laenge', minPiece: 80, minRowWidth: 0, wastePercent: 0 });
    out = r.rows.flatMap((row, ri) => row.segments.map((sg) => ({ tone: ri % 2, pts: `${row.x0 + sg.x},${row.y} ${row.x0 + sg.x + sg.length},${row.y} ${row.x0 + sg.x + sg.length},${row.y + row.width} ${row.x0 + sg.x},${row.y + row.width}` })));
  } else {
    const r = layPattern({ pattern: key as PatternId, room: THUMB_ROOM, gap: 0, plankLength: 250, plankWidth: 50, direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 0 });
    out = r.pieces.flatMap((p) => p.polys.map((poly) => ({ tone: p.tone, pts: poly.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ') })));
  }
  thumbCache.set(key, out);
  return out;
}

/** Vorschaubild eines Musters (Boden- und Wandplaner). */
export function PatternThumb({ id }: { id: string }) {
  const polys = useMemo(() => thumbPolys(id), [id]);
  return (
    <svg className="pattern-thumb" viewBox="0 0 900 600" aria-hidden>
      {polys.map((p, i) => <polygon key={i} points={p.pts} className={`plank tone-${p.tone}`} />)}
    </svg>
  );
}

