import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * Kleine Überraschungen mit der orangen Katze Klops – reine Zierde, ohne Einfluss auf Daten oder Rechnungen.
 *  1. „miau", „katze" oder „klops" tippen (außerhalb von Eingabefeldern): die Katze läuft unten durchs Bild.
 *  2. Fünfmal schnell auf das Logo tippen: die Katze schaut unten rechts hervor; antippen = schnurren.
 *  4. Fünfmal schnell auf einen Bereich der Seitenleiste tippen (Heizung, Elektro, Holz …): Klops macht dort etwas Passendes.
 *  5. Geheimer Katzenmodus: „katzenmodus" tippen oder zehnmal schnell aufs Logo – Pfotenabdrücke, Pfotenmuster, Klops wohnt in der Seitenleiste.
 *  3. Spät abends (22–5 Uhr) schläft sie unten in der Seitenleiste.
 * Im Druck unsichtbar; bei „weniger Bewegung" im System ohne Animation.
 */
export const CAT_NAME = 'Klops';
export const CAT_WORDS = ['miau', 'katze', 'klops'];
/** Geheimer Katzenmodus: „katzenmodus" tippen oder zehnmal schnell aufs Logo. Bleibt gemerkt, bis man ihn genauso wieder ausschaltet. */
export const CAT_MODE_KEY = 'wp.katzenmodus';
const modeSubs = new Set<() => void>();
const readMode = () => { try { return localStorage.getItem(CAT_MODE_KEY) === '1'; } catch { return false; } };
export const catMode = {
  get: readMode,
  set(on: boolean) { try { if (on) localStorage.setItem(CAT_MODE_KEY, '1'); else localStorage.removeItem(CAT_MODE_KEY); } catch { /* nur für diese Sitzung nicht merkbar */ } modeSubs.forEach((f) => f()); },
  subscribe(f: () => void) { modeSubs.add(f); return () => { modeSubs.delete(f); }; },
};
export const useCatMode = () => useSyncExternalStore(catMode.subscribe, catMode.get, () => false);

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


/** Klops' Auftritte je Bereich: fünfmal schnell auf einen Bereich in der Seitenleiste tippen. */
export const CAT_SCENES = [
  { id: 'heizung', match: /Heizung|Sanitär/, say: 'Schön warm hier oben.' },
  { id: 'elektro', match: /Elektro/, say: 'Bzzt! Keine Sorge – nur statisch.' },
  { id: 'holz', match: /Holz/, say: 'Die Kiste passt. Gekauft.' },
  { id: 'boden', match: /Boden|Wand|Decke/, say: 'Boden noch frisch? Ups. Helm sitzt.' },
  { id: 'fahrzeug', match: /Fahrzeug|Metall/, say: 'Die Motorhaube ist auch schön warm.' },
  { id: 'lager', match: /Lager|Geräte/, say: 'Das lag im Weg.' },
  { id: 'wissen', match: /Wissen/, say: 'Ich lese mit. Mit Brille geht’s besser.' },
] as const;
export type CatSceneId = (typeof CAT_SCENES)[number]['id'];
export const catSceneFor = (text: string) => CAT_SCENES.find((c) => c.match.test(text));

