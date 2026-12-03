import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { MACHINE_FIELDS, MACHINE_GROUPS, MACHINE_LABEL, MACHINE_TEMPLATES, machineErrors, type Machine, type MachineType, type Recommendation } from '../../calc/cutting/machines';
import { uid } from '../../core/num';
import { machineStore, useMachines, type WorkshopMachine } from '../../store/machines';
import { Card, NumField } from '../../ui/components';

const blank = (type: MachineType, name: string): Machine => ({ id: uid('ma'), type, name, cutHeight: NaN, ripWidth: NaN, maxCutLength: NaN, crossWidth: NaN, maxPiece: NaN, maxDepth: NaN, maxDia: NaN, throat: NaN, stroke: NaN, note: '' });

/**
 * Liste und Eingabe der eigenen Geräte; `types` beschränkt auf die für die Seite relevanten Arten.
 * `extra` hängt je Maschine zusätzliche Bedienelemente an (z. B. die Verknüpfung zum Inventar auf Inventar → „Maschinen für Zuschnitt“).
 */
export function MachineEditor({ types, templates = false, extra }: { types?: MachineType[]; templates?: boolean; extra?: (m: WorkshopMachine) => ReactNode }) {
  const all = useMachines();
  const machines = types ? all.filter((m) => types.includes(m.type)) : all;
  const set = (id: string, p: Partial<Machine>) => machineStore.set((l) => l.map((m) => (m.id === id ? { ...m, ...p } : m)));
  const groups = MACHINE_GROUPS.map((g) => ({ ...g, types: g.types.filter((t) => !types || types.includes(t)) })).filter((g) => g.types.length);
  const tpls = MACHINE_TEMPLATES.filter((t) => !types || types.includes(t.type));
  return (
    <>
      {groups.map((g) => (
        <div key={g.title} className="variants">
          <span className="muted small">{g.title}:</span>
          {g.types.map((t) => <button key={t} className="btn small" onClick={() => machineStore.set((l) => [...l, blank(t, MACHINE_LABEL[t])])}><Plus size={14} /> {MACHINE_LABEL[t]}</button>)}
        </div>
      ))}
      {templates && tpls.length > 0 && (
        <div className="variants">
          <span className="muted small">Vorlagen (Händlerangaben, bitte mit der Anleitung prüfen):</span>
          {tpls.map((t) => <button key={t.name} className="btn small" title={`${t.source} · geprüft ${t.checked}`} onClick={() => machineStore.set((l) => [...l, { ...blank(t.type, t.name), ...t.values, note: `Vorlage – ${t.source}` }])}><Plus size={14} /> {t.name}</button>)}
        </div>
      )}
      {machines.map((m) => {
        const errs = machineErrors(m);
        return (
          <div key={m.id} className="subform op-row" data-machine={m.type}>
            <div className="card-head"><h3>{MACHINE_LABEL[m.type]}{errs.length > 0 && <span className="badge warn">Grenzwerte fehlen</span>}</h3><button className="btn icon ghost" aria-label={`${m.name} entfernen`} onClick={() => machineStore.set((l) => l.filter((x) => x.id !== m.id))}><Trash2 size={16} /></button></div>
            <div className="form-grid">
              <label className="field"><span className="field-label">Bezeichnung / Modell</span><input type="text" value={m.name} placeholder="z. B. Modellname" onChange={(e) => set(m.id, { name: e.target.value })} /></label>
              {MACHINE_FIELDS[m.type].map((f) => <NumField key={f.key} label={f.label} length value={m[f.key] ?? NaN} onChange={(v) => set(m.id, { [f.key]: v })} help={f.help} />)}
              <label className="field"><span className="field-label">Notiz</span><input type="text" value={m.note ?? ''} placeholder="Zubehör, Standort, Besonderheiten" onChange={(e) => set(m.id, { note: e.target.value })} /></label>
            </div>
            {extra?.(m)}
          </div>
        );
      })}
      <p className="muted small">Grenzwerte bitte aus der Bedienungsanleitung eintragen. Der Vorschlag in den Führungen prüft nur, ob eine Bearbeitung innerhalb dieser Grenzen liegt – ob sie sich sicher ausführen lässt, entscheidest du an der Maschine.</p>
    </>
  );
}

/** Aufklappbare Karte für Zuschnitt und Werkstückprogramme. */
export function MachinePark({ types, title = 'Meine Sägen' }: { types?: MachineType[]; title?: string }) {
  const all = useMachines();
  const machines = types ? all.filter((m) => types.includes(m.type)) : all;
  // Bleibt offen, solange der Nutzer daran arbeitet; beim Öffnen der Seite nur aufgeklappt, wenn etwas fehlt
  const [open, setOpen] = useState(() => machines.some((m) => machineErrors(m).length > 0));
  const ready = machines.filter((m) => machineErrors(m).length === 0).length;
  return (
    <Card title={title} className="no-print" actions={<Link className="btn small" to="/inventar?reiter=maschinen">Alle Maschinen</Link>}>
      <details className="advanced" open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>{machines.length === 0 ? 'Noch nichts eingetragen – für Gerätevorschläge in der Führung hier anlegen' : `${ready} von ${machines.length} Gerät(en) vollständig – bearbeiten`}</summary>
        <MachineEditor types={types} templates />
      </details>
    </Card>
  );
}

/** Anzeige des Vorschlags in den Führungen. */
export function ToolAdvice({ rec, count }: { rec: Recommendation; count: number }) {
  if (count === 0) return <div className="tool-advice none" data-advice="leer"><strong>Gerätevorschlag:</strong> <span className="muted">Trage unter Inventar → „Maschinen für Zuschnitt“ deine Maschinen ein, dann steht hier, womit sich dieser Schritt am besten ausführen lässt.</span></div>;
  return (
    <div className={`tool-advice ${rec.best ? '' : 'none'}`} data-advice={rec.best?.machine.type ?? 'keins'}>
      {rec.best ? (
        <>
          <span className="saw-kicker">Am besten mit</span>
          <strong className="tool-name">{rec.best.machine.name}</strong>
          <span>{rec.best.how}</span>
          <span className="muted small">{rec.best.reasons.join(' · ')}</span>
        </>
      ) : <><strong>Keines deiner Geräte passt für diesen Schritt.</strong><span className="muted small">Gründe siehe unten.</span></>}
      {(rec.others.length > 0 || rec.incomplete.length > 0) && (
        <details>
          <summary>Andere Geräte ({rec.others.length + rec.incomplete.length})</summary>
          <ul>
            {rec.others.map((c) => <li key={c.machine.id}><strong>{c.machine.name}:</strong> {c.ok ? `möglich – ${c.how}` : `nicht geeignet – ${c.reasons.join('; ')}`}</li>)}
            {rec.incomplete.map((m) => <li key={m.id}><strong>{m.name || MACHINE_LABEL[m.type]}:</strong> Grenzwerte fehlen, nicht bewertet</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
