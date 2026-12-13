/**
 * Bewegte Schemaskizzen zu den Rechnern. Die Zahlen in der Skizze sind die aktuellen Eingabewerte des Rechners
 * (keine eigenen Berechnungen), die Zeichnung selbst ist nicht maßstäblich. Bewegung ist reine Illustration und
 * wird abgeschaltet, wenn das Gerät „Bewegung reduzieren“ meldet (globale Regel in styles.css).
 */
import type { ReactNode } from 'react';
import type { CalcDef, InputDef } from '../core/calcdef';

interface Ctx {
  v: Record<string, number>;
  /** Wert mit Einheit für die Beschriftung, z. B. „Ø 12 mm“ */
  t: (key: string, prefix?: string) => string;
}
type Art = (c: Ctx) => ReactNode;

const num = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100).replace('.', ',') : '–');
const unitOf = (i: InputDef) => (i.kind === 'length' ? 'mm' : i.kind === 'angle' ? '°' : i.kind === 'percent' ? '%' : i.kind === 'mass' ? 'kg' : i.kind === 'count' ? '' : i.unit ?? '');

/** Beschriftung: Wert */
const V = ({ x, y, children, a = 'middle', r }: { x: number; y: number; children: ReactNode; a?: 'start' | 'middle' | 'end'; r?: number }) => (
  <text x={x} y={y} textAnchor={a} dominantBaseline="central" className="ca-v" transform={r ? `rotate(${r} ${x} ${y})` : undefined}>{children}</text>
);
/** Maßlinie mit Endstrichen */
const Dim = ({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) => {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (-(y2 - y1) / len) * 4, ny = ((x2 - x1) / len) * 4;
  return <g className="ca-dim"><line x1={x1} y1={y1} x2={x2} y2={y2} /><line x1={x1 - nx} y1={y1 - ny} x2={x1 + nx} y2={y1 + ny} /><line x1={x2 - nx} y1={y2 - ny} x2={x2 + nx} y2={y2 + ny} /></g>;
};
const Spin = ({ cx, cy, children, slow, rev }: { cx: number; cy: number; children: ReactNode; slow?: boolean; rev?: boolean }) => (
  <g className={`ca-spin ${slow ? 'slow' : ''} ${rev ? 'rev' : ''}`} style={{ transformOrigin: `${cx}px ${cy}px` }}>{children}</g>
);
/** Sägeblatt / Zahnrad: Kreis mit n Zähnen */
const teeth = (cx: number, cy: number, r: number, n: number, h: number) => Array.from({ length: n }, (_, i) => {
  const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 0.5) / n) * 2 * Math.PI, a2 = ((i + 1) / n) * 2 * Math.PI;
  return `${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} ${cx + (r + h) * Math.cos(a1)},${cy + (r + h) * Math.sin(a1)} ${cx + r * Math.cos(a2)},${cy + r * Math.sin(a2)}`;
}).join(' ');
const Gear = ({ cx, cy, r, n, rev }: { cx: number; cy: number; r: number; n: number; rev?: boolean }) => (
  <Spin cx={cx} cy={cy} slow rev={rev}><polygon points={teeth(cx, cy, r, n, 5)} className="ca-m" /><circle cx={cx} cy={cy} r={r * 0.25} className="ca-hole" /><line x1={cx} y1={cy} x2={cx + r * 0.8} y2={cy} className="ca-l" /></Spin>
);
/** Stab mit Länge und Stückzahl rechts neben dem Querschnitt */
const Bar = ({ c }: { c: Ctx }) => (
  <>
    <polygon points="128,62 222,48 222,64 128,78" className="ca-m" /><polygon points="128,62 222,48 226,52 132,66" className="ca-m2" />
    <Dim x1={128} y1={92} x2={222} y2={78} /><V x={176} y={100}>{c.t('l')}</V>
    {c.v.n > 1 && <V x={176} y={36}>{num(c.v.n)} ×</V>}
  </>
);
const Flame = ({ x, y }: { x: number; y: number }) => <g className="ca-spark"><circle cx={x} cy={y} r={5} className="ca-hot" /><path d={`M${x - 9} ${y - 3} l-6 -5 M${x + 9} ${y - 3} l6 -5 M${x} ${y - 9} v-8 M${x - 7} ${y + 6} l-5 5 M${x + 7} ${y + 6} l5 5`} className="ca-hotl" /></g>;
/** Schweißbrenner, Spitze bei (x, y) */
const Torch = ({ x, y }: { x: number; y: number }) => <><path d={`M${x + 4} ${y - 5} l34 -40 l8 7 l-34 40 z`} className="ca-tool" /><Flame x={x} y={y} /></>;
const Cyl = ({ c, air }: { c: Ctx; air?: boolean }) => (
  <>
    <rect x={30} y={45} width={130} height={56} rx={4} className="ca-m2" />
    <g className="ca-stroke"><rect x={70} y={48} width={14} height={50} className="ca-m" /><rect x={84} y={66} width={120} height={14} className="ca-m" /></g>
    <rect x={32} y={48} width={36} height={50} className={air ? 'ca-air' : 'ca-fluid'} />
    <Dim x1={18} y1={48} x2={18} y2={98} /><V x={10} y={73} r={-90}>{c.t('dk', 'Ø ')}</V>
    <V x={196} y={56}>{c.t('ds', 'Ø ')}</V>
    <V x={96} y={30}>{c.v.p !== undefined ? c.t('p', 'p ') : c.t('q', 'Q ')}</V>
    {c.v.h !== undefined && <><Dim x1={84} y1={116} x2={160} y2={116} /><V x={122} y={127}>{c.t('h', 'Hub ')}</V></>}
  </>
);

