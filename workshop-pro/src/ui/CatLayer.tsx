import { useEffect, useRef, useState } from 'react';

/**
 * Kleine Überraschungen mit der orangen Katze Klops – reine Zierde, ohne Einfluss auf Daten oder Rechnungen.
 *  1. „miau", „katze" oder „klops" tippen (außerhalb von Eingabefeldern): die Katze läuft unten durchs Bild.
 *  2. Fünfmal schnell auf das Logo tippen: die Katze schaut unten rechts hervor; antippen = schnurren.
 *  3. Spät abends (22–5 Uhr) schläft sie unten in der Seitenleiste.
 * Im Druck unsichtbar; bei „weniger Bewegung" im System ohne Animation.
 */
export const CAT_NAME = 'Klops';
export const CAT_WORDS = ['miau', 'katze', 'klops'];
export const isCatNight = (d: Date) => d.getHours() >= 22 || d.getHours() < 5;

const FUR = '#f08a24', DARK = '#c9641a', LIGHT = '#ffe3c2';

export function Cat({ pose }: { pose: 'walk' | 'peek' | 'sleep' }) {
  if (pose === 'sleep') return (
    <svg viewBox="0 0 120 60" className="cat-svg" aria-hidden>
      <path d="M12 46c0-16 18-26 44-26s46 8 46 24c0 8-10 10-44 10S12 54 12 46z" fill={FUR} />
      <path d="M40 22c2 6 2 12 0 18M56 20c2 6 2 13 0 20M72 22c2 6 2 12 0 17" stroke={DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M100 44c10 2 12 10 2 11-22 2-50 1-64 0" stroke={FUR} strokeWidth="7" fill="none" strokeLinecap="round" />
      <circle cx="26" cy="42" r="14" fill={FUR} />
      <path d="M14 34l-1-12 10 7zM38 34l1-12-10 7z" fill={FUR} /><path d="M16 31l0-6 5 4zM36 31l0-6-5 4z" fill={LIGHT} />
      <path d="M19 43q3 2 5 0M28 43q3 2 5 0" stroke="#3a2a1a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M24.5 47h3l-1.5 2z" fill="#e8718a" />
      <text x="48" y="14" className="cat-z">z</text><text x="58" y="9" className="cat-z b">z</text>
    </svg>
  );
  if (pose === 'peek') return (
    <svg viewBox="0 0 120 90" className="cat-svg" aria-hidden>
      <path d="M22 40L16 8l26 16zM98 40l6-32-26 16z" fill={FUR} /><path d="M25 32l-3-16 14 9zM95 32l3-16-14 9z" fill={LIGHT} />
      <ellipse cx="60" cy="56" rx="44" ry="36" fill={FUR} />
      <path d="M60 22v12M48 24l2 10M72 24l-2 10" stroke={DARK} strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="60" cy="70" rx="20" ry="14" fill={LIGHT} />
      <ellipse cx="42" cy="52" rx="7" ry="9" fill="#fff" /><ellipse cx="78" cy="52" rx="7" ry="9" fill="#fff" />
      <ellipse cx="42" cy="53" rx="3" ry="7" fill="#22301c" className="cat-eye" /><ellipse cx="78" cy="53" rx="3" ry="7" fill="#22301c" className="cat-eye" />
      <path d="M56 63h8l-4 5z" fill="#e8718a" /><path d="M60 68q-5 6-10 2M60 68q5 6 10 2" stroke="#3a2a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M36 66H12M36 71l-22 6M84 66h24M84 71l22 6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
  return (
    <svg viewBox="0 0 150 90" className="cat-svg" aria-hidden>
      <path d="M26 44C8 40 4 22 12 10" stroke={FUR} strokeWidth="8" fill="none" strokeLinecap="round" className="cat-tail" />
      <g className="cat-leg a"><rect x="34" y="56" width="9" height="26" rx="4" fill={DARK} /><rect x="96" y="56" width="9" height="26" rx="4" fill={DARK} /></g>
      <g className="cat-leg b"><rect x="46" y="56" width="9" height="26" rx="4" fill={FUR} /><rect x="108" y="56" width="9" height="26" rx="4" fill={FUR} /></g>
      <ellipse cx="74" cy="50" rx="48" ry="20" fill={FUR} />
      <path d="M52 32q3 9 0 18M68 30q3 10 0 20M84 31q3 9 0 18" stroke={DARK} strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="122" cy="36" r="19" fill={FUR} />
      <path d="M108 26l-2-18 14 9zM136 26l3-18-14 9z" fill={FUR} /><path d="M110 22l-1-9 7 5zM134 22l2-9-7 5z" fill={LIGHT} />
      <ellipse cx="128" cy="43" rx="9" ry="7" fill={LIGHT} />
      <ellipse cx="117" cy="33" rx="2.5" ry="4" fill="#22301c" className="cat-eye" /><ellipse cx="131" cy="33" rx="2.5" ry="4" fill="#22301c" className="cat-eye" />
      <path d="M126 39h5l-2.5 3z" fill="#e8718a" />
      <path d="M134 42h14M134 45l13 4" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function CatLayer() {
  const [walk, setWalk] = useState(0), [peek, setPeek] = useState(false), [purr, setPurr] = useState(false);
  const typed = useRef(''), clicks = useRef<number[]>([]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
      typed.current = (typed.current + e.key.toLowerCase()).slice(-8);
      if (CAT_WORDS.some((w) => typed.current.endsWith(w))) { typed.current = ''; setWalk((n) => n + 1); }
    };
    const click = (e: MouseEvent) => {
      if (!(e.target as HTMLElement | null)?.closest?.('.brand')) return;
      const now = Date.now();
      clicks.current = [...clicks.current.filter((t) => now - t < 2500), now];
      if (clicks.current.length >= 5) { clicks.current = []; setPurr(false); setPeek(true); }
    };
    document.addEventListener('keydown', key); document.addEventListener('click', click);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('click', click); };
  }, []);
  useEffect(() => { if (!walk) return; const t = setTimeout(() => setWalk(0), 9000); return () => clearTimeout(t); }, [walk]);
  useEffect(() => { if (!peek) return; const t = setTimeout(() => setPeek(false), purr ? 5000 : 7000); return () => clearTimeout(t); }, [peek, purr]);
  return (
    <div className="cat-layer no-print">
      {walk > 0 && <div key={walk} className="cat-walk" data-cat="walk"><Cat pose="walk" /></div>}
      {peek && (
        <button type="button" className="cat-peek" data-cat="peek" aria-label={`${CAT_NAME} streicheln`} onClick={() => setPurr(true)}>
          <span className="cat-say" data-cat-say>{purr ? `${CAT_NAME} schnurrt … 🧡` : `Miau! Ich bin ${CAT_NAME}.`}</span>
          <Cat pose="peek" />
        </button>
      )}
    </div>
  );
}

/** Schlafende Katze für die Seitenleiste – nur spät abends zu sehen. */
export function NightCat({ now = new Date() }: { now?: Date }) {
  if (!isCatNight(now)) return null;
  return <div className="cat-night no-print" data-cat="sleep" title={`Psst … ${CAT_NAME} schläft. Feierabend?`}><Cat pose="sleep" /></div>;
}
