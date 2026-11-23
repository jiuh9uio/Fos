import { useState } from 'react';
import { Search } from 'lucide-react';
import { MATERIAL_NOTE, MATERIALS, type MaterialGroup } from '../data/materialsDb';
import { Card, Notice, PageHeader } from '../ui/components';

const GROUPS: (MaterialGroup | 'Alle')[] = ['Alle', 'Holz', 'Holzwerkstoff', 'Metall', 'Kunststoff'];

export default function MaterialPage() {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<MaterialGroup | 'Alle'>('Alle');
  const needle = q.trim().toLowerCase();
  const list = MATERIALS.filter((m) => (group === 'Alle' || m.group === group) && (!needle || [m.name, m.workability, m.sawing, m.milling, m.finish, ...m.uses, ...m.notes].join(' ').toLowerCase().includes(needle)));
  return (
    <>
      <PageHeader moduleId="material" title="Materialdatenbank" subtitle={`${MATERIALS.length} Werkstoffe: Eigenschaften, Bearbeitung, Oberfläche, Besonderheiten`} />
      <Card>
        <label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Werkstoff, Anwendung oder Stichwort suchen …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Materialien durchsuchen" /></label>
        <div className="variants">{GROUPS.map((g) => <button key={g} className={`btn small ${group === g ? 'active' : ''}`} onClick={() => setGroup(g)}>{g}</button>)}</div>
        <Notice>{MATERIAL_NOTE} Härte = Brinellhärte quer zur Faser in N/mm²; Dauerhaftigkeit = Klasse des Kernholzes gegen Pilze (1 sehr dauerhaft … 5 nicht dauerhaft).</Notice>
        {list.map((m) => (
          <details key={m.id} className="joint" open={list.length === 1}>
            <summary><strong>{m.name}</strong><span className="tag">{m.group}</span><span className="tag">{m.density[0] === m.density[1] ? m.density[0] : `${m.density[0]}–${m.density[1]}`} kg/m³</span></summary>
            <div className="joint-grid">
              <div><h4>Kennwerte (Richtwerte)</h4><ul><li>Rohdichte: {m.density[0] === m.density[1] ? m.density[0] : `${m.density[0]}–${m.density[1]}`} kg/m³</li>{m.hardness && <li>Härte: {m.hardness}</li>}{m.durability && <li>Dauerhaftigkeit: {m.durability}</li>}{m.formats && <li>Formate: {m.formats}</li>}</ul></div>
              <div><h4>Feuchteverhalten</h4><p>{m.moisture}</p></div>
              <div><h4>Bearbeitbarkeit</h4><p>{m.workability}</p></div>
              <div><h4>Sägen</h4><p>{m.sawing}</p></div>
              <div><h4>Fräsen</h4><p>{m.milling}</p></div>
              <div><h4>Oberfläche</h4><p>{m.finish}</p></div>
              <div><h4>Typische Anwendungen</h4><ul>{m.uses.map((u) => <li key={u}>{u}</li>)}</ul></div>
              <div><h4>Besonderheiten</h4><ul>{m.notes.map((n) => <li key={n}>{n}</li>)}</ul></div>
            </div>
          </details>
        ))}
        {list.length === 0 && <p className="muted">Kein Werkstoff gefunden.</p>}
      </Card>
    </>
  );
}
