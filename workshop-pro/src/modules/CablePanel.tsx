import { dimensionCable, type CableInput } from '../calc/cable';
import { cableVerdict } from '../calc/cableVerdict';
import { CalcError, fmt } from '../core/num';
import { BREAKER_RATINGS, LAYING_METHODS, TEMP_FACTORS, VERIFIED_SECTIONS, type LayingMethod } from '../data/cableData';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, SaveBar, SelectField, Stat, Steps } from '../ui/components';
import { stepTitle } from '../ui/CalcPicker';

export const CABLE_MODULE = 'leitung';
const DEFAULTS: CableInput = { phases: 1, current: 16, cosPhi: 1, length: 20, method: 'C', ambientTemp: 30, circuits: 1, factorOverride: NaN, breaker: 0, characteristic: 'B', dropLimitPercent: 3, sourceImpedance: 0.3, kappa: 56 };

const Mark = ({ ok }: { ok: boolean }) => <span className={ok ? 'ok-mark' : 'bad-mark'}>{ok ? '✓' : '✗'}</span>;

/** Schemabild: Verteiler mit Sicherung → Leitung → Verbraucher. Zeigt nur die eingegebenen und berechneten Werte. */
function CircuitPicture({ breaker, area, length, current }: { breaker: string; area: string; length: string; current: string }) {
  return (
    <svg className="circuit-pic" viewBox="0 0 520 120" role="img" aria-label={`Bild: Sicherung ${breaker}, Leitung ${area} über ${length}, Verbraucher ${current}`} data-cable-pic>
      <rect x="10" y="22" width="110" height="76" rx="10" className="cp-box" />
      <rect x="48" y="38" width="34" height="44" rx="4" className="cp-mcb" />
      <text x="65" y="112" textAnchor="middle" className="cp-sub">Sicherung</text>
      <text x="65" y="16" textAnchor="middle" className="cp-text">{breaker}</text>
      <path d="M120 54 H400 M120 66 H400" className="cp-wire" />
      <text x="260" y="44" textAnchor="middle" className="cp-text">{area}</text>
      <text x="260" y="88" textAnchor="middle" className="cp-sub">Leitung · {length}</text>
      <circle cx="440" cy="60" r="34" className="cp-box" />
      <path d="M416 36 l48 48 M464 36 l-48 48" className="cp-wire" style={{ opacity: 0.35 }} />
      <text x="440" y="112" textAnchor="middle" className="cp-sub">Verbraucher</text>
      <text x="440" y="16" textAnchor="middle" className="cp-text">{current}</text>
    </svg>
  );
}