export type CatWear = 'brille' | 'sonnenbrille' | 'helm' | 'muetze';
/** Was Klops bei welchem Auftritt trägt */
export const CAT_WEAR: Partial<Record<CatSceneId, CatWear>> = { wissen: 'brille', fahrzeug: 'sonnenbrille', boden: 'helm', heizung: 'muetze' };
const Wear = ({ kind }: { kind: CatWear }) => (
  <g data-cat-wear={kind}>
    {kind === 'brille' && <g fill="#ffffff" fillOpacity="0.3" stroke="#3a2a1a" strokeWidth="3"><circle cx="42" cy="53" r="13" /><circle cx="78" cy="53" r="13" /><path d="M55 51q5-4 10 0M29 50l-11-5M91 50l11-5" fill="none" strokeLinecap="round" /></g>}
    {kind === 'sonnenbrille' && <g><path d="M27 44h28v10q-2 10-14 10t-14-10zM65 44h28v10q-2 10-14 10t-14-10z" fill="#1c1f24" /><path d="M55 47h10M27 46l-10-3M93 46l10-3" stroke="#1c1f24" strokeWidth="3" strokeLinecap="round" /><path d="M32 48l8 0M70 48l8 0" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" /></g>}
    {kind === 'helm' && <g><path d="M20 34q2-32 40-32t40 32z" fill="#f2c200" stroke="#b98f00" strokeWidth="2" /><rect x="12" y="31" width="96" height="8" rx="4" fill="#f2c200" stroke="#b98f00" strokeWidth="2" /><path d="M60 3v28" stroke="#b98f00" strokeWidth="3" /></g>}
    {kind === 'muetze' && <g><path d="M24 32q8-30 40-28q34 2 46 34q-14-14-22-6z" fill="#3f6fb5" /><path d="M22 34q38-16 68-2" stroke="#fff" strokeWidth="8" fill="none" strokeLinecap="round" /><circle cx="110" cy="40" r="8" fill="#fff" stroke="#d5d9de" strokeWidth="1" /></g>}
  </g>
);
const Head = ({ x, y, s = 0.42, closed, wear }: { x: number; y: number; s?: number; closed?: boolean; wear?: CatWear }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M22 40L16 8l26 16zM98 40l6-32-26 16z" fill={FUR} /><path d="M25 32l-3-16 14 9zM95 32l3-16-14 9z" fill={LIGHT} />
    <ellipse cx="60" cy="56" rx="44" ry="36" fill={FUR} />
    <path d="M60 22v12M48 24l2 10M72 24l-2 10" stroke={DARK} strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="60" cy="70" rx="20" ry="14" fill={LIGHT} />
    {closed
      ? <path d="M34 54q8 6 16 0M70 54q8 6 16 0" stroke="#3a2a1a" strokeWidth="3" fill="none" strokeLinecap="round" />
      : <><ellipse cx="42" cy="52" rx="7" ry="9" fill="#fff" /><ellipse cx="78" cy="52" rx="7" ry="9" fill="#fff" /><ellipse cx="42" cy="53" rx="3" ry="7" fill="#22301c" className="cat-eye" /><ellipse cx="78" cy="53" rx="3" ry="7" fill="#22301c" className="cat-eye" /></>}
    <path d="M56 63h8l-4 5z" fill="#e8718a" /><path d="M60 68q-5 6-10 2M60 68q5 6 10 2" stroke="#3a2a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M36 66H12M36 71l-22 6M84 66h24M84 71l22 6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
    {wear && <Wear kind={wear} />}
  </g>
);
/** liegende Katze („Brot"), Unterkante bei y, Mitte bei x */
const Loaf = ({ x, y, closed, wear }: { x: number; y: number; closed?: boolean; wear?: CatWear }) => (
  <g>
    <path d={`M${x + 34} ${y - 6}c16 0 18 8 4 8h-30`} stroke={FUR} strokeWidth="7" fill="none" strokeLinecap="round" />
    <ellipse cx={x} cy={y - 14} rx="40" ry="15" fill={FUR} />
    <path d={`M${x - 2} ${y - 28}q3 7 0 14M${x + 12} ${y - 27}q3 7 0 13M${x + 25} ${y - 24}q2 5 0 9`} stroke={DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
    <Head x={x - 62} y={y - 46} closed={closed} wear={wear} />
  </g>
);
/** sitzende Katze, Unterkante bei y, Mitte bei x */
const Sit = ({ x, y, wear }: { x: number; y: number; wear?: CatWear }) => (
  <g>
    <path d={`M${x + 16} ${y - 6}c22 2 24-16 14-26`} stroke={FUR} strokeWidth="7" fill="none" strokeLinecap="round" className="cat-tail" />
    <ellipse cx={x} cy={y - 26} rx="21" ry="27" fill={FUR} />
    <ellipse cx={x} cy={y - 22} rx="10" ry="16" fill={LIGHT} />
    <rect x={x - 12} y={y - 12} width="9" height="12" rx="4" fill={DARK} /><rect x={x + 3} y={y - 12} width="9" height="12" rx="4" fill={DARK} />
    <Head x={x - 25} y={y - 84} wear={wear} />
  </g>
);

export function CatScene({ id }: { id: CatSceneId }) {
  const paw = (x: number, y: number) => <g key={`${x}-${y}`} fill={DARK} opacity="0.55"><ellipse cx={x} cy={y} rx="4" ry="3.2" /><circle cx={x - 4} cy={y - 5} r="1.6" /><circle cx={x} cy={y - 6.5} r="1.6" /><circle cx={x + 4} cy={y - 5} r="1.6" /></g>;
  return (
    <svg viewBox="0 0 220 140" className="cat-svg" aria-hidden data-cat-scene={id}>
      {id === 'heizung' && <>
        {[150, 164, 178].map((x, k) => <path key={x} d={`M${x} 40q-6-8 0-16t0-16`} stroke="#e8718a" strokeWidth="2.5" fill="none" strokeLinecap="round" className={`cat-wave w${k}`} />)}
        <Loaf x={108} y={72} closed wear={CAT_WEAR.heizung} />
        <rect x="30" y="70" width="160" height="62" rx="8" fill="#eef0f3" stroke="#aeb4bc" strokeWidth="2" />
        {[50, 70, 90, 110, 130, 150, 170].map((x) => <path key={x} d={`M${x} 76v50`} stroke="#aeb4bc" strokeWidth="2" strokeLinecap="round" />)}
        <rect x="190" y="78" width="12" height="12" rx="3" fill="#8d949d" /><path d="M36 132v8M184 132v8" stroke="#8d949d" strokeWidth="4" />
      </>}
      {id === 'elektro' && <>
        <path d="M70 78l-14-6M68 98l-16 2M74 60l-10-12M150 78l14-6M152 98l16 2M146 60l10-12M110 30v-14M92 36l-6-12M128 36l6-12" stroke={FUR} strokeWidth="4" strokeLinecap="round" />
        <Sit x={110} y={134} />
        {[[36, 30], [176, 24], [186, 92]].map(([x, y], k) => <path key={k} d={`M${x} ${y}l-8 14h7l-4 12 11-16h-7z`} fill="#f2c200" stroke="#b98f00" strokeWidth="1" className={`cat-wave w${k}`} />)}
      </>}
      {id === 'holz' && <>
        <path d="M168 104c22 0 26-18 16-30" stroke={FUR} strokeWidth="7" fill="none" strokeLinecap="round" className="cat-tail" />
        <Head x={85} y={22} s={0.46} />
        <path d="M48 66h124l-8 68H56z" fill="#c99a5b" stroke="#8a6230" strokeWidth="2" />
        <path d="M48 66l-16 14h28zM172 66l16 14h-28z" fill="#b78646" stroke="#8a6230" strokeWidth="2" />
        <path d="M96 66v68M124 66v68" stroke="#8a6230" strokeWidth="1.5" opacity="0.5" />
      </>}
      {id === 'boden' && <>
        <path d="M0 96h220v44H0z" fill="#d9dde2" />
        {[0, 44, 88, 132, 176].map((x) => <path key={x} d={`M${x} 96v44`} stroke="#b9bfc7" strokeWidth="1.5" />)}<path d="M0 118h220" stroke="#b9bfc7" strokeWidth="1.5" />
        {[[18, 128], [40, 110], [64, 130], [88, 112], [112, 128]].map(([x, y]) => paw(x, y))}
        <Sit x={168} y={124} wear={CAT_WEAR.boden} />
      </>}
      {id === 'fahrzeug' && <>
        <Loaf x={96} y={74} closed wear={CAT_WEAR.fahrzeug} />
        <path d="M14 112c0-24 10-38 40-38h84c26 0 40 8 54 22l14 4c6 2 8 6 8 12v6H14z" fill="#4b7bb5" />
        <path d="M150 78c14 2 24 8 34 18h-34z" fill="#cfe3f5" />
        <circle cx="58" cy="118" r="17" fill="#2b2f36" /><circle cx="58" cy="118" r="7" fill="#aeb4bc" /><circle cx="170" cy="118" r="17" fill="#2b2f36" /><circle cx="170" cy="118" r="7" fill="#aeb4bc" />
      </>}
      {id === 'lager' && <>
        <Sit x={84} y={86} />
        <rect x="10" y="86" width="150" height="8" rx="2" fill="#c99a5b" stroke="#8a6230" strokeWidth="1.5" /><path d="M30 94v16M140 94v16" stroke="#8a6230" strokeWidth="4" />
        <rect x="108" y="76" width="14" height="6" rx="3" fill={DARK} />
        <g className="cat-drop"><path d="M150 96h22l-3 22h-16z" fill="#fff" stroke="#8d949d" strokeWidth="2" transform="rotate(24 161 107)" /></g>
        <path d="M176 100l8-4M178 112l9 1" stroke="#8d949d" strokeWidth="2" strokeLinecap="round" />
      </>}
      {id === 'wissen' && <>
        <path d="M110 92c-24-10-56-10-88-2v40c32-8 64-8 88 2 24-10 56-10 88-2V90c-32-8-64-8-88 2z" fill="#fff" stroke="#8d949d" strokeWidth="2" />
        <path d="M110 92v40M34 102c22-4 44-4 64 2M34 114c22-4 44-4 64 2M124 104c20-6 42-6 64-2M124 116c20-6 42-6 64-2" stroke="#b9bfc7" strokeWidth="2" fill="none" />
        <Loaf x={116} y={94} wear={CAT_WEAR.wissen} />
      </>}
    </svg>
  );
}

export function CatLayer() {
  const [walk, setWalk] = useState(0), [peek, setPeek] = useState(false), [purr, setPurr] = useState(false), [scene, setScene] = useState<(typeof CAT_SCENES)[number] | null>(null);
  const navClicks = useRef<{ id: string; at: number[] }>({ id: '', at: [] });
  const typed = useRef(''), clicks = useRef<number[]>([]);
  const mode = useCatMode(), [note, setNote] = useState(''), [paws, setPaws] = useState<{ id: number; x: number; y: number; r: number }[]>([]);
  const pawId = useRef(0);
  const toggleMode = () => { const on = !catMode.get(); catMode.set(on); setNote(on ? `Katzenmodus an – ${CAT_NAME} übernimmt.` : `Katzenmodus aus. ${CAT_NAME} geht schlafen.`); if (on) setWalk((n) => n + 1); };
  // Katzenmodus: Kennzeichen am Dokument (für Farben und Pfotenmuster), Pfotenabdruck bei jedem Tippen, Klops läuft ab und zu vorbei
  useEffect(() => {
    document.documentElement.toggleAttribute('data-katze', mode);
    if (!mode) { setPaws([]); return; }
    const down = (e: PointerEvent) => {
      const id = ++pawId.current;
      setPaws((p) => [...p.slice(-11), { id, x: e.clientX, y: e.clientY, r: (id * 37) % 50 - 25 }]);
      setTimeout(() => setPaws((p) => p.filter((q) => q.id !== id)), 1400);
    };
    const stroll = setInterval(() => setWalk((n) => n + 1), 180000);
    document.addEventListener('pointerdown', down);
    return () => { document.removeEventListener('pointerdown', down); clearInterval(stroll); };
  }, [mode]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 4000); return () => clearTimeout(t); }, [note]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
      typed.current = (typed.current + e.key.toLowerCase()).slice(-12);
      if (typed.current.endsWith('katzenmodus')) { typed.current = ''; toggleMode(); return; }
      if (CAT_WORDS.some((w) => typed.current.endsWith(w))) setWalk((n) => n + 1);
    };
    const click = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null, now = Date.now();
      // Bereich in der Seitenleiste (Überschrift oder ein Eintrag darunter)
      const sec = el?.closest?.('.nav-section');
      const hit = sec && el?.closest?.('.nav-heading, a') ? catSceneFor(sec.querySelector('.nav-heading')?.textContent ?? '') : undefined;
      if (hit) {
        const c = navClicks.current;
        c.at = c.id === hit.id ? [...c.at.filter((t) => now - t < 2500), now] : [now]; c.id = hit.id;
        if (c.at.length >= 5) { c.at = []; setPeek(false); setScene(hit); }
        return;
      }
      if (!el?.closest?.('.brand')) return;
      clicks.current = [...clicks.current.filter((t) => now - t < 4000), now];
      if (clicks.current.length === 5) { setPurr(false); setPeek(true); }
      if (clicks.current.length >= 10) { clicks.current = []; setPeek(false); toggleMode(); }
    };
    document.addEventListener('keydown', key); document.addEventListener('click', click);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('click', click); };
  }, []);
  useEffect(() => { if (!walk) return; const t = setTimeout(() => setWalk(0), 9000); return () => clearTimeout(t); }, [walk]);
  useEffect(() => { if (!peek) return; const t = setTimeout(() => setPeek(false), purr ? 5000 : 7000); return () => clearTimeout(t); }, [peek, purr]);
  useEffect(() => { if (!scene) return; const t = setTimeout(() => setScene(null), 8000); return () => clearTimeout(t); }, [scene]);
  return (
    <div className="cat-layer no-print">
      {paws.map((p) => (
        <svg key={p.id} className="cat-paw" data-cat-paw viewBox="0 0 24 24" style={{ left: p.x - 12, top: p.y - 12, transform: `rotate(${p.r}deg)` }} aria-hidden>
          <ellipse cx="12" cy="15.5" rx="5.5" ry="4.5" /><circle cx="5.5" cy="9.5" r="2.3" /><circle cx="10" cy="6" r="2.3" /><circle cx="14.5" cy="6" r="2.3" /><circle cx="18.5" cy="9.5" r="2.3" />
        </svg>
      ))}
      {note && <div className="cat-note" role="status" data-cat-note>{note}</div>}
      {walk > 0 && <div key={walk} className="cat-walk" data-cat="walk"><Cat pose="walk" /></div>}
      {scene && (
        <button type="button" className="cat-scene" data-cat="scene" aria-label={`${CAT_NAME} wegschicken`} onClick={() => setScene(null)}>
          <span className="cat-say" data-cat-say>{scene.say}</span>
          <CatScene id={scene.id} />
        </button>
      )}
      {peek && !scene && (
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
  const mode = useCatMode();
  // Im Katzenmodus wohnt Klops dauerhaft in der Seitenleiste: tagsüber wach, nachts schlafend
  if (mode && !isCatNight(now)) return <div className="cat-night cat-home no-print" data-cat="home" title={`${CAT_NAME} passt auf.`}><Cat pose="peek" /></div>;
  if (!isCatNight(now)) return null;
  return <div className="cat-night no-print" data-cat="sleep" title={`Psst … ${CAT_NAME} schläft. Feierabend?`}><Cat pose="sleep" /></div>;
}