const ART: Record<string, Art> = {
  /* ---------- Profile & Blech ---------- */
  flachstahl: (c) => <><rect x={22} y={56} width={84} height={26} className="ca-m" /><Dim x1={22} y1={96} x2={106} y2={96} /><V x={64} y={107}>{c.t('b')}</V><Dim x1={12} y1={56} x2={12} y2={82} /><V x={64} y={44}>{c.t('s', 's ')}</V><Bar c={c} /></>,
  rundstahl: (c) => <><circle cx={64} cy={70} r={34} className="ca-m" /><Dim x1={30} y1={70} x2={98} y2={70} /><V x={64} y={60}>{c.t('d', 'Ø ')}</V><Bar c={c} /></>,
  vierkantstahl: (c) => <><rect x={32} y={38} width={64} height={64} className="ca-m" /><Dim x1={32} y1={114} x2={96} y2={114} /><V x={64} y={125}>{c.t('a')}</V><Bar c={c} /></>,
  rundrohr: (c) => <><circle cx={64} cy={70} r={36} className="ca-m" /><circle cx={64} cy={70} r={25} className="ca-hole" /><Dim x1={28} y1={118} x2={100} y2={118} /><V x={64} y={129}>{c.t('da', 'Ø ')}</V><V x={64} y={70}>{c.t('t', 't ')}</V><Bar c={c} /></>,
  rechteckrohr: (c) => <><rect x={24} y={42} width={84} height={56} rx={5} className="ca-m" /><rect x={34} y={52} width={64} height={36} rx={2} className="ca-hole" /><Dim x1={24} y1={110} x2={108} y2={110} /><V x={66} y={121}>{c.t('b')}</V><Dim x1={14} y1={42} x2={14} y2={98} /><V x={6} y={70} r={-90}>{c.t('h')}</V><V x={66} y={70}>{c.t('t', 't ')}</V><Bar c={c} /></>,
  winkelprofil: (c) => <><polygon points="30,34 44,34 44,92 102,92 102,106 30,106" className="ca-m" /><Dim x1={30} y1={118} x2={102} y2={118} /><V x={66} y={129}>{c.t('a')}</V><Dim x1={18} y1={34} x2={18} y2={106} /><V x={76} y={80}>{c.t('t', 't ')}</V><Bar c={c} /></>,
  blech: (c) => <><polygon points="24,96 150,96 214,50 88,50" className="ca-m" /><polygon points="24,96 150,96 150,104 24,104" className="ca-m2" /><polygon points="150,96 214,50 214,58 150,104" className="ca-m2" /><Dim x1={24} y1={116} x2={150} y2={116} /><V x={87} y={127}>{c.t('l')}</V><V x={198} y={86}>{c.t('b')}</V><V x={64} y={40}>{c.t('s', 's ')}</V>{c.v.n > 1 && <V x={196} y={34}>{num(c.v.n)} ×</V>}</>,
  'metall-ausdehnung': (c) => <><rect x={24} y={58} width={150} height={24} className="ca-m" /><rect x={174} y={58} width={22} height={24} className="ca-hot ca-pulse" /><Dim x1={24} y1={96} x2={174} y2={96} /><V x={100} y={107}>{c.t('l')}</V><V x={100} y={40}>{c.t('dt', 'Δt ')}</V><V x={200} y={46}>Δl</V><Flame x={206} y={118} /></>,
  teilkreis: (c) => {
    const n = Math.max(1, Math.min(36, Math.round(c.v.n) || 1)), s = ((c.v.start || 0) * Math.PI) / 180;
    return <><circle cx={120} cy={74} r={56} className="ca-m" /><circle cx={120} cy={74} r={40} className="ca-d" />{Array.from({ length: n }, (_, i) => <circle key={i} cx={120 + 40 * Math.cos(s + (i / n) * 2 * Math.PI)} cy={74 - 40 * Math.sin(s + (i / n) * 2 * Math.PI)} r={5} className="ca-hole" />)}<V x={120} y={74}>{c.t('d', 'Ø ')}</V><V x={206} y={22}>{n} Löcher</V></>;
  },
  abwicklung: (c) => <><path d="M30 104 h92 a22 22 0 0 0 22 -22 v-58" className="ca-sheet" /><Dim x1={30} y1={120} x2={122} y2={120} /><V x={76} y={131}>{c.t('a', 'a ')}</V><Dim x1={160} y1={24} x2={160} y2={82} /><V x={190} y={52}>{c.t('b', 'b ')}</V><V x={104} y={72}>{c.t('r', 'r ')}</V><V x={60} y={88}>{c.t('s', 's ')}</V><V x={196} y={112}>{c.t('w', 'α ')}</V></>,

  /* ---------- Zerspanung ---------- */
  drehen: (c) => <><rect x={20} y={48} width={20} height={56} className="ca-tool" /><g className="ca-roll"><rect x={40} y={52} width={130} height={48} className="ca-m" /><line x1={40} y1={64} x2={170} y2={64} className="ca-l" /><line x1={40} y1={88} x2={170} y2={88} className="ca-l" /></g><polygon points="150,118 170,100 176,118" className="ca-tool ca-feedx" /><Dim x1={186} y1={52} x2={186} y2={100} /><V x={212} y={76}>{c.t('d', 'Ø ')}</V><Dim x1={40} y1={36} x2={170} y2={36} /><V x={105} y={25}>{c.t('l', 'L ')}</V><V x={70} y={126}>{c.t('ap', 'ap ')}</V><V x={150} y={136}>{c.t('fr', 'f ')}</V></>,
  'fraesen-metall': (c) => <><rect x={20} y={86} width={200} height={40} className="ca-m" /><rect x={20} y={86} width={110} height={10} className="ca-hole" /><g className="ca-feedx"><Spin cx={130} cy={70}><polygon points={teeth(130, 70, 26, Math.max(2, Math.min(12, Math.round(c.v.z) || 4)), 6)} className="ca-tool" /><circle cx={130} cy={70} r={6} className="ca-hole" /></Spin></g><V x={130} y={28}>{c.t('d', 'Ø ')}</V><V x={200} y={76}>{c.t('ap', 'ap ')}</V><V x={48} y={76}>{c.t('ae', 'ae ')}</V><V x={196} y={138}>{c.t('fz', 'fz ')}</V></>,
  gewindeschneiden: (c) => <><rect x={40} y={78} width={160} height={54} className="ca-m" /><rect x={104} y={78} width={32} height={44} className="ca-hole" /><g className="ca-feedy"><rect x={112} y={10} width={16} height={30} className="ca-tool" /><path d="M106 40 h28 v62 l-14 10 l-14 -10 z" className="ca-tool" />{[48, 58, 68, 78, 88].map((y) => <line key={y} x1={106} y1={y} x2={134} y2={y + 5} className="ca-l" />)}</g><V x={176} y={30}>{c.t('d', 'M')}</V><V x={176} y={48}>{c.t('p', 'P ')}</V><Dim x1={212} y1={78} x2={212} y2={122} /><V x={226} y={100} r={-90}>{c.t('t')}</V></>,
  rautiefe: (c) => <><path d="M20 80 q20 26 40 0 q20 26 40 0 q20 26 40 0 q20 26 40 0 q20 26 40 0 v50 h-200 z" className="ca-m" /><Dim x1={60} y1={66} x2={100} y2={66} /><V x={80} y={54}>{c.t('fr', 'f ')}</V><circle cx={160} cy={62} r={22} className="ca-d" /><V x={160} y={32}>{c.t('re', 'rε ')}</V><Dim x1={228} y1={80} x2={228} y2={93} /><V x={206} y={72}>Rt</V></>,
  'senken-reiben': (c) => <><rect x={40} y={84} width={160} height={46} className="ca-m" /><polygon points="92,84 148,84 128,104 128,130 112,130 112,104" className="ca-hole" /><g className="ca-feedy"><polygon points="92,56 148,56 126,82 114,82" className="ca-tool" /><g className="ca-pulse"><line x1={100} y1={58} x2={118} y2={80} className="ca-l" /><line x1={140} y1={58} x2={122} y2={80} className="ca-l" /><line x1={120} y1={58} x2={120} y2={80} className="ca-l" /></g><rect x={112} y={14} width={16} height={42} className="ca-tool" /></g><Dim x1={92} y1={44} x2={148} y2={44} /><V x={190} y={44}>{c.t('d', 'Ø ')}</V><V x={48} y={44}>{c.t('vc', 'vc ')}</V></>,

  /* ---------- Schweißen ---------- */
  kehlnaht: (c) => <><rect x={20} y={104} width={200} height={18} className="ca-m" /><rect x={96} y={26} width={18} height={78} className="ca-m" /><polygon points="114,104 114,74 144,104" className="ca-weld" /><Dim x1={118} y1={100} x2={133} y2={85} /><V x={54} y={60}>{c.t('a', 'a-Maß ')}</V><Torch x={140} y={84} /><V x={54} y={136}>{c.t('l', 'L ')}</V></>,
  'v-naht': (c) => <><polygon points="20,70 104,70 114,110 20,110" className="ca-m" /><polygon points="220,70 136,70 126,110 220,110" className="ca-m" /><polygon points="104,70 136,70 126,110 114,110" className="ca-weld" /><Dim x1={12} y1={70} x2={12} y2={110} /><V x={40} y={58}>{c.t('s', 's ')}</V><V x={62} y={30}>{c.t('w', 'β ')}</V><V x={120} y={124}>{c.t('b', 'b ')}</V><V x={190} y={124}>{c.t('l', 'L ')}</V><Torch x={120} y={64} /></>,
  streckenenergie: (c) => <><rect x={16} y={100} width={208} height={22} className="ca-m" /><rect x={16} y={96} width={120} height={8} rx={4} className="ca-weld" /><g className="ca-feedx"><Torch x={136} y={96} /></g><V x={50} y={28}>{c.t('u', 'U ')}</V><V x={50} y={46}>{c.t('i', 'I ')}</V><V x={60} y={136}>{c.t('v', 'v ')}</V></>,
  schweisszeit: (c) => { const n = Math.max(1, Math.min(6, Math.round(c.v.n) || 1)); return <><rect x={16} y={104} width={208} height={20} className="ca-m" />{Array.from({ length: n }, (_, i) => <rect key={i} x={16} y={96 - i * 7} width={150 - i * 14} height={7} rx={3.5} className="ca-weld" />)}<g className="ca-feedx"><Torch x={166 - (n - 1) * 14} y={96 - (n - 1) * 7} /></g><Dim x1={16} y1={136} x2={224} y2={136} /><V x={120} y={146}>{c.t('l', 'L ')}</V><V x={46} y={28}>{n} {n === 1 ? 'Lage' : 'Lagen'}</V><V x={46} y={46}>{c.t('v', 'v ')}</V></>; },

  /* ---------- Mechanik ---------- */
  hebel: (c) => <><polygon points="92,116 108,116 100,96" className="ca-tool" /><g className="ca-rock" style={{ transformOrigin: '100px 94px' }}><rect x={20} y={90} width={200} height={7} className="ca-m" /><path d="M30 60 v26 m-5 -7 l5 7 l5 -7" className="ca-arrow" /><path d="M210 66 v20 m-5 -7 l5 7 l5 -7" className="ca-arrow" /></g><V x={30} y={48}>{c.t('f1', 'F1 ')}</V><V x={210} y={54}>F2</V><Dim x1={30} y1={130} x2={100} y2={130} /><V x={64} y={141}>{c.t('l1')}</V><Dim x1={100} y1={130} x2={210} y2={130} /><V x={156} y={141}>{c.t('l2')}</V></>,
  'moment-leistung': (c) => <><rect x={20} y={62} width={90} height={22} className="ca-m" /><Spin cx={150} cy={73}><circle cx={150} cy={73} r={38} className="ca-m" /><line x1={150} y1={73} x2={186} y2={73} className="ca-l" /><line x1={150} y1={73} x2={132} y2={104} className="ca-l" /><line x1={150} y1={73} x2={132} y2={42} className="ca-l" /></Spin><path d="M196 44 a50 50 0 0 1 8 52 m-9 -4 l9 5 l2 -10" className="ca-arrow" /><V x={60} y={46}>{c.t('m', 'M ')}</V><V x={60} y={104}>{c.t('n', 'n ')}</V></>,
  'zahnrad-uebersetzung': (c) => <><Gear cx={78} cy={76} r={30} n={Math.max(6, Math.min(24, Math.round(c.v.z1 / 2) || 10))} /><Gear cx={160} cy={76} r={44} n={Math.max(6, Math.min(30, Math.round(c.v.z2 / 2) || 16))} rev /><V x={78} y={20}>{c.t('z1', 'z1 ')}</V><V x={170} y={14}>{c.t('z2', 'z2 ')}</V><V x={40} y={136}>{c.t('n1', 'n1 ')}</V></>,
  'zahnrad-modul': (c) => <><Gear cx={78} cy={78} r={30} n={12} /><Gear cx={160} cy={78} r={44} n={18} rev /><V x={78} y={22}>{c.t('z1', 'z1 ')}</V><V x={170} y={16}>{c.t('z2', 'z2 ')}</V><V x={40} y={138}>{c.t('m', 'm ')}</V></>,
  riemen: (c) => <><path d="M60 46 L180 34 M60 106 L180 118" className="ca-belt" /><Spin cx={60} cy={76} slow><circle cx={60} cy={76} r={30} className="ca-m" /><line x1={60} y1={76} x2={88} y2={76} className="ca-l" /></Spin><Spin cx={180} cy={76} slow><circle cx={180} cy={76} r={42} className="ca-m" /><line x1={180} y1={76} x2={220} y2={76} className="ca-l" /></Spin><V x={60} y={76}>{c.t('d1', 'Ø ')}</V><V x={180} y={64}>{c.t('d2', 'Ø ')}</V><Dim x1={60} y1={136} x2={180} y2={136} /><V x={120} y={146}>{c.t('a', 'a ')}</V></>,
  feder: (c) => <><rect x={20} y={16} width={200} height={8} className="ca-tool" /><g className="ca-squash" style={{ transformOrigin: '120px 24px' }}><path d="M120 24 l-22 9 l44 12 l-44 12 l44 12 l-44 12 l44 12 l-22 9" className="ca-sheet" /><rect x={92} y={106} width={56} height={22} className="ca-m" /></g><V x={196} y={56}>{c.t('c1', 'c ')}</V><V x={196} y={86}>{c.t('s', 's ')}</V></>,
  'schiefe-ebene': (c) => { const a = Math.max(5, Math.min(40, c.v.w || 20)), r = (a * Math.PI) / 180, h = 190 * Math.tan(r); return <><polygon points={`24,128 214,128 214,${128 - h}`} className="ca-m2" /><g transform={`rotate(${-a} 24 128)`}><g className="ca-slide"><rect x={110} y={98} width={44} height={30} className="ca-m" /></g></g><V x={70} y={118}>{c.t('w', 'α ')}</V><V x={50} y={30}>{c.t('m', 'm ')}</V><V x={50} y={48}>{c.t('mu', 'μ ')}</V></>; },
  gewichtskraft: (c) => <><rect x={84} y={30} width={72} height={52} rx={4} className="ca-m" /><V x={120} y={56}>{c.t('m')}</V><g className="ca-pulse"><path d="M120 86 v40 m-8 -10 l8 10 l8 -10" className="ca-arrow" /></g><V x={160} y={112}>F</V></>,

  /* ---------- Hydraulik, Druckluft ---------- */
  zylinderkraft: (c) => <Cyl c={c} />,
  hubgeschwindigkeit: (c) => <Cyl c={c} />,
  'zylinder-luftverbrauch': (c) => <Cyl c={c} air />,
  pumpenleistung: (c) => <><path d="M16 76 h56 M168 76 h56" className="ca-flow" /><rect x={72} y={40} width={96} height={72} rx={18} className="ca-m2" /><path d="M126.0 76.0 L119.5 83.7 L118.7 93.7 L108.7 94.5 L101.0 101.0 L93.3 94.5 L83.3 93.7 L82.5 83.7 L76.0 76.0 L82.5 68.3 L83.3 58.3 L93.3 57.5 L101.0 51.0 L108.7 57.5 L118.7 58.3 L119.5 68.3 Z M164.1 85.6 L155.1 90.1 L150.6 99.1 L141.0 96.0 L131.4 99.1 L126.9 90.1 L117.9 85.6 L121.0 76.0 L117.9 66.4 L126.9 61.9 L131.4 52.9 L141.0 56.0 L150.6 52.9 L155.1 61.9 L164.1 66.4 L161.0 76.0 Z" className="ca-sheet" /><circle cx={101} cy={76} r={4} className="ca-sheet" /><circle cx={141} cy={76} r={4} className="ca-sheet" /><V x={36} y={56}>{c.t('q', 'Q ')}</V><V x={204} y={56}>{c.t('p', 'p ')}</V></>,
  'pumpen-volumenstrom': (c) => <><path d="M16 76 h56 M168 76 h56" className="ca-flow" /><rect x={72} y={40} width={96} height={72} rx={18} className="ca-m2" /><path d="M126.0 76.0 L119.5 83.7 L118.7 93.7 L108.7 94.5 L101.0 101.0 L93.3 94.5 L83.3 93.7 L82.5 83.7 L76.0 76.0 L82.5 68.3 L83.3 58.3 L93.3 57.5 L101.0 51.0 L108.7 57.5 L118.7 58.3 L119.5 68.3 Z M164.1 85.6 L155.1 90.1 L150.6 99.1 L141.0 96.0 L131.4 99.1 L126.9 90.1 L117.9 85.6 L121.0 76.0 L117.9 66.4 L126.9 61.9 L131.4 52.9 L141.0 56.0 L150.6 52.9 L155.1 61.9 L164.1 66.4 L161.0 76.0 Z" className="ca-sheet" /><circle cx={101} cy={76} r={4} className="ca-sheet" /><circle cx={141} cy={76} r={4} className="ca-sheet" /><V x={120} y={18}>{c.t('vg', 'Vg ')}</V><V x={120} y={136}>{c.t('n', 'n ')}</V></>,
  kesselfuellzeit: (c) => <><rect x={50} y={46} width={140} height={64} rx={32} className="ca-m2" /><rect x={54} y={50} width={132} height={56} rx={28} className="ca-air ca-pulse" /><path d="M16 78 h34" className="ca-flow" /><V x={120} y={78}>{c.t('v', 'V ')}</V><V x={120} y={28}>{c.t('p1')} → {c.t('p2')}</V><V x={34} y={62}>{c.t('q', 'Q ')}</V></>,
  'kessel-nutzluft': (c) => <><rect x={50} y={46} width={140} height={64} rx={32} className="ca-m2" /><rect x={54} y={50} width={132} height={56} rx={28} className="ca-air ca-pulse" /><path d="M190 78 h36" className="ca-flow" /><V x={120} y={78}>{c.t('v', 'V ')}</V><V x={120} y={28}>{c.t('pmax')} → {c.t('pmin')}</V><V x={206} y={62}>{c.t('q', 'Q ')}</V></>,
  'druckluft-geschwindigkeit': (c) => <><rect x={16} y={56} width={208} height={40} className="ca-m2" /><rect x={16} y={62} width={208} height={28} className="ca-air" /><path d="M24 76 h192" className="ca-flow" /><Dim x1={232} y1={62} x2={232} y2={90} /><V x={196} y={46}>{c.t('di', 'Ø ')}</V><V x={60} y={40}>{c.t('q', 'Q ')}</V><V x={60} y={116}>{c.t('p', 'p ')}</V></>,

  /* ---------- Fräsen (Holz) ---------- */
  'fraes-drehzahl': (c) => <><rect x={20} y={98} width={200} height={34} className="ca-w" /><rect x={96} y={98} width={48} height={16} className="ca-hole" /><rect x={112} y={10} width={16} height={36} className="ca-tool" /><rect x={98} y={46} width={44} height={66} rx={4} className="ca-tool" /><g className="ca-twist">{[46, 60, 74, 88].map((y) => <line key={y} x1={98} y1={y + 12} x2={142} y2={y} className="ca-l" />)}</g><Dim x1={98} y1={38} x2={142} y2={38} /><V x={184} y={38}>{c.t('d', 'Ø ')}</V><V x={46} y={52}>{c.t('vc', 'vc ')}</V><V x={46} y={72}>{c.t('nmax', 'max ')}</V></>,
  'fraes-vorschub': (c) => <FeedMill c={c} a={c.t('fz', 'fz ')} b={c.t('n', 'n ')} />,
  'fraes-zahnvorschub': (c) => <FeedMill c={c} a={c.t('vf', 'vf ')} b={c.t('n', 'n ')} />,
  'fraes-zeit': (c) => <><rect x={16} y={84} width={208} height={46} className="ca-w" /><rect x={16} y={84} width={130} height={18} className="ca-hole" /><g className="ca-feedx"><rect x={138} y={14} width={16} height={26} className="ca-tool" /><rect x={132} y={40} width={28} height={62} rx={3} className="ca-tool" /><g className="ca-twist">{[40, 54, 68, 82].map((y) => <line key={y} x1={132} y1={y + 10} x2={160} y2={y} className="ca-l" />)}</g></g><Dim x1={16} y1={140} x2={224} y2={140} /><V x={120} y={148}>{c.t('l', 'L ')}</V><V x={46} y={70}>{c.t('ap', 'ap ')}</V><V x={200} y={70}>{c.t('t', 't ')}</V></>,

  /* ---------- Sägen ---------- */
  'saege-vc': (c) => <SawArt c={c} z={c.v.z} top={c.t('d', 'Ø ')} left={c.t('n', 'n ')} />,
  'saege-eingriff': (c) => <SawArt c={c} z={c.v.z} top={c.t('d', 'Ø ')} left={c.t('s', 's ')} right={c.t('u', 'ü ')} />,
  'saege-zahnvorschub': (c) => <SawArt c={c} z={c.v.z} top={c.t('z', 'z ')} left={c.t('vf', 'vf ')} right={c.t('n', 'n ')} />,
  bandsaege: (c) => <><path d="M92 36 v80 M148 36 v80" className="ca-belt" /><Spin cx={120} cy={36} slow><circle cx={120} cy={36} r={28} className="ca-m" /><line x1={120} y1={36} x2={146} y2={36} className="ca-l" /></Spin><Spin cx={120} cy={116} slow><circle cx={120} cy={116} r={28} className="ca-m" /><line x1={120} y1={116} x2={146} y2={116} className="ca-l" /></Spin><rect x={150} y={66} width={66} height={22} className="ca-w" /><V x={46} y={36}>{c.t('d', 'Ø ')}</V><V x={46} y={116}>{c.t('n', 'n ')}</V><V x={196} y={54}>{c.t('s', 's ')}</V><V x={196} y={102}>{c.t('tpi')}</V></>,
  fugenverlust: (c) => { const n = Math.max(1, Math.min(6, Math.round(c.v.n) || 3)), w = 196 / n; return <><rect x={22} y={60} width={196} height={30} className="ca-w" />{Array.from({ length: n }, (_, i) => <rect key={i} x={22 + (i + 1) * w - 2} y={56} width={4} height={38} className="ca-cut ca-pulse" />)}<Dim x1={22} y1={104} x2={22 + w - 2} y2={104} /><V x={22 + w / 2} y={116}>{c.t('l')}</V><V x={120} y={40}>{num(c.v.n)} Teile · {c.t('k', 'Fuge ')}</V></>; },
  rahmenlaenge: (c) => <><polygon points="30,30 210,30 186,54 54,54" className="ca-w" /><polygon points="30,30 54,54 54,100 30,124" className="ca-w2" /><polygon points="210,30 186,54 186,100 210,124" className="ca-w2" /><polygon points="30,124 54,100 186,100 210,124" className="ca-w" /><Dim x1={54} y1={78} x2={186} y2={78} /><V x={120} y={68}>{c.t('l')}</V><V x={120} y={112}>{c.t('b', 'b ')}</V><V x={120} y={140}>{c.t('w')}</V></>,
};

