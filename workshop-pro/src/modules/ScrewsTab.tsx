import { woodScrew } from '../calc/screws';
import { TermHelp } from '../ui/TermHelp';
import { CalcError, fmt } from '../core/num';
import { METRIC_ROWS, SCREW_NOTE, SCREW_TYPES } from '../data/screwData';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, SaveBar, SelectField, Stat, Steps } from '../ui/components';
import { WebLookup } from '../ui/WebLookup';
import { stepTitle } from '../ui/CalcPicker';
import { MeshPortrait } from '../ui/BitPortrait';
import { buildScrew } from '../ui/parts';

const SCREW_PICS = Object.fromEntries(SCREW_TYPES.map((t) => [t.id, buildScrew(t.id, 0.6)]));

export const SCREW_MODULE = 'schrauben';
interface ScrewState { d: number; hardwood: boolean; partThickness: number; baseThickness: number }
const DEFAULTS: ScrewState = { d: 4.5, hardwood: false, partThickness: 19, baseThickness: 60 };

/** Schemabild: Anbauteil auf Grundholz, Schraube durch beide. Nicht maßstäblich, Dicken nur im Verhältnis. */
function ScrewPicture({ part, base, length }: { part: number; base: number; length: number | null }) {
  const total = Math.max(part + base, 1), H = 150, top = 30;
  const hp = Math.max(18, Math.min(H - 30, (part / total) * H)), hb = H - hp;
  const sl = length ? Math.min(H + 6, (length / total) * H) : 0;
  return (
    <svg className="thread-pic" viewBox="0 0 300 210" role="img" aria-label={`Bild: Anbauteil ${fmt(part, 0)} mm auf Grundholz ${fmt(base, 0)} mm${length ? `, Schraube ${length} mm` : ''}`}>
      <rect x="40" y={top} width="170" height={hp} rx="3" className="tp-block" />
      <rect x="40" y={top + hp} width="170" height={hb} rx="3" className="tp-block" style={{ opacity: 0.7 }} />
      {length && <>
        <path d={`M110 ${top - 8} h30 l-8 8 h-14 z`} className="tp-head" />
        <rect x="118" y={top} width="14" height={sl - 10} className="tp-bolt" />
        <path d={`M118 ${top + sl - 10} h14 l-7 10 z`} className="tp-bolt" />
        <path d={Array.from({ length: Math.max(0, Math.floor((sl - 10 - hp) / 8)) }, (_, i) => `M118 ${top + hp + 4 + i * 8} l14 4`).join(' ')} className="tp-teeth" />
      </>}
      <text x="220" y={top + hp / 2 + 4} className="tp-sub">Anbauteil {fmt(part, 0)}</text>
      <text x="220" y={top + hp + hb / 2 + 4} className="tp-sub">Grundholz {fmt(base, 0)}</text>
      <text x="125" y="200" textAnchor="middle" className="tp-text">{length ? `Schraube ${length} mm` : 'zu dünn'}</text>
    </svg>
  );
}

