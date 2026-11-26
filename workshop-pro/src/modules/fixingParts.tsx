/**
 * Gemeinsame Bausteine für den Dübel-Berater (ausführlich, Tab „Dübel & Anker“) und den Befestigungsberater im
 * Einkaufszettel (kompakt): Beispiele, Maße & Gewicht, Dübelanzahl mit Skizze, Katalog-Zuordnung und andere Hersteller.
 * Beide nutzen denselben Ablauf: Teil (Beispiel oder eigene Maße) → Wand → `planObject` (Anzahl, Lage, Hebel) → Produkte.
 */
import type { Mount } from '../calc/anchorAdvisor';
import { MATERIAL_LABEL, type FixingPlan, type FixObject, type Material, type WeightResult } from '../calc/fixingPlan';
import { fmt } from '../core/num';
import { CATALOG, searchCatalog, type CatalogItem } from '../data/bauCatalog';
import type { FischerProduct } from '../data/fischerAnchors';
import { FIX_PRESETS, type FixPreset } from '../data/fixPresets';
import { Notice, NumInput } from '../ui/components';
import './fixing.css';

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

export function catalogFor(p: FischerProduct): CatalogItem | null {
  const name = MAP[p.id] ?? p.name.replace(/\s*\(.*\)$/, '');
  return CATALOG.find((c) => c.name === name) ?? searchCatalog(name, 3).find((c) => c.name.toLowerCase().startsWith(name.toLowerCase())) ?? null;
}
export function alternativesFor(p: FischerProduct): CatalogItem[] {
  const q = ALT[p.id];
  if (!q) return [];
  const own = catalogFor(p)?.id;
  return searchCatalog(q, 25).filter((c) => c.id !== own && c.brand && c.brand.toLowerCase() !== 'fischer').filter((c, i, a) => a.findIndex((x) => x.brand === c.brand) === i).slice(0, 5);
}
/** Name für die Einkaufsliste, wenn das Produkt nicht in der Datenbank steht. */
export const freeName = (p: FischerProduct) => p.name.replace(/\s*\(herstellerneutral\)/i, '');

/** „Auch von:“ – gleiche Art von anderen Herstellern. */
export function AltBrands({ p, onPick }: { p: FischerProduct; onPick: (c: CatalogItem) => void }) {
  const alts = alternativesFor(p);
  if (alts.length === 0) return null;
  return <div className="fx-alt"><span className="small muted">Auch von:</span>{alts.map((a) => <button key={a.id} type="button" className="fx-brand" data-alt={a.id} onClick={() => onPick(a)}>{a.name}</button>)}</div>;
}

/** Beispiele (gemeinsame Liste FIX_PRESETS) plus „Eigenes Teil“. */
export function PresetTiles({ value, onPick, onOwn }: { value: string | null | undefined; onPick: (p: FixPreset) => void; onOwn: () => void }) {
  return (
    <div className="fx-tiles" role="group" aria-label="Was befestigen">
      {FIX_PRESETS.map((x) => <button key={x.id} type="button" className={`choice-btn ${value === x.id ? 'on' : ''}`} aria-pressed={value === x.id} data-fx={x.id} onClick={() => onPick(x)}>{x.label}</button>)}
      <button type="button" className={`choice-btn ${value === null ? 'on' : ''}`} aria-pressed={value === null} data-fx="eigen" onClick={onOwn}>Eigenes Teil</button>
    </div>
  );
}

const MOUNTS: { id: Mount; label: string }[] = [{ id: 'flach', label: 'Flach an der Wand' }, { id: 'ragt', label: 'Ragt in den Raum' }, { id: 'decke', label: 'Hängt an der Decke' }];

