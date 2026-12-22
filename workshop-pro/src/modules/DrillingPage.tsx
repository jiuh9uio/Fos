import { countersinkDepth, drillTime, feedRate, holeVolume, rpmFromVc, tipLength, vcFromRpm } from '../calc/drilling';
import { CalcError, fmt } from '../core/num';
import { fmtLength, fmtVolume } from '../core/units';
import { DRILL_MATERIALS, DRILL_TOOLS, unsuitable, VC_SOURCE, vcRange, type DrillMaterialId, type DrillToolId } from '../data/drillingData';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Drill3D } from '../ui/Scenes3D';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, Stat, Steps } from '../ui/components';
import { stepTitle } from '../ui/CalcPicker';
import { BitPortrait } from '../ui/BitPortrait';
import { GearAdvisor } from './GearAdvisor';
import { BIT_GUIDE } from '../data/bitGuide';

export const DRILL_MODULE = 'bohren';

interface DrillState {
  material: DrillMaterialId;
  tool: DrillToolId;
  d: number;
  /** eigene Schnittgeschwindigkeit; NaN = Richtwert-Mitte verwenden */
  vc: number;
  maxRpm: number;
  feed: number;
  depth: number;
  extra: number;
  sinkD: number;
  sinkAngle: number;
}

const DEFAULTS: DrillState = { material: 'hartholz', tool: 'holzspiral', d: 8, vc: NaN, maxRpm: 3000, feed: 0.15, depth: 30, extra: 2, sinkD: 16, sinkAngle: 90 };

function attempt<T>(fn: () => T): { value?: T; error?: string } {
  try {
    return { value: fn() };
  } catch (e) {
    if (e instanceof CalcError) return { error: e.message };
    throw e;
  }
}

