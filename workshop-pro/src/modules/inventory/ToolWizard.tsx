import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BatteryCharging, BatteryFull, Drill, Hammer, Plug, Plus } from 'lucide-react';
import {
  EMPTY_ENTRY, ENTRY_LABEL, TOOL_BRANDS, TOOL_TYPES, batteryOverview, entryAsset, entryName, entryProblem, systemSuggestions, usesSystem,
  type ToolEntry, type ToolEntryKind,
} from '../../calc/toolBatteries';
import { fmt } from '../../core/num';
import { addAsset, useAssetDb, type Asset, type PowerSource } from '../../store/assets';
import { Card, Field, Notice, NumInput } from '../../ui/components';

const KIND_ICON = { werkzeug: Drill, akku: BatteryFull, ladegeraet: BatteryCharging } as const;
const KIND_TEXT: Record<ToolEntryKind, string> = {
  werkzeug: 'Bohrschrauber, Säge, Schleifer, Hammer …',
  akku: 'Einzelner Wechsel-Akku – mehrere gleiche auf einmal',
  ladegeraet: 'Ladegerät für die Akkus',
};
const POWER_CHOICES: { id: PowerSource; label: string; text: string; icon: typeof Plug }[] = [
  { id: 'akku', label: 'Mit Akku', text: 'Wechsel-Akku zum Einstecken', icon: BatteryFull },
  { id: 'kabel', label: 'Mit Kabel', text: 'Steckdose', icon: Plug },
  { id: 'ohne', label: 'Ohne Strom', text: 'Handwerkzeug', icon: Hammer },
];

