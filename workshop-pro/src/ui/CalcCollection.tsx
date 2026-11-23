import type { CalcDef } from '../core/calcdef';
import { Card, SaveBar } from './components';
import { CalcRunner } from './CalcRunner';

export interface CollectionState { calcId: string; values: Record<string, Record<string, number>> }

/** Auswahl + Ausführung einer Liste deklarativer Rechner (nach Gruppen sortiert). */
export function CalcCollection({ moduleId, calcs, state, patch }: { moduleId: string; calcs: CalcDef[]; state: CollectionState; patch: (p: Partial<CollectionState>) => void }) {
  const def = calcs.find((c) => c.id === state.calcId) ?? calcs[0];
  const groups = [...new Set(calcs.map((c) => c.group))];
  return (
    <>
      <Card>
        <div className="calc-picker no-print">
          {groups.map((g) => (
            <div key={g} className="calc-group">
              <span className="muted small">{g}</span>
              <div>
                {calcs.filter((c) => c.group === g).map((c) => (
                  <button key={c.id} className={`btn small ${c.id === def.id ? 'active' : ''}`} onClick={() => patch({ calcId: c.id })}>{c.title}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card title={def.title}>
        <CalcRunner key={def.id} def={def} values={state.values[def.id]} onChange={(v) => patch({ values: { ...state.values, [def.id]: v } })} />
      </Card>
      <SaveBar moduleId={moduleId} defaultTitle={def.title} input={{ calcId: def.id, values: { [def.id]: state.values[def.id] ?? {} } }} />
    </>
  );
}
