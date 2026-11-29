import { Minus, Plus } from 'lucide-react';
import { ELEKTRO_COLORS, ELEKTRO_ITEMS, ELEKTRO_TIERS, elektroBom, elektroChecks, type ElektroConfig, type ElektroItemId } from '../calc/elektroConfig';
import { Notice } from '../ui/components';
import './projectwizard.css';

/** Elektro im Raum zusammenstellen: Anzahl je Steckdose/Schalter/Leuchte, Preisklasse, Farbe – mit Stückliste und Prüfung. */
export function ElektroConfigurator({ c, onChange }: { c: ElektroConfig; onChange: (c: ElektroConfig) => void }) {
  const set = (id: ElektroItemId, n: number) => onChange({ ...c, items: { ...c.items, [id]: Math.max(0, Math.min(99, n)) } });
  const bom = elektroBom(c), checks = elektroChecks(c);
  const groups = ['Steckdosen', 'Schalter', 'Licht'] as const;
  return (
    <div className="ek" data-elektro>
      {groups.map((g) => (
        <section key={g}>
          <h3 className="sub-h">{g}</h3>
          <ul className="ek-items">
            {ELEKTRO_ITEMS.filter((it) => it.group === g).map((it) => {
              const n = c.items[it.id] ?? 0;
              return (
                <li key={it.id} className={n ? 'on' : ''} data-ek={it.id}>
                  <span className="ek-txt"><strong>{it.label}</strong><span className="small muted">{it.text}</span></span>
                  <span className="ek-count">
                    <button type="button" className="btn icon small" aria-label={`${it.label} weniger`} disabled={!n} onClick={() => set(it.id, n - 1)}><Minus size={16} /></button>
                    <b aria-label={`Anzahl ${it.label}`}>{n}</b>
                    <button type="button" className="btn icon small" aria-label={`${it.label} mehr`} onClick={() => set(it.id, n + 1)}><Plus size={16} /></button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <h3 className="sub-h">Preisklasse</h3>
      <div className="cn-tiles" role="group" aria-label="Preisklasse">
        {ELEKTRO_TIERS.map((t) => <button key={t.id} type="button" className={`cn-tile ${c.tier === t.id ? 'on' : ''}`} aria-pressed={c.tier === t.id} data-tier={t.id} onClick={() => onChange({ ...c, tier: t.id })}><strong>{t.label}</strong><span className="small muted">{t.examples}</span></button>)}
      </div>
      <p className="small muted">Beispiele zur Orientierung – Preise und Serien im Handel vergleichen.</p>
      <div className="form-grid">
        <label className="field"><span className="field-label">Farbe</span><select value={c.color} onChange={(e) => onChange({ ...c, color: e.target.value })}>{ELEKTRO_COLORS.map((f) => <option key={f}>{f}</option>)}</select></label>
      </div>
      <label className="check"><input type="checkbox" checked={c.newBoxes} onChange={(e) => onChange({ ...c, newBoxes: e.target.checked })} /> Neue Stellen – Unterputzdosen werden gebraucht</label>
      {bom.length > 0 && (
        <>
          <h3 className="sub-h">Stückliste (kommt auf den Einkaufszettel)</h3>
          <ul className="plain-list ek-bom" data-ek-bom>{bom.map((l) => <li key={l.name}><span><b>{l.qty} {l.unit}</b> {l.name}</span></li>)}</ul>
        </>
      )}
      {checks.map((x) => <Notice key={x.text} kind={x.kind === 'info' ? undefined : x.kind}>{x.text}</Notice>)}
    </div>
  );
}
