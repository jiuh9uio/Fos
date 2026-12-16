/**
 * Schemaskizzen für Schrauben, Muttern, Scheiben und Dübel: Seitenansicht (Kopf, Schaft, Gewinde, Spitze)
 * und – wenn vorhanden – der Antrieb von oben. Schematisch, nicht maßstäblich; die Zuordnung steht in print/screwSketch.ts.
 */
import type { ReactNode } from 'react';
import type { DriveId } from '../data/screwCatalog';
import { drawsDrive, type HeadShape, type Part, type Shank, type Sketch, type Tip } from '../print/screwSketch';

const C = 30; // Mitte
const H = 118; // Höhe der Zeichenfläche
type Seg = { a: number; b: number; r: number; amp?: number; pitch?: number };

/** Kopf in der Seitenansicht; liefert die Unterkante, an der der Schaft beginnt */
function head(h: HeadShape, r: number): { el: ReactNode; y: number } {
  const hexLines = (y0: number, y1: number, x0 = 17, x1 = 43) => <><line className="ssk-l" x1={x0 + (x1 - x0) / 4} y1={y0} x2={x0 + (x1 - x0) / 4} y2={y1} /><line className="ssk-l" x1={x1 - (x1 - x0) / 4} y1={y0} x2={x1 - (x1 - x0) / 4} y2={y1} /></>;
  const hex = (y0: number, y1: number, x0 = 17, x1 = 43) => <><path className="ssk-m" d={`M${x0} ${y0 + 2}L${x0 + 2} ${y0}H${x1 - 2}L${x1} ${y0 + 2}V${y1}H${x0}Z`} />{hexLines(y0, y1, x0, x1)}</>;
  const knurl = (x0: number, x1: number, y0: number, y1: number) => <>{Array.from({ length: Math.floor((x1 - x0) / 3) - 1 }, (_, i) => <line key={i} className="ssk-l" x1={x0 + 3 + i * 3} y1={y0 + 1} x2={x0 + 3 + i * 3} y2={y1 - 1} />)}</>;
  switch (h) {
    case 'senk': return { el: <path className="ssk-m" d={`M16 8H44L${C + r} 20H${C - r}Z`} />, y: 20 };
    case 'linsensenk': return { el: <path className="ssk-m" d={`M16 12Q30 4 44 12L${C + r} 21H${C - r}Z`} />, y: 21 };
    case 'linsen': return { el: <path className="ssk-m" d="M16 19C16 8 44 8 44 19Z" />, y: 19 };
    case 'halbrund': return { el: <path className="ssk-m" d="M17 20C17 4 43 4 43 20Z" />, y: 20 };
    case 'teller': return { el: <path className="ssk-m" d={`M11 15Q30 10 49 15V18L${C + r + 3} 21H${C - r - 3}L11 18Z`} />, y: 21 };
    case 'zylinder': return { el: <rect className="ssk-m" x={20} y={6} width={20} height={15} rx={1.5} />, y: 21 };
    case 'zylinder-niedrig': return { el: <rect className="ssk-m" x={19} y={12} width={22} height={9} rx={1.5} />, y: 21 };
    case 'sechskant': return { el: hex(8, 21), y: 21 };
    case 'sechskant-bund': return { el: <>{hex(6, 18)}<rect className="ssk-m" x={14} y={18} width={32} height={3} /></>, y: 21 };
    case 'flansch': return { el: <>{hex(6, 17, 19, 41)}<path className="ssk-m" d="M19 17H41L47 20V21H13V20Z" /></>, y: 21 };
    case 'trompete': return { el: <path className="ssk-m" d={`M14 8H46C38 10 ${C + r + 0.5} 14 ${C + r} 22H${C - r}C${C - r - 0.5} 14 22 10 14 8Z`} />, y: 22 };
    case 'flach': return { el: <rect className="ssk-m" x={13} y={14} width={34} height={6} rx={1} />, y: 20 };
    case 'flachrund': return { el: <><path className="ssk-m" d="M12 18C12 7 48 7 48 18Z" /><rect className="ssk-m" x={C - r - 0.5} y={18} width={2 * r + 1} height={7} /><line className="ssk-l" x1={C - r - 0.5} y1={18} x2={C + r + 0.5} y2={25} /></>, y: 25 };
    case 'sechskant-dicht': return { el: <>{hex(4, 15)}<rect className="ssk-m" x={12} y={15} width={36} height={2.5} /><rect className="ssk-r" x={13} y={17.5} width={34} height={3} /></>, y: 20.5 };
    case 'linsen-dicht': return { el: <><path className="ssk-m" d="M17 15C17 5 43 5 43 15Z" /><rect className="ssk-m" x={12} y={15} width={36} height={2.5} /><rect className="ssk-r" x={13} y={17.5} width={34} height={3} /></>, y: 20.5 };
    case 'ring': return { el: <><path className="ssk-m" fillRule="evenodd" d="M30 2A12 12 0 1 1 29.99 2ZM30 8A6 6 0 1 0 30.01 8Z" /><rect className="ssk-m" x={23} y={25} width={14} height={3} /></>, y: 28 };
    case 'haken': return { el: <><path className="ssk-o" d="M30 30V16A8 8 0 1 0 14 16V20" /><path className="ssk-i" d="M30 30V16A8 8 0 1 0 14 16V20" /></>, y: 28 };
    case 'fluegel': return { el: <><path className="ssk-m" d="M24 22L10 4Q7 14 24 18ZM36 22L50 4Q53 14 36 18Z" /><rect className="ssk-m" x={24} y={10} width={12} height={12} rx={1} /></>, y: 22 };
    case 'raendel': return { el: <><rect className="ssk-m" x={18} y={5} width={24} height={16} rx={1} />{knurl(18, 42, 5, 21)}</>, y: 21 };
    case 'raendel-flach': return { el: <><rect className="ssk-m" x={15} y={13} width={30} height={8} rx={1} />{knurl(15, 45, 13, 21)}</>, y: 21 };
    case 'hammer': return { el: <path className="ssk-m" d="M12 14H48Q50 14 50 16V19Q50 21 48 21H12Q10 21 10 19V16Q10 14 12 14Z" />, y: 21 };
    case 'tkopf': return { el: <rect className="ssk-m" x={13} y={13} width={34} height={8} />, y: 21 };
    case 'abreiss': return { el: <>{hex(3, 11, 21, 39)}<rect className="ssk-m" x={27} y={11} width={6} height={3} /><path className="ssk-m" d={`M18 14H42L${C + r + 1} 23H${C - r - 1}Z`} /></>, y: 23 };
    case 'kegelbund': return { el: <>{hex(5, 16)}<path className="ssk-m" d={`M17 16H43L${C + r + 1} 23H${C - r - 1}Z`} /></>, y: 23 };
    case 'kugelbund': return { el: <>{hex(5, 16)}<path className="ssk-m" d={`M17 16H43Q41 24 ${C + r} 24H${C - r}Q19 24 17 16Z`} /></>, y: 24 };
    default: return { el: null, y: 8 };
  }
}