function FeedMill({ c, a, b }: { c: Ctx; a: string; b: string }) {
  const z = Math.max(1, Math.min(8, Math.round(c.v.z) || 2));
  return <><rect x={16} y={70} width={208} height={60} className="ca-w" /><path d="M16 100 h104" className="ca-cut" /><g className="ca-feedx"><Spin cx={130} cy={100}><polygon points={teeth(130, 100, 20, z, 7)} className="ca-tool" /><circle cx={130} cy={100} r={5} className="ca-hole" /></Spin></g><V x={60} y={30}>{a}</V><V x={60} y={50}>{b}</V><V x={186} y={40}>{z} {z === 1 ? 'Schneide' : 'Schneiden'}</V></>;
}
function SawArt({ c, z, top, left, right }: { c: Ctx; z: number; top: string; left: string; right?: string }) {
  void c;
  const n = Math.max(8, Math.min(40, Math.round(z / 2) || 24));
  return <><rect x={16} y={84} width={208} height={26} className="ca-w" /><Spin cx={120} cy={110}><polygon points={teeth(120, 110, 54, n, 6)} className="ca-tool" /><circle cx={120} cy={110} r={9} className="ca-hole" /><line x1={120} y1={110} x2={170} y2={110} className="ca-l" /></Spin><rect x={16} y={110} width={208} height={30} className="ca-table" /><V x={120} y={22}>{top}</V><V x={40} y={66}>{left}</V>{right && <V x={200} y={66}>{right}</V>}</>;
}

