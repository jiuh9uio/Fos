import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ruler } from 'lucide-react';
import { KIND_LABEL, transferDrafts, type MeasureKind } from '../calc/measure';
import { fmt } from '../core/num';
import { useMeasurements } from '../store/measurements';
import { readDraft, replaceDraft } from '../store/projects';

/**
 * „Aus Aufmaß übernehmen“ direkt im Rechner: zeigt die gespeicherten Aufmaße, die zu diesem Rechner passen,
 * und trägt die Maße auf Knopfdruck ein (bisheriger Stand wird gesichert). Gegenstück zu „Werte übertragen in …“ im Modul Messen.
 */
export function MeasurePicker({ options }: { options: { targetId: string; kinds: MeasureKind[]; label: string }[] }) {
  const all = useMeasurements();
  const [done, setDone] = useState('');
  const kinds = [...new Set(options.flatMap((o) => o.kinds))];
  const list = all.filter((m) => kinds.includes(m.kind));
  const take = (id: string, targetId: string, label: string) => {
    const m = all.find((x) => x.id === id); if (!m) return;
    try {
      for (const [moduleId, draft] of transferDrafts(m, targetId, (k) => readDraft(k, null))) replaceDraft(moduleId, draft, `Aufmaß „${m.name || KIND_LABEL[m.kind]}“ übernommen`);
      setDone(`„${m.name || KIND_LABEL[m.kind]}“ übernommen (${label}).`);
    } catch (e) { setDone(`Nicht möglich: ${e instanceof Error ? e.message : e}`); }
  };
  return (
    <details className="advanced measure-picker no-print" data-measure-picker>
      <summary><Ruler size={15} /> Aus Aufmaß übernehmen{list.length ? ` (${list.length})` : ''}</summary>
      {list.length === 0 ? <p className="small muted">Noch kein passendes Aufmaß gespeichert ({kinds.map((k) => KIND_LABEL[k]).join(' oder ')}). <Link to="/messen">Jetzt messen</Link></p> : (
        <ul className="plain-list">{list.map((m) => (
          <li key={m.id}>
            <span className="grow"><strong>{m.name || KIND_LABEL[m.kind]}</strong><br /><span className="small muted">{KIND_LABEL[m.kind]} · {fmt(m.a, 0)} × {fmt(m.b, 0)} mm{m.openings.length ? ` · ${m.openings.reduce((s, o) => s + o.count, 0)} Öffnung(en)` : ''}</span></span>
            <span className="row-actions">{options.filter((o) => o.kinds.includes(m.kind)).map((o) => <button key={o.targetId} type="button" className="btn small" data-take={`${m.id}:${o.targetId}`} onClick={() => take(m.id, o.targetId, o.label)}>{o.label}</button>)}</span>
          </li>
        ))}</ul>
      )}
      {done && <p className="small" data-measure-taken>{done}</p>}
      {list.length > 0 && <p className="small muted">Der bisherige Stand dieses Rechners wird vorher gesichert („Früheren Stand wiederherstellen“). <Link to="/messen">Neu messen</Link></p>}
    </details>
  );
}