export default function DrillingPage() {
  const { lengthUnit: lu } = useSettings();
  const { state: s, patch } = useModuleState<DrillState>(DRILL_MODULE, DEFAULTS, (raw, d) => ({ ...d, ...(raw as Partial<DrillState>), vc: typeof (raw as DrillState).vc === 'number' ? (raw as DrillState).vc : NaN }));
  const tool = DRILL_TOOLS.find((t) => t.id === s.tool)!;
  const material = DRILL_MATERIALS.find((m) => m.id === s.material)!;
  const range = vcRange(s.tool, s.material);
  const ownVc = Number.isFinite(s.vc);
  const wrong = unsuitable(s.tool, s.material);
  const vc = wrong ? NaN : ownVc ? s.vc : range ? (range.min + range.max) / 2 : NaN;

  const errors: string[] = [];
  const rpm = attempt(() => rpmFromVc(vc, s.d));
  if (wrong) errors.push('Dieser Bohrer ist ein Holzbohrer und für Metall nicht geeignet. Für Metall einen Spiralbohrer (HSS) oder Stufenbohrer wählen.');
  else if (!Number.isFinite(vc)) errors.push('Für diese Kombination ist kein Richtwert hinterlegt – bitte Schnittgeschwindigkeit laut Werkzeughersteller eingeben.');
  else if (rpm.error) errors.push(rpm.error);
  const maxOk = Number.isFinite(s.maxRpm) && s.maxRpm > 0;
  if (!maxOk) errors.push('Höchstdrehzahl muss größer als 0 sein.');

  const nCalc = rpm.value ?? NaN;
  const limited = maxOk && nCalc > s.maxRpm;
  const n = limited ? s.maxRpm : nCalc;
  const ok = errors.length === 0 && Number.isFinite(n);
  const vcReal = ok ? vcFromRpm(n, s.d) : NaN;
  const vf = ok ? attempt(() => feedRate(n, s.feed)) : {};
  const tip = Number.isFinite(s.d) && s.d > 0 ? tipLength(s.d, tool.tipAngle) : 0;
  const time = vf.value !== undefined ? attempt(() => drillTime(s.depth, vf.value!, s.extra, tip)) : {};
  const vol = attempt(() => holeVolume(s.d, s.depth, tool.tipAngle));
  const sink = attempt(() => countersinkDepth(s.sinkD, s.d, s.sinkAngle));

  return (
    <>
      <PageHeader moduleId={DRILL_MODULE} title="Bohrtechnik" subtitle="Drehzahl, Vorschub, Bearbeitungszeit, Senktiefe und Bohrlochvolumen" />
      <GearAdvisor />
      <Card title={stepTitle(1, 'Was bohrst du womit?')}>
        <div className="bit-stage">
          <figure className="bit-figure"><BitPortrait tool={s.tool} d={s.d} material={/stahl|alu/i.test(s.material) ? 'metall' : /kunst/i.test(s.material) ? 'kunststoff' : 'holz'} label={`Bild: ${tool.label}`} /><figcaption>{tool.label}</figcaption></figure>
          <div className="bit-scene"><Drill3D tool={s.tool} material={/stahl|alu/i.test(s.material) ? 'metall' : /kunst/i.test(s.material) ? 'kunststoff' : 'holz'} d={s.d} depth={s.depth} labels={[Number.isFinite(s.d) ? `Ø ${fmt(s.d, 2)} mm` : '', Number.isFinite(s.depth) ? `${fmt(s.depth, 1)} mm tief` : '', ok ? `n ${fmt(n, 0)} 1/min` : '', vf.value !== undefined ? `f ${fmt(s.feed, 2)} mm/U` : '']} /></div>
        </div>
        <div className="field">
          <span className="field-label">In was bohrst du?</span>
          <div className="choice-row" role="group" aria-label="Werkstoff">
            {DRILL_MATERIALS.map((m) => <button key={m.id} type="button" className={`choice-btn ${m.id === s.material ? 'on' : ''}`} aria-pressed={m.id === s.material} onClick={() => patch({ material: m.id })}>{m.label}</button>)}
          </div>
        </div>
        <div className="field" style={{ marginTop: '0.8rem' }}>
          <span className="field-label">Mit welchem Bohrer?</span>
          <div className="choice-row bit-row" role="group" aria-label="Bohrertyp">
            {DRILL_TOOLS.map((t) => <button key={t.id} type="button" data-tool={t.id} className={`choice-btn bit-btn ${t.id === s.tool ? 'on' : ''}`} aria-pressed={t.id === s.tool} onClick={() => patch({ tool: t.id })}><BitPortrait thumb tool={t.id} label={`Bild: ${t.label}`} /><span>{t.label}</span></button>)}
          </div>
        </div>
        <div className="form-grid" style={{ marginTop: '0.9rem' }}>
          <NumField label="Werkzeugdurchmesser" length value={s.d} onChange={(v) => patch({ d: v })} />
          <NumField label="Höchstdrehzahl (Maschine / Werkzeug)" unit="1/min" value={s.maxRpm} onChange={(v) => patch({ maxRpm: v })} help="Kleinerer Wert aus Maschine und Werkzeugkennzeichnung" />
          <NumField label="Schnittgeschwindigkeit vc (optional)" unit="m/min" allowEmpty placeholder={range ? `Richtwert ${fmt((range.min + range.max) / 2, 0)}` : 'Herstellerangabe'} value={s.vc} onChange={(v) => patch({ vc: v })} help="Leer = Mitte des Richtwertbereichs" />
        </div>
        <p className="muted small">{tool.note}{material.note ? ` ${material.note}` : ''}</p>
      </Card>

      <Errors errors={errors} />
      {ok && (
        <Card title={stepTitle(2, 'Drehzahl einstellen')}>
          <div className="stats">
            <Stat primary label="Drehzahl n" value={`${fmt(n, 0)} 1/min`} sub={limited ? `rechnerisch ${fmt(nCalc, 0)} – auf Höchstdrehzahl begrenzt` : undefined} />
            <Stat label="Schnittgeschwindigkeit" value={`${fmt(vcReal, 1)} m/min`} sub={ownVc ? 'eigene Vorgabe' : 'Richtwert-Mitte'} />
            {range && <Stat label="Empfohlener Bereich" value={`${fmt(rpmFromVc(range.min, s.d), 0)} – ${fmt(rpmFromVc(range.max, s.d), 0)} 1/min`} sub={`vc ${range.min}–${range.max} m/min`} />}
          </div>
          {limited && <Notice kind="warn">Die rechnerische Drehzahl liegt über der Höchstdrehzahl. Es wird mit {fmt(s.maxRpm, 0)} 1/min gerechnet; die tatsächliche Schnittgeschwindigkeit beträgt dann {fmt(vcReal, 1)} m/min.{s.maxRpm === DEFAULTS.maxRpm ? ` Die ${fmt(DEFAULTS.maxRpm, 0)} 1/min sind nur ein Beispiel – trage oben die Höchstdrehzahl deiner Maschine ein.` : ''}</Notice>}
          {range && ownVc && (s.vc < range.min || s.vc > range.max) && <Notice kind="warn">Die eingegebene Schnittgeschwindigkeit liegt außerhalb des hinterlegten Richtwertbereichs ({range.min}–{range.max} m/min).</Notice>}
          <Notice>
            {range ? <>Richtwert-Quelle: {VC_SOURCE}. </> : null}
            Die Angaben des Werkzeugherstellers und die auf dem Werkzeug angegebene Höchstdrehzahl haben immer Vorrang. Große Durchmesser nur im Bohrständer mit gespanntem Werkstück bohren.
          </Notice>
          <Steps
            formula={['n = vc · 1000 / (π · d)', 'vc = π · d · n / 1000']}
            steps={[
              `vc = ${fmt(vc, 1)} m/min${ownVc ? ' (Vorgabe)' : range ? ` (Mitte aus ${range.min}–${range.max})` : ''}`,
              `n = ${fmt(vc, 1)} · 1000 / (π · ${fmt(s.d, 2)}) = ${fmt(nCalc, 0)} 1/min`,
              ...(limited ? [`n begrenzt auf ${fmt(s.maxRpm, 0)} 1/min → vc = π · ${fmt(s.d, 2)} · ${fmt(s.maxRpm, 0)} / 1000 = ${fmt(vcReal, 1)} m/min`] : []),
            ]}
          />
        </Card>
      )}

      <Card title={stepTitle(3, 'Vorschub und Zeit')}>
        <div className="form-grid">
          <NumField label="Vorschub je Umdrehung f" unit="mm/U" value={s.feed} onChange={(v) => patch({ feed: v })} help="Laut Hersteller; bei Handvorschub nur Schätzwert" />
          <NumField label="Bohrtiefe (voller Durchmesser)" length value={s.depth} onChange={(v) => patch({ depth: v })} />
          <NumField label="Anlauf + Überlauf" length value={s.extra} onChange={(v) => patch({ extra: v })} />
        </div>
        {vf.error || time.error || vol.error ? (
          <Errors errors={[vf.error, time.error, vol.error].filter((e): e is string => !!e)} />
        ) : ok && vf.value !== undefined && time.value !== undefined && vol.value !== undefined ? (
          <>
            <div className="stats">
              <Stat primary label="Vorschubgeschwindigkeit vf" value={`${fmt(vf.value, 0)} mm/min`} />
              <Stat primary label="Hauptzeit je Bohrung" value={`${fmt(time.value * 60, 1)} s`} sub={`${fmt(time.value, 3)} min`} />
              <Stat label="Bohrlochvolumen" value={fmtVolume(vol.value, lu)} sub={tip > 0 ? `inkl. Spitzenkegel (${fmt(tool.tipAngle, 0)}°, ${fmtLength(tip, lu)})` : 'ebener Grund'} />
              {tip > 0 && <Stat label="Gesamttiefe bis Spitze" value={fmtLength(s.depth + tip, lu)} />}
            </div>
            <Notice>Für Vorschübe sind keine Richtwerte hinterlegt – sie hängen stark von Werkzeug, Werkstoff und Maschine ab. Die Zeit gilt für maschinellen, konstanten Vorschub ohne Entspanhübe.</Notice>
            <Steps
              formula={['vf = n · f', 'th = (t + l_Spitze + la) / vf', 'V = π · d² / 4 · (t + l_Spitze / 3)', 'l_Spitze = (d / 2) / tan(σ / 2)']}
              steps={[`vf = ${fmt(n, 0)} · ${fmt(s.feed, 3)} = ${fmt(vf.value, 1)} mm/min`, `th = (${fmt(s.depth, 2)} + ${fmt(tip, 3)} + ${fmt(s.extra, 2)}) / ${fmt(vf.value, 1)} = ${fmt(time.value, 4)} min = ${fmt(time.value * 60, 1)} s`, `V = π · ${fmt(s.d, 2)}² / 4 · (${fmt(s.depth, 2)} + ${fmt(tip, 3)} / 3) = ${fmt(vol.value, 1)} mm³`]}
            />
          </>
        ) : null}
      </Card>

      <Card title="Senkung (Kegelsenker)">
        <div className="form-grid">
          <NumField label="Senkdurchmesser D" length value={s.sinkD} onChange={(v) => patch({ sinkD: v })} help="z. B. Schraubenkopfdurchmesser" />
          <NumField label="Senkwinkel" unit="°" value={s.sinkAngle} onChange={(v) => patch({ sinkAngle: v })} help="90° für metrische Senkschrauben; Schraubenangabe prüfen" />
        </div>
        {sink.error ? <Errors errors={[sink.error]} /> : sink.value !== undefined && (
          <>
            <div className="stats"><Stat primary label="Senktiefe" value={fmtLength(sink.value, lu)} sub={`ab Bohrung Ø ${fmtLength(s.d, lu)}`} /></div>
            <Steps formula={['t = (D − d) / (2 · tan(α / 2))']} steps={[`t = (${fmt(s.sinkD, 2)} − ${fmt(s.d, 2)}) / (2 · tan(${fmt(s.sinkAngle / 2, 1)}°)) = ${fmt(sink.value, 3)} mm`]} />
          </>
        )}
      </Card>
      <Card title="Welcher Bohrer wofür?" className="no-print">
        {(['Holz', 'Metall', 'Stein & Beton', 'Fliese & Glas', 'Spezial'] as const).map((g) => (
          <div key={g} className="bit-group">
            <h3 className="sub-h">{g}</h3>
            <div className="part-grid">
              {BIT_GUIDE.filter((b) => b.group === g).map((b) => (
                <figure key={b.id} className="part-card" data-bit-guide={b.id}>
                  <div className="part-pic"><BitPortrait thumb tool={b.id} label={`Bild: ${b.name}`} /></div>
                  <figcaption><strong>{b.name}</strong><span>{b.use}</span><span className="muted small">{b.tip}</span>{b.calc && <button type="button" className="btn small" onClick={() => { patch({ tool: b.id as typeof s.tool }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Damit rechnen</button>}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
        <details className="advanced">
          <summary>Bohrertafeln (deine Übersichtsbilder)</summary>
          <p className="muted small">Von dir bereitgestellte Übersichten. Die darauf genannten Drehzahlen und Zuordnungen sind in der App nicht geprüft – maßgeblich sind die Angaben auf dem Werkzeug und des Herstellers.</p>
          <img className="tafel" src="tafeln/bohrer-uebersicht-1.jpg" alt="Bohrer-Übersicht: Typen, Einsatzbereiche und Unterschiede" loading="lazy" />
          <img className="tafel" src="tafeln/bohrer-uebersicht-2.jpg" alt="Bohrerübersicht: Bauformen, Einsatzbereiche und Materialien" loading="lazy" />
        </details>
      </Card>
      <SaveBar moduleId={DRILL_MODULE} defaultTitle={`Bohren Ø ${fmt(s.d, 1)} ${material.label}`} input={s} />
    </>
  );
}
