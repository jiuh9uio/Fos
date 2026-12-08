import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ScanLine } from 'lucide-react';
import { codeSearchUrl } from '../../calc/deviceSearch';
import { placeScan, type ScanFields } from '../../calc/gtin';
import { addAsset, type Asset } from '../../store/assets';
import type { HotelRoom } from '../../store/rooms';
import { DeviceLookup } from '../../ui/DeviceLookup';
import { Field, Notice } from '../../ui/components';

const EXAMPLES = ['Fernseher', 'Minibar', 'Klimagerät', 'Telefon', 'Safe', 'Föhn'];
const FIELD_LABEL: Record<keyof ScanFields, string> = { serial: 'Seriennummer', model: 'Modell', ean: 'Strichcode-Nummer (EAN)' };
const EMPTY = { name: '', manufacturer: '', serial: '', model: '', ean: '' };

/**
 * Neues Gerät direkt im Raum anlegen: Namen wählen, Etikett mit dem Handscanner scannen (oder Nummer abtippen), speichern.
 * Das Programm kennt keine Gerätedatenbank – es schlägt nichts nach, sondern bietet danach die Suche im Internet an.
 */
export function RoomDeviceAdd({ room }: { room: HotelRoom }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState(EMPTY);
  const [scan, setScan] = useState('');
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState<{ asset: Asset; ean: string } | null>(null);
  const scanRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<typeof EMPTY>) => setD((x) => ({ ...x, ...p }));
  const take = () => {
    const r = placeScan(scan, d);
    if (!scan.trim()) return;
    if (!r) setMsg('Diese Nummer steht schon unten.');
    else { set(r.fields); setMsg(`Eingetragen als ${FIELD_LABEL[r.field]}. Stimmt das nicht, unten einfach ins richtige Feld umtragen.`); }
    setScan(''); scanRef.current?.focus();
  };
  const save = () => {
    const name = d.name.trim();
    if (!name) return;
    const ean = d.ean.trim();
    const asset = addAsset('anlage', name, null, { roomId: room.id, category: 'Sonstiges', manufacturer: d.manufacturer.trim(), model: d.model.trim(), serial: d.serial.trim(), notes: ean ? `Strichcode-Nummer (EAN): ${ean}` : '' });
    setDone({ asset, ean }); setD(EMPTY); setScan(''); setMsg('');
  };

  if (!open) return <button type="button" className="btn no-print" data-room-device-new onClick={() => { setOpen(true); setDone(null); }}><Plus size={16} aria-hidden /> Neues Gerät in diesen Raum (Etikett scannen)</button>;

  if (done) {
    const a = done.asset;
    return (
      <div className="room-device-add" data-room-device-done>
        <Notice kind="ok"><strong>{a.code} · {a.name}</strong> ist angelegt und steht in diesem Raum.</Notice>
        <h3 className="sub-h">Daten zum Gerät suchen</h3>
        <p className="muted small">Das Programm hat keine eigene Gerätedatenbank. Die Knöpfe öffnen die Suche im Internet-Browser – was du findest, trägst du im Inventar beim Gerät ein.</p>
        {(a.manufacturer || a.model || a.serial) ? <DeviceLookup compact device={{ manufacturer: a.manufacturer, model: a.model, serial: a.serial }} /> : !done.ean && <p className="muted">Zum Suchen fehlt noch Hersteller, Modell oder eine Nummer – im Inventar nachtragen.</p>}
        {done.ean && <p><a className="btn small" href={codeSearchUrl(done.ean)} target="_blank" rel="noreferrer noopener" data-room-device-ean-search>Nach der Strichcode-Nummer {done.ean} suchen</a></p>}
        <div className="variants">
          <Link className="btn small" to={`/inventar?id=${a.id}`}>Im Inventar öffnen</Link>
          <button type="button" className="btn small" data-room-device-again onClick={() => setDone(null)}>Noch ein Gerät</button>
          <button type="button" className="btn small ghost" onClick={() => { setOpen(false); setDone(null); }}>Fertig</button>
        </div>
      </div>
    );
  }

  return (
    <div className="room-device-add" data-room-device-form>
      <h3 className="sub-h">1. Was ist es?</h3>
      <Field label="Name des Geräts"><input type="text" data-room-device-name value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Fernseher" /></Field>
      <div className="variants">{EXAMPLES.map((n) => <button key={n} type="button" className={`btn small ${d.name === n ? 'active' : ''}`} onClick={() => { set({ name: n }); scanRef.current?.focus(); }}>{n}</button>)}</div>

      <h3 className="sub-h">2. Etikett scannen</h3>
      <Field label="Strichcode auf dem Typenschild" help="hier hineinklicken und mit dem Handscanner scannen – oder die Nummer abtippen und Enter drücken">
        <div className="row">
          <input ref={scanRef} type="text" data-room-device-scan value={scan} onChange={(e) => setScan(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); take(); } }} placeholder="Nummer vom Etikett" />
          <button type="button" className="btn" data-room-device-take onClick={take}><ScanLine size={16} aria-hidden /> Übernehmen</button>
        </div>
      </Field>
      {msg && <p className="small" data-room-device-msg>{msg}</p>}
      <p className="muted small">Mehrere Strichcodes auf dem Schild? Einfach nacheinander scannen. Auf dem Etikett steht nicht dabei, was welcher Code bedeutet – das Programm schlägt ein Feld vor.</p>

      <h3 className="sub-h">3. Stimmt das so?</h3>
      <div className="form-grid">
        <Field label="Hersteller" help="steht auf dem Gerät, z. B. Samsung"><input type="text" data-room-device-maker value={d.manufacturer} onChange={(e) => set({ manufacturer: e.target.value })} /></Field>
        <Field label="Modell"><input type="text" data-room-device-model value={d.model} onChange={(e) => set({ model: e.target.value })} /></Field>
        <Field label="Seriennummer"><input type="text" data-room-device-serial value={d.serial} onChange={(e) => set({ serial: e.target.value })} /></Field>
        <Field label="Strichcode-Nummer (EAN)" help="meist auf dem Karton"><input type="text" data-room-device-ean value={d.ean} onChange={(e) => set({ ean: e.target.value })} /></Field>
      </div>
      <div className="variants">
        <button type="button" className="btn primary" data-room-device-save disabled={!d.name.trim()} title={d.name.trim() ? undefined : 'Erst oben einen Namen eintragen'} onClick={save}>Gerät anlegen</button>
        <button type="button" className="btn ghost" onClick={() => { setOpen(false); setD(EMPTY); setMsg(''); }}>Abbrechen</button>
      </div>
      {!d.name.trim() && <p className="muted small">Erst oben einen Namen eintragen, dann lässt sich das Gerät anlegen.</p>}
    </div>
  );
}
