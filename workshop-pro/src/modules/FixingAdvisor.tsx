import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Hammer, Plus } from 'lucide-react';
import type { Mount } from '../calc/anchorAdvisor';
import { EDGE, estimateWeight, MATERIAL_LABEL, MAX_SPACING, planFixings, type FixingPlan, type Material, type ObjKind } from '../calc/fixingPlan';
import { LOAD_LABEL } from '../data/anchorData';
import { CATALOG, searchCatalog, type CatalogItem } from '../data/bauCatalog';
import { WALLS, type FischerProduct, type WallId } from '../data/fischerAnchors';
import { CalcError, fmt } from '../core/num';
import { Notice, NumInput } from '../ui/components';

/** Was soll befestigt werden? Maße und Gewicht sind Beispielwerte – immer auf das eigene Teil anpassen. */
export interface FixPreset { id: string; label: string; mount: Mount; front: boolean; kind: ObjKind; B: number; H: number; T: number; weight: number; material?: Material; thickness?: number; shelves?: number; content?: number; doors?: boolean }
export const FIX_PRESETS: FixPreset[] = [
  { id: 'bild', label: 'Bild / Uhr', mount: 'flach', front: false, kind: 'frei', B: 600, H: 400, T: 0, weight: 3 },
  { id: 'spiegel', label: 'Spiegel', mount: 'flach', front: false, kind: 'spiegel', B: 800, H: 600, T: 0, weight: 10, material: 'glas', thickness: 5 },
  { id: 'handtuch', label: 'Handtuch- oder Papierhalter', mount: 'flach', front: false, kind: 'frei', B: 600, H: 80, T: 0, weight: 3 },
  { id: 'garderobe', label: 'Garderobe / Hakenleiste', mount: 'ragt', front: true, kind: 'frei', B: 800, H: 150, T: 80, weight: 15 },
  { id: 'regal', label: 'Wandregal', mount: 'ragt', front: false, kind: 'regal', B: 800, H: 200, T: 250, weight: 25, material: 'multiplex', thickness: 25, shelves: 1, content: 20 },
  { id: 'schrank', label: 'Hängeschrank', mount: 'ragt', front: false, kind: 'korpus', B: 800, H: 600, T: 350, weight: 40, material: 'span', thickness: 16, shelves: 1, content: 20, doors: true },
  { id: 'tv', label: 'TV-Wandhalter', mount: 'ragt', front: true, kind: 'frei', B: 400, H: 400, T: 300, weight: 20 },
  { id: 'gardine', label: 'Gardinenstange', mount: 'ragt', front: true, kind: 'frei', B: 2000, H: 60, T: 120, weight: 6 },
  { id: 'kanal', label: 'Kabelkanal / Leiste', mount: 'flach', front: false, kind: 'frei', B: 2000, H: 40, T: 0, weight: 1 },
  { id: 'lampe', label: 'Lampe an der Decke', mount: 'decke', front: false, kind: 'frei', B: 200, H: 200, T: 0, weight: 4 },
];
const MATS: Material[] = ['span', 'mdf', 'multiplex', 'fichte', 'buche', 'eiche', 'glas'];

