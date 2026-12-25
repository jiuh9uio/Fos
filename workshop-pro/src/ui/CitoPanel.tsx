import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bluetooth, BluetoothOff, Eraser, GraduationCap, Radio, Ruler, Trash2 } from 'lucide-react';
import { Card, Notice } from './components';
import { cancelCitoSearch, cancelLearn, chooseCitoDevice, citoState, citoStore, citoSupported, clearCitoLog, connectCito, disconnectCito, forgetDecoder, learnValue, onCito, startLearn, useCitoSetup, type CitoState } from './citoLink';
import { describe } from '../calc/measureDecode';
import { fullUuid, validUuid } from './lineLaserLink';

export function useCito(): CitoState {
  const [s, setS] = useState(citoState());
  useEffect(() => onCito(setS), []);
  return s;
}
const time = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour12: false });

/** Bild: Maßband mit Display und Sende-Taste, Funkwellen zum Rechner. Schema, kein Produktfoto. */
function CitoPicture() {
  return (
    <svg className="cito-pic" viewBox="0 0 320 120" role="img" aria-label="Bild: Maßband ausziehen, messen, Sende-Taste drücken – der Wert kommt per Bluetooth im Programm an">
      <rect x="10" y="30" width="80" height="70" rx="16" className="cp-body" />
      <rect x="22" y="42" width="56" height="22" rx="4" className="cp-screen" />
      <text x="50" y="58" textAnchor="middle" className="cp-num">523</text>
      <circle cx="50" cy="82" r="8" className="cp-btn" />
      <path d="M90 84h120" className="cp-tape" />
      {[100, 120, 140, 160, 180, 200].map((x) => <path key={x} d={`M${x} 78v6`} className="cp-tick" />)}
      <path d="M210 76v16" className="cp-hook" />
      <path d="M112 34q14-14 28 0M106 26q20-22 40 0" className="cp-wave" />
      <rect x="236" y="26" width="74" height="54" rx="6" className="cp-screen2" />
      <text x="273" y="58" textAnchor="middle" className="cp-num2">523 mm</text>
      <path d="M262 80v10h22v-10" className="cp-stand" />
    </svg>
  );
}

function Picker({ s }: { s: CitoState }) {
  if (s.status !== 'suche') return null;
  return (
    <div className="laser-pick" data-cito-picker>
      <p className="small">{s.message}</p>
      {s.choices.length === 0 ? <p className="small muted"><Radio size={14} aria-hidden /> Suche läuft …</p> : (
        <ul className="laser-devs">{s.choices.map((d) => <li key={d.id}><button type="button" className="laser-dev" onClick={() => chooseCitoDevice(d.id)}><Bluetooth size={15} aria-hidden /><span><b>{d.name || 'Gerät ohne Namen'}</b><span className="small muted"> · {d.fresh ? 'gerade aufgetaucht' : `Kennung …${d.id.replace(/[^0-9A-Za-z]/g, '').slice(-5)}`}</span></span></button></li>)}</ul>
      )}
      <button type="button" className="btn small ghost" onClick={() => cancelCitoSearch()}>Suche abbrechen</button>
    </div>
  );
}