/* ---------- Illustration je Themengebiet (ohne Werte) ---------- */
const Pipe: Art = () => <><rect x={16} y={54} width={208} height={42} rx={4} className="ca-m2" /><rect x={16} y={60} width={208} height={30} className="ca-fluid" /><path d="M24 75 h192" className="ca-flow" /><path d="M120 54 v-24 h-18 h36" className="ca-sheet" /></>;
const Circuit: Art = () => <><path d="M40 110 V40 H200 V110 Z" className="ca-wire" /><path d="M40 110 V40 H200 V110 Z" className="ca-flow" /><rect x={24} y={62} width={32} height={26} className="ca-m2" /><path d="M32 70 h16 M36 80 h8" className="ca-l" /><circle cx={200} cy={75} r={16} className="ca-hot ca-pulse" /><path d="M190 65 l20 20 M210 65 l-20 20" className="ca-l" /><rect x={100} y={32} width={40} height={16} className="ca-m" /></>;
const GROUP: Record<string, Art> = {
  Rohrhydraulik: Pipe, 'Sanitär & Heizung': Pipe,
  Heizung: () => <><g className="ca-m">{[40, 66, 92, 118, 144, 170].map((x) => <rect key={x} x={x} y={50} width={20} height={70} rx={8} />)}</g><path d="M22 60 h18 M190 110 h28" className="ca-flow" /><g className="ca-rise"><path d="M60 40 q6 -8 0 -16 M110 40 q6 -8 0 -16 M160 40 q6 -8 0 -16" className="ca-hotl" /></g></>,
  'Lüftung & Klima': () => <><rect x={16} y={40} width={208} height={72} rx={6} className="ca-m2" /><Spin cx={76} cy={76}><path d="M76 76 q-6 -30 16 -26 q-2 18 -16 26 M76 76 q30 -6 26 16 q-18 -2 -26 -16 M76 76 q6 30 -16 26 q2 -18 16 -26 M76 76 q-30 6 -26 -16 q18 2 26 16" className="ca-tool" /></Spin><path d="M120 60 h92 M120 76 h92 M120 92 h92" className="ca-flow" /></>,
  Schaltungen: Circuit, Bauteile: Circuit, Grundlagen: Circuit, Leistung: Circuit, Leitung: Circuit, Schutz: Circuit, 'Energie & Betriebskosten': Circuit,
  Drehmoment: () => <><polygon points="120,48 144,62 144,90 120,104 96,90 96,62" className="ca-m" /><circle cx={120} cy={76} r={12} className="ca-hole" /><g className="ca-rock" style={{ transformOrigin: '120px 76px' }}><path d="M120 76 L214 40" className="ca-wrench" /></g><path d="M176 96 a62 62 0 0 0 20 -44 m-8 6 l8 -7 l6 9" className="ca-arrow" /></>,
  Ausbau: () => <><rect x={20} y={30} width={200} height={96} className="ca-m2" />{[60, 100, 140, 180].map((x) => <line key={x} x1={x} y1={30} x2={x} y2={126} className="ca-l" />)}<rect x={20} y={30} width={80} height={96} className="ca-w ca-pulse" /></>,
  Rohbau: () => <>{[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((k) => <rect key={`${r}-${k}`} x={24 + k * 40 - (r % 2) * 20} y={104 - r * 22} width={38} height={20} className={`ca-brick ${r === 3 && k > 2 ? 'ca-pulse' : ''}`} />))}</>,
  Trockenbau: () => <><rect x={20} y={24} width={200} height={8} className="ca-tool" /><rect x={20} y={120} width={200} height={8} className="ca-tool" />{[30, 80, 130, 180].map((x) => <rect key={x} x={x} y={32} width={8} height={88} className="ca-m" />)}<rect x={20} y={32} width={110} height={88} className="ca-sheetfill ca-pulse" /></>,
  Maler: () => <><rect x={20} y={24} width={200} height={104} className="ca-m2" /><rect x={20} y={24} width={110} height={104} className="ca-paint" /><g className="ca-feedy"><rect x={104} y={50} width={52} height={18} rx={9} className="ca-tool" /><path d="M156 59 h14 v34 h-40 v26" className="ca-sheet" /></g></>,
  'Fliesen & Boden': () => <>{[0, 1, 2].map((r) => [0, 1, 2, 3].map((k) => <rect key={`${r}-${k}`} x={26 + k * 48} y={26 + r * 34} width={44} height={30} className={`ca-tile ${r === 2 && k === 3 ? 'ca-pulse' : ''}`} />))}</>,
  'Dach & Fassade': () => <><polygon points="120,22 216,82 24,82" className="ca-brick" /><rect x={44} y={82} width={152} height={48} className="ca-m2" /><rect x={104} y={96} width={32} height={34} className="ca-w" /><path d="M24 82 L120 22 L216 82" className="ca-flow" /></>,
  'Garten & Außenanlagen': () => <>{[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((k) => <rect key={`${r}-${k}`} x={22 + k * 40 + (r % 2) * 10} y={74 + r * 20} width={36} height={16} rx={3} className="ca-tile" />))}<circle cx={60} cy={40} r={22} className="ca-leaf ca-pulse" /><rect x={57} y={58} width={6} height={16} className="ca-w2" /></>,
  Material: () => <><polygon points="60,96 180,96 196,116 44,116" className="ca-m2" /><rect x={84} y={50} width={72} height={46} className="ca-w ca-pulse" /><polygon points="84,50 100,36 172,36 156,50" className="ca-w2" /><polygon points="156,50 172,36 172,82 156,96" className="ca-w2" /><g className="ca-rock" style={{ transformOrigin: '120px 128px' }}><path d="M120 128 v-10" className="ca-arrow" /></g><circle cx={120} cy={128} r={10} className="ca-hole" /></>,
  'Türen & Fenster': () => <><rect x={60} y={20} width={110} height={112} className="ca-m2" /><g className="ca-door" style={{ transformOrigin: '70px 76px' }}><rect x={70} y={28} width={90} height={104} className="ca-w" /><circle cx={148} cy={82} r={4} className="ca-tool" /></g></>,
};