/** Geführtes Hinzufügen von Werkzeug, Akku oder Ladegerät: Marke, was es ist, Akku-System. */
export function ToolWizard({ onOpen, onClose }: { onOpen: (id: string) => void; onClose: () => void }) {
  const db = useAssetDb();
  const [e, setE] = useState<ToolEntry>(EMPTY_ENTRY);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Asset[]>([]);
  const set = (p: Partial<ToolEntry>) => { setE({ ...e, ...p }); setErr(null); };
  const systems = systemSuggestions(db.assets, e.brand);
  const sys = usesSystem(e);

  const save = () => {
    const problem = entryProblem(e);
    if (problem) { setErr(problem); return; }
    const { name, extra, count } = entryAsset(e);
    const made = Array.from({ length: count }, () => addAsset('werkzeug', name, null, extra));
    setAdded([...made, ...added]);
    // Für das nächste Teil bleiben Marke und Akku-System stehen – so ist ein ganzer Koffer schnell erfasst
    setE({ ...EMPTY_ENTRY, kind: e.kind, brand: e.brand, system: e.system, power: e.power, voltage: e.kind === 'akku' ? e.voltage : null });
  };

  return (
    <Card title="Werkzeug, Akku oder Ladegerät hinzufügen" actions={<button className="btn ghost" onClick={onClose}>Schließen</button>}>
      <div data-tool-wizard>
        <p className="field-label">1. Was möchtest du hinzufügen?</p>
        <div className="choice-row">
          {(Object.keys(ENTRY_LABEL) as ToolEntryKind[]).map((k) => {
            const Icon = KIND_ICON[k];
            return (
              <button key={k} type="button" className={`choice ${e.kind === k ? 'active' : ''}`} aria-pressed={e.kind === k} data-entry-kind={k} onClick={() => set({ kind: k, count: 1 })}>
                <Icon size={22} aria-hidden /><span><strong>{ENTRY_LABEL[k]}</strong><span className="small muted">{KIND_TEXT[k]}</span></span>
              </button>
            );
          })}
        </div>

        <p className="field-label">2. Marke und was es ist</p>
        <div className="form-grid">
          <Field label="Marke" help="z. B. Makita, Bosch Professional, Milwaukee">
            <input type="text" list="tool-brands" value={e.brand} placeholder="z. B. Makita" onChange={(x) => set({ brand: x.target.value })} />
          </Field>
          {e.kind === 'werkzeug' && (
            <Field label="Was ist es?" help="z. B. Akku-Bohrschrauber, Stichsäge, Hammer">
              <input type="text" list="tool-types" value={e.type} placeholder="z. B. Akku-Bohrschrauber" onChange={(x) => set({ type: x.target.value })} />
            </Field>
          )}
          <Field label="Modell (optional)" help="Steht auf dem Typenschild, z. B. DDF485">
            <input type="text" value={e.model} placeholder={e.kind === 'akku' ? 'z. B. BL1850B' : e.kind === 'ladegeraet' ? 'z. B. DC18RC' : 'z. B. DDF485'} onChange={(x) => set({ model: x.target.value })} />
          </Field>
        </div>

        {e.kind === 'werkzeug' && (
          <>
            <p className="field-label">3. Wie bekommt es Strom?</p>
            <div className="choice-row">
              {POWER_CHOICES.map((c) => (
                <button key={c.id} type="button" className={`choice ${e.power === c.id ? 'active' : ''}`} aria-pressed={e.power === c.id} data-power={c.id} onClick={() => set({ power: c.id })}>
                  <c.icon size={22} aria-hidden /><span><strong>{c.label}</strong><span className="small muted">{c.text}</span></span>
                </button>
              ))}
            </div>
          </>
        )}

        {sys && (
          <>
            <p className="field-label">{e.kind === 'werkzeug' ? '4.' : '3.'} Akku-System</p>
            <div className="form-grid">
              <Field label="Akku-System" help="Welche Akku-Reihe? Steht auf Akku oder Gerät. Gleiches System = gleicher Eintrag, dann ordnet die App Akkus und Geräte zusammen.">
                <input type="text" list="tool-systems" value={e.system} placeholder="z. B. Makita LXT 18 V" onChange={(x) => set({ system: x.target.value })} />
              </Field>
              {e.kind === 'akku' && (
                <>
                  <Field label="Spannung (optional)"><NumInput value={e.voltage ?? NaN} allowEmpty unit="V" placeholder="z. B. 18" ariaLabel="Spannung" onChange={(v) => set({ voltage: Number.isNaN(v) ? null : v })} /></Field>
                  <Field label="Kapazität (optional)"><NumInput value={e.capacityAh ?? NaN} allowEmpty unit="Ah" placeholder="z. B. 5" ariaLabel="Kapazität" onChange={(v) => set({ capacityAh: Number.isNaN(v) ? null : v })} /></Field>
                </>
              )}
            </div>
          </>
        )}

        <div className="form-grid">
          {e.kind !== 'werkzeug' && <Field label="Anzahl gleicher Stück"><NumInput value={e.count} ariaLabel="Anzahl" onChange={(v) => set({ count: Number.isFinite(v) ? Math.round(v) : 1 })} /></Field>}
          {(e.kind === 'werkzeug' || e.count === 1) && <Field label="Seriennummer (optional)"><input type="text" value={e.serial} placeholder="z. B. 0123456" onChange={(x) => set({ serial: x.target.value })} /></Field>}
          <Field label="Wo liegt es? (optional)"><input type="text" value={e.location} placeholder="z. B. Werkstatt, Regal 2" onChange={(x) => set({ location: x.target.value })} /></Field>
        </div>

        <p className="small" data-entry-preview>Wird angelegt als: <strong>{entryName(e)}</strong>{e.kind !== 'werkzeug' && e.count > 1 ? ` – ${e.count} Stück, jedes mit eigener Kennung` : ''}</p>
        {err && <Notice kind="error">{err}</Notice>}
        <div className="row-actions"><button className="btn primary" data-entry-save onClick={save}><Plus size={16} /> Hinzufügen</button></div>
        {added.length > 0 && (
          <Notice kind="ok">
            <span data-entry-added>Hinzugefügt: {added.slice(0, 6).map((a, i) => <span key={a.id}>{i > 0 && ', '}<button className="linklike" onClick={() => onOpen(a.id)}>{a.code} {a.name}</button></span>)}{added.length > 6 ? ` und ${added.length - 6} weitere` : ''}.</span>{' '}
            Marke und Akku-System bleiben stehen – einfach das nächste Teil eintragen.
          </Notice>
        )}
      </div>
      <datalist id="tool-brands">{TOOL_BRANDS.map((b) => <option key={b} value={b} />)}</datalist>
      <datalist id="tool-types">{TOOL_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="tool-systems">{systems.map((s) => <option key={s} value={s} />)}</datalist>
    </Card>
  );
}

/** Akkus und Geräte je Akku-System – nur nach den Einträgen des Nutzers, ohne Aussage über Verträglichkeit. */
export function BatteryOverview({ onOpen }: { onOpen: (id: string) => void }) {
  const db = useAssetDb();
  const { groups, withoutSystem } = batteryOverview(db.assets);
  if (groups.length === 0 && withoutSystem.length === 0) return null;
  const names = (list: Asset[]) => list.map((a, i) => <span key={a.id}>{i > 0 && ', '}<button className="linklike" onClick={() => onOpen(a.id)}>{a.name}</button></span>);
  return (
    <Card title="Akkus nach System">
      <ul className="plain-list" data-battery-overview>
        {groups.map((g) => (
          <li key={g.system} data-system={g.system}>
            <div className="grow">
              <strong>{g.system}</strong>
              <div className="small">
                {g.batteries.length === 1 ? '1 Akku' : `${g.batteries.length} Akkus`}
                {g.totalAh > 0 && ` · zusammen ${fmt(g.totalAh, 1)} Ah${g.unknownAh > 0 ? ` (+ ${g.unknownAh} ohne Angabe)` : ''}`}
                {' · '}{g.chargers.length === 1 ? '1 Ladegerät' : `${g.chargers.length} Ladegeräte`}
                {' · '}{g.tools.length === 1 ? '1 Gerät' : `${g.tools.length} Geräte`}
              </div>
              {g.tools.length > 0 && <div className="small muted">Geräte: {names(g.tools)}</div>}
              {g.hints.map((h) => <div key={h} className="small" data-system-hint>{h}</div>)}
              {/festool/i.test(g.system) && <div className="small"><Link to="/festool">Ladestand der Festool-Bluetooth-Akkus ansehen</Link></div>}
            </div>
          </li>
        ))}
        {withoutSystem.length > 0 && <li><div className="grow"><strong>Ohne Akku-System</strong><div className="small muted">{names(withoutSystem)} – beim Gerät das Akku-System nachtragen, dann wird es zugeordnet.</div></div></li>}
      </ul>
      <p className="muted small">Geordnet nach dem Akku-System, das du einträgst. Ob ein Akku wirklich in ein Gerät passt, sagt der Hersteller.</p>
    </Card>
  );
}
