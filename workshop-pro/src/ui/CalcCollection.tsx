import type { CalcDef } from '../core/calcdef';
import { Card, SaveBar } from './components';
import { CalcPicker, useChoosing } from './CalcPicker';
import { CalcRunner } from './CalcRunner';

export interface CollectionState { calcId: string; values: Record<string, Record<string, number>> }

/** Auswahl + Ausführung einer Liste deklarativer Rechner (nach Gruppen sortiert). */
export function CalcCollection({ moduleId, calcs, state, patch }: { moduleId: string; calcs: CalcDef[]; state: CollectionState; patch: (p: Partial<CollectionState>) => void }) {
  const def = calcs.find((c) => c.id === state.calcId) ?? calcs[0];
  const [choosing, setChoosing] = useChoosing(!!state.values[def.id]);
  return (
    <>
      <Card>
        <CalcPicker calcs={calcs} current={def} open={choosing} setOpen={setChoosing} onPick={(calcId) => patch({ calcId })} />
      </Card>
      {!choosing && (
        <Card title={def.title}>
          <CalcRunner key={def.id} def={def} values={state.values[def.id]} onChange={(v) => patch({ values: { ...state.values, [def.id]: v } })} />
        </Card>
      )}
      {!choosing && <SaveBar moduleId={moduleId} defaultTitle={def.title} input={{ calcId: def.id, values: { [def.id]: state.values[def.id] ?? {} } }} />}
    </>
  );
}