export const hasCalcArt = (def: CalcDef) => def.id in ART || def.group in GROUP;

export function CalcArt({ def, values }: { def: CalcDef; values: Record<string, number> }) {
  const art = ART[def.id] ?? GROUP[def.group];
  if (!art) return null;
  const t = (key: string, prefix = '') => {
    const i = def.inputs.find((x) => x.key === key);
    if (!i) return '';
    const u = unitOf(i);
    return `${prefix}${num(values[key])}${u ? ` ${u}` : ''}`;
  };
  return <svg className="diagram calc-art" data-art={def.id in ART ? def.id : def.group} viewBox="0 0 240 150" role="img" aria-label={`Skizze: ${def.title}`}>{art({ v: values, t })}</svg>;
}

/** Bohren: drehender Bohrer über dem Werkstück mit Durchmesser, Tiefe, Drehzahl und Vorschub. */
export function DrillArt({ d, depth, n, vf }: { d?: string; depth?: string; n?: string; vf?: string }) {
  return (
    <svg className="diagram calc-art" data-art="bohren" viewBox="0 0 240 150" role="img" aria-label="Skizze: Bohrer und Bohrloch">
      <rect x={30} y={86} width={180} height={52} className="ca-m" />
      <path d="M104 86 h32 v34 l-16 10 l-16 -10 z" className="ca-hole" />
      <g className="ca-feedy">
        <rect x={110} y={6} width={20} height={22} className="ca-tool" />
        <path d="M104 28 h32 v64 l-16 12 l-16 -12 z" className="ca-tool" />
        <g className="ca-twist">{[30, 44, 58, 72, 86].map((y) => <line key={y} x1={104} y1={y + 10} x2={136} y2={y} className="ca-l" />)}</g>
      </g>
      <Dim x1={104} y1={146} x2={136} y2={146} />
      {d && <V x={176} y={146}>{d}</V>}
      <Dim x1={222} y1={86} x2={222} y2={130} />
      {depth && <V x={176} y={108}>{depth}</V>}
      {n && <V x={46} y={30}>{n}</V>}
      {vf && <V x={46} y={50}>{vf}</V>}
    </svg>
  );
}
