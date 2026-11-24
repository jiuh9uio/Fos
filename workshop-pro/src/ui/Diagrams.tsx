import { createContext, useContext, type ReactNode } from 'react';
import type { CalcDef } from '../core/calcdef';

/** Liefert zu einem Buchstaben der Skizze den aktuellen Eingabewert des Rechners (oder null). */
const Values = createContext<(letter: string) => string | null>(() => null);

/**
 * Erklärende Schemaskizzen (nicht maßstäblich) zu Rechnern und Holzverbindungen.
 * Reine Illustration: Die Buchstaben entsprechen den Eingabefeldern des jeweiligen Rechners.
 */
function T({ x, y, children, a = 'middle' }: { x: number; y: number; children: ReactNode; a?: 'start' | 'middle' | 'end' }) {
  const value = useContext(Values)(typeof children === 'string' ? children : '');
  return <text x={x} y={y} textAnchor={a} dominantBaseline="central" className={value ? 'dg-t dg-tv' : 'dg-t'}>{children}{value ? ` ${value}` : ''}</text>;
}
const Frame = ({ children, label }: { children: ReactNode; label: string }) => (
  <svg className="diagram" viewBox="-22 -2 244 134" role="img" aria-label={label}>{children}</svg>
);

const CALC: Record<string, ReactNode> = {
  rechteck: <><rect x={35} y={25} width={130} height={80} className="dg-f" /><line x1={35} y1={105} x2={165} y2={25} className="dg-d" /><T x={100} y={116}>a</T><T x={24} y={65}>b</T><T x={108} y={56}>d</T></>,
  pythagoras: <><polygon points="35,105 165,105 35,30" className="dg-f" /><path d="M35 93 h12 v12" className="dg-l" /><T x={100} y={116}>b</T><T x={24} y={68}>a</T><T x={108} y={60}>c</T><T x={140} y={97}>α</T><T x={46} y={50}>β</T></>,
  dreieck: <><polygon points="25,105 175,105 70,25" className="dg-f" /><line x1={70} y1={25} x2={70} y2={105} className="dg-d" /><T x={100} y={116}>c</T><T x={38} y={62}>b</T><T x={132} y={60}>a</T><T x={80} y={72}>h</T></>,
  trapez: <><polygon points="25,105 175,105 140,30 60,30" className="dg-f" /><line x1={60} y1={30} x2={60} y2={105} className="dg-d" /><T x={100} y={116}>a</T><T x={100} y={20}>c</T><T x={70} y={68}>h</T></>,
  kreis: <><circle cx={100} cy={65} r={48} className="dg-f" /><line x1={52} y1={65} x2={148} y2={65} className="dg-d" /><T x={100} y={56}>d</T></>,
  kreissegment: <><path d="M30 95 A80 80 0 0 1 170 95 Z" className="dg-f" /><line x1={100} y1={56} x2={100} y2={95} className="dg-d" /><T x={100} y={106}>s</T><T x={110} y={76}>h</T><T x={150} y={56}>b</T></>,
  quader: <><polygon points="30,50 130,50 130,105 30,105" className="dg-f" /><polygon points="30,50 65,25 165,25 130,50" className="dg-f2" /><polygon points="130,50 165,25 165,80 130,105" className="dg-f2" /><T x={80} y={116}>l</T><T x={156} y={100}>b</T><T x={20} y={78}>h</T></>,
  zylinder: <><path d="M55 35 v60 a45 12 0 0 0 90 0 v-60" className="dg-f" /><ellipse cx={100} cy={35} rx={45} ry={12} className="dg-f2" /><line x1={55} y1={35} x2={145} y2={35} className="dg-d" /><T x={100} y={26}>d</T><T x={157} y={66}>h</T></>,
  kegel: <><path d="M55 100 L100 20 L145 100 a45 12 0 0 1 -90 0" className="dg-f" /><line x1={100} y1={20} x2={100} y2={100} className="dg-d" /><line x1={55} y1={100} x2={145} y2={100} className="dg-d" /><T x={100} y={118}>d</T><T x={108} y={66}>h</T><T x={135} y={56}>s</T></>,
  kugel: <><circle cx={100} cy={65} r={48} className="dg-f" /><ellipse cx={100} cy={65} rx={48} ry={14} className="dg-l" /><T x={100} y={54}>d</T></>,
  neigung: <><polygon points="25,105 175,105 175,60" className="dg-f" /><path d="M163 105 v-12 h12" className="dg-l" /><T x={100} y={116}>l</T><T x={186} y={82}>h</T><T x={62} y={99}>α</T></>,
  gehrung: <><polygon points="30,30 170,30 145,55 55,55" className="dg-f" /><polygon points="30,30 55,55 55,105 30,105" className="dg-f2" /><line x1={30} y1={30} x2={55} y2={55} className="dg-c" /><T x={100} y={20}>Leiste</T><T x={20} y={70}>b</T><T x={72} y={44}>γ</T></>,
  schifter: <><polygon points="60,25 140,25 175,105 25,105" className="dg-f" /><line x1={25} y1={105} x2={60} y2={105} className="dg-d" /><T x={100} y={116}>n Seiten</T><T x={45} y={96}>β</T></>,
  gewicht: <><polygon points="30,60 140,60 140,95 30,95" className="dg-f" /><polygon points="30,60 60,40 170,40 140,60" className="dg-f2" /><polygon points="140,60 170,40 170,75 140,95" className="dg-f2" /><T x={85} y={106}>l</T><T x={162} y={92}>b</T><T x={20} y={78}>h</T><T x={100} y={22}>m = V · ρ</T></>,
};

