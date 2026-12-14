import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ruler, Square } from 'lucide-react';
import { laserState, onLaser, setMeasureCapture } from './laser';
import { useCito } from './CitoPanel';

/**
 * Zuschnitt: „Teile messen“. Solange eingeschaltet, wird jede Messung vom Maßband (SOLA CITO) oder Laser (Bosch GLM)
 * ein neues Teil – bei Leisten sofort, bei Platten erst Länge, dann Breite.
 */
export function PartCapture({ kind, onLength, onPanel }: { kind: 'leiste' | 'platte'; onLength?: (mm: number) => void; onPanel?: (length: number, width: number) => void }) {
  const cito = useCito();
  const [laser, setLaser] = useState(laserState().status);
  useEffect(() => onLaser(() => setLaser(laserState().status)), []);
  const [on, setOn] = useState(false), [pending, setPending] = useState<number | null>(null), [count, setCount] = useState(0);
  const pend = useRef<number | null>(null);
  const cb = useRef({ onLength, onPanel }); cb.current = { onLength, onPanel };
  useEffect(() => {
    if (!on) return;
    return setMeasureCapture('Zuschnitt: neues Teil', (mm) => {
      if (kind === 'leiste') { cb.current.onLength?.(mm); setCount((c) => c + 1); return true; }
      if (pend.current === null) { pend.current = mm; setPending(mm); return true; }
      cb.current.onPanel?.(pend.current, mm); pend.current = null; setPending(null); setCount((c) => c + 1); return true;
    });
  }, [on, kind]);
  const stop = () => { setOn(false); pend.current = null; setPending(null); };
  const linked = cito.status === 'verbunden' || laser === 'verbunden';
  return (
    <div className="part-capture no-print" data-part-capture>
      {!on ? (
        <button type="button" className="btn" data-capture-on onClick={() => { setOn(true); setCount(0); }}><Ruler size={16} /> Teile messen</button>
      ) : (
        <button type="button" className="btn primary" data-capture-off aria-pressed onClick={stop}><Square size={14} /> Fertig gemessen{count ? ` (${count} neu)` : ''}</button>
      )}
      <span className="small muted" data-capture-hint>
        {on ? (kind === 'platte' ? (pending === null ? 'Jetzt die Länge messen und senden …' : `Länge ${pending.toLocaleString('de-DE')} mm – jetzt die Breite messen.`) : 'Jede Messung wird ein neues Teil.')
          : linked ? `Messwerte von ${[cito.status === 'verbunden' && 'Maßband', laser === 'verbunden' && 'Laser'].filter(Boolean).join(' und ')} direkt als Teile übernehmen.`
            : <>Mit Maßband oder Laser messen: <Link to="/laser?reiter=massband">verbinden</Link></>}
      </span>
    </div>
  );
}
