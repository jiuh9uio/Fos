import { Plus, Trash2 } from 'lucide-react';
import { insertInLargestGap } from '../calc/positions';
import { fmt } from '../core/num';
import { NumInput } from './components';

/**
 * Gemeinsamer Baustein „einzeln setzen“: Das Programm verteilt automatisch; wer will, übernimmt die Lagen
 * und verschiebt, ergänzt oder löscht einzelne. „Wieder automatisch“ setzt zurück.
 */
export function PositionList({ item, where, auto, values, lo, hi, onChange, note, id }: {
  /** z. B. „Ständer“ */ item: string;
  /** Bezug der Zahl, z. B. „Abstand der Achse vom Wandanfang“ */ where: string;
  auto: number[]; values?: number[]; lo: number; hi: number;
  onChange: (v: number[] | undefined) => void; note?: string; id: string;
}) {
  const own = values?.length ? values : null;
  return (
    <details className="advanced own-list" data-poslist={id} open={!!own}>
      <summary>{item} einzeln setzen{own ? ' (angepasst)' : ''}</summary>
      {own ? (
        <>
          <p className="small">{item} einzeln gesetzt – {where}.{note ? ` ${note}` : ''}</p>
          <ul className="plain-list bt-pos">
            {own.map((p, k) => (
              <li key={k}>
                <span className="small muted">{item} {k + 1}</span>
                <NumInput length ariaLabel={`Lage ${item} ${k + 1}`} value={p} onChange={(v) => { if (Number.isFinite(v)) onChange(own.map((x, j) => (j === k ? v : x))); }} />
                <button type="button" className="btn icon ghost small" aria-label={`${item} ${k + 1} entfernen`} onClick={() => onChange(own.filter((_, j) => j !== k))}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
          <div className="row-actions">
            <button type="button" className="btn small" onClick={() => onChange(insertInLargestGap(own, lo, hi))}><Plus size={15} /> {item} in die größte Lücke</button>
            <button type="button" className="btn small ghost" onClick={() => onChange(undefined)}>Wieder automatisch verteilen</button>
          </div>
        </>
      ) : (
        <>
          <p className="small muted">Automatisch: {auto.length ? auto.map((p) => fmt(p, 0)).join(' · ') + ' mm' : 'keine'}. Übernehmen, um einzelne zu verschieben, zu ergänzen oder zu löschen.</p>
          <button type="button" className="btn small" data-poslist-start={id} onClick={() => onChange(auto.length ? auto.map((p) => Math.round(p)) : [Math.round((lo + hi) / 2)])}>{item} einzeln setzen</button>
        </>
      )}
    </details>
  );
}

/** Teilmaße (Türbreiten, Blendenhöhen): leer = teilt sich den Rest gleichmäßig. */
export function SizeList({ item, count, values, result, onChange, id }: {
  item: string; count: number; values?: (number | null)[]; result: number[];
  onChange: (v: (number | null)[] | undefined) => void; id: string;
}) {
  const vals = Array.from({ length: count }, (_, k) => values?.[k] ?? null);
  const any = vals.some((v) => v !== null);
  return (
    <details className="advanced own-list" data-sizelist={id} open={any}>
      <summary>{item} einzeln festlegen{any ? ' (angepasst)' : ''}</summary>
      <p className="small muted">Leeres Feld = teilt sich den Rest gleichmäßig. Grau steht, was sich ergibt.</p>
      <ul className="plain-list bt-pos">
        {vals.map((v, k) => (
          <li key={k}>
            <span className="small muted">{item} {k + 1}</span>
            <NumInput length allowEmpty ariaLabel={`${item} ${k + 1}`} value={v ?? NaN} placeholder={result[k] !== undefined ? fmt(result[k], 1) : ''} onChange={(x) => onChange(vals.map((y, j) => (j === k ? (Number.isFinite(x) && x > 0 ? x : null) : y)))} />
          </li>
        ))}
      </ul>
      {any && <button type="button" className="btn small ghost" onClick={() => onChange(undefined)}>Wieder gleichmäßig teilen</button>}
    </details>
  );
}
