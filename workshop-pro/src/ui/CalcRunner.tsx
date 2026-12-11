import { useState } from 'react';
import { calcState, defaultValues, runCalc, type CalcDef } from '../core/calcdef';
import { useSettings } from '../store/settings';
import { Errors, Field, formatValue, Notice, NumInput, Stat, Steps } from './components';
import { calcHint } from '../data/calcHints';
import { CalcArt, hasCalcArt } from './CalcArt';
import { StepLabel } from './CalcPicker';
import { Calc3D, hasCalc3D } from './Scenes3D';
import { CalcDiagram, hasCalcDiagram } from './Diagrams';

/** Rendert einen deklarativen Rechner (CalcDef): Formular, Ergebnis, Rechenweg. */
export function CalcRunner({ def, values, onChange }: { def: CalcDef; values?: Record<string, number>; onChange?: (v: Record<string, number>) => void }) {
  const { lengthUnit } = useSettings();
  const [local, setLocal] = useState(() => defaultValues(def));
  const v = { ...defaultValues(def), ...(values ?? local) };
  const set = (key: string, n: number) => {
    const next = { ...v, [key]: n };
    if (onChange) onChange(next);
    else setLocal(next);
  };
  const run = runCalc(def, v);
  // Solange kein einziger Wert geändert wurde, ist das Ergebnis nur ein Beispiel – das wird gesagt, nicht verschwiegen
  const state = calcState(def, v, run), example = state === 'beispiel';
  return (
    <div className="calc">
      {calcHint(def) && <p className="calc-hint">{calcHint(def)}</p>}
      <StepLabel n={2}>Werte eintragen</StepLabel>
      <div className={hasCalc3D(def.id) || hasCalcDiagram(def.id) || hasCalcArt(def) ? 'calc-top' : undefined}>
      {hasCalc3D(def.id) ? <Calc3D def={def} values={v} /> : hasCalcDiagram(def.id) ? <CalcDiagram id={def.id} def={def} values={v} /> : <CalcArt def={def} values={v} />}
      <div className="form-grid">
        {def.inputs.map((i) =>
          i.options && i.options.length <= 4 && i.options.some((o) => o.value === v[i.key]) ? (
            <Field key={i.key} label={i.label} help={i.help}>
              <div className="choice-row" role="group" aria-label={i.label}>
                {i.options.map((o) => <button key={o.label} type="button" className={`choice-btn ${o.value === v[i.key] ? 'on' : ''}`} aria-pressed={o.value === v[i.key]} onClick={() => set(i.key, o.value)}>{o.label}</button>)}
              </div>
            </Field>
          ) : i.options ? (
            <Field key={i.key} label={i.label} help={i.help}>
              <select value={String(v[i.key])} onChange={(e) => set(i.key, Number(e.target.value))}>
                {!i.options.some((o) => o.value === v[i.key]) && <option value={String(v[i.key])}>Eigener Wert: {v[i.key]} {i.unit}</option>}
                {i.options.map((o) => <option key={o.label} value={String(o.value)}>{o.label}</option>)}
              </select>
            </Field>
          ) : (
            <Field key={i.key} label={i.label} help={i.help}>
              <NumInput
                value={v[i.key]}
                onChange={(n) => set(i.key, n)}
                length={i.kind === 'length'}
                unit={i.kind === 'angle' ? '°' : i.kind === 'percent' ? '%' : i.kind === 'mass' ? 'kg' : i.kind === 'money' ? '€' : i.unit}
                ariaLabel={i.label}
              />
            </Field>
          ),
        )}
      </div>
      </div>
      {run.ok ? (
        <>
          <StepLabel n={3}>Ergebnis</StepLabel>
          {example && <p className="calc-example" data-calc-example>Das ist ein <strong>Beispiel</strong>: Es ist noch mit den vorgegebenen Beispielwerten gerechnet. Trage oben deine eigenen Werte ein.</p>}
          {state === 'gerechnet' && <p className="calc-state" data-calc-state="gerechnet">Gerechnet mit deinen Werten.{run.notes?.length ? ' Bitte die Hinweise darunter lesen.' : ''}</p>}
          <div className="stats">
            {run.outputs.map((o) => (
              <Stat key={o.label} label={o.label} primary={o.primary} value={formatValue(o.value, o.kind, lengthUnit, o.unit, o.decimals)} />
            ))}
          </div>
          {run.notes?.map((n, i) => <Notice key={i}>{n}</Notice>)}
          <Steps formula={def.formula} steps={run.steps} />
        </>
      ) : (
        <>
          <p className="calc-state bad" data-calc-state="fehlt"><strong>Noch kein Ergebnis.</strong> Mindestens eine Angabe fehlt oder passt nicht:</p>
          <Errors errors={run.errors} />
        </>
      )}
    </div>
  );
}
