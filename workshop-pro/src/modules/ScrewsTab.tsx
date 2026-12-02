import { woodScrew } from '../calc/screws';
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
      <Card title={stepTitle(1, 'Holzschraube: Maße eintragen')}>
        <div className="form-grid">
          <NumField label="Schraubendurchmesser d" unit="mm" value={s.d} onChange={(v) => patch({ d: v })} />
          <SelectField label="Holz" value={s.hardwood ? 'hart' : 'weich'} onChange={(v) => patch({ hardwood: v === 'hart' })} options={[{ value: 'weich', label: 'Weichholz / Plattenwerkstoff' }, { value: 'hart', label: 'Hartholz' }]} />
          <NumField label="Dicke Anbauteil" unit="mm" value={s.partThickness} onChange={(v) => patch({ partThickness: v })} help="das Teil, durch das geschraubt wird" />
          <NumField label="Dicke Grundholz" unit="mm" value={s.baseThickness} onChange={(v) => patch({ baseThickness: v })} help="das Teil, in dem das Gewinde hält" />
        </div>
        {error && <Errors errors={[error]} />}
        {r && (
          <>
            <div className="stats">
              <Stat primary label="Schraubenlänge" value={r.suggestedLength ? `${r.suggestedLength} mm` : '–'} sub={r.suggestedLength ? `Einschraubtiefe ${mm(r.embed)}` : 'keine passende Länge'} />
              <Stat primary label="Vorbohren im Grundholz" value={mm(r.pilot)} sub={`ca. ${s.hardwood ? '0,7' : '0,6'} · d`} />
              <Stat label="Durchgangsloch im Anbauteil" value={mm(r.clearance)} sub="≈ d + 0,5 mm (Richtwert): Gewinde greift nicht, die Schraube zieht die Teile zusammen" />
              <Stat label="Einschraubtiefe Ziel / mindestens" value={`${fmt(r.targetEmbed, 0)} / ${fmt(r.minEmbed, 0)} mm`} />
              <Stat label="Abstand untereinander" value={`${fmt(r.spacingAlong, 0)} / ${fmt(r.spacingAcross, 0)} mm`} sub="in Faserrichtung / quer" />
              <Stat label="Abstand Hirnholz / Rand" value={`${fmt(r.endDistance, 0)} / ${fmt(r.edgeDistance, 0)} mm`} />
            </div>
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
      <Card title="Metrische Schrauben: Schlüsselweite, Innensechskant, Durchgangsloch">
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Gewinde</th><th>Schlüsselweite</th><th>Innensechskant</th><th>Kopf-Ø Zylinderschraube</th><th>Durchgangsloch</th></tr></thead>
            <tbody>{METRIC_ROWS.map((row) => <tr key={row.d}><td><strong>M{row.d}</strong></td><td>{fmt(row.sw, 1)}{row.swDin ? ` (alte DIN: ${row.swDin})` : ''}</td><td>{fmt(row.hex, 1)}</td><td>{fmt(row.headD, 1)}</td><td>{fmt(row.clearance, 1)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="muted small">Maße in mm. {SCREW_NOTE} Anzugsmomente: Haustechnik → Drehmoment.</p>
      </Card>
      <WebLookup title="Schraube im Web nachschlagen" placeholder="z. B. Spax 5x80 Vorbohrdurchmesser, Einschlagmutter M8 Bohrung" suffix="Datenblatt" presets={[{ label: 'Vorbohrdurchmesser Holzschrauben', query: 'Vorbohrdurchmesser Holzschrauben Tabelle Hersteller', mode: 'pdf' }, { label: 'Senkkopf Maße', query: 'Senkschraube ISO 10642 Kopfdurchmesser Tabelle', mode: 'web' }]} />
      <SaveBar moduleId={SCREW_MODULE} defaultTitle={`Holzschraube ${fmt(s.d, 1)} mm`} input={s} />
    </>
  );
}
