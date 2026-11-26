import { MACHINE_GROUPS, MACHINE_LABEL, machineErrors } from '../calc/cutting/machines';
import { useMachines } from '../store/machines';
import { Link } from 'react-router-dom';
import { Card, PageHeader, Stat } from '../ui/components';
import { MachineEditor } from './cutting/MachinePark';

export const DEVICES_MODULE = 'geraete';

export default function DevicesPage() {
  const machines = useMachines();
  const ready = machines.filter((m) => machineErrors(m).length === 0).length;
  return (
    <>
      <PageHeader moduleId={DEVICES_MODULE} title="Meine Geräte" subtitle="Alle eigenen Maschinen mit ihren Grenzwerten – Grundlage für die Gerätevorschläge in Säge- und Bearbeitungsführung" />
      <Card>
        <div className="stats">
          <Stat primary label="Geräte" value={machines.length} sub={`${ready} mit vollständigen Grenzwerten`} />
          {MACHINE_GROUPS.map((g) => <Stat key={g.title} label={g.title} value={machines.filter((m) => g.types.includes(m.type)).length} sub={machines.filter((m) => g.types.includes(m.type)).map((m) => m.name || MACHINE_LABEL[m.type]).join(', ') || '–'} />)}
        </div>
      </Card>
      <Card title="Geräteliste">
        <MachineEditor templates />
      </Card>
      <Card title="Wofür die Angaben genutzt werden">
        <ul>
          <li><strong>Sägen</strong> erscheinen in der Sägeführung (Platten) und Schnittführung (Leisten).</li>
          <li><strong>Fräsen und Bohren</strong> erscheinen in der Bearbeitungsführung der Werkstückprogramme.</li>
          <li><strong>Sonstige Geräte</strong> werden nur aufgelistet. Wartung, Prüfungen und Seriennummern stehen in <Link to="/inventar">Inventar & Wartung</Link>.</li>
        </ul>
        <p className="muted small">Die Liste liegt lokal auf diesem Gerät und ist in der Datensicherung enthalten.</p>
      </Card>
    </>
  );
}
