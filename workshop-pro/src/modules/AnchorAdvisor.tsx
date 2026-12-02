import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink, Pencil, ShoppingCart } from 'lucide-react';
import { checkLoad, CLASS_LIMITS } from '../calc/anchorAdvisor';
import { pickScrew, plugMounting, screwChoices } from '../calc/anchors';
import { EDGE, FIX_OBJECT_DEFAULT, MAX_SPACING, objectFromPreset, planObject, type FixObject } from '../calc/fixingPlan';
import { CalcError, fmt } from '../core/num';
import type { CatalogItem } from '../data/bauCatalog';
import { FISCHER, GLUE_STEPS, PLUG_SIZES, WALLS, type FischerProduct, type WallId } from '../data/fischerAnchors';
import { searchUrl } from '../store/references';
import { settingsStore } from '../store/settings';
import { addListItem, createShopList, FREE_SOURCE, shoppingStore } from '../store/shopping';
import { useModuleState } from '../store/useModuleState';
import { Anchor3D, Lever3D } from '../ui/Anchor3D';
import { StepLabel } from '../ui/CalcPicker';
import { Card, Errors, Notice, NumField, SaveBar, Stat, Steps } from '../ui/components';
import { reward } from '../ui/reward';
import { MeshPortrait } from '../ui/BitPortrait';
import { buildAnchor } from '../ui/parts';
import { AltBrands, catalogFor, freeName, PlanCount, PresetTiles, SizeWeightFields } from './fixingParts';

const ANCHOR_PICS: Record<string, ReturnType<typeof buildAnchor>> = Object.fromEntries(['plug', 'long', 'toggle', 'metal', 'screwin', 'bolt', 'concrete-screw', 'glue', 'spiral', 'none'].map((l) => [l, buildAnchor(l, 0.6)]));

interface AdvisorState extends FixObject { wall: WallId; chosen: boolean; product: string; sheet: number; size: number; screw: number; fixture: number; nonBearing: number }
const DEFAULTS: AdvisorState = { ...FIX_OBJECT_DEFAULT, wall: 'beton', chosen: false, product: '', sheet: NaN, size: 8, screw: NaN, fixture: 19, nonBearing: 0 };
const CLASS_TEXT = { leicht: 'leicht', mittel: 'mittel', schwer: 'schwer' } as const;
/** Eigene Liste für Befestigungsmaterial aus dem Dübel-Berater. */
export const ADVISOR_LIST_TITLE = 'Befestigung (Dübel-Berater)';
const DEPT = 'Schrauben, Dübel & Beschläge';
const n1 = (v: number) => String(v).replace('.', ',');

/**
 * Dübel-Berater (ausführlich): Wand → Teil (gemeinsame Beispiele, Maße, Gewicht) → Dübelanzahl aus den Maßen
 * (`planFixings`, änderbar) → fischer-Vorschläge mit 3D-Skizze → Bohrloch und Schraube → Datenblattwert vergleichen.
 * Der Befestigungsberater im Einkaufszettel ist die kompakte Ansicht desselben Ablaufs (FixingAdvisor).
 */
