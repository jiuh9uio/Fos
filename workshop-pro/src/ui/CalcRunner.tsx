import { useState } from 'react';
import { defaultValues, runCalc, type CalcDef } from '../core/calcdef';
import { useSettings } from '../store/settings';
import { Errors, Field, formatValue, Notice, NumInput, Stat, Steps } from './components';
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
  return (
    <div className="calc">
      {def.description && <p className="muted">{def.description}</p>}
      <StepLabel n={2}>Werte eintragen</StepLabel>
      <div className={hasCalc3D(def.id) || hasCalcDiagram(def.id) || hasCalcArt(def) ? 'calc-top' : undefined}>
      {hasCalc3D(def.id) ? <Calc3D def={def} values={v} /> : hasCalcDiagram(def.id) ? <CalcDiagram id={def.id} def={def} values={v} /> : <CalcArt def={def} values={v} />}
      <div className="form-grid">
        {def.inputs.map((i) =>
          i.options ? (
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
          <div className="stats">
            {run.outputs.map((o) => (
              <Stat key={o.label} label={o.label} primary={o.primary} value={formatValue(o.value, o.kind, lengthUnit, o.unit, o.decimals)} />
            ))}
          </div>
          {run.notes?.map((n, i) => <Notice key={i}>{n}</Notice>)}
          <Steps formula={def.formula} steps={run.steps} />
        </>
      ) : (
        <Errors errors={run.errors} />
      )}
    </div>
  );
}
