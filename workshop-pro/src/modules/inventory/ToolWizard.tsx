import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BatteryCharging, BatteryFull, Drill, Hammer, Plug, Plus, Tag } from 'lucide-react';
import {
  EMPTY_ENTRY, ENTRY_LABEL, TOOL_BRANDS, TOOL_TYPES, batteryOverview, entryAssets, entryName, inventoryNumbers, entryProblem, systemSuggestions, usesSystem,
  type ToolEntry, type ToolEntryKind,
} from '../../calc/toolBatteries';
import { fmt } from '../../core/num';
import { addAsset, nextInventoryNo, useAssetDb, type Asset, type PowerSource } from '../../store/assets';
import { quickLabelPath } from '../../print/quickLabel';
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
function Shell({ embedded, onClose, children }: { embedded?: boolean; onClose?: () => void; children: React.ReactNode }) {
  return embedded ? <div className="tool-wizard-embedded">{children}</div> : <Card title="Werkzeug, Akku oder Ladegerät hinzufügen" actions={<button className="btn ghost" onClick={onClose}>Schließen</button>}>{children}</Card>;
}
/** `embedded`: im Etikettendruck eingebettet – ohne eigene Karte; nach dem Hinzufügen übernimmt `onAdded` (dort erscheint gleich das Etikett). */
export function ToolWizard({ onOpen, onClose, embedded, onAdded }: { onOpen?: (id: string) => void; onClose?: () => void; embedded?: boolean; onAdded?: (made: Asset[]) => void }) {
  const db = useAssetDb();
  const [e, setE] = useState<ToolEntry>(EMPTY_ENTRY);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Asset[]>([]);
  const [batch, setBatch] = useState<Asset[]>([]);
  const navigate = useNavigate();
  const set = (p: Partial<ToolEntry>) => { setE({ ...e, ...p }); setErr(null); };
  const systems = systemSuggestions(db.assets, e.brand);
  const sys = usesSystem(e);

  const save = () => {
    const problem = entryProblem(e, db.assets);
    if (problem) { setErr(problem); return; }
    const made = entryAssets(e, db.assets).map((x) => addAsset('werkzeug', x.name, null, x.extra));
    setAdded([...made, ...added]);
    setBatch(made);
    onAdded?.(made);
    // Für das nächste Teil bleiben Marke, Akku-System und Kaufdaten stehen; die Inventarnummer zählt weiter
    const lastNo = made.at(-1)?.inventoryNo;
    setE({ ...EMPTY_ENTRY, kind: e.kind, brand: e.brand, system: e.system, power: e.power, voltage: e.kind === 'akku' ? e.voltage : null, purchaseDate: e.purchaseDate, warrantyUntil: e.warrantyUntil,
      inventoryNo: lastNo ? nextInventoryNo([...db.assets, ...made], lastNo) : '' });
  };

  return (
    <Shell embedded={embedded} onClose={onClose}>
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
          <Field label="Modell / Teilenummer (optional)" help="Steht auf dem Typenschild, z. B. DDF485 oder 10487030">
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

        <p className="field-label">{e.kind === 'werkzeug' ? (sys ? '5.' : '4.') : '4.'} Inventar, Kauf und Garantie (alles freiwillig)</p>
        <div className="form-grid">
          <Field label="Inventarnummer" help={e.kind !== 'werkzeug' && e.count > 1 && e.inventoryNo ? `Wird hochgezählt: ${inventoryNumbers(e.inventoryNo, e.count, db.assets.map((a) => a.inventoryNo ?? '')).join(', ')}` : 'Deine eigene Nummer, z. B. 017. Steht auf dem Etikett.'}>
            <span className="row-actions">
              <input type="text" value={e.inventoryNo} placeholder="z. B. 017" aria-label="Inventarnummer" onChange={(x) => set({ inventoryNo: x.target.value })} />
              {!e.inventoryNo && <button type="button" className="btn small" data-next-inv onClick={() => set({ inventoryNo: nextInventoryNo(db.assets) })}>Nächste freie</button>}
            </span>
          </Field>
          <Field label="Kaufdatum"><input type="date" value={e.purchaseDate} aria-label="Kaufdatum" onChange={(x) => set({ purchaseDate: x.target.value })} /></Field>
          <Field label="Garantie bis"><input type="date" value={e.warrantyUntil} aria-label="Garantie bis" onChange={(x) => set({ warrantyUntil: x.target.value })} /></Field>
          {(e.kind === 'werkzeug' || e.count === 1) && <Field label="Garantienummer" help="Registrier- oder Garantienummer des Herstellers"><input type="text" value={e.warrantyNo} placeholder="z. B. 9811058541" aria-label="Garantienummer" onChange={(x) => set({ warrantyNo: x.target.value })} /></Field>}
        </div>

        <p className="small" data-entry-preview>Wird angelegt als: <strong>{entryName(e)}</strong>{e.kind !== 'werkzeug' && e.count > 1 ? ` – ${e.count} Stück, jedes mit eigener Kennung` : ''}</p>
        {err && <Notice kind="error">{err}</Notice>}
        <div className="row-actions"><button className="btn primary" data-entry-save onClick={save}><Plus size={16} /> Hinzufügen</button></div>
        {added.length > 0 && !embedded && (
          <Notice kind="ok">
            <span data-entry-added>Hinzugefügt: {added.slice(0, 6).map((a, i) => <span key={a.id}>{i > 0 && ', '}<button className="linklike" onClick={() => onOpen?.(a.id)}>{a.code} {a.name}</button></span>)}{added.length > 6 ? ` und ${added.length - 6} weitere` : ''}.</span>{' '}
            Marke, Akku-System und Kaufdaten bleiben stehen – einfach das nächste Teil eintragen.
            {batch.length > 0 && (
              <span className="row-actions" style={{ marginTop: '.5rem' }}>
                <button type="button" className="btn primary small" data-entry-print onClick={() => navigate(batch.length === 1 ? `/drucken?geraet=${encodeURIComponent(batch[0].id)}` : quickLabelPath('inv', batch.map((a) => a.id)))}><Tag size={14} /> {batch.length === 1 ? 'Etikett mit QR-Code drucken' : `${batch.length} Etiketten mit QR-Code drucken`}</button>
                {added.length > batch.length && <button type="button" className="btn small" data-entry-print-all onClick={() => navigate(quickLabelPath('inv', added.map((a) => a.id)))}>Alle {added.length} drucken</button>}
              </span>
            )}
          </Notice>
        )}
      </div>
      <datalist id="tool-brands">{TOOL_BRANDS.map((b) => <option key={b} value={b} />)}</datalist>
      <datalist id="tool-types">{TOOL_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="tool-systems">{systems.map((s) => <option key={s} value={s} />)}</datalist>
    </Shell>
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