/** Umriss eines Schafts aus Abschnitten (glatt oder mit Gewinde) und Spitze; dazu Gewindelinien */
function shaft(segs: Seg[], tip: Tip): ReactNode {
  const L: string[] = [], R: string[] = [];
  const last = segs[segs.length - 1], E = last.b, r = last.r;
  for (const s of segs) {
    L.push(`L${C - s.r} ${s.a}`); R.unshift(`L${C + s.r} ${s.a}`);
    if (s.amp && s.pitch) {
      for (let y = s.a + s.pitch / 2; y < s.b - s.pitch / 2; y += s.pitch) {
        L.push(`L${C - s.r - s.amp} ${y}`, `L${C - s.r} ${y + s.pitch / 2}`);
        R.unshift(`L${C + s.r} ${y + s.pitch / 2}`, `L${C + s.r + s.amp} ${y}`);
      }
    }
    L.push(`L${C - s.r} ${s.b}`); R.unshift(`L${C + s.r} ${s.b}`);
  }
  const t = {
    flach: `L${C - r + 1} ${E + 1.5}L${C + r - 1} ${E + 1.5}`,
    spitz: `L${C} ${E + 14}`,
    bohr: `L${C - r + 1} ${E + 7}L${C - 1} ${E + 11}L${C + 1} ${E + 11}L${C + r - 1} ${E + 7}`,
    kegel: `L${C - 1} ${E + 6}L${C + 1} ${E + 6}`,
    zapfen: `L${C - r + 0.6} ${E + 1}L${C - r / 2} ${E + 1}L${C - r / 2} ${E + 7}L${C + r / 2} ${E + 7}L${C + r / 2} ${E + 1}L${C + r - 0.6} ${E + 1}`,
    ring: `L${C - r + 0.6} ${E + 2}L${C} ${E - 1}L${C + r - 0.6} ${E + 2}`,
  }[tip];
  const d = `M${C - segs[0].r} ${segs[0].a}${L.join('')}${t}${R.join('')}Z`;
  const hatch = segs.filter((s) => s.amp && s.pitch).flatMap((s, i) => {
    const out: ReactNode[] = [];
    for (let y = s.a + s.pitch!; y < s.b - 0.5; y += s.pitch!) out.push(<line key={`${i}-${y}`} className="ssk-l" x1={C - s.r} y1={y - s.pitch! * 0.25} x2={C + s.r} y2={y + s.pitch! * 0.25} />);
    return out;
  });
  return <><path className="ssk-m" d={d} />{hatch}{tip === 'bohr' && <path className="ssk-l" d={`M${C - r + 1.5} ${E + 2}Q${C} ${E + 6} ${C + 1} ${E + 10}`} />}</>;
}

