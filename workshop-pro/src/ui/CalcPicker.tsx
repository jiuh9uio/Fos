import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronRight, Pencil } from 'lucide-react';
import { defaultValues, type CalcDef } from '../core/calcdef';
import { calcHint } from '../data/calcHints';
import { CalcArt } from './CalcArt';
import { CalcDiagram, hasCalcDiagram } from './Diagrams';
import { Calc3D, hasCalc3D } from './Scenes3D';
import { reward } from './reward';

/** Schritt-Überschrift der Rechner („Konfigurator“: 1 auswählen, 2 Werte, 3 Ergebnis). */
export function StepLabel({ n, children, done }: { n: number; children: React.ReactNode; done?: boolean }) {
  return <div className={`step-label ${done ? 'done' : ''}`}><span className="step-no">{done ? <Check size={15} aria-hidden /> : n}</span><span>{children}</span></div>;
}

/**
 * Schritt 1 des Konfigurators: Rechner als große Bildkarten statt kleiner Knöpfe.
 * Nach der Auswahl klappt der Schritt zu einer Zeile mit „Ändern“ zusammen.
 */
export function CalcPicker({ calcs, current, open, setOpen, onPick }: { calcs: CalcDef[]; current: CalcDef; open: boolean; setOpen: (o: boolean) => void; onPick: (id: string) => void }) {
  const groups = [...new Set(calcs.map((c) => c.group))];
  if (!open) {
    return (
      <div className="wizard-step picked no-print">
        <StepLabel n={1} done>Du berechnest: <strong>{current.title}</strong></StepLabel>
        <button type="button" className="btn small" onClick={() => setOpen(true)}><Pencil size={15} aria-hidden /> Ändern</button>
      </div>
    );
  }
  return (
    <div className="wizard-step calc-picker no-print">
      <StepLabel n={1}>Was willst du berechnen?</StepLabel>
      {groups.map((g) => (
        <div key={g} className="calc-group">
          {groups.length > 1 && <span className="pick-group">{g}</span>}
          <div className="pick-grid">
            {calcs.filter((c) => c.group === g).map((c) => (
              <button key={c.id} type="button" aria-label={c.title} className={`pick ${c.id === current.id ? 'active' : ''}`} onClick={() => { reward('tick'); onPick(c.id); setOpen(false); }}>
                <span className="pick-thumb" aria-hidden>{hasCalc3D(c.id) ? <Calc3D thumb def={c} values={defaultValues(c)} /> : hasCalcDiagram(c.id) ? <CalcDiagram id={c.id} /> : <CalcArt def={c} values={defaultValues(c)} />}</span>
                <span className="pick-text"><strong>{c.title}</strong>{calcHint(c) && <span className="muted small">{calcHint(c)}</span>}</span>
                <ChevronRight size={18} aria-hidden />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Auswahl zuerst zeigen, solange zu diesem Rechner noch nichts eingegeben wurde und kein Rechner per Link verlangt ist. */
export function useChoosing(hasValues: boolean): [boolean, (o: boolean) => void] {
  const [params] = useSearchParams();
  return useState(() => !hasValues && !params.get('rechner'));
}

/** Kartentitel als nummerierter Schritt – damit jede Seite von oben nach unten als 1 · 2 · 3 lesbar ist. */
export const stepTitle = (n: number, text: React.ReactNode) => <StepLabel n={n}>{text}</StepLabel>;
