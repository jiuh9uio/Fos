/** Kleiner Verlaufsgraph (ohne Achsenbeschriftung, Werte stehen daneben). */
export function Spark({ values, label, height = 48 }: { values: (number | null)[]; label: string; height?: number }) {
  const v = values.map((x, i) => [i, x] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  if (v.length < 2) return <div className="spark empty muted small">Noch zu wenige Messpunkte</div>;
  const w = 300, min = Math.min(...v.map((p) => p[1])), max = Math.max(...v.map((p) => p[1])), span = max - min || 1, n = values.length - 1 || 1;
  const pts = v.map(([i, y]) => `${((i / n) * w).toFixed(1)},${(height - 4 - ((y - min) / span) * (height - 8)).toFixed(1)}`);
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <polygon points={`0,${height} ${pts.join(' ')} ${w},${height}`} className="spark-area" />
      <polyline points={pts.join(' ')} className="spark-line" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