/** Abschnitte je Schaftart; y0 = Unterkante des Kopfs */
function segsOf(sh: Shank, y0: number): { segs: Seg[]; extra?: ReactNode } {
  const M = { amp: 0.9, pitch: 2.6 }, W = { amp: 1.8, pitch: 4.5 };
  const E = 100, mid = (f: number) => Math.round(y0 + (E - y0) * f);
  switch (sh) {
    case 'holz': return { segs: [{ a: y0, b: E, r: 3.5, ...W }] };
    case 'holz-teil': return { segs: [{ a: y0, b: mid(0.42), r: 4.3 }, { a: mid(0.42), b: E, r: 3.5, ...W }] };
    case 'metrisch': return { segs: [{ a: y0, b: E, r: 4.5, ...M }] };
    case 'metrisch-teil': return { segs: [{ a: y0, b: mid(0.5), r: 4.5 }, { a: mid(0.5), b: E, r: 4.5, ...M }] };
    case 'blech': return { segs: [{ a: y0, b: E - 6, r: 3.5, amp: 1.4, pitch: 3.2 }] };
    case 'beton': return { segs: [{ a: y0, b: E, r: 4, amp: 1.6, pitch: 5 }] };
    case 'stift': return { segs: [{ a: 30, b: 78, r: 4.5, ...M }] };
    case 'stange': return { segs: [{ a: 4, b: 110, r: 4.5, ...M }] };
    case 'stehbolzen': return { segs: [{ a: 8, b: 40, r: 4.5, ...M }, { a: 40, b: 62, r: 4.5 }, { a: 62, b: E, r: 4.5, ...M }] };
    case 'stock': return { segs: [{ a: 8, b: 42, r: 4, ...M }, { a: 42, b: 54, r: 4 }, { a: 54, b: E - 4, r: 3.5, ...W }] };
    case 'pass': return { segs: [{ a: y0, b: 72, r: 5 }, { a: 72, b: E, r: 4.5, ...M }] };
    case 'schulter': return { segs: [{ a: y0, b: 76, r: 6 }, { a: 76, b: E, r: 3.5, ...M }] };
    case 'dehn': return { segs: [{ a: y0, b: y0 + 6, r: 4.5 }, { a: y0 + 6, b: E - 24, r: 3 }, { a: E - 24, b: E, r: 4.5, ...M }] };
    case 'hohl': return { segs: [{ a: y0, b: y0 + 22, r: 5 }, { a: y0 + 22, b: 80, r: 5, ...M }], extra: <><circle className="ssk-h" cx={C} cy={y0 + 11} r={2.4} /><line className="ssk-d" x1={C} y1={y0 + 13} x2={C} y2={80} /></> };
    case 'distanz': return { segs: [{ a: 70, b: 92, r: 3.5, ...M }], extra: <><path className="ssk-m" d="M21 10L23 8H37L39 10V70H21Z" /><line className="ssk-l" x1={25.5} y1={8} x2={25.5} y2={70} /><line className="ssk-l" x1={34.5} y1={8} x2={34.5} y2={70} /><line className="ssk-d" x1={27} y1={8} x2={27} y2={30} /><line className="ssk-d" x1={33} y1={8} x2={33} y2={30} /></> };
    case 'anker-haken': return { segs: [{ a: 8, b: 40, r: 4.5, ...M }, { a: 40, b: 96, r: 4.5 }], extra: <><path className="ssk-o" d="M30 94V102Q30 110 22 110Q15 110 15 103" /><path className="ssk-i" d="M30 94V102Q30 110 22 110Q15 110 15 103" /></> };
    case 'anker-stein': return { segs: [{ a: 8, b: 44, r: 4.5, ...M }, { a: 44, b: 80, r: 4.5 }], extra: <path className="ssk-m" d="M25.5 79L21 92L26 89L22 104H38L34 89L39 92L34.5 79Z" /> };
    case 'kurz': return { segs: [{ a: y0, b: y0 + 24, r: 6, amp: 0.9, pitch: 2.2 }] };
  }
}

