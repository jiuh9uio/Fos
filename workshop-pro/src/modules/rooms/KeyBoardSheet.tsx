import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useRooms } from '../../store/rooms';
import { useSettings } from '../../store/settings';
import { identOf, roomListUrl, roomUrl, ROOM_LIST_IDENT } from '../../store/ident';
import { Card, Notice, SelectField } from '../../ui/components';
import { QrCode } from '../../ui/QrCode';

type Target = 'app' | 'kamera';

/**
 * Bogen fürs Schlüsselbrett (normaler Drucker, A4): oben ein großer Code für die Zimmerliste,
 * darunter je Zimmer ein gut scanbarer Code mit der Zimmernummer – zum Aufhängen über den Haken.
 */
export function KeyBoardSheet() {
  const rooms = useRooms();
  const settings = useSettings();
  const areas = [...new Set(rooms.map((r) => r.area).filter(Boolean))];
  const [area, setArea] = useState('alle');
  const [size, setSize] = useState('30');
  const [withList, setWithList] = useState(true);
  const [target, setTarget] = useState<Target>('app');
  const web = roomListUrl(settings.appUrl) !== '';
  const camera = web && target === 'kamera';
  const shown = rooms.filter((r) => area === 'alle' || r.area === area);
  const mm = Number(size);
  const code = (id: string) => (camera ? roomUrl(id, settings.appUrl) : identOf('raum', id));
  const listCode = camera ? roomListUrl(settings.appUrl) : ROOM_LIST_IDENT;

  return (
    <>
      <Card title="Bogen fürs Schlüsselbrett" className="no-print">
        <p>Auf normales Papier drucken und ans Schlüsselbrett hängen. Oben ist ein <strong>großer Code für die Zimmerliste</strong>, darunter steht über jedem Haken das Zimmer mit seinem eigenen Code. Scannen öffnet das Zimmer mit Zustand und Mängeln in FacilityOS.</p>
        <div className="form-grid">
          {areas.length > 1 && <SelectField label="Welche Zimmer?" value={area} onChange={setArea} options={[{ value: 'alle', label: 'Alle Zimmer' }, ...areas.map((a) => ({ value: a, label: a }))]} />}
          <SelectField label="Größe je Zimmer-Code" value={size} onChange={setSize} options={[{ value: '25', label: '2,5 cm (viele Zimmer)' }, { value: '30', label: '3 cm (empfohlen)' }, { value: '40', label: '4 cm (aus größerer Entfernung)' }]} />
          {web && <SelectField label="Gescannt wird mit …" value={target} onChange={(v) => setTarget(v as Target)} options={[{ value: 'app', label: '„Scannen“ in FacilityOS' }, { value: 'kamera', label: 'Handy-Kamera (Internetadresse)' }]} />}
        </div>
        <label className="check"><input type="checkbox" checked={withList} data-key-withlist onChange={(e) => setWithList(e.target.checked)} /> Großen Code für die Zimmerliste oben drucken</label>
        {shown.length === 0 ? <Notice>Noch keine Zimmer angelegt – zuerst unter „Raum anlegen“ Zimmer hinzufügen.</Notice> : <p><button className="btn primary" data-key-print onClick={() => window.print()}><Printer size={16} /> Bogen drucken ({shown.length} Zimmer)</button></p>}
        <p className="small muted">{camera ? 'Handy-Kamera: Die Codes enthalten Internetadressen – jede Kamera-App öffnet sie im Browser. Zu sehen ist, was in diesem Browser gespeichert ist.' : 'Die Codes werden mit „Scannen“ in FacilityOS gelesen (Handy, Tablet oder Handscanner) und funktionieren auch ohne Internet. Umbenennen macht sie nicht ungültig.'} FacilityOS öffnet das Zimmer in der App – Türen aufschließen kann es nicht. Mit echten Handys am Schlüsselbrett noch nicht getestet.</p>
        <p className="small" data-key-report>Sollen Mitarbeiter Schäden selbst mit dem Handy melden? Dafür gibt es den Aushang <Link to="/einstellungen?zeige=handy">„Reparatur melden“ unter „Handy verbinden“</Link>.</p>
      </Card>
      {shown.length > 0 && (
        <div className="key-sheet" data-key-sheet>
          {withList && (
            <div className="key-sheet-list" data-key-list>
              <QrCode text={listCode} sizeMm={55} />
              <div>
                <h2>Zimmer</h2>
                <p>Code scannen – die Liste aller Zimmer öffnet sich.</p>
              </div>
            </div>
          )}
          <div className="key-grid" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${mm + 6}mm, 1fr))` }}>
            {shown.map((r) => (
              <div key={r.id} className="key-cell" data-key-cell={r.name}>
                <QrCode text={code(r.id)} sizeMm={mm} />
                <strong>{r.name}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