const wood = 'dg-w', wood2 = 'dg-w2';
const JOINT: Record<string, ReactNode> = {
  schwalbenschwanz: <><rect x={20} y={70} width={160} height={40} className={wood} />{[0, 1, 2].map((i) => <polygon key={i} points={`${38 + i * 48},30 ${78 + i * 48},30 ${72 + i * 48},70 ${44 + i * 48},70`} className={wood2} />)}<line x1={20} y1={70} x2={180} y2={70} className="dg-d" /></>,
  halbverdeckt: <><rect x={20} y={70} width={160} height={40} className={wood} /><rect x={20} y={22} width={160} height={10} className={wood} />{[0, 1, 2].map((i) => <polygon key={i} points={`${38 + i * 48},32 ${78 + i * 48},32 ${72 + i * 48},70 ${44 + i * 48},70`} className={wood2} />)}</>,
  finger: <><rect x={20} y={70} width={160} height={40} className={wood} />{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={20 + i * (160 / 7)} y={30} width={160 / 7} height={40} className={i % 2 ? 'dg-x' : wood2} />)}</>,
  'offene-zinken': <><rect x={20} y={70} width={160} height={40} className={wood} />{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={20 + i * 32} y={30} width={32} height={40} className={i % 2 ? 'dg-x' : wood2} />)}</>,
  'schlitz-zapfen': <><rect x={25} y={20} width={40} height={90} className={wood} /><rect x={65} y={45} width={110} height={40} className={wood2} /><rect x={30} y={55} width={35} height={20} className="dg-x" /><T x={120} y={65}>Zapfen ≈ ⅓</T></>,
  duebel: <><rect x={25} y={20} width={40} height={90} className={wood} /><rect x={65} y={40} width={110} height={50} className={wood2} />{[52, 78].map((y) => <rect key={y} x={45} y={y - 4} width={45} height={8} rx={3} className="dg-x" />)}</>,
  flachduebel: <><rect x={25} y={20} width={40} height={90} className={wood} /><rect x={65} y={40} width={110} height={50} className={wood2} /><ellipse cx={65} cy={65} rx={22} ry={6} className="dg-x" /></>,
  'lamello-verbinder': <><rect x={25} y={20} width={40} height={90} className={wood} /><rect x={65} y={40} width={110} height={50} className={wood2} /><path d="M50 58 h30 v14 h-30 z M56 62 h18 v6 h-18 z" className="dg-x" /></>,
  domino: <><rect x={25} y={20} width={40} height={90} className={wood} /><rect x={65} y={40} width={110} height={50} className={wood2} /><rect x={42} y={57} width={50} height={16} rx={8} className="dg-x" /></>,
  ueberblattung: <><rect x={25} y={45} width={100} height={20} className={wood} /><rect x={75} y={65} width={100} height={20} className={wood2} /><line x1={75} y1={45} x2={75} y2={85} className="dg-d" /><line x1={125} y1={45} x2={125} y2={85} className="dg-d" /><T x={100} y={100}>halbe Dicke</T></>,
  kreuzueberblattung: <><rect x={20} y={52} width={160} height={26} className={wood} /><rect x={87} y={15} width={26} height={100} className={wood2} /><rect x={87} y={52} width={26} height={26} className="dg-x" /></>,
  gehrung: <><polygon points="25,25 175,25 145,55 25,55" className={wood} /><polygon points="175,25 175,110 145,110 145,55" className={wood2} /><line x1={145} y1={55} x2={175} y2={25} className="dg-c" /></>,
  'nut-feder': <><rect x={20} y={45} width={75} height={40} className={wood} /><rect x={95} y={58} width={14} height={14} className={wood} /><path d="M105 45 h75 v40 h-75 v-13 h14 v-14 h-14 z" className={wood2} /></>,
  gratleiste: <><rect x={20} y={40} width={160} height={30} className={wood} /><polygon points="80,70 120,70 126,92 74,92" className={wood2} /><polygon points="84,58 116,58 120,70 80,70" className={wood2} /></>,
  gratnut: <><rect x={25} y={15} width={34} height={100} className={wood} /><polygon points="59,50 175,50 175,80 59,80 50,86 50,44" className={wood2} /></>,
  falz: <><path d="M25 20 h34 v70 h-16 v20 h-18 z" className={wood} /><rect x={43} y={90} width={132} height={20} className={wood2} /></>,
};

const fmtNum = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
export function CalcDiagram({ id, def, values }: { id: string; def?: CalcDef; values?: Record<string, number> }) {
  const d = CALC[id];
  if (!d) return null;
  const lookup = (letter: string) => {
    const i = def?.inputs.find((x) => x.key === letter);
    const v = i && values ? values[i.key] : NaN;
    if (!i || !Number.isFinite(v)) return null;
    const u = i.kind === 'length' ? 'mm' : i.kind === 'angle' ? '°' : i.unit ?? '';
    return `${fmtNum(v)}${u ? ` ${u}` : ''}`;
  };
  return <Values.Provider value={lookup}><Frame label="Schemaskizze zum Rechner (nicht maßstäblich)">{d}</Frame></Values.Provider>;
}
export const hasCalcDiagram = (id: string) => id in CALC;

export function JointDiagram({ id }: { id: string }) {
  const d = JOINT[id];
  return d ? <Frame label="Schemaskizze der Verbindung (nicht maßstäblich)">{d}</Frame> : null;
}