/** Seitenansicht und Draufsicht der Bauteile, die keine Schraube sind */
function part(p: Part): ReactNode {
  const top = (inner: ReactNode, shape: 'hex' | 'square' | 'round' = 'hex') => (
    <>{shape === 'hex' ? <polygon className="ssk-m" points={hexPts(30, 28, 17)} /> : shape === 'square' ? <rect className="ssk-m" x={14} y={12} width={32} height={32} /> : <circle className="ssk-m" cx={30} cy={28} r={16} />}{inner}</>
  );
  const hole = <><circle className="ssk-h" cx={30} cy={28} r={7} /><circle className="ssk-d" cx={30} cy={28} r={8.6} fill="none" /></>;
  const side = (y0: number, h: number, x0 = 13, x1 = 47) => <><path className="ssk-m" d={`M${x0} ${y0 + 1.5}L${x0 + 1.5} ${y0}H${x1 - 1.5}L${x1} ${y0 + 1.5}V${y0 + h - 1.5}L${x1 - 1.5} ${y0 + h}H${x0 + 1.5}L${x0} ${y0 + h - 1.5}Z`} /><line className="ssk-l" x1={x0 + (x1 - x0) / 4} y1={y0} x2={x0 + (x1 - x0) / 4} y2={y0 + h} /><line className="ssk-l" x1={x1 - (x1 - x0) / 4} y1={y0} x2={x1 - (x1 - x0) / 4} y2={y0 + h} /></>;
  const plug = (body: ReactNode) => <g>{body}</g>;
  switch (p) {
    case 'mutter': return <>{top(hole)}{side(66, 18)}</>;
    case 'mutter-niedrig': return <>{top(hole)}{side(70, 10)}</>;
    case 'mutter-sicher': return <>{top(hole)}{side(66, 14)}<rect className="ssk-p" x={16} y={80} width={28} height={6} rx={1} /></>;
    case 'mutter-hut': return <>{top(<circle className="ssk-m" cx={30} cy={28} r={9} />)}<path className="ssk-m" d="M17 72C17 58 43 58 43 72Z" />{side(72, 14)}</>;
    case 'mutter-flansch': return <>{top(hole)}{side(66, 14, 17, 43)}<path className="ssk-m" d="M17 80H43L49 84V86H11V84Z" /></>;
    case 'mutter-fluegel': return <><path className="ssk-m" d="M24 96L8 64Q4 80 24 88ZM36 96L52 64Q56 80 36 88Z" /><rect className="ssk-m" x={22} y={80} width={16} height={18} rx={2} /><circle className="ssk-h" cx={30} cy={28} r={6} /><circle className="ssk-m" cx={30} cy={28} r={12} /><circle className="ssk-h" cx={30} cy={28} r={5.5} /></>;
    case 'mutter-raendel': return <>{top(<><circle className="ssk-h" cx={30} cy={28} r={6} />{Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return <line key={i} className="ssk-l" x1={30 + Math.cos(a) * 14} y1={28 + Math.sin(a) * 14} x2={30 + Math.cos(a) * 16} y2={28 + Math.sin(a) * 16} />; })}</>, 'round')}<rect className="ssk-m" x={14} y={68} width={32} height={14} rx={1} />{Array.from({ length: 9 }, (_, i) => <line key={i} className="ssk-l" x1={17 + i * 3.3} y1={69} x2={17 + i * 3.3} y2={81} />)}</>;
    case 'mutter-ring': return <><path className="ssk-m" fillRule="evenodd" d="M30 40A16 16 0 1 1 29.99 40ZM30 48A8 8 0 1 0 30.01 48Z" /><rect className="ssk-m" x={20} y={70} width={20} height={14} /><line className="ssk-d" x1={25} y1={76} x2={25} y2={84} /><line className="ssk-d" x1={35} y1={76} x2={35} y2={84} /></>;
    case 'mutter-vierkant': return <>{top(hole, 'square')}<rect className="ssk-m" x={14} y={68} width={32} height={14} /></>;
    case 'mutter-lang': return <>{top(hole)}{side(54, 46, 18, 42)}</>;
    case 'mutter-kronen': return <>{top(<>{hole}{[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} className="ssk-h" x={28.3} y={11.5} width={3.4} height={5} transform={`rotate(${a} 30 28)`} />)}</>)}{side(72, 14)}<path className="ssk-m" d="M17 72V62H22V68H27V62H33V68H38V62H43V72Z" /></>;
    case 'mutter-schweiss': return <>{top(hole)}{side(66, 14)}{[16, 28, 40].map((x) => <rect key={x} className="ssk-m" x={x} y={80} width={4} height={3} />)}</>;
    case 'mutter-tnut': return <><path className="ssk-m" d="M10 70H50V80H40V92H20V80H10Z" /><line className="ssk-d" x1={25} y1={70} x2={25} y2={92} /><line className="ssk-d" x1={35} y1={70} x2={35} y2={92} />{top(hole, 'square')}</>;
    case 'mutter-nut': return <>{top(<>{hole}{[0, 90, 180, 270].map((a) => <rect key={a} className="ssk-h" x={28} y={10} width={4} height={5} transform={`rotate(${a} 30 28)`} />)}</>, 'round')}<rect className="ssk-m" x={14} y={70} width={32} height={10} /></>;
    case 'mutter-einschlag': return <><rect className="ssk-m" x={10} y={60} width={40} height={4} /><rect className="ssk-m" x={24} y={64} width={12} height={34} /><path className="ssk-m" d="M13 64L15 76L17 64ZM43 64L45 76L47 64Z" /><line className="ssk-d" x1={27} y1={64} x2={27} y2={98} /><line className="ssk-d" x1={33} y1={64} x2={33} y2={98} />{top(hole, 'round')}</>;
    case 'mutter-einniet': return <><rect className="ssk-m" x={14} y={60} width={32} height={4} rx={1} /><rect className="ssk-m" x={22} y={64} width={16} height={34} />{[0, 1, 2, 3, 4, 5].map((i) => <line key={i} className="ssk-l" x1={24 + i * 2.4} y1={66} x2={24 + i * 2.4} y2={80} />)}<line className="ssk-d" x1={26} y1={80} x2={26} y2={98} /><line className="ssk-d" x1={34} y1={80} x2={34} y2={98} />{top(hole, 'round')}</>;
    case 'mutter-kaefig': return <>{top(hole, 'square')}<rect className="ssk-m" x={16} y={70} width={28} height={12} /><path className="ssk-m" d="M12 70H48L50 66V70ZM12 82H48L50 86V82Z" /></>;
    case 'scheibe': return <><circle className="ssk-m" cx={30} cy={30} r={18} /><circle className="ssk-h" cx={30} cy={30} r={7} /><rect className="ssk-m" x={12} y={74} width={36} height={3} /></>;
    case 'scheibe-zahn': return <><polygon className="ssk-m" points={Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, rr = i % 2 ? 15 : 19; return `${30 + Math.cos(a) * rr},${30 + Math.sin(a) * rr}`; }).join(' ')} /><circle className="ssk-h" cx={30} cy={30} r={7} /><path className="ssk-m" d="M12 76L18 73L24 76L30 73L36 76L42 73L48 76V78H12Z" /></>;
    case 'scheibe-feder': return <><path className="ssk-m" fillRule="evenodd" d="M31.5 12A18 18 0 1 1 28.5 12L28.8 19A11 11 0 1 0 31.2 19Z" /><path className="ssk-m" d="M12 72L48 78V81L12 75Z" /></>;
    case 'duebel-spreiz': return plug(<><rect className="ssk-p" x={21} y={8} width={18} height={4} rx={1} /><path className="ssk-p" d="M23 12H37V94L33 98H27L23 94Z" />{[24, 36, 48, 60, 72, 84].map((y) => <path key={y} className="ssk-p" d={`M23 ${y}L19 ${y + 5}L23 ${y + 6}ZM37 ${y}L41 ${y + 5}L37 ${y + 6}Z`} />)}<path className="ssk-p" d="M23 16L18 22L23 22ZM37 16L42 22L37 22Z" /><line className="ssk-l" x1={30} y1={46} x2={30} y2={98} /></>);
    case 'duebel-universal': return plug(<><path className="ssk-p" d="M22 8H38V100H22Z" />{[14, 26, 38, 50, 62, 74, 86].map((y) => <path key={y} className="ssk-l" d={`M22 ${y}L38 ${y + 6}M22 ${y + 6}L38 ${y}`} />)}<line className="ssk-l" x1={30} y1={8} x2={30} y2={100} /></>);
    case 'duebel-nagel': return plug(<><path className="ssk-m" d="M17 4H43L34 12H26Z" /><rect className="ssk-p" x={19} y={12} width={22} height={4} rx={1} /><path className="ssk-p" d="M24 16H36V96L33 100H27L24 96Z" />{[30, 44, 58, 72, 86].map((y) => <path key={y} className="ssk-p" d={`M24 ${y}L20 ${y + 5}L24 ${y + 6}ZM36 ${y}L40 ${y + 5}L36 ${y + 6}Z`} />)}<line className="ssk-d" x1={30} y1={12} x2={30} y2={96} /></>);
    case 'duebel-rahmen': return plug(<><path className="ssk-m" d="M19 2H41L34 9H26Z" /><rect className="ssk-p" x={21} y={9} width={18} height={4} rx={1} /><path className="ssk-p" d="M25 13H35V110L32 114H28L25 110Z" />{[70, 80, 90, 100].map((y) => <path key={y} className="ssk-p" d={`M25 ${y}L22 ${y + 4}L25 ${y + 5}ZM35 ${y}L38 ${y + 4}L35 ${y + 5}Z`} />)}<line className="ssk-d" x1={30} y1={9} x2={30} y2={110} /></>);
    case 'duebel-porenbeton': return plug(<><rect className="ssk-p" x={20} y={8} width={20} height={4} rx={1} /><path className="ssk-p" d="M24 12H36V90L30 100L24 90Z" />{[16, 28, 40, 52, 64, 76].map((y) => <path key={y} className="ssk-p" d={`M24 ${y}L15 ${y + 7}L24 ${y + 9}ZM36 ${y + 4}L45 ${y + 11}L36 ${y + 13}Z`} />)}</>);
    case 'duebel-gipskarton': return <>{head('flach', 6).el}{shaft([{ a: 20, b: 66, r: 6, amp: 3.2, pitch: 7 }], 'bohr')}</>;
    case 'duebel-hohlraum': return <><rect className="ssk-m" x={14} y={8} width={32} height={5} rx={1} /><rect className="ssk-m" x={24} y={13} width={12} height={82} />{[0, 1].map((i) => <path key={i} className="ssk-d" d={i ? 'M36 40L50 62L36 84' : 'M24 40L10 62L24 84'} fill="none" />)}<line className="ssk-l" x1={24} y1={40} x2={36} y2={40} /><line className="ssk-l" x1={24} y1={84} x2={36} y2={84} /><line className="ssk-d" x1={30} y1={8} x2={30} y2={95} /></>;
    case 'duebel-kipp': return <>{head('linsen', 4.5).el}{shaft([{ a: 19, b: 86, r: 4.5, amp: 0.9, pitch: 2.6 }], 'flach')}<rect className="ssk-m" x={8} y={88} width={44} height={8} rx={3} /><rect className="ssk-d" x={26} y={56} width={8} height={30} rx={3} fill="none" /></>;
    case 'anker-bolzen': return <>{shaft([{ a: 4, b: 34, r: 4.5, amp: 0.9, pitch: 2.6 }, { a: 34, b: 86, r: 4.5 }], 'flach')}<path className="ssk-m" d={`M${C - 4.5} 86L${C - 6.5} 104H${C + 6.5}L${C + 4.5} 86Z`} /><rect className="ssk-m" x={22} y={80} width={16} height={16} rx={1} /><line className="ssk-l" x1={30} y1={80} x2={30} y2={96} /><rect className="ssk-m" x={13} y={22} width={34} height={3} /><path className="ssk-m" d="M17 12H43V22H17Z" /><line className="ssk-l" x1={23.5} y1={12} x2={23.5} y2={22} /><line className="ssk-l" x1={36.5} y1={12} x2={36.5} y2={22} /></>;
    case 'holzduebel-riffel': return plug(<><rect className="ssk-p" x={23} y={10} width={14} height={90} rx={3} />{[26, 28.7, 31.3, 34].map((x) => <line key={x} className="ssk-l" x1={x} y1={14} x2={x} y2={96} />)}</>);
    case 'holzduebel-spiral': return plug(<><rect className="ssk-p" x={23} y={10} width={14} height={90} rx={3} />{[14, 26, 38, 50, 62, 74, 86].map((y) => <line key={y} className="ssk-l" x1={23} y1={y + 10} x2={37} y2={y} />)}</>);
    case 'holzduebel-glatt': return plug(<rect className="ssk-p" x={23} y={6} width={14} height={100} rx={1} />);
    case 'flachduebel': return plug(<><path className="ssk-p" d="M6 56Q30 32 54 56Q30 80 6 56Z" />{[-14, -7, 0, 7, 14].map((d) => <line key={d} className="ssk-l" x1={30 + d - 4} y1={47} x2={30 + d + 4} y2={65} />)}</>);
    case 'winkel': case 'winkel-rippe': return <><path className="ssk-m" d="M12 16H20V92H50V100H12Z" /><circle className="ssk-h" cx={16} cy={30} r={1.8} /><circle className="ssk-h" cx={16} cy={46} r={1.8} /><circle className="ssk-h" cx={16} cy={62} r={1.8} /><circle className="ssk-h" cx={16} cy={78} r={1.8} /><circle className="ssk-h" cx={28} cy={96} r={1.8} /><circle className="ssk-h" cx={40} cy={96} r={1.8} />{p === 'winkel-rippe' && <path className="ssk-d" d="M20 80L32 92" fill="none" strokeWidth={3} />}</>;
    case 'winkel-stuhl': return <><path className="ssk-m" d="M18 26H24V86H50V92H18Z" /><circle className="ssk-h" cx={21} cy={40} r={1.8} /><circle className="ssk-h" cx={21} cy={64} r={1.8} /><circle className="ssk-h" cx={36} cy={89} r={1.8} /></>;
    case 'flachverbinder': return <><rect className="ssk-m" x={16} y={10} width={28} height={92} rx={1} /><circle className="ssk-h" cx={23} cy={20} r={1.8} /><circle className="ssk-h" cx={23} cy={34} r={1.8} /><circle className="ssk-h" cx={23} cy={48} r={1.8} /><circle className="ssk-h" cx={23} cy={62} r={1.8} /><circle className="ssk-h" cx={23} cy={76} r={1.8} /><circle className="ssk-h" cx={23} cy={90} r={1.8} /><circle className="ssk-h" cx={37} cy={20} r={1.8} /><circle className="ssk-h" cx={37} cy={34} r={1.8} /><circle className="ssk-h" cx={37} cy={48} r={1.8} /><circle className="ssk-h" cx={37} cy={62} r={1.8} /><circle className="ssk-h" cx={37} cy={76} r={1.8} /><circle className="ssk-h" cx={37} cy={90} r={1.8} /></>;
    case 'lochband': return <><rect className="ssk-m" x={22} y={6} width={16} height={100} /><circle className="ssk-h" cx={30} cy={14} r={1.8} /><circle className="ssk-h" cx={30} cy={26} r={1.8} /><circle className="ssk-h" cx={30} cy={38} r={1.8} /><circle className="ssk-h" cx={30} cy={50} r={1.8} /><circle className="ssk-h" cx={30} cy={62} r={1.8} /><circle className="ssk-h" cx={30} cy={74} r={1.8} /><circle className="ssk-h" cx={30} cy={86} r={1.8} /><circle className="ssk-h" cx={30} cy={98} r={1.8} /></>;
    case 'balkenschuh': return <><path className="ssk-m" d="M8 20H16V92H44V20H52V100H8Z" /><circle className="ssk-h" cx={12} cy={36} r={1.8} /><circle className="ssk-h" cx={12} cy={56} r={1.8} /><circle className="ssk-h" cx={12} cy={76} r={1.8} /><circle className="ssk-h" cx={48} cy={36} r={1.8} /><circle className="ssk-h" cx={48} cy={56} r={1.8} /><circle className="ssk-h" cx={48} cy={76} r={1.8} /><circle className="ssk-h" cx={24} cy={96} r={1.8} /><circle className="ssk-h" cx={36} cy={96} r={1.8} /></>;
    case 't-verbinder': return <><path className="ssk-m" d="M8 12H52V24H36V102H24V24H8Z" /><circle className="ssk-h" cx={14} cy={18} r={1.8} /><circle className="ssk-h" cx={22} cy={18} r={1.8} /><circle className="ssk-h" cx={38} cy={18} r={1.8} /><circle className="ssk-h" cx={46} cy={18} r={1.8} /><circle className="ssk-h" cx={30} cy={40} r={1.8} /><circle className="ssk-h" cx={30} cy={60} r={1.8} /><circle className="ssk-h" cx={30} cy={80} r={1.8} /></>;
    case 'anker-einschlag': return <><path className="ssk-m" d="M23 10H37V100H23Z" /><line className="ssk-d" x1={26} y1={10} x2={26} y2={44} /><line className="ssk-d" x1={34} y1={10} x2={34} y2={44} />{[0, 1].map((i) => <line key={i} className="ssk-l" x1={i ? 33 : 27} y1={76} x2={i ? 33 : 27} y2={100} />)}<path className="ssk-d" d="M27 100L30 76L33 100" fill="none" /></>;
  }
}

