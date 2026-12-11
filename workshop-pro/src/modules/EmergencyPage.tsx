import { fmtDate } from '../core/date';
import { useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { addCustomContact, addExtraPoint, cardContacts, customContacts, cardPoints, CONTACT_ROLES, missingPoints, POINT_KINDS, removePoint, setAddress, setContact, setPoint, useEmergency } from '../store/emergency';
import { useRooms } from '../store/rooms';
import { Card, Field, Notice, PageHeader } from '../ui/components';

// Ortszeit: der gespeicherte Zeitstempel ist UTC und würde kurz nach Mitternacht den Vortag zeigen
const fmtDay = (iso: string) => fmtDate(iso);

/** Notfallkarte: Fragen beantworten, eine Seite drucken und aufhängen. */
export default function EmergencyPage() {
  const db = useEmergency(), rooms = useRooms();
  const [xLabel, setXLabel] = useState(''), [xPlace, setXPlace] = useState(''), [err, setErr] = useState('');
  const missing = missingPoints(db), pts = cardPoints(db), contacts = cardContacts(db);
  const roomName = (id?: string) => rooms.find((r) => r.id === id)?.name ?? '';
  const [cRole, setCRole] = useState(''), [cName, setCName] = useState(''), [cPhone, setCPhone] = useState(''), [cErr, setCErr] = useState('');
  const addExtra = () => { try { addExtraPoint(xLabel, xPlace); setXLabel(''); setXPlace(''); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Fehler'); } };
  return (
    <div data-emergency>
      <PageHeader moduleId="notfall" title="Notfallkarte" subtitle="Wo wird Wasser, Gas und Strom abgestellt, wo hängt der Feuerlöscher, wen ruft man an? Einmal ausfüllen, drucken, aufhängen." />
      <div className="no-print">
        <Notice kind="info">Die Karte ersetzt keine Brandschutzordnung und keinen Flucht- und Rettungsplan. Sie hilft, im Ernstfall nicht suchen zu müssen. Geh die Stellen einmal selbst ab, bevor du sie einträgst.</Notice>
        <Card title="1. Adresse für den Notruf">
          <Field label="Straße, Hausnummer, Ort – so, wie du es am Telefon sagen würdest" help="Bei mehreren Eingängen: welcher ist für Feuerwehr und Rettungsdienst der richtige?">
            <textarea rows={2} data-em-address value={db.address} onChange={(e) => setAddress(e.target.value)} placeholder="z. B. Musterstraße 12, 12345 Musterstadt – Zufahrt über den Hof" />
          </Field>
        </Card>
        <Card title="2. Wo ist was?">
          <p className="small muted" data-em-progress>{missing.length === 0 ? 'Alle Stellen sind eingetragen.' : `${POINT_KINDS.length - missing.length} von ${POINT_KINDS.length} eingetragen. Was es im Haus nicht gibt, einfach so hinschreiben („kein Gas“).`}</p>
          {POINT_KINDS.map((k) => {
            const p = db.points.find((x) => x.kind === k.id);
            return (
              <div className="em-row" key={k.id} data-em-point={k.id}>
                <Field label={k.ask} help={k.example}>
                  <input type="text" aria-label={k.label} value={p?.place ?? ''} onChange={(e) => setPoint(k.id, { place: e.target.value })} />
                </Field>
                {rooms.length > 0 && (
                  <Field label="Raum (freiwillig)">
                    <select aria-label={`Raum für ${k.label}`} value={p?.roomId ?? ''} onChange={(e) => setPoint(k.id, { roomId: e.target.value || undefined })}>
                      <option value="">– kein Raum –</option>
                      {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </Field>
                )}
              </div>
            );
          })}
          <h3 className="sub-h">Weitere Stellen</h3>
          {db.points.filter((p) => p.kind === 'sonst').map((p) => (
            <p key={p.id} className="em-extra" data-em-extra><span><strong>{p.label}</strong>{p.place ? ` – ${p.place}` : ''}</span><button type="button" className="btn small icon ghost" aria-label={`${p.label} entfernen`} onClick={() => removePoint(p.id)}><Trash2 size={16} /></button></p>
          ))}
          <div className="em-row">
            <Field label="Was?" help="z. B. Absperrhahn Gartenwasser, Öltank-Absperrung, Lüftung Notaus"><input type="text" data-em-xlabel value={xLabel} onChange={(e) => setXLabel(e.target.value)} /></Field>
            <Field label="Wo?"><input type="text" data-em-xplace value={xPlace} onChange={(e) => setXPlace(e.target.value)} /></Field>
          </div>
          {err && <Notice kind="error">{err}</Notice>}
          <button type="button" className="btn" data-em-add onClick={addExtra}><Plus size={16} /> Stelle hinzufügen</button>
        </Card>
        <Card title="3. Wen anrufen?">
          <p className="small muted">Nur eintragen, was du sicher weißt – am besten vom Aufkleber an der Anlage oder aus dem Vertrag. Leere Zeilen erscheinen nicht auf der Karte.</p>
          {CONTACT_ROLES.map((role) => {
            const c = db.contacts.find((x) => x.role === role);
            return (
              <div className="em-row em-contact" key={role} data-em-contact={role}>
                <Field label={role}><input type="text" aria-label={`Name ${role}`} placeholder="Name / Firma" value={c?.name ?? ''} onChange={(e) => setContact(role, { name: e.target.value })} /></Field>
                <Field label="Telefon"><input type="tel" aria-label={`Telefon ${role}`} placeholder="z. B. 0171 2345678" value={c?.phone ?? ''} onChange={(e) => setContact(role, { phone: e.target.value })} /></Field>
              </div>
            );
          })}
          {customContacts(db).map((c) => (
            <p key={c.id} className="em-extra" data-em-custom><span><strong>{c.role}</strong>{c.name ? ` – ${c.name}` : ''} · {c.phone}</span><button type="button" className="btn small icon ghost" aria-label={`${c.role} entfernen`} onClick={() => { if (confirm(`„${c.role}“ entfernen?`)) setContact(c.role, { name: '', phone: '' }); }}><Trash2 size={16} /></button></p>
          ))}
          <h3 className="sub-h">Fehlt jemand?</h3>
          <div className="em-row em-contact">
            <Field label="Wer ist das?"><input type="text" aria-label="Bezeichnung eigener Kontakt" placeholder="z. B. Brandmeldeanlage (Wartung)" value={cRole} onChange={(e) => setCRole(e.target.value)} /></Field>
            <Field label="Name / Firma"><input type="text" aria-label="Name eigener Kontakt" placeholder="z. B. Sicherheitstechnik Muster" value={cName} onChange={(e) => setCName(e.target.value)} /></Field>
            <Field label="Telefon"><input type="tel" aria-label="Telefon eigener Kontakt" placeholder="z. B. 0171 2345678" value={cPhone} onChange={(e) => setCPhone(e.target.value)} /></Field>
          </div>
          {cErr && <Notice kind="error">{cErr}</Notice>}
          <button type="button" className="btn" data-em-contact-add onClick={() => { try { addCustomContact(cRole, cName, cPhone); setCRole(''); setCName(''); setCPhone(''); setCErr(''); } catch (e) { setCErr(e instanceof Error ? e.message : 'Fehler'); } }}><Plus size={16} /> Kontakt hinzufügen</button>
        </Card>
        <Card title="4. Drucken und aufhängen">
          <p className="small muted">Eine Seite. Gut sichtbar aufhängen – zum Beispiel innen an der Tür zum Technikraum und im Büro. Nach jeder Änderung neu drucken.</p>
          <button type="button" className="btn primary" data-em-print onClick={() => window.print()}><Printer size={16} /> Notfallkarte drucken / als PDF speichern</button>
        </Card>
      </div>
      <section className="em-card" data-em-card aria-label="Notfallkarte (Vorschau)">
        <h2 className="em-title">Notfallkarte</h2>
        <div className="em-112"><strong>Notruf 112</strong><span>Feuerwehr und Rettungsdienst</span><strong>Polizei 110</strong></div>
        {db.address.trim() && <p className="em-address" data-em-card-address><span>Unsere Adresse:</span> <strong>{db.address}</strong></p>}
        <h3>Wo ist was?</h3>
        {pts.length === 0 ? <p className="muted" data-em-card-empty>Noch nichts eingetragen.</p> : (
          <table className="em-table"><tbody>{pts.map(({ point, label }) => (
            <tr key={point.id} data-em-card-point={point.kind}><th>{label}</th><td>{point.place}{point.roomId && roomName(point.roomId) ? ` (${roomName(point.roomId)})` : ''}</td></tr>
          ))}</tbody></table>
        )}
        {contacts.length > 0 && <>
          <h3>Wen anrufen?</h3>
          <table className="em-table"><tbody>{contacts.map((c) => <tr key={c.id} data-em-card-contact><th>{c.role}</th><td>{c.name}</td><td className="em-phone">{c.phone}</td></tr>)}</tbody></table>
        </>}
        <p className="em-foot">Stand: {fmtDay(db.updatedAt) || '–'} · Angaben selbst eingetragen – bitte regelmäßig prüfen.</p>
      </section>
    </div>
  );
}
