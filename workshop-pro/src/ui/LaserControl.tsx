import { useEffect, useState } from 'react';
import { Bluetooth, BluetoothOff, Crosshair, Radio, Ruler, TriangleRight, X } from 'lucide-react';
import { settingsStore, updateLaserPrefs, useSettings, type LaserPrefs } from '../store/settings';
import { Link, useLocation } from 'react-router-dom';
import { applyAngle, applyMeasurement, cancelLaserSearch, setLaserMode, chooseLaserDevice, connectLaser, disconnectLaser, forgetLaser, laserPickerInApp, laserState, laserSupported, onLaser, rememberedLaser, resendLaserCommand, triggerLaser, type LaserState } from './laser';
import { reward } from './reward';

const m = (mm: number) => `${(mm / 1000).toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} m`;

/** Geräteliste während der Suche – Auswahl direkt im Programm (der GLM 50-27 C meldet keinen Namen). */
export function LaserPicker({ s }: { s: LaserState }) {
  if (s.status !== 'suche' || !laserPickerInApp()) return null;
  const list = s.choices;
  return (
    <div className="laser-pick" data-laser-picker>
      <p className="small">{s.message}</p>
      <p className="small muted">Bosch-Laser zeigen sich oft <strong>ohne Namen</strong>. Tipp: Laser aus- und wieder einschalten – ein Gerät mit „gerade aufgetaucht“ ist dann meist der Laser. Ein falsches Gerät erkennt das Programm und fragt erneut.</p>
      {list.length === 0 ? <p className="small muted"><Radio size={14} aria-hidden /> Suche läuft – noch kein Gerät gefunden …</p> : (
        <ul className="laser-devs">
          {list.map((d) => {
            const tried = s.tried.includes(d.id);
            return (
              <li key={d.id}>
                <button type="button" className={`laser-dev ${d.bosch ? 'bosch' : ''}`} disabled={tried} onClick={() => chooseLaserDevice(d)}>
                  <Bluetooth size={15} aria-hidden />
                  <span><b>{d.name || 'Gerät ohne Namen'}</b><span className="small muted"> · {d.bosch ? 'Bosch-Laser' : tried ? 'kein Laser (probiert)' : d.fresh ? 'gerade aufgetaucht' : `Kennung …${d.id.replace(/[^0-9A-Za-z]/g, '').slice(-5)}`}</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" className="btn small ghost" onClick={() => cancelLaserSearch()}>Suche abbrechen</button>
    </div>
  );
}

/** Messen aus dem Programm: 1. Druck Laser an (zielen), 2. Druck messen. Fokus bleibt im Längenfeld. */
export function LaserTrigger({ s, floating }: { s: LaserState; floating?: boolean }) {
  if (s.status !== 'verbunden') return null;
  return (
    <button type="button" className={`btn ${s.armed ? 'primary' : ''} laser-trigger ${floating ? 'floating' : ''}`} data-laser-trigger={s.armed ? 'armed' : 'idle'}
      onMouseDown={(e) => e.preventDefault()} onClick={() => { void triggerLaser(); }}
      title="Wie die Messtaste am Laser: 1. Druck Laser an, 2. Druck messen">
      <Crosshair size={16} aria-hidden /> {s.armed ? 'Jetzt messen' : 'Laser an'}
    </button>
  );
}

const deg = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}°`;
/** Neigung (Winkelmesser-Modus): Umschalten Länge/Neigung, aktueller Wert, „Winkel übernehmen“. Nur wenn in den Einstellungen an. */
export function LaserAngle({ s, compact }: { s: LaserState; compact?: boolean }) {
  const { laser } = useSettings();
  const [msg, setMsg] = useState<string | null>(null);
  if (!laser.angle || s.status !== 'verbunden') return null;
  const vals = s.angle?.vals;
  const fresh = !!s.angle && Date.now() - s.angle.at < 5000;
  return (
    <div className={`laser-angle ${compact ? 'compact' : ''}`} data-laser-angle>
      <div className="laser-mode" role="group" aria-label="Messart am Laser">
        <button type="button" className={`btn small ${s.mode !== 'neigung' ? 'active' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { void setLaserMode('laenge'); }}><Ruler size={14} aria-hidden /> Länge</button>
        <button type="button" className={`btn small ${s.mode === 'neigung' ? 'active' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { void setLaserMode('neigung'); }}><TriangleRight size={14} aria-hidden /> Neigung</button>
      </div>
      {s.mode === 'neigung' && (
        <>
          <span className={`laser-deg ${fresh ? '' : 'stale'}`} aria-live="polite">{vals ? vals.map((v, i) => <b key={i} className={i === laser.angleAxis || vals.length === 1 ? 'use' : ''}>{deg(v)}</b>) : <span className="small muted">warte auf Neigung …</span>}</span>
          <button type="button" className="btn small primary" disabled={!vals} onMouseDown={(e) => e.preventDefault()} onClick={() => { const t = applyAngle(); setMsg(t ? `→ ${t}` : 'Erst ins Winkelfeld (°) tippen'); window.setTimeout(() => setMsg(null), 2500); }}>Winkel übernehmen</button>
          {msg && <span className="small muted">{msg}</span>}
        </>
      )}
    </div>
  );
}

/** Einmal im Layout: Geräteauswahl während der Suche und „Messen“-Knopf unten rechts, solange verbunden. */
export function LaserOverlay() {
  const [, tick] = useState(0);
  const { pathname } = useLocation();
  const { laser } = useSettings();
  useEffect(() => onLaser(() => tick((n) => n + 1)), []);
  if (!laserSupported()) return null;
  const s = laserState();
  if (s.status === 'suche' && laserPickerInApp() && pathname !== '/einstellungen') return <div className="laser-overlay no-print" role="dialog" aria-label="Laser auswählen"><div className="laser-panel-head"><strong>Laser auswählen</strong></div><LaserPicker s={s} /></div>;
  if (s.status !== 'verbunden') return null;
  const showAngle = laser.angle;
  if (!laser.button && !showAngle) return null;
  return (
    <div className="laser-float no-print">
      {showAngle && <LaserAngle s={s} compact />}
      {laser.button && <LaserTrigger s={s} />}
    </div>
  );
}

/** Laser-Entfernungsmesser (Bosch GLM, Bluetooth): verbinden, letzter Messwert, Verlauf. Nur im Windows-Programm sichtbar. */
export function LaserControl({ compact }: { compact?: boolean }) {
  const [, tick] = useState(0);
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => onLaser(() => tick((n) => n + 1)), []);
  if (!laserSupported()) return null;
  const s = laserState();
  const last = s.history[0];
  const { laser } = useSettings();
  const onValue = (mm: number) => {
    const target = applyMeasurement(mm);
    const p = settingsStore.get().laser;
    if (p.flash) { setFlash(target ? `${m(mm)} → ${target}` : `${m(mm)} gemessen – Längenfeld antippen, dann übernimmt es den nächsten Wert`); window.setTimeout(() => setFlash(null), 3500); }
    if (p.feedback) reward('tick');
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
      {(flash || (s.status === 'fehler' && s.message)) && <div className={`laser-flash ${s.status === 'fehler' && !flash ? 'err' : ''}`} role="status">{flash ?? s.message}{!flash && s.status === 'fehler' && <> <Link to="/einstellungen#laser">Diagnose</Link></>}</div>}
      {open && s.status === 'verbunden' && (
        <div className="laser-panel" role="dialog" aria-label="Laser-Messwerte">
          <div className="laser-panel-head"><strong>{s.device}</strong><button type="button" className="btn icon ghost small" aria-label="Schließen" onClick={() => setOpen(false)}><X size={16} /></button></div>
          <p className="small muted">Ins Längenfeld tippen, dann am Laser messen oder hier bzw. unten rechts „Laser an“ → „Jetzt messen“ drücken – der Wert wird eingetragen, danach springt der Cursor ins nächste Feld.</p>
          {laser.button && <LaserTrigger s={s} />}
          <LaserAngle s={s} />
          {s.history.length === 0 ? <p className="small muted">Noch keine Messung.</p> : (
            <ul className="laser-hist">{s.history.map((h) => <li key={h.at}><b>{m(h.mm)}</b><span className="small muted">{h.target ? `→ ${h.target}` : 'nicht übernommen'}</span><button type="button" className="btn small ghost" onClick={() => { void navigator.clipboard?.writeText(String(h.mm).replace('.', ',')); }}>Kopieren</button></li>)}</ul>
          )}
          <button type="button" className="btn small" onClick={() => { disconnectLaser(); setOpen(false); }}><BluetoothOff size={14} aria-hidden /> Trennen</button>
        </div>
      )}
    </div>
  );
}

/** Einstellungen: Laser-Diagnose mit Schritt-Protokoll und Rohdaten – zum Eingrenzen, wenn keine Werte ankommen. */
export function LaserDiagnose() {
  const [, tick] = useState(0);
  const [copied, setCopied] = useState(false);
  const { hash } = useLocation();
  useEffect(() => onLaser(() => tick((n) => n + 1)), []);
  useEffect(() => { if (hash === '#laser') window.setTimeout(() => document.getElementById('laser')?.scrollIntoView?.({ behavior: 'smooth' }), 80); }, [hash]);
  if (!laserSupported()) return null;
  const s = laserState();
  const onValue = (mm: number) => { applyMeasurement(mm, false); if (settingsStore.get().laser.feedback) reward('tick'); };
  const [remembered, setRemembered] = useState('');
  useEffect(() => { void rememberedLaser().then(setRemembered); }, [s.status]);
  return (
    <section className="card" id="laser" data-laser-diag>
      <h2>Laser-Entfernungsmesser (Bluetooth)</h2>
      <p className="small muted">Für Bosch GLM … C/CG. Vorher: Bluetooth am Laser einschalten, die Bosch-App (MeasureOn) auf Handy/Tablet schließen und den Laser in den Windows-Bluetooth-Einstellungen <strong>nicht</strong> koppeln bzw. dort wieder entfernen – das Programm verbindet sich selbst. Beim ersten Mal wählst du den Laser in der Liste; danach erkennt das Programm ihn von allein.</p>
      {remembered && <p className="small">Gemerkter Laser: <strong>{remembered}</strong> <button type="button" className="btn small ghost" onClick={() => { void forgetLaser().then(() => setRemembered('')); }}>Vergessen</button></p>}
      <p className="small">Status: <strong>{s.status === 'verbunden' ? `verbunden mit ${s.device}` : s.status === 'suche' ? 'sucht …' : s.status === 'fehler' ? 'Fehler' : 'nicht verbunden'}</strong>{s.message ? ` – ${s.message}` : ''}</p>
      <div className="row-actions">
        {s.status !== 'verbunden' ? <button type="button" className="btn primary" disabled={s.status === 'suche'} onClick={() => { void connectLaser(onValue); }}>Verbinden und protokollieren</button>
          : <><LaserTrigger s={s} /><button type="button" className="btn" onClick={() => { void resendLaserCommand(); }}>Startbefehl erneut senden</button><button type="button" className="btn ghost" onClick={() => disconnectLaser()}>Trennen</button></>}
        <button type="button" className="btn ghost" disabled={s.log.length === 0} onClick={() => { void navigator.clipboard?.writeText(s.log.join('\n')).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); }); }}>{copied ? 'Kopiert' : 'Protokoll kopieren'}</button>
      </div>
      <LaserPicker s={s} />
      <LaserAngle s={s} />
      <LaserPrefsForm />
      <pre className="laser-log" aria-label="Laser-Protokoll">{s.log.length ? s.log.join('\n') : 'Noch kein Protokoll – „Verbinden und protokollieren“ drücken, dann am Laser messen.'}</pre>
      <p className="small muted">Klappt es nicht: Protokoll kopieren und schicken – darin steht, welche Geräte sichtbar waren, ob der Bosch-Dienst gefunden wurde und welche Daten der Laser beim Messen sendet.</p>
    </section>
  );
}

const PREF_ROWS: [keyof LaserPrefs, string, string?][] = [
  ['button', '„Laser an / Jetzt messen“-Knopf unten rechts', 'Aus: gemessen wird nur noch mit der Taste am Laser.'],
  ['advance', 'Nach dem Messen ins nächste Längenfeld springen'],
  ['flash', 'Kurze Meldung nach jeder Messung („2,345 m → Breite“)'],
  ['feedback', 'Ton und Punkte bei jeder Messung', 'Nur wenn Töne/Erfolgsmeldungen oben ebenfalls an sind.'],
  ['lengthOnConnect', 'Beim Verbinden den Laser auf Längenmessung stellen', 'Praktisch, wenn er zuletzt auf Fläche, Volumen oder Neigung stand.'],
  ['angle', 'Neigung messen (Winkelmesser-Modus) – Versuch', 'Knöpfe „Länge / Neigung“ und „Winkel übernehmen“ in Felder mit °. Wie der Laser die Neigung meldet, ist nicht dokumentiert – bitte prüfen, ob der Wert stimmt.'],
];
/** Einstellungen: welche Laser-Funktionen das Programm nutzt – jede einzeln abschaltbar. */
export function LaserPrefsForm() {
  const { laser } = useSettings();
  return (
    <fieldset className="laser-prefs" data-laser-prefs>
      <legend>Was das Programm mit dem Laser tun soll</legend>
      {PREF_ROWS.map(([k, label, help]) => (
        <label key={k} className="check"><input type="checkbox" checked={laser[k] as boolean} onChange={(e) => updateLaserPrefs({ [k]: e.target.checked })} /> <span>{label}{help && <span className="laser-pref-help small muted">{help}</span>}</span></label>
      ))}
      {laser.angle && (
        <label className="laser-axis small">Übernommener Neigungswert:{' '}
          <select value={laser.angleAxis} onChange={(e) => updateLaserPrefs({ angleAxis: e.target.value === '1' ? 1 : 0 })}>
            <option value={0}>erster Wert</option><option value={1}>zweiter Wert</option>
          </select>
          <span className="muted">Zeigt der Laser zwei Werte: den nehmen, der beim Kippen in Messrichtung wandert.</span>
        </label>
      )}
    </fieldset>
  );
}