export const ANCHOR_MODULE = 'duebel-berater';
export function AnchorAdvisor() {
  const { state: s, patch } = useModuleState<AdvisorState>(ANCHOR_MODULE, DEFAULTS);
  const [shopped, setShopped] = useState<{ id: string; names: string[] } | null>(null);
  const wall = WALLS.find((w) => w.id === s.wall) ?? WALLS[0];
  const res = useMemo(() => planObject(s, wall.id), [s, wall.id]);
  const plan = res.plan;
  const r = plan?.advice ?? null;
  const all = r ? [...r.products, ...r.glue] : [];
  const product = all.find((p) => p.id === s.product) ?? all[0];
  let check: ReturnType<typeof checkLoad> | null = null;
  if (r && Number.isFinite(s.sheet) && s.sheet > 0) check = checkLoad(r.perPoint, s.sheet);

  // Bohrloch und Schraube – die einzige Rechnung dafür (calc/anchors.ts), mit gewählter Schraubendicke
  const sz = PLUG_SIZES.find((x) => x.d === s.size) ?? PLUG_SIZES[2];
  const screws = screwChoices(sz.d);
  const screw = pickScrew(sz.d, s.screw);
  let m: ReturnType<typeof plugMounting> | null = null, mErr = '';
  try { m = plugMounting({ plug: sz.d, plugLength: sz.l, screw, fixture: s.fixture, nonBearing: s.nonBearing }); } catch (e) { if (e instanceof CalcError) mErr = e.message; else throw e; }
  const isPlug = product?.look === 'plug';

  const shop = (p: FischerProduct | null, alt?: CatalogItem) => {
    if (!plan) return;
    const lists = shoppingStore.get();
    const list = lists.find((l) => l.title === ADVISOR_LIST_TITLE && l.source === FREE_SOURCE) ?? createShopList(ADVISOR_LIST_TITLE, { projectId: settingsStore.get().activeProjectId ?? null });
    const detail = `${plan.total} Befestigungspunkte, ${wall.title}`;
    const names: string[] = [];
    const add = (name: string, qty: number, unit: string, group: string, d = detail) => { addListItem(list.id, { name, qty, unit, group, detail: d }); names.push(`${n1(qty)} ${unit} ${name}`); };
    if (alt) add(alt.name, plan.total, 'Stück', alt.dept);
    else if (p?.glue) add(p.name, 1, 'Kartusche', DEPT, `für ${plan.total} Befestigungspunkte, ${wall.title} – Ankerstangen${wall.id === 'lochstein' ? ' und Siebhülsen' : ''} passend laut Datenblatt dazu`);
    else if (p) {
      const c = catalogFor(p);
      const base = c?.name ?? freeName(p);
      if (p.look === 'plug') {
        add(`${base} ${sz.d} × ${sz.l} mm`, plan.total, 'Stück', c?.dept ?? DEPT);
        if (m?.screwLength) add(`Schraube Ø ${n1(screw)} × ${m.screwLength} mm`, plan.total, 'Stück', DEPT, `passend zum Dübel ${sz.d} × ${sz.l} mm`);
      } else add(base, plan.total, 'Stück', c?.dept ?? DEPT);
    }
    setShopped({ id: list.id, names });
    reward('tick', 'Auf dem Einkaufszettel');
  };

  if (!s.chosen) {
    return (
      <Card className="no-print">
        <div className="wizard-step calc-picker">
          <StepLabel n={1}>In welche Wand soll der Dübel?</StepLabel>
          <div className="calc-group"><div className="pick-grid">
            {WALLS.map((w) => (
              <button key={w.id} type="button" aria-label={w.title} className={`pick pick-big ${w.id === s.wall ? 'active' : ''}`} onClick={() => { reward('tick'); patch({ wall: w.id as WallId, chosen: true, product: '' }); }}>
                <span className="pick-thumb" aria-hidden><Anchor3D thumb wall={w.id} /></span>
                <span className="pick-text"><strong>{w.title}</strong><span className="muted small">{w.text}</span></span>
                <ChevronRight size={18} aria-hidden />
              </button>
            ))}
          </div></div>
          <p className="muted small">Nicht sicher? Probebohrung an unauffälliger Stelle: Bohrmehl und Bohrgefühl verraten die Wand.</p>
        </div>
      </Card>
    );
  }
  return (
    <>
      <Card className="no-print">
        <div className="wizard-step picked">
          <StepLabel n={1} done>Wand: <strong>{wall.title}</strong></StepLabel>
          <button type="button" className="btn small" onClick={() => patch({ chosen: false })}><Pencil size={15} aria-hidden /> Ändern</button>
        </div>
        <p className="muted small" style={{ margin: '0.6rem 0 0' }}>{wall.drill}</p>
      </Card>

      <Card>
        <StepLabel n={2}>Was hängst du auf?</StepLabel>
        <div className="no-print" style={{ marginBottom: '0.8rem' }}>
          <PresetTiles value={s.preset} onPick={(x) => patch(objectFromPreset(x))} onOwn={() => patch({ preset: null, kind: 'frei', estimate: false, custom: null })} />
        </div>
        <SizeWeightFields o={s} patch={patch} estimate={res.estimate} estimateError={res.error} />
        <p className="muted small">Aus Breite und Höhe schlägt die App vor, wie viele Dübel es braucht und wo sie sitzen – ändern kannst du die Anzahl im nächsten Schritt.</p>
      </Card>

      {res.planError && <Errors errors={[res.planError]} />}

      {r && plan && (
        <Card>
          <StepLabel n={3}>Dübelarten für deine Wand</StepLabel>
          <PlanCount plan={plan} o={s} onCustom={(n) => patch({ custom: n })} />
          <div className="stats">
            <Stat primary label="Last je Dübel" value={`${fmt(r.perPointKg, 1)} kg`} sub={`= ${fmt(r.perPoint / 1000, 2)} kN`} />
            <Stat label="Einstufung" value={CLASS_TEXT[r.cls]} sub={`Sortierhilfe der App: bis ${String(CLASS_LIMITS.leicht / 1000).replace('.', ',')} kN leicht, bis ${String(CLASS_LIMITS.mittel / 1000).replace('.', ',')} kN mittel`} />
            {r.tension > 0 && <Stat label={s.mount === 'decke' ? 'Zug aus der Decke' : 'davon Zug aus der Wand'} value={`${fmt(r.tension / 9.81, 1)} kg`} sub={s.mount === 'decke' ? 'je Dübel – das ganze Gewicht' : `je oberem Dübel (${r.topPoints} oben)`} />}
            {r.leverFactor > 0 && <Stat label="Hebelwirkung" value={`${fmt(r.leverFactor, 2)} ×`} sub="Zug oben als Vielfaches des Gewichts" />}
          </div>
          {s.mount === 'ragt' && r.lever > 0 && <Lever3D depth={s.T} height={plan.arm} lever={r.lever} weightKg={res.kg} tensionKg={r.tension / 9.81} topPoints={r.topPoints} factor={r.leverFactor} />}
          {!plan.reachedTarget && s.custom === null && <Notice kind="warn">Auch mit {plan.total} Punkten bleibt die Last je Punkt hoch. Hier eher eine Schiene/Leiste über mehrere Punkte, eine Abstützung unten oder einen Schwerlast-Befestiger nehmen – und das Datenblatt prüfen.</Notice>}
          {r.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
          {r.products.length > 0 && ['gipskarton', 'lochstein', 'porenbeton', 'wdvs', 'blech'].includes(s.wall) && r.cls !== 'leicht' && <Notice kind="warn">In Hohlraum-, Loch- und weichen Baustoffen sind die zulässigen Lasten je Dübel oft deutlich kleiner als in Beton. Die Liste zeigt nur Dübelarten, die der Hersteller für diesen Untergrund führt – ob deine Last zulässig ist, steht ausschließlich im Datenblatt des Produkts (Plattenstärke, Lastrichtung, Randabstand).</Notice>}
          {r.products.length > 0 && (
            <>
              <h3 className="sub-h">Dübel zum Einschrauben</h3>
              <div className="pick-grid no-print">
                {r.products.map((p) => (
                  <button key={p.id} type="button" data-product={p.id} className={`pick anchor-pick ${product?.id === p.id ? 'active' : ''}`} onClick={() => patch({ product: p.id })}>
                    <span className="part-mini" aria-hidden><MeshPortrait thumb sweeps={ANCHOR_PICS[p.look]} label="" kind={p.look} /></span><span className="pick-text"><strong>{p.name}</strong><span className="muted small">{p.kind}</span></span>
                  </button>
                ))}
              </div>
            </>
          )}
          {r.glue.length > 0 && (
            <>
              <h3 className="sub-h">Einkleben mit Zwei-Komponenten-Mörtel</h3>
              <div className="pick-grid no-print">
                {r.glue.map((p) => (
                  <button key={p.id} type="button" data-product={p.id} className={`pick anchor-pick glue ${product?.id === p.id ? 'active' : ''}`} onClick={() => patch({ product: p.id })}>
                    <span className="part-mini" aria-hidden><MeshPortrait thumb sweeps={ANCHOR_PICS[p.look]} label="" kind={p.look} /></span><span className="pick-text"><strong>{p.name}</strong><span className="muted small">{p.kind}</span></span>
                  </button>
                ))}
              </div>
            </>
          )}
          {!wall.glue && r.cls !== 'leicht' && <p className="muted small">Einkleben ist in dieser Wand nicht möglich – der Mörtel braucht festen Stein um das Bohrloch.</p>}
          {wall.glue && r.cls === 'leicht' && <p className="muted small">Einkleben geht in dieser Wand auch, lohnt sich bei so leichter Last aber nicht.</p>}
          {product && (
            <div className="anchor-detail">
              <Anchor3D wall={s.wall} product={product} />
              {product.glue && <><h3 className="sub-h">So wird eingeklebt</h3><ol className="glue-steps">{GLUE_STEPS.map((t) => <li key={t}>{t}</li>)}</ol></>}
              <p className="muted small">{product.verified ? 'Eignung für diese Wandart aus fischer-Unterlagen (Recherche 11/2026).' : 'Beispiel aus Fachwissen, nicht gegen Herstellerunterlagen geprüft.'} Schematische Skizze. Die App nennt bewusst keine Tragfähigkeit – die steht im Datenblatt.</p>
              <div className="fx-shop no-print">
                <button type="button" className="btn primary" data-shop={product.id} onClick={() => shop(product)}><ShoppingCart size={16} /> {isPlug ? `${plan.total} × ${sz.d} × ${sz.l} mm samt Schrauben auf die Liste` : product.glue ? 'Mörtel auf die Liste' : `${plan.total} Stück auf die Liste`}</button>
              </div>
              <div className="no-print"><AltBrands p={product} onPick={(c) => shop(null, c)} /></div>
              {shopped && <p className="small fx-done" data-shopped>Auf der Liste „{ADVISOR_LIST_TITLE}“: {shopped.names.join(' · ')} – <Link to={`/einkauf?liste=${shopped.id}`}>zum Einkaufszettel</Link></p>}
            </div>
          )}
          <Steps formula={['Querlast je Punkt = Gewichtskraft / Punkte', 'Hebelarm = halbe Ausladung (Gewicht verteilt) bzw. ganze Ausladung (Gewicht vorn)', 'Hebelhöhe = Höhe − Randabstand oben, Drehpunkt an der Unterkante', 'Zug je oberem Punkt = Gewichtskraft · Hebelarm / (Hebelhöhe · obere Punkte)', 'Maßgebend = √(Quer² + Zug²); an der Decke: Zug = Gewichtskraft / Punkte']} steps={plan.steps} source={`Anzahl und Abstand (${fmt(EDGE / 10, 0)} cm Rand, höchstens ${fmt(MAX_SPACING / 10, 0)} cm zwischen den Punkten) sowie die Gewichtsschätzung sind Richtwerte der App – kein Nachweis.`} />
        </Card>
      )}

      {r && product && isPlug && (
        <Card>
          <StepLabel n={4}>Größe, Bohrer und Schraube</StepLabel>
          <div className="field">
            <span className="field-label">Dübelgröße (Durchmesser × Länge)</span>
            <div className="choice-row" role="group" aria-label="Dübelgröße">
              {PLUG_SIZES.map((x) => <button key={x.d} type="button" className={`choice-btn ${x.d === sz.d ? 'on' : ''}`} aria-pressed={x.d === sz.d} onClick={() => patch({ size: x.d })}>{x.d} × {x.l}</button>)}
            </div>
          </div>
          {screws.length > 0 && (
            <div className="field" style={{ marginTop: '0.8rem' }}>
              <span className="field-label">Schraubendicke</span>
              <div className="choice-row" role="group" aria-label="Schraubendicke">
                {screws.map((d) => <button key={d} type="button" className={`choice-btn ${d === screw ? 'on' : ''}`} aria-pressed={d === screw} data-screw={d} onClick={() => patch({ screw: d })}>Ø {n1(d)} mm</button>)}
              </div>
              <span className="muted small">Steht auf der Schraubenpackung (z. B. „5 × 60“ = 5 mm dick). {Number.isFinite(s.screw) && s.screw === screw ? '' : 'Vorausgewählt ist die dickste passende – das ergibt die längste, also sichere Mindestlänge.'}</span>
            </div>
          )}
          <div className="form-grid" style={{ marginTop: '0.8rem' }}>
            <NumField label="Dicke des Teils an der Schraube" length value={s.fixture} onChange={(v) => patch({ fixture: v })} help="Z. B. Rückwand des Schranks, Lasche, Latte." />
            <NumField label="Putz, Fliesen oder Dämmung davor" length value={s.nonBearing} onChange={(v) => patch({ nonBearing: v })} help="Trägt nicht – der Dübel muss ganz im festen Stein sitzen." />
          </div>
          {mErr && <Errors errors={[mErr]} />}
          {m && (
            <>
              <div className="stats">
                <Stat primary label="Bohrer" value={`Ø ${fmt(m.drill, 0)} mm`} sub={`mindestens ${fmt(m.drillDepth, 0)} mm tief${s.nonBearing > 0 ? ' ab Wandoberfläche' : ''}`} />
                <Stat primary label="Schraube" value={`Ø ${n1(screw)} mm`} sub={m.screwLength ? `Länge ${fmt(m.screwLength, 0)} mm (mindestens ${fmt(m.minScrew, 0)} mm)` : `mindestens ${fmt(m.minScrew, 0)} mm lang`} />
              </div>
              {m.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
              <Steps formula={['Bohrlochtiefe = Dübellänge + 10 mm (+ Putz/Fliesen/Dämmung)', 'Schraubenlänge ≥ Dübellänge + Anbauteil + Putz/Fliesen/Dämmung + 1 × Schraubendurchmesser']} steps={[`Bohrlochtiefe = ${sz.l} + 10 + ${fmt(s.nonBearing, 0)} = ${fmt(m.drillDepth, 0)} mm`, `Schraubenlänge ≥ ${sz.l} + ${fmt(s.fixture, 0)} + ${fmt(s.nonBearing, 0)} + ${n1(screw)} = ${fmt(m.minScrew, 0)} mm → nächste übliche Länge ${m.screwLength ? `${m.screwLength} mm` : '–'}`]} source="Verbreitete Herstellerregeln für Kunststoffdübel; die Angaben auf der Packung haben Vorrang." />
            </>
          )}
          <p className="muted small">Größer ist nicht automatisch besser: Der Dübel muss zur Schraube und zur Wanddicke passen. Übliche Größen – maßgeblich sind die Angaben auf der Packung.</p>
        </Card>
      )}

      {r && product && product.look !== 'none' && (
        <Card className="no-print">
          <StepLabel n={isPlug ? 5 : 4}>Trägt der Dübel das?</StepLabel>
          <p>Schau im Datenblatt oder auf der Packung nach der <strong>empfohlenen Last</strong> für deine Dübelgröße in <strong>{wall.title}</strong> und trag sie hier ein.</p>
          <div className="form-grid">
            <NumField label={`Empfohlene Last laut Datenblatt (${product.name})`} unit="kN" allowEmpty value={s.sheet} onChange={(v) => patch({ sheet: v })} help="1 kN entspricht etwa 100 kg. Bei Zug aus der Wand den Wert für Zuglast nehmen." />
          </div>
          <p><a className="btn" href={searchUrl(`${product.name} empfohlene Lasten ${wall.title} Datenblatt`)} target="_blank" rel="noreferrer noopener"><ExternalLink size={16} /> Datenblatt suchen</a></p>
          {check && (check.ok
            ? <Notice>Passt: Du nutzt {fmt(check.usage, 0)} % der empfohlenen Last je Dübel. Rand- und Achsabstände aus dem Datenblatt trotzdem einhalten.</Notice>
            : <Notice kind="error">Zu viel: {fmt(check.usage, 0)} % der empfohlenen Last. Mehr Befestigungspunkte, einen größeren Dübel oder Einkleben wählen.</Notice>)}
        </Card>
      )}
      <SaveBar moduleId={ANCHOR_MODULE} defaultTitle="Dübel-Berater" input={s} />
    </>
  );
}
export const ADVISOR_PRODUCT_COUNT = FISCHER.length;