/** Wie hängt es, wie groß, wie schwer? Gewicht direkt oder aus den Maßen geschätzt (Richtwert). */
export function SizeWeightFields({ o, patch, estimate, estimateError }: { o: FixObject; patch: (p: Partial<FixObject>) => void; estimate: WeightResult | null; estimateError?: string | null }) {
  const canEstimate = o.kind !== 'frei';
  const depthLabel = o.kind === 'korpus' || o.kind === 'regal' ? 'Tiefe (steht raus)' : 'Steht von der Wand ab';
  return (
    <div className="fx-sec" data-fx-size>
      <div className="choice-row" role="group" aria-label="Wie hängt es?">
        {MOUNTS.map((m) => <button key={m.id} type="button" className={`choice-btn ${o.mount === m.id ? 'on' : ''}`} aria-pressed={o.mount === m.id} data-mount={m.id} onClick={() => patch({ mount: m.id, custom: null })}>{m.label}</button>)}
      </div>
      <div className="fx-nums">
        <label><span className="small muted">Breite</span><NumInput value={o.B} length ariaLabel="Breite" onChange={(v) => patch({ B: v, custom: null })} /></label>
        <label><span className="small muted">{o.mount === 'decke' ? 'Länge' : 'Höhe'}</span><NumInput value={o.H} length ariaLabel="Höhe" onChange={(v) => patch({ H: v, custom: null })} /></label>
        {o.mount === 'ragt' && <label><span className="small muted">{depthLabel}</span><NumInput value={o.T} length ariaLabel="Ausladung" onChange={(v) => patch({ T: v })} /></label>}
      </div>
      {o.mount === 'ragt' && (
        <div className="choice-row" role="group" aria-label="Wo sitzt das Gewicht?">
          <button type="button" className={`choice-btn ${!o.front ? 'on' : ''}`} aria-pressed={!o.front} onClick={() => patch({ front: false })}>Gleichmäßig verteilt</button>
          <button type="button" className={`choice-btn ${o.front ? 'on' : ''}`} aria-pressed={o.front} data-front onClick={() => patch({ front: true })}>Ganz vorn</button>
        </div>
      )}
      {o.mount === 'ragt' && <p className="small muted">Ausladung: Tiefe des Regals oder Schranks, beim Schwenkarm die ausgezogene Länge. Gewicht ganz vorn: Haken, Halter, TV-Arm.</p>}
      {canEstimate && (
        <div className="choice-row" role="group" aria-label="Gewicht bestimmen">
          <button type="button" className={`choice-btn ${o.estimate ? 'on' : ''}`} aria-pressed={o.estimate} data-estimate onClick={() => patch({ estimate: true })}>Aus den Maßen schätzen</button>
          <button type="button" className={`choice-btn ${!o.estimate ? 'on' : ''}`} aria-pressed={!o.estimate} data-direct onClick={() => patch({ estimate: false })}>Gewicht selbst eingeben</button>
        </div>
      )}
      {o.estimate && canEstimate ? (
        <>
          <div className="fx-nums">
            <label><span className="small muted">Material</span>
              <select value={o.material} aria-label="Material" onChange={(e) => patch({ material: e.target.value as Material })}>{MATS.map((m) => <option key={m} value={m}>{MATERIAL_LABEL[m]}</option>)}</select>
            </label>
            <label><span className="small muted">Stärke</span><NumInput value={o.thickness} unit="mm" ariaLabel="Materialstärke" onChange={(v) => patch({ thickness: v })} /></label>
            {(o.kind === 'korpus' || o.kind === 'regal') && <label><span className="small muted">{o.kind === 'regal' ? 'Bretter' : 'Fachböden'}</span><NumInput value={o.shelves} ariaLabel="Fachböden" onChange={(v) => patch({ shelves: v })} /></label>}
            {o.kind !== 'spiegel' && <label><span className="small muted">Inhalt grob</span><NumInput value={o.content} unit="kg" ariaLabel="Inhalt" onChange={(v) => patch({ content: v })} /></label>}
            {o.kind === 'korpus' && <label className="fx-check"><input type="checkbox" checked={o.doors} onChange={(e) => patch({ doors: e.target.checked })} /> <span className="small">mit Türen</span></label>}
          </div>
          {estimateError && <Notice kind="error">{estimateError}</Notice>}
          {estimate && <p className="small" data-fx-weight>Geschätzt <strong>{fmt(estimate.total, 1)} kg</strong> <span className="muted">({estimate.steps.join(' · ')})</span></p>}
          {o.kind !== 'spiegel' && <p className="small muted">Inhalt grob: Bücher ca. 1 kg je 2–3 cm Buchrücken, Geschirr deutlich mehr – lieber großzügig schätzen.</p>}
        </>
      ) : (
        <div className="fx-nums">
          <label><span className="small muted">Gewicht samt Inhalt</span><NumInput value={o.weight} unit="kg" ariaLabel="Gewicht" onChange={(v) => patch({ weight: v })} /></label>
          <span className="small muted">{o.preset ? 'Beispielwert – bitte auf euer Teil anpassen. ' : ''}Lieber großzügig schätzen; im Zweifel abwiegen (Personenwaage: mit und ohne Teil).</span>
        </div>
      )}
    </div>
  );
}

const cm = (mm: number) => fmt(mm / 10, 0);

/** Vorgeschlagene Dübelanzahl mit −/+ und maßstäblicher Skizze. */
export function PlanCount({ plan, o, onCustom }: { plan: FixingPlan; o: FixObject; onCustom: (top: number | null) => void }) {
  return (
    <div className="fx-plan">
      <div className="fx-count">
        <span className="small muted">{o.custom === null ? 'Vorschlag aus den Maßen' : 'Eigene Wahl'}</span>
        <strong data-fx-total>{plan.total} Dübel</strong>
        <span className="small">{plan.bottom ? `${plan.top} oben, ${plan.bottom} unten` : plan.top > 1 ? `${plan.top} in einer Reihe` : 'ein Punkt'}</span>
        <div className="fx-step" role="group" aria-label="Anzahl je Reihe ändern">
          <button type="button" className="btn small" aria-label="Weniger Dübel" disabled={plan.top <= 1} onClick={() => onCustom(plan.top - 1)}>−</button>
          <button type="button" className="btn small" aria-label="Mehr Dübel" disabled={plan.top >= 20} onClick={() => onCustom(plan.top + 1)}>+</button>
          {o.custom !== null && <button type="button" className="btn small ghost" onClick={() => onCustom(null)}>Vorschlag</button>}
        </div>
      </div>
      <FixSketch plan={plan} B={o.B} H={o.H} T={o.mount === 'ragt' ? o.T : 0} mount={o.mount} front={o.front} />
    </div>
  );
}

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
