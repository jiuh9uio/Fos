import { useEffect, useState } from 'react';
import { Bluetooth, BluetoothOff, Ruler, X } from 'lucide-react';
import { applyMeasurement, connectLaser, disconnectLaser, laserState, laserSupported, onLaser } from './laser';
import { reward } from './reward';

const m = (mm: number) => `${(mm / 1000).toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} m`;

/** Laser-Entfernungsmesser (Bosch GLM, Bluetooth): verbinden, letzter Messwert, Verlauf. Nur im Windows-Programm sichtbar. */
export function LaserControl({ compact }: { compact?: boolean }) {
  const [, tick] = useState(0);
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => onLaser(() => tick((n) => n + 1)), []);
  if (!laserSupported()) return null;
  const s = laserState();
  const last = s.history[0];
  const onValue = (mm: number) => {
    const target = applyMeasurement(mm);
    setFlash(target ? `${m(mm)} → ${target}` : `${m(mm)} gemessen – Längenfeld antippen, dann übernimmt es den nächsten Wert`);
    window.setTimeout(() => setFlash(null), 3500);
    reward('tick');
  };
  const connect = () => { void connectLaser(onValue); };
  return (
    <div className={`laser ${compact ? 'compact' : ''} ${s.status}`} data-laser={s.status}>
      {s.status === 'verbunden' ? (
        <button type="button" className="laser-btn on" onClick={() => setOpen((o) => !o)} aria-expanded={open} title="Laser verbunden – Messwerte anzeigen">
          <Bluetooth size={16} aria-hidden /> {compact ? (last ? m(last.mm) : 'Laser') : <><span className="laser-name">{s.device}</span>{last && <b>{m(last.mm)}</b>}</>}
        </button>
      ) : (
        <button type="button" className="laser-btn" onClick={connect} disabled={s.status === 'suche'} title="Bosch-Laser über Bluetooth verbinden">
          <Ruler size={16} aria-hidden /> {s.status === 'suche' ? 'Suche Laser …' : compact ? 'Laser' : 'Laser verbinden'}
        </button>
      )}
      {(flash || (s.status === 'fehler' && s.message)) && <div className={`laser-flash ${s.status === 'fehler' && !flash ? 'err' : ''}`} role="status">{flash ?? s.message}</div>}
      {open && s.status === 'verbunden' && (
        <div className="laser-panel" role="dialog" aria-label="Laser-Messwerte">
          <div className="laser-panel-head"><strong>{s.device}</strong><button type="button" className="btn icon ghost small" aria-label="Schließen" onClick={() => setOpen(false)}><X size={16} /></button></div>
          <p className="small muted">Ins Längenfeld tippen und am Laser messen – der Wert wird eingetragen, danach springt der Cursor ins nächste Feld.</p>
          {s.history.length === 0 ? <p className="small muted">Noch keine Messung.</p> : (
            <ul className="laser-hist">{s.history.map((h) => <li key={h.at}><b>{m(h.mm)}</b><span className="small muted">{h.target ? `→ ${h.target}` : 'nicht übernommen'}</span><button type="button" className="btn small ghost" onClick={() => { void navigator.clipboard?.writeText(String(h.mm).replace('.', ',')); }}>Kopieren</button></li>)}</ul>
          )}
          <button type="button" className="btn small" onClick={() => { disconnectLaser(); setOpen(false); }}><BluetoothOff size={14} aria-hidden /> Trennen</button>
        </div>
      )}
    </div>
  );
}
