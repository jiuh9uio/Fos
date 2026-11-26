import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink, Pencil, ShoppingCart } from 'lucide-react';
import { advise, checkLoad, CLASS_LIMITS, type AdvisorInput } from '../calc/anchorAdvisor';
import { plugMounting } from '../calc/anchors';
import { CalcError, fmt } from '../core/num';
import { PLUG_SCREW } from '../data/anchorData';
import { FISCHER, GLUE_STEPS, PLUG_SIZES, WALLS, type WallId } from '../data/fischerAnchors';
import { searchUrl } from '../store/references';
import { useModuleState } from '../store/useModuleState';
import { Anchor3D, Lever3D } from '../ui/Anchor3D';
import { StepLabel } from '../ui/CalcPicker';
import { Card, Errors, Notice, NumField, Stat, Steps } from '../ui/components';
import { reward } from '../ui/reward';
import { MeshPortrait } from '../ui/BitPortrait';
import { buildAnchor } from '../ui/parts';

const ANCHOR_PICS: Record<string, ReturnType<typeof buildAnchor>> = Object.fromEntries(['plug', 'long', 'toggle', 'metal', 'screwin', 'bolt', 'concrete-screw', 'glue', 'spiral', 'none'].map((l) => [l, buildAnchor(l, 0.6)]));

interface AdvisorState extends AdvisorInput { chosen: boolean; product: string; sheet: number; size: number; fixture: number; nonBearing: number }
const DEFAULTS: AdvisorState = { wall: 'beton', weight: 20, points: 2, mount: 'flach', depth: 300, front: false, height: 400, chosen: false, product: '', sheet: NaN, size: 8, fixture: 19, nonBearing: 0 };
const PRESETS: { label: string; p: Partial<AdvisorState> }[] = [
  { label: 'Bild / Spiegel', p: { weight: 5, points: 2, mount: 'flach' } },
  { label: 'Wandregal', p: { weight: 25, points: 4, mount: 'ragt', depth: 240, front: false, height: 200 } },
  { label: 'Hängeschrank', p: { weight: 40, points: 4, mount: 'ragt', depth: 360, front: false, height: 600 } },
  { label: 'Fernseher am Arm', p: { weight: 20, points: 4, mount: 'ragt', depth: 400, front: true, height: 300 } },
  { label: 'Heizkörper', p: { weight: 40, points: 4, mount: 'ragt', depth: 120, front: false, height: 500 } },
  { label: 'Lampe an der Decke', p: { weight: 4, points: 2, mount: 'decke' } },
];
const CLASS_TEXT = { leicht: 'leicht', mittel: 'mittel', schwer: 'schwer' } as const;

