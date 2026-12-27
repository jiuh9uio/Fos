import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footprints, Gauge, Printer, Router, ScanLine, Thermometer, TriangleAlert } from 'lucide-react';
import { netApi } from '../store/net';
import { openDefects, useRooms } from '../store/rooms';
import { useDueMeters } from '../store/meters';
import { applyTouch, updateSettings, useSettings } from '../store/settings';

/** Startseite für das Tablet: große Kacheln für unterwegs. Erscheint, wenn die „Große Ansicht“ an ist; sonst nur ein Hinweis zum Einschalten. */
export function TabletHome() {
  const { touch } = useSettings();
  const defects = openDefects(useRooms()).length, due = useDueMeters().length;
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [busy, setBusy] = useState(false);
  const api = netApi();
  // Die Kachel erscheint nur, wenn die Verbindung zur FRITZ!Box wirklich eingerichtet ist (eingeschaltet und Kennwort gespeichert)
  const [boxReady, setBoxReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void api?.fritzGet?.().then((r) => { if (alive) setBoxReady(!!r.value?.enabled && !!r.value.hasPassword); }, () => undefined);
    return () => { alive = false; };
  }, [api]);
  if (!touch) {
    return (
      <p className="no-print tablet-hint"><button type="button" className="btn small" data-touch-on onClick={() => { updateSettings({ touch: true }); applyTouch(true); }}>Große Ansicht fürs Tablet einschalten</button></p>
    );
  }
  const reboot = async () => {
    if (!api?.fritzAction) return;
    if (!confirm('FRITZ!Box neu starten? Internet, WLAN und Telefon fallen dabei einige Minuten aus.')) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api.fritzAction('reboot');
      setMsg(r.error || !r.value?.ok ? { ok: false, text: r.error ?? 'Die FRITZ!Box hat den Neustart nicht bestätigt.' } : { ok: true, text: 'Neustart ausgelöst – die FRITZ!Box ist in einigen Minuten wieder da.' });
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Fehler beim Neustart.' }); } finally { setBusy(false); }
  };
  return (
    <section className="tablet-home no-print" data-tablet-home aria-label="Unterwegs">
      <div className="tablet-tiles">
        <Link className="tablet-tile" to="/rundgang" data-tile="rundgang"><Footprints size={40} aria-hidden /><strong>Rundgang</strong><span>Raum für Raum ansehen</span></Link>
        <Link className="tablet-tile" to="/raeume?ansicht=maengel" data-tile="maengel"><TriangleAlert size={40} aria-hidden /><strong>Mängel</strong><span>{defects === 0 ? 'keine offen' : `${defects} offen`}</span></Link>
        <Link className="tablet-tile" to="/zaehler?ansicht=runde" data-tile="zaehler"><Gauge size={40} aria-hidden /><strong>Zähler ablesen</strong><span>{due === 0 ? 'nichts fällig' : `${due} fällig`}</span></Link>
        <button type="button" className="tablet-tile" data-tile="scan" onClick={() => document.querySelector<HTMLButtonElement>('[data-open-scan]')?.click()}><ScanLine size={40} aria-hidden /><strong>Scannen</strong><span>Code oder Barcode lesen</span></button>
        <Link className="tablet-tile" to="/kuehlprotokoll" data-tile="kuehl"><Thermometer size={40} aria-hidden /><strong>Kühlprotokoll</strong><span>Temperatur eintragen</span></Link>
        <Link className="tablet-tile" to="/drucken" data-tile="drucken"><Printer size={40} aria-hidden /><strong>Etikett drucken</strong><span>Band 12, 18 oder 24 mm</span></Link>
        {api?.fritzAction && boxReady && <button type="button" className="tablet-tile danger" data-tile="fritz" disabled={busy} onClick={() => void reboot()}><Router size={40} aria-hidden /><strong>FRITZ!Box neu starten</strong><span>{busy ? 'Einen Moment …' : 'mit Rückfrage'}</span></button>}
      </div>
      {msg && <p role="status" className={msg.ok ? 'tablet-msg ok' : 'tablet-msg bad'} data-tablet-msg>{msg.text}</p>}
      <p className="small muted"><button type="button" className="btn small ghost" data-touch-off onClick={() => { updateSettings({ touch: false }); applyTouch(false); }}>Große Ansicht ausschalten</button></p>
    </section>
  );
}