export function ScrewsTab() {
  const { state: s, patch } = useModuleState<ScrewState>(SCREW_MODULE, DEFAULTS);
  let r: ReturnType<typeof woodScrew> | null = null;
  let error: string | null = null;
  try {
    r = woodScrew(s);
  } catch (e) {
    if (e instanceof CalcError) error = e.message;
    else throw e;
  }
  const mm = (v: number) => `${fmt(v, 1)} mm`;
  return (
    <>
      <Card title={stepTitle(1, 'Holzschraube: Wie lang, wie vorbohren?')}>
        <div className="form-grid">
          <NumField label="Schraubendurchmesser d" unit="mm" value={s.d} onChange={(v) => patch({ d: v })} />
          <SelectField label="Holz" value={s.hardwood ? 'hart' : 'weich'} onChange={(v) => patch({ hardwood: v === 'hart' })} options={[{ value: 'weich', label: 'Weichholz / Plattenwerkstoff' }, { value: 'hart', label: 'Hartholz' }]} />
          <NumField label="Dicke Anbauteil" unit="mm" value={s.partThickness} onChange={(v) => patch({ partThickness: v })} help="das Teil, durch das geschraubt wird" />
          <NumField label="Dicke Grundholz" unit="mm" value={s.baseThickness} onChange={(v) => patch({ baseThickness: v })} help="das Teil, in dem das Gewinde hält" />
        </div>
        {error && <Errors errors={[error]} />}
        {r && (
          <>
            <div className="thread-how" data-screw-how>
              <ScrewPicture part={s.partThickness} base={s.baseThickness} length={r.suggestedLength} />
              <ol className="thread-steps">
                <li><span className="step-no">1</span><div><strong data-screw-length>{r.suggestedLength ? `Schraube ${fmt(s.d, 1)} × ${r.suggestedLength} mm nehmen` : 'Keine passende Länge'}</strong><span className="muted small">{r.suggestedLength ? <>{mm(r.embed)} davon stecken im Grundholz<TermHelp label="Grundholz" /></> : 'Das Grundholz ist zu dünn für diese Schraube – dünnere Schraube oder dickeres Holz.'}</span></div></li>
                <li><span className="step-no">2</span><div><strong data-screw-pilot>Im Grundholz {mm(r.pilot)} vorbohren<TermHelp label="Vorbohren" /></strong><span className="muted small">{s.hardwood ? 'Hartholz: immer vorbohren, sonst reißt es.' : 'Verhindert Risse, besonders nah am Rand.'}</span></div></li>
                <li><span className="step-no">3</span><div><strong>Im Anbauteil {mm(r.clearance)} durchbohren</strong><span className="muted small">Etwas größer als die Schraube – dann zieht sie die Teile fest zusammen.</span></div></li>
              </ol>
            </div>
            <details className="advanced" data-screw-more>
              <summary>Abstände und mehr Werte</summary>
              <div className="stats">
                <Stat label="Einschraubtiefe Ziel / mindestens" value={`${fmt(r.targetEmbed, 0)} / ${fmt(r.minEmbed, 0)} mm`} />
                <Stat label="Abstand untereinander" value={`${fmt(r.spacingAlong, 0)} / ${fmt(r.spacingAcross, 0)} mm`} sub="in Faserrichtung / quer" />
                <Stat label="Abstand Hirnholz / Rand" value={`${fmt(r.endDistance, 0)} / ${fmt(r.edgeDistance, 0)} mm`} />
              </div>
            </details>
            {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <Notice>Werkstatt-Faustregeln für handwerkliche Verbindungen, nicht am Normtext geprüft und keine Bemessung. Tragende Verbindungen (Balkone, Carports, Regale mit hoher Last) nach Eurocode 5 bzw. Zulassung der Schraube bemessen; Herstellerangaben zu Vorbohrdurchmessern haben Vorrang.</Notice>
            <Steps formula={['Kernloch ≈ 0,6 · d (Weichholz) bzw. 0,7 · d (Hartholz), auf 0,5 mm gerundet', 'Einschraubtiefe: Ziel 2 × Dicke des Anbauteils, mindestens 6 · d', 'Länge ≤ Anbauteil + Grundholz − 3 mm', 'Abstände: 5 · d in Faserrichtung, 4 · d quer, 12 · d zum Hirnholzende, 4 · d zum Rand']} steps={[`Kernloch = ${s.hardwood ? '0,7' : '0,6'} · ${fmt(s.d, 1)} = ${fmt(s.d * (s.hardwood ? 0.7 : 0.6), 2)} → ${mm(r.pilot)}`, `Ziel-Länge = ${fmt(s.partThickness, 1)} + ${fmt(r.targetEmbed, 1)} = ${fmt(s.partThickness + r.targetEmbed, 1)} mm; höchstens ${fmt(r.maxLength, 1)} mm`]} />
          </>
        )}
      </Card>
      <Card title="Schraubenarten">
        {SCREW_TYPES.map((t) => (
          <details key={t.id} className="joint">
            <summary><span className="part-mini"><MeshPortrait thumb sweeps={SCREW_PICS[t.id]} label={`Bild: ${t.name}`} kind={t.id} /></span><strong>{t.name}</strong></summary>
            <p>{t.description}</p>
            <div className="joint-grid">
              <div><h4>Antrieb</h4><p>{t.drives}</p></div>
              <div><h4>Normen</h4><p>{t.norms}</p></div>
              <div><h4>Einsatz</h4><ul>{t.uses.map((u) => <li key={u}>{u}</li>)}</ul></div>
              <div><h4>Hinweise</h4><ul>{t.tips.map((u) => <li key={u}>{u}</li>)}</ul></div>
            </div>
          </details>
        ))}
      </Card>
      <details className="advanced card" data-screw-table>
        <summary>Metrische Schrauben: Schlüsselweite, Innensechskant, Durchgangsloch</summary>
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Gewinde</th><th>Schlüsselweite</th><th>Innensechskant</th><th>Kopf-Ø Zylinderschraube</th><th>Durchgangsloch</th></tr></thead>
            <tbody>{METRIC_ROWS.map((row) => <tr key={row.d}><td><strong>M{row.d}</strong></td><td>{fmt(row.sw, 1)}{row.swDin ? ` (alte DIN: ${row.swDin})` : ''}</td><td>{fmt(row.hex, 1)}</td><td>{fmt(row.headD, 1)}</td><td>{fmt(row.clearance, 1)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="muted small">Maße in mm. {SCREW_NOTE} Anzugsmomente: Haustechnik → Drehmoment.</p>
      </details>
      <WebLookup title="Schraube im Web nachschlagen" placeholder="z. B. Spax 5x80 Vorbohrdurchmesser, Einschlagmutter M8 Bohrung" suffix="Datenblatt" presets={[{ label: 'Vorbohrdurchmesser Holzschrauben', query: 'Vorbohrdurchmesser Holzschrauben Tabelle Hersteller', mode: 'pdf' }, { label: 'Senkkopf Maße', query: 'Senkschraube ISO 10642 Kopfdurchmesser Tabelle', mode: 'web' }]} />
      <SaveBar moduleId={SCREW_MODULE} defaultTitle={`Holzschraube ${fmt(s.d, 1)} mm`} input={s} />
    </>
  );
}
