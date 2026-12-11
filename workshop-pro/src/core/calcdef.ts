/**
 * Deklarative Rechnerdefinition.
 * Ein Rechner beschreibt Eingaben, Formel und Ausgaben als reine Daten/Funktionen –
 * die Oberfläche (ui/CalcRunner) rendert daraus Formular, Ergebnis und Rechenweg.
 * Neue Rechner entstehen so ohne UI-Code und sind direkt testbar.
 */
import { CalcError, isNum } from './num';

/** Art der Größe; steuert Einheit und Formatierung. Längen immer in mm, Winkel in Grad. */
export type ValueKind =
  | 'length' | 'area' | 'volume' | 'angle' | 'mass' | 'number' | 'count' | 'percent' | 'money' | 'custom';

export interface InputDef {
  key: string;
  label: string;
  kind: ValueKind;
  /** Einheit für kind 'custom' (z. B. 'kg/m³') */
  unit?: string;
  default: number;
  /** Untergrenze; mit minExclusive ist der Grenzwert selbst unzulässig */
  min?: number;
  minExclusive?: boolean;
  max?: number;
  maxExclusive?: boolean;
  integer?: boolean;
  help?: string;
  options?: { value: number; label: string }[];
}

export interface OutputValue {
  label: string;
  value: number;
  kind: ValueKind;
  unit?: string;
  decimals?: number;
  primary?: boolean;
}

export interface CalcOutput {
  outputs: OutputValue[];
  /** Nachvollziehbare Rechenschritte mit eingesetzten Zahlen */
  steps: string[];
  notes?: string[];
}

export interface CalcDef {
  id: string;
  title: string;
  group: string;
  description?: string;
  /** Formel(n) in allgemeiner Form */
  formula: string[];
  inputs: InputDef[];
  compute: (v: Record<string, number>) => CalcOutput;
}

export type CalcRun =
  | ({ ok: true } & CalcOutput)
  | { ok: false; errors: string[] };

export function defaultValues(def: CalcDef): Record<string, number> {
  return Object.fromEntries(def.inputs.map((i) => [i.key, i.default]));
}

/** Validiert alle Eingaben, führt die Berechnung aus und plausibilisiert das Ergebnis. */
export function runCalc(def: CalcDef, values: Record<string, number>): CalcRun {
  const errors: string[] = [];
  for (const i of def.inputs) {
    const v = values[i.key];
    if (!isNum(v)) {
      errors.push(`${i.label}: Bitte eine gültige Zahl eingeben.`);
      continue;
    }
    if (i.integer && !Number.isInteger(v)) errors.push(`${i.label} muss eine ganze Zahl sein.`);
    if (i.min !== undefined && (i.minExclusive ? v <= i.min : v < i.min))
      errors.push(`${i.label} muss ${i.minExclusive ? 'größer als' : 'mindestens'} ${i.min} sein.`);
    if (i.max !== undefined && (i.maxExclusive ? v >= i.max : v > i.max))
      errors.push(`${i.label} muss ${i.maxExclusive ? 'kleiner als' : 'höchstens'} ${i.max} sein.`);
  }
  if (errors.length) return { ok: false, errors };
  try {
    const out = def.compute(values);
    const bad = out.outputs.find((o) => !isNum(o.value));
    if (bad) return { ok: false, errors: [`Ergebnis „${bad.label}“ ist mit diesen Eingaben nicht berechenbar.`] };
    return { ok: true, ...out };
  } catch (e) {
    if (e instanceof CalcError) return { ok: false, errors: [e.message] };
    throw e;
  }
}

/** Zustand eines Rechners in einem Wort – für die Zeile über dem Ergebnis. */
export type CalcState = 'fehlt' | 'beispiel' | 'gerechnet';
export function calcState(def: CalcDef, values: Record<string, number>, run: CalcRun): CalcState {
  if (!run.ok) return 'fehlt';
  const base = defaultValues(def);
  return def.inputs.length > 0 && def.inputs.every((i) => Object.is(values[i.key], base[i.key])) ? 'beispiel' : 'gerechnet';
}
