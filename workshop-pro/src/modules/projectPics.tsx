import type { ReactNode } from 'react';

/**
 * Kleine Bilder für den Projekt-Konfigurator. Flach gezeichnet, gleicher Stil, Farben über CSS-Variablen
 * (hell/dunkel). viewBox 80 × 56.
 */
const W = '#e9e4da', WD = '#cfc7b8', WOOD = '#d9a066', WOODD = '#b97c43', MET = '#b9c0c8', ACC = 'var(--accent)';
const S = { stroke: 'var(--pp-line)', strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const room = (
  <>
    <path d="M10 44 L40 52 L70 44 L40 36 Z" fill={WOOD} {...S} />
    <path d="M10 44 V14 L40 6 V36 Z" fill={W} {...S} />
    <path d="M40 6 L70 14 V44 L40 36 Z" fill={WD} {...S} />
    <path d="M50 17 l10 2.7 v9 l-10 -2.7 z" fill="#9fd3f5" {...S} />
    <path d="M18 24 l9 -2.4 v16 l-9 2.4 z" fill={WOODD} {...S} />
  </>
);
const roller = (
  <>
    <rect x="44" y="8" width="26" height="10" rx="5" fill={ACC} {...S} />
    <path d="M57 18 v6 h-14 v8" fill="none" {...S} />
    <rect x="39" y="32" width="8" height="16" rx="2" fill={WOODD} {...S} />
  </>
);

export const PICS: Record<string, ReactNode> = {
  raum: room,
  streichen: <><path d="M6 50 V8 H48 V50 Z" fill={W} {...S} /><path d="M6 8 H30 V50 H6 Z" fill={ACC} opacity="0.55" />{roller}</>,
  'streichen:waende': <><path d="M8 48 V10 L40 4 V42 Z" fill={ACC} opacity="0.6" {...S} /><path d="M40 4 L72 10 V48 L40 42 Z" fill={ACC} opacity="0.45" {...S} /><path d="M8 48 L40 54 L72 48 L40 42 Z" fill={WOOD} {...S} /></>,
  'streichen:decke': <><path d="M8 18 L40 6 L72 18 L40 30 Z" fill={ACC} opacity="0.6" {...S} /><path d="M8 18 V48 L40 54 V30 Z" fill={W} {...S} /><path d="M40 30 V54 L72 48 V18 Z" fill={WD} {...S} /></>,
  'streichen:beides': <><path d="M8 18 L40 6 L72 18 L40 30 Z" fill={ACC} opacity="0.7" {...S} /><path d="M8 18 V48 L40 54 V30 Z" fill={ACC} opacity="0.5" {...S} /><path d="M40 30 V54 L72 48 V18 Z" fill={ACC} opacity="0.35" {...S} /></>,
  verkleiden: <><path d="M8 50 V8 H44 V50 Z" fill={W} {...S} />{[14, 26, 38].map((y) => <rect key={y} x="8" y={y} width="36" height="4" fill={WOODD} {...S} />)}{[44, 52, 60, 68].map((x) => <rect key={x} x={x} y="8" width="8" height="42" fill={WOOD} {...S} />)}<circle cx="20" cy="16" r="1.4" fill="var(--pp-line)" /><circle cx="32" cy="28" r="1.4" fill="var(--pp-line)" /><circle cx="20" cy="40" r="1.4" fill="var(--pp-line)" /></>,
  trockenbau: <><path d="M8 50 V8 H72 V50 Z" fill={W} {...S} />{[16, 32, 48, 64].map((x) => <rect key={x} x={x - 2} y="8" width="4" height="42" fill={MET} {...S} />)}<path d="M8 8 H40 V50 H8 Z" fill="#dfe3e8" {...S} /><path d="M24 8 V50" stroke="var(--pp-line)" strokeDasharray="2 3" /></>,
  'trockenbau:staender': <><rect x="8" y="6" width="64" height="5" fill={MET} {...S} /><rect x="8" y="45" width="64" height="5" fill={MET} {...S} />{[14, 30, 46, 62].map((x) => <rect key={x} x={x} y="11" width="5" height="34" fill={MET} {...S} />)}<path d="M8 11 H38 V45 H8 Z" fill="#dfe3e8" opacity="0.9" {...S} /></>,
  'trockenbau:vorsatz': <><rect x="6" y="6" width="14" height="44" fill={WD} {...S} /><path d="M20 6 h4 v44 h-4" fill="none" {...S} />{[12, 24, 36].map((y) => <rect key={y} x="24" y={y} width="30" height="4" fill={MET} {...S} />)}<rect x="54" y="6" width="5" height="44" fill="#dfe3e8" {...S} /><path d="M30 6 V50" stroke={ACC} strokeWidth="2.4" /></>,
  'trockenbau:decke': <><rect x="4" y="4" width="72" height="6" fill={WD} {...S} />{[16, 40, 64].map((x) => <path key={x} d={`M${x} 10 V26`} {...S} />)}<rect x="6" y="26" width="68" height="4" fill={MET} {...S} /><rect x="6" y="30" width="68" height="5" fill="#dfe3e8" {...S} /><path d="M6 35 V52 M74 35 V52" {...S} /></>,
  moebel: <><path d="M14 50 V10 H58 V50 Z" fill={WOOD} {...S} /><path d="M18 14 H35 V46 H18 Z M37 14 H54 V46 H37 Z" fill={WOODD} {...S} /><circle cx="33" cy="30" r="1.6" fill="var(--pp-line)" /><circle cx="39" cy="30" r="1.6" fill="var(--pp-line)" /><path d="M62 18 l12 -6 v34 l-12 6 z" fill={WOOD} opacity="0.7" {...S} /></>,
  'moebel:korpus': <><path d="M16 50 V8 H64 V50 Z" fill={WOOD} {...S} /><path d="M20 12 H39 V46 H20 Z M41 12 H60 V46 H41 Z" fill={WOODD} {...S} /><circle cx="37" cy="29" r="1.6" fill="var(--pp-line)" /><circle cx="43" cy="29" r="1.6" fill="var(--pp-line)" /></>,
  'moebel:regal': <><path d="M18 50 V6 H62 V50" fill="none" {...S} /><rect x="18" y="6" width="44" height="44" fill={WOOD} opacity="0.35" />{[6, 20, 34, 48].map((y) => <rect key={y} x="18" y={y} width="44" height="3" fill={WOODD} {...S} />)}<rect x="24" y="12" width="4" height="8" fill={ACC} /><rect x="29" y="13" width="4" height="7" fill="#7aa7d9" /><rect x="44" y="27" width="10" height="7" fill={ACC} opacity="0.6" /></>,
  'moebel:schubkasten': <><path d="M10 20 H54 V44 H10 Z" fill={WOOD} {...S} /><path d="M54 20 L70 12 V36 L54 44 Z" fill={WOODD} {...S} /><path d="M10 20 L26 12 H70 L54 20 Z" fill="#f0d5b0" {...S} /><rect x="26" y="30" width="12" height="3" rx="1.5" fill="var(--pp-line)" /></>,
  'moebel:verbindung': <><path d="M8 34 H40 V48 H8 Z" fill={WOOD} {...S} /><path d="M40 8 H54 V48 H40 Z" fill={WOODD} {...S} />{[12, 22, 32].map((y) => <path key={y} d={`M40 ${y} l-8 -1 v6 l8 -1 z`} fill={WOODD} {...S} />)}</>,
  reparatur: <><rect x="10" y="20" width="34" height="26" rx="4" fill={MET} {...S} /><circle cx="27" cy="33" r="7" fill="#dfe3e8" {...S} /><path d="M44 33 C54 33 54 46 64 46" fill="none" stroke="var(--pp-line)" strokeWidth="2.4" /><path d="M52 8 l12 12 -4 4 -12 -12 a6 6 0 0 1 4 -4 z" fill={ACC} {...S} /></>,
  'reparatur:geraet': <><rect x="8" y="16" width="30" height="30" rx="4" fill={MET} {...S} /><circle cx="23" cy="31" r="7" fill="#dfe3e8" {...S} /><path d="M38 30 H50" stroke="#333" strokeWidth="5" /><path d="M50 26 h8 l6 4 -6 4 h-8 z" fill="#222" {...S} /><rect x="64" y="27" width="10" height="2" fill="#b87333" /><rect x="64" y="31" width="10" height="2" fill="#b87333" /></>,
  'reparatur:anleitung': <><rect x="16" y="6" width="40" height="46" rx="3" fill="var(--pp-paper)" {...S} />{[16, 24, 32, 40].map((y) => <g key={y}><rect x="22" y={y - 4} width="5" height="5" rx="1" fill={y < 30 ? ACC : 'none'} {...S} /><path d={`M31 ${y - 1.5} H50`} {...S} /></g>)}</>,
  'reparatur:unklar': <><circle cx="34" cy="26" r="15" fill="var(--pp-paper)" {...S} /><path d="M45 37 L60 52" stroke="var(--pp-line)" strokeWidth="5" strokeLinecap="round" /><text x="34" y="32" textAnchor="middle" fontSize="18" fontWeight="700" fill={ACC}>?</text></>,
  elektro: <><rect x="10" y="10" width="34" height="34" rx="6" fill="var(--pp-paper)" {...S} /><circle cx="27" cy="27" r="11" fill="#eef0f2" {...S} /><circle cx="22.5" cy="27" r="2" fill="var(--pp-line)" /><circle cx="31.5" cy="27" r="2" fill="var(--pp-line)" /><rect x="50" y="14" width="24" height="16" rx="3" fill="#e8f1ff" {...S} />{[54, 61, 68].map((x) => <rect key={x} x={x - 2} y="10" width="5" height="7" rx="1" fill="#f07c00" {...S} />)}<path d="M52 40 h10 l3 -2 v6 l-3 -2" fill="#222" {...S} /><rect x="65" y="39" width="9" height="4" fill="#d8dde2" {...S} /></>,
  'elektro:steckdose': <><rect x="20" y="8" width="40" height="40" rx="7" fill="var(--pp-paper)" {...S} /><circle cx="40" cy="28" r="13" fill="#eef0f2" {...S} /><circle cx="35" cy="28" r="2.2" fill="var(--pp-line)" /><circle cx="45" cy="28" r="2.2" fill="var(--pp-line)" /><rect x="38.5" y="15" width="3" height="4" fill={MET} /><rect x="38.5" y="37" width="3" height="4" fill={MET} /></>,
  'elektro:schalter': <><rect x="20" y="8" width="40" height="40" rx="7" fill="var(--pp-paper)" {...S} /><rect x="27" y="15" width="26" height="26" rx="4" fill="#eef0f2" {...S} /><path d="M27 28 H53" stroke="var(--pp-line)" strokeWidth="0.8" /></>,
  'elektro:leuchte': <><rect x="4" y="4" width="72" height="5" fill={WD} {...S} /><path d="M40 9 V20" {...S} /><path d="M24 34 Q40 14 56 34 Z" fill={ACC} {...S} /><path d="M30 40 l-4 8 M40 40 v9 M50 40 l4 8" stroke="#f2c200" strokeWidth="2" strokeLinecap="round" /></>,
  'elektro:leitung': <><path d="M6 40 C24 40 24 16 42 16 S60 40 74 40" fill="none" stroke="#9aa3ad" strokeWidth="7" strokeLinecap="round" /><path d="M6 40 C24 40 24 16 42 16 S60 40 74 40" fill="none" stroke="#e9ecef" strokeWidth="4" strokeLinecap="round" /><text x="40" y="52" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--pp-line)">3G2,5</text></>,
  'elektro:anschluss': <><rect x="22" y="6" width="36" height="44" rx="4" fill="var(--pp-paper)" {...S} /><rect x="30" y="14" width="20" height="8" rx="2" fill="#dfe3e8" {...S} /><path d="M36 50 V54 M44 50 V54" {...S} /><text x="40" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill={ACC}>⚡</text></>,
  technik: <><rect x="10" y="14" width="44" height="30" rx="3" fill="var(--pp-paper)" {...S} />{[16, 24, 32, 40, 48].map((x) => <rect key={x} x={x - 2} y="14" width="4" height="30" fill="#eef0f2" {...S} />)}<path d="M54 40 H70 V52" fill="none" stroke="#c0392b" strokeWidth="3" /><path d="M54 18 H66 V6" fill="none" stroke="#2f80ed" strokeWidth="3" /></>,
  'technik:heizung': <><rect x="10" y="12" width="56" height="32" rx="3" fill="var(--pp-paper)" {...S} />{[16, 24, 32, 40, 48, 56].map((x) => <rect key={x} x={x - 2} y="12" width="4" height="32" fill="#eef0f2" {...S} />)}<path d="M66 20 h6 v-8" fill="none" {...S} /><rect x="68" y="6" width="8" height="7" rx="2" fill={ACC} {...S} /></>,
  'technik:wasser': <><path d="M8 40 H40 V16 H72" fill="none" stroke="#2f80ed" strokeWidth="5" strokeLinejoin="round" /><circle cx="40" cy="28" r="6" fill={MET} {...S} /><path d="M58 30 q4 8 0 12 q-4 -4 0 -12 z" fill="#2f80ed" /></>,
  aussen: <><path d="M4 42 L40 52 L76 42 L40 32 Z" fill={WOOD} {...S} />{[0, 1, 2, 3].map((k) => <path key={k} d={`M${12 + k * 9} ${44 - k * 2.5} L${48 + k * 9} ${34 - k * 2.5}`} stroke={WOODD} />)}<circle cx="62" cy="14" r="8" fill="#f2c200" /><path d="M10 30 q6 -14 12 0 z" fill="#6fbf73" {...S} /></>,
  'aussen:terrasse': <><path d="M4 40 L40 50 L76 40 L40 30 Z" fill={WOOD} {...S} />{[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${10 + k * 7} ${42 - k * 2} L${46 + k * 7} ${32 - k * 2}`} stroke={WOODD} />)}</>,
  'aussen:platten': <><path d="M4 40 L40 50 L76 40 L40 30 Z" fill="#c9c4bb" {...S} /><path d="M22 45 L58 35 M22 35 L58 45" stroke="var(--pp-line)" strokeWidth="1" />{[22, 40, 58].map((x) => <rect key={x} x={x - 3} y="46" width="6" height="5" fill={MET} {...S} />)}</>,
  sonstiges: <><rect x="12" y="10" width="40" height="40" rx="5" fill="var(--pp-paper)" {...S} />{[20, 30, 40].map((y) => <path key={y} d={`M20 ${y} H44`} {...S} />)}<path d="M60 10 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" fill={ACC} /></>,
};
// neue Unterarten nutzen vorhandene Bilder
PICS['technik:leitung'] = PICS['elektro:leitung'];
PICS['technik:anschluss'] = PICS['elektro:anschluss'];
PICS['verkleiden:innen'] = PICS.verkleiden;
PICS.zuschnitt = PICS['moebel:korpus'] ?? PICS.moebel;
PICS['zuschnitt:platte'] = PICS.zuschnitt;
PICS['zuschnitt:leiste'] = PICS.verkleiden;
// Gipskarton: zwei helle Platten mit grünen Werkskanten und Cuttermesser
PICS['zuschnitt:gipskarton'] = <><rect x="10" y="6" width="26" height="44" fill="#ecebe6" stroke="var(--pp-line)" strokeWidth="2" /><rect x="40" y="6" width="14" height="44" fill="#ecebe6" stroke="var(--pp-line)" strokeWidth="2" /><path d="M11 6 V50 M35 6 V50 M41 6 V50 M53 6 V50" stroke="#2e9e5b" strokeWidth="2" /><path d="M60 40 l12 -12 l3 3 l-12 12 z" fill="#9aa3ad" stroke="var(--pp-line)" strokeWidth="1.5" /></>;
// Verkofferung: Wand, Rohr, Koffer davor (Draufsicht)
PICS['zuschnitt:koffer'] = <><rect x="6" y="6" width="68" height="10" fill="#c9c4bb" stroke="var(--pp-line)" strokeWidth="1.5" /><circle cx="40" cy="28" r="7" fill="none" stroke="#2f80ed" strokeWidth="4" /><path d="M24 16 V44 H56 V16" fill="none" stroke="#e08a2e" strokeWidth="5" strokeLinejoin="round" /></>;
// Metall: L-Profil mit Biegung; Ablängen: Rohr mit Schnittlinie; Gewinde: Schraube
PICS.metall = <><path d="M10 46 H56 V40 H16 V12 H10 Z" fill="#b8c0c8" stroke="var(--pp-line)" strokeWidth="2" strokeLinejoin="round" /><path d="M56 46 L70 32" stroke="var(--pp-line)" strokeWidth="2" strokeDasharray="3 3" /><path d="M16 40 Q24 32 34 40" fill="none" stroke="#c0392b" strokeWidth="2" /></>;
PICS['metall:profil'] = PICS.metall;
PICS['metall:zuschnitt'] = <><rect x="6" y="22" width="68" height="14" rx="7" fill="#b8c0c8" stroke="var(--pp-line)" strokeWidth="2" /><path d="M46 14 V44" stroke="#c0392b" strokeWidth="2.5" strokeDasharray="4 3" /></>;
PICS['metall:gewinde'] = <><rect x="10" y="22" width="14" height="16" rx="2" fill="#b8c0c8" stroke="var(--pp-line)" strokeWidth="2" /><rect x="24" y="25" width="46" height="10" fill="#cfd5db" stroke="var(--pp-line)" strokeWidth="2" />{[30, 36, 42, 48, 54, 60, 66].map((x) => <path key={x} d={`M${x} 25 L${x - 3} 35`} stroke="var(--pp-line)" strokeWidth="1.2" />)}</>;
// Sanitär: Wasserhahn mit Tropfen
PICS.sanitaer = <><path d="M14 20 H44 Q54 20 54 30 V36" fill="none" stroke="#9aa3ad" strokeWidth="8" strokeLinecap="round" /><rect x="22" y="8" width="14" height="10" rx="2" fill="#b8c0c8" stroke="var(--pp-line)" strokeWidth="2" /><path d="M54 42 q4 7 0 10 q-4 -3 0 -10 z" fill="#2f80ed" /></>;
PICS['verkleiden:aussen'] = <><path d="M6 30 L40 8 L74 30" fill="var(--pp-paper)" stroke="var(--pp-line)" strokeWidth="2" strokeLinejoin="round" /><rect x="12" y="28" width="56" height="26" fill="#c9a36a" stroke="var(--pp-line)" strokeWidth="2" />{[20, 28, 36, 44, 52, 60].map((x) => <line key={x} x1={x} y1="28" x2={x} y2="54" stroke="#8a6a3c" strokeWidth="1.5" />)}<rect x="34" y="38" width="12" height="16" fill="var(--pp-paper)" stroke="var(--pp-line)" strokeWidth="2" /></>;

/** Bild zu Projektart bzw. Unterart (Unterart vor Art). */
export function ProjectPic({ kind, sub, size = 64 }: { kind?: string; sub?: string; size?: number }) {
  const pic = (sub && PICS[`${kind}:${sub}`]) || (kind && PICS[kind]);
  if (!pic) return null;
  return <svg className="pp" viewBox="0 0 80 56" width={size} height={(size * 56) / 80} aria-hidden>{pic}</svg>;
}