export function CablePanel() {
  const { state: s, patch } = useModuleState<CableInput>(CABLE_MODULE, DEFAULTS, (raw, d) => ({ ...d, ...(raw as Partial<CableInput>), factorOverride: typeof (raw as CableInput).factorOverride === 'number' ? (raw as CableInput).factorOverride : NaN }));
  let r: ReturnType<typeof dimensionCable> | null = null;
  let error: string | null = null;
  try {
    r = dimensionCable(s);
  } catch (e) {
    if (e instanceof CalcError) error = e.message;
    else throw e;
  }
  return (
    <>
      <Card title={stepTitle(1, 'Leitung: Stromkreis beschreiben')}>
        <div className="form-grid">
          <SelectField label="Netz" value={s.phases} onChange={(v) => patch({ phases: v })} options={[{ value: 1 as const, label: 'Wechselstrom 230 V' }, { value: 3 as const, label: 'Drehstrom 400 V' }]} />
          <NumField label="Betriebsstrom Ib" unit="A" value={s.current} onChange={(v) => patch({ current: v })} />
          <NumField label="cos φ" value={s.cosPhi} onChange={(v) => patch({ cosPhi: v })} />
          <NumField label="Einfache Leitungslänge" unit="m" value={s.length} onChange={(v) => patch({ length: v })} />
          <SelectField<LayingMethod> label="Verlegeart" value={s.method} onChange={(v) => patch({ method: v })} options={LAYING_METHODS.map((m) => ({ value: m.id, label: m.label }))} />
          <SelectField label="Schutzeinrichtung In" value={s.breaker} onChange={(v) => patch({ breaker: v })} options={[{ value: 0, label: 'automatisch (kleinster ≥ Ib)' }, ...BREAKER_RATINGS.map((b) => ({ value: b, label: `${b} A` }))]} />
          <SelectField label="Charakteristik" value={s.characteristic} onChange={(v) => patch({ characteristic: v })} options={[{ value: 'B' as const, label: 'B (Ia = 5 · In)' }, { value: 'C' as const, label: 'C (Ia = 10 · In)' }, { value: 'D' as const, label: 'D (Ia = 20 · In)' }]} />
          <NumField label="Zulässiger Spannungsfall" unit="%" value={s.dropLimitPercent} onChange={(v) => patch({ dropLimitPercent: v })} />
        </div>
        <details className="advanced">
          <summary>Umrechnungsfaktoren und Vorimpedanz</summary>
          <div className="form-grid">
            <SelectField label="Umgebungstemperatur" value={s.ambientTemp} onChange={(v) => patch({ ambientTemp: v })} options={TEMP_FACTORS.map((t) => ({ value: t.temp, label: `${t.temp} °C (Faktor ${fmt(t.factor, 2)})` }))} />
            <NumField label="Gebündelte Stromkreise (inkl. diesem)" value={s.circuits} onChange={(v) => patch({ circuits: v })} />
            <NumField label="Eigener Gesamtfaktor (optional)" allowEmpty placeholder="aus Tabellen" value={s.factorOverride} onChange={(v) => patch({ factorOverride: v })} help="ersetzt Temperatur- und Häufungsfaktor" />
            <NumField label="Schleifenimpedanz bis zum Verteiler" unit="Ω" value={s.sourceImpedance} onChange={(v) => patch({ sourceImpedance: v })} help="Vorimpedanz – gemessen oder vom Netzbetreiber" />
            <NumField label="Leitfähigkeit κ" unit="m/(Ω·mm²)" value={s.kappa} onChange={(v) => patch({ kappa: v })} help="Kupfer 56" />
          </div>
        </details>
        {error && <Errors errors={[error]} />}
        {r && (
          <>
            {(() => { const v = cableVerdict(s, r); return (
              <div className={`verdict-box ${v.level}`} data-cable-verdict={v.level}>
                <strong>{v.title}</strong>
                <ul>{v.points.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            ); })()}
            <CircuitPicture breaker={`${s.characteristic}${r.breaker} A`} area={r.chosen ? `${fmt(r.chosen.area, 1)} mm²` : '–'} length={`${fmt(s.length, 0)} m`} current={`${fmt(s.current, 1)} A`} />
            <div className="stats">
              <Stat primary label="Mindestquerschnitt" value={r.chosen ? `${fmt(r.chosen.area, 1)} mm²` : '–'} sub={r.chosen ? `${r.loaded} belastete Adern, ${s.method}` : 'keiner bis 25 mm²'} />
              <Stat primary label="Schutzeinrichtung" value={`${s.characteristic}${r.breaker} A`} sub={`Ib ${fmt(s.current, 1)} A ≤ In`} />
            </div>
            {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <details className="advanced" data-cable-more>
              <summary>Prüfwerte und alle Querschnitte im Vergleich</summary>
            <div className="stats">
              {r.chosen && <Stat label="Belastbarkeit Iz" value={`${fmt(r.chosen.iz, 1)} A`} sub={`Tabelle ${fmt(r.chosen.tableValue, 1)} A · Faktor ${fmt(r.factor, 3)}`} />}
              {r.chosen && <Stat label="Spannungsfall" value={`${fmt(r.chosen.dropPercent, 2)} %`} sub={`${fmt(r.chosen.dropVolt, 2)} V`} />}
              {r.chosen && <Stat label="Schleifenimpedanz Zs" value={`${fmt(r.chosen.zs, 3)} Ω`} sub={`Ik ≈ ${fmt(r.chosen.ik, 0)} A · zulässig ${fmt(r.zsMax, 3)} Ω`} />}
              {r.chosen && <Stat label="Maximale Länge" value={`${fmt(Math.min(r.maxLengthDrop, r.maxLengthTrip), 1)} m`} sub={`Spannungsfall ${fmt(r.maxLengthDrop, 1)} m · Abschaltung ${fmt(r.maxLengthTrip, 1)} m`} />}
            </div>
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>Querschnitt</th><th>Iz</th><th>In ≤ Iz</th><th>Δu</th><th>≤ {fmt(s.dropLimitPercent, 1)} %</th><th>Zs</th><th>Abschaltung</th></tr></thead>
                <tbody>
                  {r.rows.map((row) => (
                    <tr key={row.area} className={row === r!.chosen ? 'current' : ''}>
                      <td><strong>{fmt(row.area, 1)} mm²</strong>{!VERIFIED_SECTIONS.includes(row.area) && <span className="muted small"> *</span>}</td>
                      <td>{fmt(row.iz, 1)} A</td><td><Mark ok={row.overloadOk} /></td>
                      <td>{fmt(row.dropPercent, 2)} %</td><td><Mark ok={row.dropOk} /></td>
                      <td>{fmt(row.zs, 3)} Ω</td><td><Mark ok={row.tripOk} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </details>
            <Notice kind="warn">
              Bemessungsvorschlag für die Elektrofachkraft, kein Nachweis. Belastbarkeitswerte: PVC-Kupferleitung, 70 °C, 30 °C Umgebung, wie in DIN VDE 0298-4 tabelliert. Die Zeilen 1,5 / 2,5 / 4 mm² sind gegen veröffentlichte Herstellerunterlagen abgeglichen;
              mit * markierte Zeilen sowie die Temperatur- und Häufungsfaktoren sind nicht gegen den Normtext geprüft – vor Verwendung an der aktuellen Normausgabe kontrollieren oder den eigenen Faktor eintragen.
            </Notice>
            <Notice>
              Nicht berücksichtigt: Kurzschlussfestigkeit der Leitung, Selektivität, Schmelzsicherungen (dort gilt I2 = 1,6 · In), Oberschwingungen, Fehlerstrom-Schutzeinrichtungen, andere Isolierstoffe und Verlegearten (E, F, Erdverlegung).
              Die Abschaltbedingung ist nach Errichtung durch Messung der Schleifenimpedanz nachzuweisen (DIN VDE 0100-600).
            </Notice>
            <Steps steps={r.steps} formula={['Ib ≤ In ≤ Iz  mit  Iz = Tabellenwert · f_Temperatur · f_Häufung', 'Δu = k · L · Ib · cos φ / (κ · A) / U   (k = 2 bzw. √3)', 'Zs = Zv + 2 · L / (κ · A) · 1,24 ≤ U0 / Ia']} />
          </>
        )}
      </Card>
      <SaveBar moduleId={CABLE_MODULE} defaultTitle={`Leitung ${fmt(s.current, 0)} A, ${fmt(s.length, 0)} m`} input={s} />
    </>
  );
}