/** Einrichtung des Maßbands: verbinden, anlernen, Mitschnitt. */
export function CitoPanel() {
  const s = useCito(), setup = useCitoSetup();
  const [val, setVal] = useState(''), [fb, setFb] = useState<{ ok: boolean; text: string } | null>(null), [uuid, setUuid] = useState('');
  const send = () => { const r = learnValue(Number(val.replace(',', '.'))); setFb(r); if (r.ok) setVal(''); };
  return (
    <>
      <Card title="Digitales Maßband SOLA CITO">
        <CitoPicture />
        <ol className="thread-steps">
          <li><span className="step-no">1</span><div><strong>Verbinden</strong><span className="muted small">Maßband einschalten, Bluetooth am CITO an, die SOLA-App am Handy schließen.</span></div></li>
          <li><span className="step-no">2</span><div><strong>Einmal anlernen</strong><span className="muted small">Zwei Längen messen und eintippen, was das Display zeigt – dann versteht F.O.S die Werte.</span></div></li>
          <li><span className="step-no">3</span><div><strong>Messen und senden</strong><span className="muted small">Der Wert landet im angeklickten Längenfeld – im Zuschnitt auf Wunsch direkt als neues Teil.</span></div></li>
        </ol>
        <Notice kind="warn">SOLA veröffentlicht kein Protokoll für fremde Programme (nur die eigene App „SOLA Measures“). Darum lernt F.O.S das Format an deinem Gerät an und sendet nichts an das Maßband. Ob dein CITO sich so auslesen lässt, zeigt erst der Versuch – das wurde nicht an einem echten Gerät erprobt.</Notice>
      </Card>

      <Card title="1 · Verbinden" actions={s.status === 'verbunden' ? <button type="button" className="btn small" onClick={() => disconnectCito()}><BluetoothOff size={15} /> Trennen</button> : undefined}>
        {!citoSupported() ? <Notice kind="warn">Bluetooth geht nur im Windows-Programm von F.O.S (oder in Chrome/Edge am PC).</Notice> : s.status !== 'verbunden' ? (
          <>
            <p><button type="button" className="btn primary" data-cito-connect disabled={s.status === 'suche'} onClick={() => void connectCito()}><Bluetooth size={16} /> {s.status === 'suche' ? 'Suche …' : 'Maßband suchen'}</button></p>
            <Picker s={s} />
          </>
        ) : <p data-cito-on><span className="badge good">{s.name}</span> {s.message}</p>}
        {s.status !== 'verbunden' && s.status !== 'suche' && s.message && <Notice kind={s.status === 'fehler' ? 'error' : 'info'}>{s.message}</Notice>}
        {s.last && <p className="small" data-cito-last><Ruler size={14} aria-hidden /> Zuletzt: <strong>{s.last.mm.toLocaleString('de-DE')} mm</strong> um {time(s.last.at)} → {s.last.target ?? 'kein Längenfeld angeklickt'}</p>}
      </Card>

      <Card title="2 · Anlernen" actions={setup.decoder && s.learnStep === 0 ? <button type="button" className="btn small ghost" onClick={() => { forgetDecoder(); setFb(null); }}><Trash2 size={15} /> Vergessen</button> : undefined}>
        {setup.decoder && s.learnStep === 0 && <p data-cito-learned><span className="badge good">angelernt</span> <span className="small muted">{describe(setup.decoder)}</span></p>}
        {s.learnStep === 0 ? (
          <button type="button" className="btn" data-cito-learn disabled={s.status !== 'verbunden'} onClick={() => { startLearn(); setFb(null); }}><GraduationCap size={16} /> {setup.decoder ? 'Neu anlernen' : 'Anlernen starten'}</button>
        ) : (
          <div data-cito-step={s.learnStep}>
            <p><strong>Messung {s.learnStep} von 2:</strong> {s.learnStep === 1 ? 'Etwas messen (z. B. ein Brett) und am CITO senden.' : 'Jetzt eine deutlich andere Länge messen und senden.'} Dann hier eintragen, was das Display zeigt:</p>
            <div className="door-row"><input type="text" inputMode="decimal" aria-label="Wert vom Display in mm" placeholder="z. B. 523" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') send(); }} /><span className="small muted">mm</span><button type="button" className="btn primary" data-cito-learn-ok onClick={send}>Übernehmen</button><button type="button" className="btn ghost" onClick={() => { cancelLearn(); setFb(null); }}>Abbrechen</button></div>
          </div>
        )}
        {fb && <Notice kind={fb.ok ? 'ok' : 'error'}>{fb.text}</Notice>}
        {s.status !== 'verbunden' && !setup.decoder && <p className="small muted">Erst verbinden, dann anlernen.</p>}
      </Card>

      <Card title="3 · Benutzen">
        <p className="small">Längenfeld anklicken, messen, am CITO senden – der Wert steht im Feld. Im <Link to="/zuschnitt">Zuschnitt</Link> gibt es „Teile messen“: Jede Messung wird sofort ein neues Teil (bei Platten erst Länge, dann Breite).</p>
      </Card>

      <details className="advanced">
        <summary>Mitschnitt und Fehlersuche</summary>
        <p className="row-actions"><button type="button" className="btn small" disabled={s.log.length === 0} onClick={() => clearCitoLog()}><Eraser size={15} /> Leeren</button></p>
        <div className="serial-log mono" data-cito-log>{s.log.length === 0 ? <p className="muted">Noch nichts empfangen.</p> : s.log.map((l, k) => <div key={k} className="serial-line rx"><span className="serial-time">{time(l.t)}</span><span className="serial-dir">{l.dir === 'rx' ? '←' : '·'}</span><span className="serial-data">{l.text}</span></div>)}</div>
        <p className="small">Verbunden, aber beim Senden kommt nichts an? Dann nutzt das Maßband eine unbekannte Dienst-Kennung. Mit der Handy-App „nRF Connect“ ablesen und hier eintragen, danach neu verbinden.</p>
        <div className="door-row"><input type="text" className="mono" aria-label="Dienst-Kennung" value={uuid} placeholder="0000xxxx-0000-1000-8000-00805f9b34fb oder FFE0" onChange={(e) => setUuid(e.target.value)} /><button type="button" className="btn small" disabled={!validUuid(uuid)} onClick={() => { citoStore.set((x) => ({ ...x, extraServices: [...new Set([...x.extraServices, fullUuid(uuid)])] })); setUuid(''); }}>Hinzufügen</button></div>
        {setup.extraServices.length > 0 && <ul className="plain-list">{setup.extraServices.map((u) => <li key={u}><span className="mono grow">{u}</span><button type="button" className="btn icon ghost" aria-label="Kennung entfernen" onClick={() => citoStore.set((x) => ({ ...x, extraServices: x.extraServices.filter((y) => y !== u) }))}><Trash2 size={16} /></button></li>)}</ul>}
      </details>
    </>
  );
}
