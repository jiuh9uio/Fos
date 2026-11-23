import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MACHINE_FIELDS, MACHINE_LABEL, machineErrors, type Machine, type MachineType, type Recommendation } from '../../calc/cutting/machines';
import { uid } from '../../core/num';
import { machineStore, useMachines } from '../../store/machines';
import { Card, NumField } from '../../ui/components';

/** Eingabe der eigenen Sägen. Grenzwerte stammen aus der Bedienungsanleitung bzw. eigener Erfahrung – nichts ist vorbelegt. */
export function MachinePark() {
  const machines = useMachines();
  const set = (id: string, p: Partial<Machine>) => machineStore.set((l) => l.map((m) => (m.id === id ? { ...m, ...p } : m)));
  const add = (type: MachineType) => machineStore.set((l) => [...l, { id: uid('ma'), type, name: MACHINE_LABEL[type], cutHeight: NaN, ripWidth: NaN, maxCutLength: NaN, crossWidth: NaN, maxPiece: NaN }]);
  // Bleibt offen, solange der Nutzer daran arbeitet; beim Öffnen der Seite nur aufgeklappt, wenn etwas fehlt
  const [open, setOpen] = useState(() => machines.some((m) => machineErrors(m).length > 0));
  const ready = machines.filter((m) => machineErrors(m).length === 0).length;
  return (
    <Card title="Meine Sägen" className="no-print">
      <details className="advanced" open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>{machines.length === 0 ? 'Noch keine Säge eingetragen – für Werkzeugvorschläge in der Schnittführung hier anlegen' : `${ready} von ${machines.length} Säge(n) vollständig – bearbeiten`}</summary>
        <div className="variants">
          {(Object.keys(MACHINE_LABEL) as MachineType[]).map((t) => <button key={t} className="btn small" onClick={() => add(t)}><Plus size={14} /> {MACHINE_LABEL[t]}</button>)}
        </div>
        {machines.map((m) => (
          <div key={m.id} className="subform op-row">
            <div className="card-head"><h3>{MACHINE_LABEL[m.type]}</h3><button className="btn icon ghost" aria-label={`${m.name} entfernen`} onClick={() => machineStore.set((l) => l.filter((x) => x.id !== m.id))}><Trash2 size={16} /></button></div>
            <div className="form-grid">
              <label className="field"><span className="field-label">Bezeichnung</span><input type="text" value={m.name} placeholder="z. B. Modellname" onChange={(e) => set(m.id, { name: e.target.value })} /></label>
              {MACHINE_FIELDS[m.type].map((f) => <NumField key={f.key} label={f.label} length value={m[f.key]} onChange={(v) => set(m.id, { [f.key]: v })} help={f.help} />)}
            </div>
          </div>
        ))}
        <p className="muted small">Die Werte bitte aus der Bedienungsanleitung deiner Maschine eintragen; die App kennt keine Modelldaten. Der Vorschlag prüft nur, ob ein Schnitt innerhalb dieser Grenzen liegt – ob er sich sicher ausführen lässt, entscheidest du an der Maschine.</p>
      </details>
    </Card>
  );
}

/** Anzeige des Vorschlags in den Führungen. */
export function ToolAdvice({ rec, count }: { rec: Recommendation; count: number }) {
  if (count === 0) return <div className="tool-advice none" data-advice="leer"><strong>Werkzeugvorschlag:</strong> <span className="muted">Trage unter „Meine Sägen“ deine Maschinen ein, dann steht hier, womit sich dieser Schnitt am besten ausführen lässt.</span></div>;
  return (
    <div className={`tool-advice ${rec.best ? '' : 'none'}`} data-advice={rec.best?.machine.type ?? 'keins'}>
      {rec.best ? (
        <>
          <span className="saw-kicker">Am besten mit</span>
          <strong className="tool-name">{rec.best.machine.name}</strong>
          <span>{rec.best.how}</span>
          <span className="muted small">{rec.best.reasons.join(' · ')}</span>
        </>
      ) : <><strong>Keine deiner Sägen passt für diesen Schnitt.</strong><span className="muted small">Gründe siehe unten.</span></>}
      {(rec.others.length > 0 || rec.incomplete.length > 0) && (
        <details>
          <summary>Andere Sägen ({rec.others.length + rec.incomplete.length})</summary>
          <ul>
            {rec.others.map((c) => <li key={c.machine.id}><strong>{c.machine.name}:</strong> {c.ok ? `möglich – ${c.how}` : `nicht geeignet – ${c.reasons.join('; ')}`}</li>)}
            {rec.incomplete.map((m) => <li key={m.id}><strong>{m.name || MACHINE_LABEL[m.type]}:</strong> Grenzwerte fehlen, nicht bewertet</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
