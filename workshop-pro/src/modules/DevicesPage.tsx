import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { MACHINE_GROUPS, MACHINE_LABEL, machineErrors } from '../calc/cutting/machines';
import { dueList, today } from '../calc/maintenance';
import { KIND_LABEL, openIssues, useAssetDb, type Asset } from '../store/assets';
import { createAssetForMachine, linkMachine, useMachines, type WorkshopMachine } from '../store/machines';
import { Card, PageHeader, Stat } from '../ui/components';
import { MachineEditor } from './cutting/MachinePark';

export const DEVICES_MODULE = 'geraete';

const KIND_ORDER = { werkzeug: 0, anlage: 1, messgeraet: 2 } as const;

/** Verknüpfung einer Werkstatt-Maschine mit ihrem Eintrag in „Inventar & Wartung“. */
function InventoryLink({ machine, assets }: { machine: WorkshopMachine; assets: Asset[] }) {
  const asset = assets.find((a) => a.id === machine.assetId);
  const issues = asset ? openIssues(asset).length : 0;
  const due = asset ? dueList([asset], today()).filter((d) => d.info.status === 'ueberfaellig' || d.info.status === 'faellig').length : 0;
  const sorted = [...assets].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.code.localeCompare(b.code));
  const label = machine.name || MACHINE_LABEL[machine.type];
  return (
    <div className="machine-inventory" data-machine-link={machine.id}>
      <label className="field">
        <span className="field-label">Im Inventar (Wartung, Seriennummer, Störungen)</span>
        <select value={asset ? asset.id : ''} aria-label={`Inventareintrag für ${label}`} onChange={(e) => linkMachine(machine.id, e.target.value || null)}>
          <option value="">– nicht verknüpft –</option>
          {sorted.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name} ({KIND_LABEL[a.kind]})</option>)}
        </select>
      </label>
      {asset ? (
        <p className="small">
          Im Inventar: <Link to={`/inventar?id=${asset.id}`}><strong>{asset.code} · {asset.name}</strong></Link>
          {issues > 0 && <span className="badge bad">{issues} offene Störung{issues === 1 ? '' : 'en'}</span>}
          {due > 0 && <span className="badge warn">{due} Wartung{due === 1 ? '' : 'en'} fällig</span>}
          {issues === 0 && due === 0 && <span className="muted"> · nichts offen</span>}
        </p>
      ) : (
        <p className="small">
          <button type="button" className="btn small" onClick={() => createAssetForMachine(machine.id)}><ClipboardList size={14} /> Im Inventar anlegen</button>
          <span className="muted"> Legt einen Eintrag unter Werkzeuge → Maschine an und verknüpft ihn – dort kommen Seriennummer, Wartung und Störungen hin.</span>
        </p>
      )}
    </div>
  );
}

export default function DevicesPage() {
  const machines = useMachines();
  const assets = useAssetDb().assets;
  const ready = machines.filter((m) => machineErrors(m).length === 0).length;
  const linked = machines.filter((m) => assets.some((a) => a.id === m.assetId)).length;
  return (
    <>
      <PageHeader moduleId={DEVICES_MODULE} title="Maschinen-Grenzwerte" subtitle="Deine Werkstatt-Maschinen (Sägen, Fräsen, Bohren) mit ihren Grenzwerten – Grundlage für die Gerätevorschläge beim Zuschneiden und Fräsen. Wartung und Störungen stehen im Inventar." />
      <Card>
        <div className="stats">
          <Stat primary label="Geräte" value={machines.length} sub={`${ready} mit vollständigen Grenzwerten · ${linked} im Inventar verknüpft`} />
          {MACHINE_GROUPS.map((g) => <Stat key={g.title} label={g.title} value={machines.filter((m) => g.types.includes(m.type)).length} sub={machines.filter((m) => g.types.includes(m.type)).map((m) => m.name || MACHINE_LABEL[m.type]).join(', ') || '–'} />)}
        </div>
      </Card>
      <Card title="Geräteliste">
        <MachineEditor templates extra={(m) => <InventoryLink machine={m} assets={assets} />} />
      </Card>
      <Card title="Wofür die Angaben genutzt werden">
        <ul>
          <li><strong>Sägen</strong> erscheinen in der Sägeführung (Platten) und Schnittführung (Leisten).</li>
          <li><strong>Fräsen und Bohren</strong> erscheinen in der Bearbeitungsführung der Werkstückprogramme.</li>
          <li><strong>Wartung, Prüfungen, Seriennummer und Störungen</strong> stehen in <Link to="/inventar">Inventar & Wartung</Link>. Verknüpfe dazu jede Maschine mit ihrem Inventareintrag – oder lege ihn mit „Im Inventar anlegen“ an.</li>
        </ul>
        <p className="muted small">Die Liste liegt lokal auf diesem Gerät und ist in der Datensicherung enthalten.</p>
      </Card>
    </>
  );
}