/** Empfehlung → Artikel in der Datenbank (Name dort, ggf. leicht anders geschrieben). */
const MAP: Record<string, string> = {
  duopower: 'fischer DuoPower', 'duopower-lang': 'fischer DuoPower lang', 'sx-plus': 'fischer SX Plus', ux: 'fischer UX Universaldübel', duoblade: 'fischer DuoBlade',
  duotec: 'fischer DuoTec', gb: 'fischer GB Porenbetondübel', sxrl: 'fischer SXRL Langschaftdübel', fbs: 'fischer Ultracut FBS II Betonschraube', faz: 'fischer FAZ II Bolzenanker',
  fis: 'fischer FIS V 360 S Injektionsmörtel', 'fis-sieb': 'fischer FIS H Siebhülse', thermax: 'fischer Thermax', n: 'fischer N Nageldübel', fur: 'fischer FUR Rahmendübel',
  duoxpand: 'fischer DuoXpand', gk: 'fischer GK Gipskartondübel', kd: 'fischer KD Kippdübel', hm: 'fischer HM Hohlraum-Metalldübel', duohm: 'fischer DuoHM',
  fh: 'fischer FH II Schwerlastanker', 'fis-em': 'fischer FIS EM Plus Injektionsmörtel', blindniet: 'Blindniet', nietmutter: 'Blindnietmutter', fid: 'fischer Dämmstoffdübel FID', pd: 'fischer Plattendübel PD', fpx: 'fischer Porenbetonanker FPX-I', fna: 'fischer Nagelanker FNA II', ea: 'fischer Einschlaganker EA II', fza: 'fischer Zykon-Hinterschnittanker FZA', bohrschraube: 'Bohrschraube', holzschraube: 'fischer Power-Fast II Spanplattenschraube',
};
/** Gleiche Art von anderen Herstellern (für „Auch von …“). */
const ALT: Record<string, string> = { fbs: 'betonschraube', faz: 'bolzenanker', fis: 'injektionsmörtel', 'fis-em': 'injektionsmörtel', duopower: 'universaldübel', ux: 'universaldübel', 'sx-plus': 'spreizdübel', kd: 'kippdübel', hm: 'hohlraumdübel', duohm: 'hohlraumdübel', fur: 'rahmendübel', sxrl: 'rahmendübel', gk: 'gipskartondübel', duoblade: 'gipskartondübel', n: 'nageldübel' };
export function alternativesFor(p: FischerProduct): CatalogItem[] {
  const q = ALT[p.id];
  if (!q) return [];
  const own = catalogFor(p)?.id;
  return searchCatalog(q, 25).filter((c) => c.id !== own && c.brand && c.brand.toLowerCase() !== 'fischer').filter((c, i, a) => a.findIndex((x) => x.brand === c.brand) === i).slice(0, 5);
}

export function catalogFor(p: FischerProduct): CatalogItem | null {
  const name = MAP[p.id] ?? p.name.replace(/\s*\(.*\)$/, '');
  return CATALOG.find((c) => c.name === name) ?? searchCatalog(name, 3).find((c) => c.name.toLowerCase().startsWith(name.toLowerCase())) ?? null;
}

const cm = (mm: number) => fmt(mm / 10, 0);

