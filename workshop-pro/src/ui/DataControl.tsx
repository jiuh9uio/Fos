import { useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { DATA_AREAS } from '../store/dataAreas';
import { safeSnapshot } from '../store/snapshots';
import { Card, Notice } from './components';

/** Daten aufräumen: einzelne Bereiche leeren (vorher Sicherungsstand) und der Weg zum Einlesen einer Geräteliste. */
export function DataControl() {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [msg, setMsg] = useState('');
  const clear = async (id: string) => {
    const a = DATA_AREAS.find((x) => x.id === id)!;
    const n = a.count();
    if (!n || !confirm(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'} aus „${a.name}“ löschen? Vorher wird ein Sicherungsstand angelegt, über den sich alles zurückholen lässt.`)) return;
    const saved = await safeSnapshot(`vor Löschen: ${a.name}`, __APP_VERSION__);
    if (!saved && !confirm('Der Sicherungsstand konnte nicht angelegt werden. Trotzdem löschen? Das lässt sich dann nicht zurückholen.')) return;
    a.clear();
    setMsg(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'} aus „${a.name}“ gelöscht.${saved ? ' Zurückholen: oben unter „Sicherungsstände“.' : ''}`);
    refresh();
  };
  return (
    <Card title="Daten aufräumen">
      <div data-data-control>
        <p className="small muted">Einzelne Bereiche leeren, ohne alles zu löschen. Vor jedem Löschen legt FacilityOS einen Sicherungsstand an.</p>
        <ul className="plain-list">
          {DATA_AREAS.map((a) => { const n = a.count(); return (
            <li key={a.id} data-area={a.id}>
              <span className="grow"><strong>{a.name}</strong> <span className="badge">{n}</span><br /><span className="small muted">{a.hint}</span></span>
              <button type="button" className="btn danger small" disabled={!n} data-area-clear={a.id} onClick={() => void clear(a.id)}><Trash2 size={14} /> leeren</button>
            </li>
          ); })}
        </ul>
        {msg && <Notice kind="ok"><span data-area-msg>{msg}</span></Notice>}
        <p className="small">Geräteliste einlesen (Excel oder CSV): <Link to="/inventar?reiter=werkzeug&import=1" data-area-import>Werkstatt &amp; Lager › Werkzeuge › Liste importieren</Link>. Räume, Projekte und Lager-Artikel löschst du direkt dort, wo sie stehen – an ihnen hängen Aufgaben, Fotos und Fächer.</p>
      </div>
    </Card>
  );
}