/** Dübel-Berater als Konfigurator: Wand → Last → Vorschläge (fischer) → mit Datenblatt prüfen. */
export function AnchorAdvisor() {
  const { state: s, patch } = useModuleState<AdvisorState>('duebel-berater', DEFAULTS);
  const wall = WALLS.find((w) => w.id === s.wall) ?? WALLS[0];
  let r: ReturnType<typeof advise> | null = null, error = '';
  try { r = advise({ ...s, top: Number.isFinite(s.top as number) ? s.top : undefined }); } catch (e) { if (e instanceof CalcError) error = e.message; else throw e; }
  const all = r ? [...r.products, ...r.glue] : [];
  const product = all.find((p) => p.id === s.product) ?? all[0];
  let check: ReturnType<typeof checkLoad> | null = null;
  if (r && Number.isFinite(s.sheet) && s.sheet > 0) check = checkLoad(r.perPoint, s.sheet);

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
        <div className="choice-row no-print" role="group" aria-label="Beispiele">
          {PRESETS.map((p) => <button key={p.label} type="button" className="choice-btn" onClick={() => patch(p.p)}>{p.label}</button>)}
        </div>
        <div className="form-grid" style={{ marginTop: '0.9rem' }}>
          <NumField label="Gewicht mit Inhalt" unit="kg" value={s.weight} onChange={(v) => patch({ weight: v })} help="Lieber großzügig schätzen: Schrank plus alles, was hineinkommt." />
          <NumField label="Befestigungspunkte" value={s.points} onChange={(v) => patch({ points: v })} help="Wie viele Dübel insgesamt." />
          <div className="field">
            <span className="field-label">Wie hängt es?</span>
            <div className="choice-row" role="group" aria-label="Wie hängt es?">
              <button type="button" className={`choice-btn ${s.mount === 'flach' ? 'on' : ''}`} aria-pressed={s.mount === 'flach'} onClick={() => patch({ mount: 'flach' })}>Flach an der Wand</button>
              <button type="button" className={`choice-btn ${s.mount === 'ragt' ? 'on' : ''}`} aria-pressed={s.mount === 'ragt'} onClick={() => patch({ mount: 'ragt' })}>Ragt in den Raum</button>
              <button type="button" className={`choice-btn ${s.mount === 'decke' ? 'on' : ''}`} aria-pressed={s.mount === 'decke'} onClick={() => patch({ mount: 'decke' })}>Hängt an der Decke</button>
            </div>
          </div>
          {s.mount === 'ragt' && <>
            <NumField label="Wie weit steht es von der Wand ab?" length value={s.depth} onChange={(v) => patch({ depth: v })} help="Tiefe des Regals oder Schranks; beim Schwenkarm die ausgezogene Länge." />
            <div className="field">
              <span className="field-label">Wo sitzt das Gewicht?</span>
              <div className="choice-row" role="group" aria-label="Wo sitzt das Gewicht?">
                <button type="button" className={`choice-btn ${!s.front ? 'on' : ''}`} aria-pressed={!s.front} onClick={() => patch({ front: false })}>Gleichmäßig verteilt</button>
                <button type="button" className={`choice-btn ${s.front ? 'on' : ''}`} aria-pressed={s.front} onClick={() => patch({ front: true })}>Ganz vorn</button>
              </div>
            </div>
            <NumField label="Dübel in der oberen Reihe" allowEmpty placeholder={`${Math.max(1, Math.ceil(s.points / 2))} (Hälfte)`} value={s.top ?? NaN} onChange={(v) => patch({ top: Number.isFinite(v) ? v : undefined })} help="Leer = die Hälfte der Dübel sitzt oben." />
            <NumField label="Höhe: oberer Dübel bis Unterkante" length value={s.height} onChange={(v) => patch({ height: v })} help="Je niedriger das Teil, desto stärker ziehen die oberen Dübel aus der Wand." />
          </>}
        </div>
      </Card>

      {error && <Errors errors={[error]} />}

      {r && (
        <Card>
          <StepLabel n={3}>Das passt in deine Wand</StepLabel>
          <div className="stats">
            <Stat primary label="Last je Dübel" value={`${fmt(r.perPointKg, 1)} kg`} sub={`= ${fmt(r.perPoint / 1000, 2)} kN`} />
            <Stat label="Einstufung" value={CLASS_TEXT[r.cls]} sub={`Sortierhilfe der App: bis ${String(CLASS_LIMITS.leicht / 1000).replace('.', ',')} kN leicht, bis ${String(CLASS_LIMITS.mittel / 1000).replace('.', ',')} kN mittel`} />
            {r.tension > 0 && <Stat label={s.mount === 'decke' ? 'Zug aus der Decke' : 'davon Zug aus der Wand'} value={`${fmt(r.tension / 9.81, 1)} kg`} sub={s.mount === 'decke' ? 'je Dübel – das ganze Gewicht' : `je oberem Dübel (${r.topPoints} oben angenommen)`} />}
            {r.leverFactor > 0 && <Stat label="Hebelwirkung" value={`${fmt(r.leverFactor, 2)} ×`} sub="Zug oben als Vielfaches des Gewichts" />}
          </div>
          {s.mount === 'ragt' && r.lever > 0 && <Lever3D depth={s.depth} height={s.height} lever={r.lever} weightKg={s.weight} tensionKg={r.tension / 9.81} topPoints={r.topPoints} factor={r.leverFactor} />}
          {r.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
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
              <p className="no-print"><Link className="btn" to="/einkauf?befestigung=1"><ShoppingCart size={16} /> Auf den Einkaufszettel (Befestigungsberater mit Maßen und Dübelanzahl)</Link></p>
            </div>
          )}
          <Steps steps={r.steps} formula={['Querlast je Punkt = Gewichtskraft / Punkte', 'Hebelarm = halbe Ausladung (Gewicht verteilt) bzw. ganze Ausladung (Gewicht vorn)', 'Zug je oberem Punkt = Gewichtskraft · Hebelarm / (Höhe · obere Punkte)', 'Maßgebend = √(Quer² + Zug²); an der Decke: Zug = Gewichtskraft / Punkte']} />
        </Card>
      )}

      {r && product && product.look === 'plug' && (() => {
        const sz = PLUG_SIZES.find((x) => x.d === s.size) ?? PLUG_SIZES[2];
        const row = PLUG_SCREW.find((x) => x.plug === sz.d);
        let m: ReturnType<typeof plugMounting> | null = null, err = '';
        try { m = plugMounting({ plug: sz.d, plugLength: sz.l, screw: row ? row.screwMax : sz.d - 2, fixture: s.fixture, nonBearing: s.nonBearing }); } catch (e) { if (e instanceof CalcError) err = e.message; else throw e; }
        return (
          <Card>
            <StepLabel n={4}>Größe, Bohrer und Schraube</StepLabel>
            <div className="field">
              <span className="field-label">Dübelgröße (Durchmesser × Länge)</span>
              <div className="choice-row" role="group" aria-label="Dübelgröße">
                {PLUG_SIZES.map((x) => <button key={x.d} type="button" className={`choice-btn ${x.d === sz.d ? 'on' : ''}`} aria-pressed={x.d === sz.d} onClick={() => patch({ size: x.d })}>{x.d} × {x.l}</button>)}
              </div>
            </div>
            <div className="form-grid" style={{ marginTop: '0.8rem' }}>
              <NumField label="Dicke des Teils an der Schraube" length value={s.fixture} onChange={(v) => patch({ fixture: v })} help="Z. B. Rückwand des Schranks, Lasche, Latte." />
              <NumField label="Putz, Fliesen oder Dämmung davor" length value={s.nonBearing} onChange={(v) => patch({ nonBearing: v })} help="Trägt nicht – der Dübel muss ganz im festen Stein sitzen." />
            </div>
            {err && <Errors errors={[err]} />}
            {m && (
              <div className="stats">
                <Stat primary label="Bohrer" value={`Ø ${fmt(m.drill, 0)} mm`} sub={`mindestens ${fmt(m.drillDepth, 0)} mm tief`} />
                <Stat primary label="Schraube" value={row ? `Ø ${fmt(row.screwMin, 1)}–${fmt(row.screwMax, 1)} mm` : '–'} sub={m.screwLength ? `Länge ${fmt(m.screwLength, 0)} mm (mindestens ${fmt(m.minScrew, 0)} mm)` : `mindestens ${fmt(m.minScrew, 0)} mm lang`} />
              </div>
            )}
            {m?.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
            <p className="muted small">Größer ist nicht automatisch besser: Der Dübel muss zur Schraube und zur Wanddicke passen. Übliche Größen – maßgeblich sind die Angaben auf der Packung.</p>
          </Card>
        );
      })()}

      {r && product && product.look !== 'none' && (
        <Card className="no-print">
          <StepLabel n={product.look === 'plug' ? 5 : 4}>Trägt der Dübel das?</StepLabel>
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
    </>
  );
}
export const ADVISOR_PRODUCT_COUNT = FISCHER.length;