/** Maßstäbliche Skizze: Vorderansicht mit Dübelpunkten, daneben Seitenansicht mit Hebel (Gewicht, Zug oben, Drehpunkt unten). */
export function FixSketch({ plan, B, H, T, mount, front }: { plan: FixingPlan; B: number; H: number; T: number; mount: Mount; front: boolean }) {
  const side = mount === 'ragt';
  const fw = side ? 190 : 320, fh = 150;
  const s = Math.min(fw / B, fh / H);
  const ox = 14 + (fw - B * s) / 2, oy = 32 + (fh - H * s) / 2;
  const rows = [plan.topY, ...(plan.bottom ? [plan.bottomY] : [])];
  const ss = side ? Math.min(100 / Math.max(T, 1), fh / H) : 0;
  const wx = 250, sy = 32 + (fh - H * ss) / 2;
  const lever = front ? T : T / 2;
  return (
    <svg className="fx-sketch" viewBox="0 0 370 215" role="img" aria-label={`Skizze: ${plan.total} Befestigungspunkte`} data-fx-sketch>
      <text x={14} y={13} className="fx-sk-cap">{mount === 'decke' ? 'Ansicht von unten' : 'Vorderansicht'}</text>
      <rect x={ox} y={oy} width={B * s} height={H * s} className="fx-sk-obj" rx={2} />
      {rows.map((y) => plan.xs.map((x, k) => <circle key={`${y}-${k}`} cx={ox + x * s} cy={oy + y * s} r={4.5} className="fx-sk-dot" data-dot />))}
      {plan.top > 1 && (
        <g className="fx-sk-dim">
          <line x1={ox + plan.xs[0] * s} x2={ox + plan.xs[1] * s} y1={oy - 6} y2={oy - 6} />
          <text x={ox + ((plan.xs[0] + plan.xs[1]) / 2) * s} y={oy - 9} textAnchor="middle">{cm(plan.spacing)} cm</text>
        </g>
      )}
      <text x={ox + (B * s) / 2} y={oy + H * s + 14} textAnchor="middle" className="fx-sk-lbl">{cm(B)} cm breit</text>
      <text x={ox - 4} y={oy + (H * s) / 2} textAnchor="end" className="fx-sk-lbl" transform={`rotate(-90 ${ox - 4} ${oy + (H * s) / 2})`} dy={-2}>{cm(H)} cm</text>
      {side && (
        <g data-fx-side>
          <text x={wx + 6} y={13} className="fx-sk-cap">Seitenansicht</text>
          <line x1={wx} x2={wx} y1={8} y2={207} className="fx-sk-wall" />
          <rect x={wx} y={sy} width={T * ss} height={H * ss} className="fx-sk-obj" rx={2} />
          <circle cx={wx} cy={sy + plan.topY * ss} r={4.5} className="fx-sk-dot" />
          <line x1={wx + 6} x2={wx + 34} y1={sy + plan.topY * ss} y2={sy + plan.topY * ss} className="fx-sk-pull" markerEnd="url(#fx-arr)" />
          <text x={wx + 38} y={sy + plan.topY * ss + 4} className="fx-sk-lbl">Zug</text>
          <path d={`M ${wx} ${sy + H * ss} l -6 9 h 12 z`} className="fx-sk-pivot" />
          <text x={wx - 8} y={sy + H * ss + 18} textAnchor="end" className="fx-sk-lbl">Drehpunkt</text>
          <line x1={wx + lever * ss} x2={wx + lever * ss} y1={sy + (H * ss) / 2} y2={sy + (H * ss) / 2 + 34} className="fx-sk-load" markerEnd="url(#fx-arr2)" />
          <text x={wx + lever * ss + 4} y={sy + (H * ss) / 2 + 30} className="fx-sk-lbl">Gewicht</text>
          <g className="fx-sk-dim">
            <line x1={wx} x2={wx + lever * ss} y1={sy + H * ss + 8} y2={sy + H * ss + 8} />
            <text x={wx + (lever * ss) / 2 + 4} y={sy + H * ss + 20} textAnchor="start">Hebel {cm(lever)} cm</text>
          </g>
          <defs>
            <marker id="fx-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" className="fx-sk-pullhead" /></marker>
            <marker id="fx-arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" className="fx-sk-loadhead" /></marker>
          </defs>
        </g>
      )}
    </svg>
  );
}