const hexPts = (cx: number, cy: number, r: number) => Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3 + Math.PI / 6; return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`; }).join(' ');
const starPath = (cx: number, cy: number) => {
  const pts = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6 - Math.PI / 2, rr = i % 2 ? 4.4 : 7.4; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
  return `M${pts[0][0]} ${pts[0][1]}` + pts.map((_, i) => { const p = pts[(i + 1) % 12], q = pts[i]; return i % 2 === 0 ? `Q${(q[0] + p[0]) / 2 + (p[0] - cx) * 0.02} ${(q[1] + p[1]) / 2} ${p[0]} ${p[1]}` : `Q${cx + (p[0] - cx + q[0] - cx) * 0.35} ${cy + (p[1] - cy + q[1] - cy) * 0.35} ${p[0]} ${p[1]}`; }).join('') + 'Z';
};

/** Antrieb von oben (Kopf als Kreis bzw. Sechskant, darin die Werkzeugaufnahme) */
export function DriveTop({ drive, label }: { drive: DriveId; label?: string }) {
  if (!drawsDrive(drive)) return null;
  const rec = (() => {
    switch (drive) {
      case 'TX': return <path className="ssk-k" d={starPath(20, 20)} />;
      case 'TR': return <><path className="ssk-k" d={starPath(20, 20)} /><circle className="ssk-m" cx={20} cy={20} r={1.8} /></>;
      case 'PH': return <path className="ssk-k" d="M18.4 11H21.6V18.4H29V21.6H21.6V29H18.4V21.6H11V18.4H18.4Z" />;
      case 'PZ': return <><path className="ssk-k" d="M18.4 11H21.6V18.4H29V21.6H21.6V29H18.4V21.6H11V18.4H18.4Z" />{[45, 135, 225, 315].map((a) => <line key={a} className="ssk-l" x1={20} y1={20} x2={20 + Math.cos((a * Math.PI) / 180) * 7} y2={20 + Math.sin((a * Math.PI) / 180) * 7} />)}</>;
      case 'SL': return <rect className="ssk-k" x={8} y={18.4} width={24} height={3.2} />;
      case 'ISK': return <polygon className="ssk-k" points={hexPts(20, 20, 6)} />;
      case 'ZW': return <><circle className="ssk-k" cx={12} cy={20} r={2} /><circle className="ssk-k" cx={28} cy={20} r={2} /></>;
      case 'EW': return <path className="ssk-k" d="M9 18.5H18L21 21.5H9ZM31 21.5H22L19 18.5H31Z" />;
      case 'SW': return null;
    }
  })();
  return (
    <svg className="ssk-top" viewBox="0 0 40 40" role="img" aria-label={label ?? 'Antrieb von oben'}>
      {drive === 'SW' ? <polygon className="ssk-m" points={hexPts(20, 20, 16)} /> : <circle className="ssk-m" cx={20} cy={20} r={16} />}
      {rec}
    </svg>
  );
}

/** Seitenansicht; mit `drive` daneben der Antrieb von oben. Beschriftung „Schemaskizze“ nur auf Wunsch. */
export function ScrewSketch({ sketch, drive, label, caption = false, small = false }: { sketch: Sketch; drive?: DriveId; label: string; caption?: boolean; small?: boolean }) {
  let body: ReactNode;
  if (sketch.part) body = part(sketch.part);
  else {
    const r = sketch.shank === 'holz' || sketch.shank === 'blech' || sketch.shank === 'holz-teil' ? 3.5 : sketch.shank === 'schulter' ? 6 : sketch.shank === 'kurz' ? 6 : 4.5;
    const hd = head(sketch.head, r);
    const { segs, extra } = segsOf(sketch.shank, hd.y);
    body = <>{shaft(segs, sketch.tip)}{extra}{hd.el}</>;
  }
  return (
    <span className={`ssk${small ? ' ssk-small' : ''}`} data-screw-sketch>
      <svg className="ssk-side" viewBox={`0 0 60 ${H}`} role="img" aria-label={`Skizze: ${label}`}>{body}</svg>
      {!small && !sketch.part && drive && drawsDrive(drive) && <DriveTop drive={drive} label={`Antrieb von oben: ${label}`} />}
      {caption && <span className="ssk-cap">Schemaskizze, nicht maßstäblich</span>}
    </span>
  );
}
