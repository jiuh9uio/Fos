import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Hammer, Plus } from 'lucide-react';
import { EDGE, FIX_OBJECT_DEFAULT, MAX_SPACING, objectFromPreset, objectWeight, planObject, type FixObject } from '../calc/fixingPlan';
import { LOAD_LABEL } from '../data/anchorData';
import type { CatalogItem } from '../data/bauCatalog';
import { WALLS, type FischerProduct, type WallId } from '../data/fischerAnchors';
import { fmt } from '../core/num';
import { Notice } from '../ui/components';
import { AltBrands, catalogFor, freeName, PlanCount, PresetTiles, SizeWeightFields } from './fixingParts';

// Weiter exportiert für bestehende Importe; die gemeinsame Quelle ist fixingParts.tsx bzw. data/fixPresets.ts.
export { alternativesFor, catalogFor, FixSketch } from './fixingParts';
export { FIX_PRESETS, type FixPreset } from '../data/fixPresets';

/**
 * Kompakter Befestigungsberater im Einkaufszettel – derselbe Ablauf wie der Dübel-Berater (Tab „Dübel & Anker“),
 * nur knapper: Was? → Maße & Gewicht → Wand → Vorschlag mit Dübelanzahl und Empfehlung → auf die Liste.
 */
export function FixingAdvisor({ onPick, onFree, onClose }: { onPick: (it: CatalogItem) => void; onFree: (name: string) => void; onClose: () => void }) {
  const [o, setO] = useState<FixObject | null>(null);
  const [wall, setWall] = useState<WallId | null>(null);
  const patch = (p: Partial<FixObject>) => setO((x) => (x ? { ...x, ...p } : x));
  const res = useMemo(() => (o && wall ? planObject(o, wall) : null), [o, wall]);
  const w = useMemo(() => (o ? objectWeight(o) : null), [o]);
  const step = !o ? 1 : !wall ? 2 : 3;
  const take = (p: FischerProduct) => { const c = catalogFor(p); if (c) onPick(c); else onFree(freeName(p)); };
  const plan = res?.plan;
  const adv = plan?.advice;
  const where = o?.mount === 'decke' ? 'Decke' : 'Wand';

  return (
    <div className="fx" data-fx-step={step}>
      <div className="fx-head">
        <strong><Hammer size={18} /> Befestigung beraten</strong>
        <span className="muted small">Schritt {step} von 3</span>
        <button type="button" className="btn small ghost" onClick={onClose}>Schließen</button>
      </div>

      <div className="fx-sec">
        <span className="field-label">1. Was soll an die {where}?</span>
        <PresetTiles value={o ? o.preset : undefined} onPick={(x) => setO(objectFromPreset(x))} onOwn={() => setO({ ...FIX_OBJECT_DEFAULT })} />
      </div>

      {o && (
        <>
          <span className="field-label">Wie hängt es, wie groß, wie schwer?</span>
          <SizeWeightFields o={o} patch={patch} estimate={w?.estimate ?? null} estimateError={w?.error} />
        </>
      )}

      {o && (
        <div className="fx-sec">
          <span className="field-label">2. Woraus ist die {where}?</span>
          <div className="fx-tiles" role="group" aria-label="Wandart">
            {WALLS.map((w) => <button key={w.id} type="button" className={`choice-btn ${wall === w.id ? 'on' : ''}`} aria-pressed={wall === w.id} data-wall={w.id} title={w.text} onClick={() => setWall(w.id)}>{w.title}</button>)}
          </div>
          {wall && <p className="small muted">{WALLS.find((w) => w.id === wall)!.text} {WALLS.find((w) => w.id === wall)!.drill}</p>}
        </div>
      )}

      {res?.planError && <Notice kind="error">{res.planError}</Notice>}
      {o && plan && adv && res && (
        <div className="fx-sec" data-fx-plan>
          <span className="field-label">3. So befestigen</span>
          <PlanCount plan={plan} o={o} onCustom={(n) => patch({ custom: n })} />
          <div className="fx-loads">
            <span><span className="small muted">Gewicht</span><strong>{fmt(res.kg, 1)} kg</strong></span>
            {o.mount !== 'decke' && <span><span className="small muted">nach unten je Punkt</span><strong>{fmt(adv.shear / 9.81, 1)} kg</strong></span>}
            {adv.tension > 0 && <span data-fx-pull><span className="small muted">{o.mount === 'decke' ? 'Zug je Punkt' : 'Zug je oberem Punkt'}</span><strong>{fmt(adv.tension / 9.81, 1)} kg</strong></span>}
            <span><span className="small muted">Last je Punkt etwa</span><strong>{fmt(adv.perPointKg, 1)} kg</strong></span>
          </div>
          {o.mount === 'ragt' && adv.leverFactor > 0 && <p className="small">Hebelwirkung: Die oberen Dübel ziehen zusammen etwa das <strong>{fmt(adv.leverFactor, 1)}-Fache</strong> des Gewichts aus der Wand. {adv.leverFactor > 1 ? 'Je höher das Teil und je näher das Gewicht an der Wand, desto kleiner wird das.' : ''}</p>}
          <p className="small">Last je Punkt – {LOAD_LABEL[adv.cls]}.</p>
          {!plan.reachedTarget && o.custom === null && <Notice kind="warn">Auch mit {plan.total} Punkten bleibt die Last je Punkt hoch. Hier eher eine Schiene/Leiste über mehrere Punkte, eine Abstützung unten oder einen Schwerlast-Befestiger nehmen – und das Datenblatt prüfen.</Notice>}
          <div className="fx-recs">
            {[...adv.products, ...adv.glue].map((p) => {
              const c = catalogFor(p);
              return (
                <div key={p.id} className="fx-rec" data-rec={p.id}>
                  <div className="grow"><strong>{p.name}</strong><span className="small muted"> · {p.kind}</span><p className="small">{p.how}</p>
                    <AltBrands p={p} onPick={onPick} />
                  </div>
                  <button type="button" className="btn primary" onClick={() => take(p)}><Plus size={16} /> {c?.sizes?.length ? 'Größe wählen' : 'Auf die Liste'}</button>
                </div>
              );
            })}
          </div>
          {adv.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
          <details className="small"><summary>Rechenweg</summary><ul>{plan.steps.map((x) => <li key={x}>{x}</li>)}</ul></details>
          <p className="small muted">Anzahl, Abstand ({fmt(EDGE / 10, 0)} cm Rand, höchstens {fmt(MAX_SPACING / 10, 0)} cm zwischen den Punkten) und Gewichtsschätzung sind Richtwerte der App. Ob der Dübel die Last trägt, steht in der Montageanleitung bzw. Zulassung des Herstellers – das ist eine Auswahlhilfe, kein Nachweis. Schraube passend zum Dübel laut Packung.</p>
          <p className="small"><Link to="/gewinde?teil=duebel"><BookOpen size={14} /> Ausführlich im Dübel-Berater (3D-Skizze, Bohrloch und Schraube, Datenblatt-Vergleich)</Link></p>
        </div>
      )}
      {step > 1 && <button type="button" className="btn ghost small" onClick={() => { if (wall) setWall(null); else setO(null); }}><ArrowLeft size={14} /> Zurück</button>}
    </div>
  );
}