/** Kompakter Befestigungsberater im Einkaufszettel: Was? → Maße & Gewicht → Wand → Vorschlag mit Dübelanzahl und Empfehlung. */
export function FixingAdvisor({ onPick, onFree, onClose }: { onPick: (it: CatalogItem) => void; onFree: (name: string) => void; onClose: () => void }) {
  const [preset, setPreset] = useState<string | null>(null);
  const [B, setB] = useState(800);
  const [H, setH] = useState(600);
  const [T, setT] = useState(0);
  const [front, setFront] = useState(false);
  const [estimate, setEstimate] = useState(false);
  const [weight, setWeight] = useState(10);
  const [material, setMaterial] = useState<Material>('span');
  const [thickness, setThickness] = useState(16);
  const [shelves, setShelves] = useState(1);
  const [content, setContent] = useState(0);
  const [doors, setDoors] = useState(false);
  const [custom, setCustom] = useState<number | null>(null);
  const [wall, setWall] = useState<WallId | null>(null);
  const pr = FIX_PRESETS.find((x) => x.id === preset);
  const choose = (x: FixPreset) => {
    setPreset(x.id); setB(x.B); setH(x.H); setT(x.T); setFront(x.front); setWeight(x.weight); setCustom(null);
    setEstimate(x.kind !== 'frei'); setMaterial(x.material ?? 'span'); setThickness(x.thickness ?? 16); setShelves(x.shelves ?? 1); setContent(x.content ?? 0); setDoors(!!x.doors);
  };
  const est = useMemo(() => {
    if (!pr || !estimate || pr.kind === 'frei') return null;
    try { return { value: estimateWeight({ kind: pr.kind, B, H, T, material, thickness, shelves, content, doors }) }; } catch (e) { return { error: e instanceof CalcError ? e.message : 'Maße prüfen.' }; }
  }, [pr, estimate, B, H, T, material, thickness, shelves, content, doors]);
  const kg = est ? (est.value ? est.value.total : NaN) : weight;
  const res = useMemo(() => {
    if (!pr || !wall || est?.error) return null;
    try { return { value: planFixings({ mount: pr.mount, B, H, T, weight: kg, wall, front, top: custom ?? undefined }) }; } catch (e) { return { error: e instanceof CalcError ? e.message : 'Eingaben prüfen.' }; }
  }, [pr, wall, B, H, T, kg, front, custom]);
  const step = !pr ? 1 : !wall ? 2 : 3;
  const take = (p: FischerProduct) => {
    const c = catalogFor(p);
    if (c) onPick(c); else onFree(p.name.replace(/\s*\(herstellerneutral\)/i, ''));
  };
  const plan = res?.value;
  const adv = plan?.advice;
  const canEstimate = pr && pr.kind !== 'frei';
  const depthLabel = pr?.kind === 'korpus' || pr?.kind === 'regal' ? 'Tiefe (steht raus)' : 'Steht von der Wand ab';

  return (
    <div className="fx" data-fx-step={step}>
      <div className="fx-head">
        <strong><Hammer size={18} /> Befestigung beraten</strong>
        <span className="muted small">Schritt {step} von 3</span>
        <button type="button" className="btn small ghost" onClick={onClose}>Schließen</button>
      </div>

      <div className="fx-sec">
        <span className="field-label">1. Was soll an die {pr?.mount === 'decke' ? 'Decke' : 'Wand'}?</span>
        <div className="fx-tiles" role="group" aria-label="Was befestigen">
          {FIX_PRESETS.map((x) => <button key={x.id} type="button" className={`choice-btn ${preset === x.id ? 'on' : ''}`} aria-pressed={preset === x.id} data-fx={x.id} onClick={() => choose(x)}>{x.label}</button>)}
        </div>
      </div>

      {pr && (
        <div className="fx-sec" data-fx-size>
          <span className="field-label">Wie groß, wie schwer?</span>
          <div className="fx-nums">
            <label><span className="small muted">Breite</span><NumInput value={B} length ariaLabel="Breite" onChange={(v) => { setB(v); setCustom(null); }} /></label>
            <label><span className="small muted">{pr.mount === 'decke' ? 'Länge' : 'Höhe'}</span><NumInput value={H} length ariaLabel="Höhe" onChange={(v) => { setH(v); setCustom(null); }} /></label>
            {pr.mount === 'ragt' && <label><span className="small muted">{depthLabel}</span><NumInput value={T} length ariaLabel="Ausladung" onChange={setT} /></label>}
          </div>
          {pr.mount === 'ragt' && (
            <div className="choice-row" role="group" aria-label="Wo hängt das Gewicht">
              <button type="button" className={`choice-btn ${!front ? 'on' : ''}`} aria-pressed={!front} onClick={() => setFront(false)}>Gewicht verteilt (Schrank, Regal)</button>
              <button type="button" className={`choice-btn ${front ? 'on' : ''}`} aria-pressed={front} data-front onClick={() => setFront(true)}>Gewicht ganz vorn (Haken, Halter)</button>
            </div>
          )}
          {canEstimate && (
            <div className="choice-row" role="group" aria-label="Gewicht bestimmen">
              <button type="button" className={`choice-btn ${estimate ? 'on' : ''}`} aria-pressed={estimate} data-estimate onClick={() => setEstimate(true)}>Aus den Maßen schätzen</button>
              <button type="button" className={`choice-btn ${!estimate ? 'on' : ''}`} aria-pressed={!estimate} data-direct onClick={() => setEstimate(false)}>Gewicht selbst eingeben</button>
            </div>
          )}
          {estimate && canEstimate ? (
            <>
              <div className="fx-nums">
                <label><span className="small muted">Material</span>
                  <select value={material} aria-label="Material" onChange={(e) => setMaterial(e.target.value as Material)}>{MATS.map((m) => <option key={m} value={m}>{MATERIAL_LABEL[m]}</option>)}</select>
                </label>
                <label><span className="small muted">Stärke</span><NumInput value={thickness} unit="mm" ariaLabel="Materialstärke" onChange={setThickness} /></label>
                {(pr.kind === 'korpus' || pr.kind === 'regal') && <label><span className="small muted">{pr.kind === 'regal' ? 'Bretter' : 'Fachböden'}</span><NumInput value={shelves} ariaLabel="Fachböden" onChange={setShelves} /></label>}
                {pr.kind !== 'spiegel' && <label><span className="small muted">Inhalt grob</span><NumInput value={content} unit="kg" ariaLabel="Inhalt" onChange={setContent} /></label>}
                {pr.kind === 'korpus' && <label className="fx-check"><input type="checkbox" checked={doors} onChange={(e) => setDoors(e.target.checked)} /> <span className="small">mit Türen</span></label>}
              </div>
              {est?.error && <Notice kind="error">{est.error}</Notice>}
              {est?.value && <p className="small" data-fx-weight>Geschätzt <strong>{fmt(est.value.total, 1)} kg</strong> <span className="muted">({est.value.steps.join(' · ')})</span></p>}
              {pr.kind !== 'spiegel' && <p className="small muted">Inhalt grob: Bücher ca. 1 kg je 2–3 cm Buchrücken, Geschirr deutlich mehr – lieber großzügig schätzen.</p>}
            </>
          ) : (
            <div className="fx-nums">
              <label><span className="small muted">Gewicht samt Inhalt</span><NumInput value={weight} unit="kg" ariaLabel="Gewicht" onChange={setWeight} /></label>
              <span className="small muted">Beispielwerte – bitte auf euer Teil anpassen. Im Zweifel abwiegen (Personenwaage: mit und ohne Teil).</span>
            </div>
          )}
        </div>
      )}

      {pr && (
        <div className="fx-sec">
          <span className="field-label">2. Woraus ist die {pr.mount === 'decke' ? 'Decke' : 'Wand'}?</span>
          <div className="fx-tiles" role="group" aria-label="Wandart">
            {WALLS.map((w) => <button key={w.id} type="button" className={`choice-btn ${wall === w.id ? 'on' : ''}`} aria-pressed={wall === w.id} data-wall={w.id} title={w.text} onClick={() => setWall(w.id)}>{w.title}</button>)}
          </div>
          {wall && <p className="small muted">{WALLS.find((w) => w.id === wall)!.text} {WALLS.find((w) => w.id === wall)!.drill}</p>}
        </div>
      )}

      {res?.error && <Notice kind="error">{res.error}</Notice>}
      {plan && adv && pr && (
        <div className="fx-sec" data-fx-plan>
          <span className="field-label">3. So befestigen</span>
          <div className="fx-plan">
            <div className="fx-count">
              <span className="small muted">{custom === null ? 'Vorschlag' : 'Eigene Wahl'}</span>
              <strong data-fx-total>{plan.total} Dübel</strong>
              <span className="small">{plan.bottom ? `${plan.top} oben, ${plan.bottom} unten` : plan.top > 1 ? `${plan.top} in einer Reihe` : 'ein Punkt'}</span>
              <div className="fx-step" role="group" aria-label="Anzahl je Reihe ändern">
                <button type="button" className="btn small" aria-label="Weniger Dübel" disabled={plan.top <= 1} onClick={() => setCustom(plan.top - 1)}>−</button>
                <button type="button" className="btn small" aria-label="Mehr Dübel" disabled={plan.top >= 20} onClick={() => setCustom(plan.top + 1)}>+</button>
                {custom !== null && <button type="button" className="btn small ghost" onClick={() => setCustom(null)}>Vorschlag</button>}
              </div>
            </div>
            <FixSketch plan={plan} B={B} H={H} T={T} mount={pr.mount} front={front} />
          </div>
          <div className="fx-loads">
            <span><span className="small muted">Gewicht</span><strong>{fmt(kg, 1)} kg</strong></span>
            {pr.mount !== 'decke' && <span><span className="small muted">nach unten je Punkt</span><strong>{fmt(adv.shear / 9.81, 1)} kg</strong></span>}
            {adv.tension > 0 && <span data-fx-pull><span className="small muted">{pr.mount === 'decke' ? 'Zug je Punkt' : 'Zug je oberem Punkt'}</span><strong>{fmt(adv.tension / 9.81, 1)} kg</strong></span>}
            <span><span className="small muted">Last je Punkt etwa</span><strong>{fmt(adv.perPointKg, 1)} kg</strong></span>
          </div>
          {pr.mount === 'ragt' && adv.leverFactor > 0 && <p className="small">Hebelwirkung: Die oberen Dübel ziehen zusammen etwa das <strong>{fmt(adv.leverFactor, 1)}-Fache</strong> des Gewichts aus der Wand. {adv.leverFactor > 1 ? 'Je höher das Teil und je näher das Gewicht an der Wand, desto kleiner wird das.' : ''}</p>}
          <p className="small">Last je Punkt – {LOAD_LABEL[adv.cls]}.</p>
          {!plan.reachedTarget && custom === null && <Notice kind="warn">Auch mit {plan.total} Punkten bleibt die Last je Punkt hoch. Hier eher eine Schiene/Leiste über mehrere Punkte, eine Abstützung unten oder einen Schwerlast-Befestiger nehmen – und das Datenblatt prüfen.</Notice>}
          <div className="fx-recs">
            {[...adv.products, ...adv.glue].map((p) => {
              const c = catalogFor(p);
              return (
                <div key={p.id} className="fx-rec" data-rec={p.id}>
                  <div className="grow"><strong>{p.name}</strong><span className="small muted"> · {p.kind}</span><p className="small">{p.how}</p>
                    {alternativesFor(p).length > 0 && <div className="fx-alt"><span className="small muted">Auch von:</span>{alternativesFor(p).map((a) => <button key={a.id} type="button" className="sl-brand" data-alt={a.id} onClick={() => onPick(a)}>{a.name}</button>)}</div>}
                  </div>
                  <button type="button" className="btn primary" onClick={() => take(p)}><Plus size={16} /> {c?.sizes?.length ? 'Größe wählen' : 'Auf die Liste'}</button>
                </div>
              );
            })}
          </div>
          {adv.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
          <details className="small"><summary>Rechenweg</summary><ul>{plan.steps.map((x) => <li key={x}>{x}</li>)}</ul></details>
          <p className="small muted">Anzahl, Abstand ({fmt(EDGE / 10, 0)} cm Rand, höchstens {fmt(MAX_SPACING / 10, 0)} cm zwischen den Punkten) und Gewichtsschätzung sind Richtwerte der App. Ob der Dübel die Last trägt, steht in der Montageanleitung bzw. Zulassung des Herstellers – das ist eine Auswahlhilfe, kein Nachweis. Schraube passend zum Dübel laut Packung.</p>
          <p className="small"><Link to="/gewinde?teil=duebel"><BookOpen size={14} /> Ausführlich im Dübel-Berater (mit 3D-Skizze und Datenblatt-Vergleich)</Link></p>
        </div>
      )}
      {step > 1 && <button type="button" className="btn ghost small" onClick={() => { if (wall) setWall(null); else setPreset(null); }}><ArrowLeft size={14} /> Zurück</button>}
    </div>
  );
}
