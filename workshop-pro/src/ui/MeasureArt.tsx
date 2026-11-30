/**
 * Kleine Schemaskizzen „wo wird gemessen“ für die geführten Elektro-Messungen. Bewusst vereinfacht:
 * Verteiler links, Steckdose rechts, Messgerät unten, die beiden Messleitungen zeigen auf die Messpunkte.
 */
type P = [number, number];
const DIST: Record<string, P> = { L: [38, 30], N: [38, 48], PE: [38, 66] };
const SOCK: Record<string, P> = { L: [205, 52], N: [235, 52], PE: [220, 30] };

interface Spec { a: P; b: P; label: string; live: boolean; extra?: 'rcd' | 'switch' | 'load' | 'three' | 'check'; bridge?: boolean; caption: string }
const SPECS: Record<string, Spec> = {
  rpe: { a: DIST.PE, b: SOCK.PE, label: 'Ω', live: false, caption: 'Schutzleiterschiene ↔ Schutzkontakt der entferntesten Steckdose' },
  pe: { a: DIST.PE, b: SOCK.PE, label: 'Ω', live: false, caption: 'Schutzleiterschiene ↔ Schutzkontakt der entferntesten Steckdose' },
  riso: { a: SOCK.L, b: SOCK.PE, label: '500 V', live: false, bridge: true, caption: 'L (und N) gegen Schutzleiter, Stromkreis spannungsfrei' },
  frei: { a: SOCK.L, b: SOCK.N, label: '0 V', live: false, caption: 'L–N, L–PE und N–PE prüfen: nirgends Spannung' },
  spannung: { a: SOCK.L, b: SOCK.N, label: 'V~', live: true, caption: 'L–N und L–PE messen, N–PE prüfen' },
  polaritaet: { a: [205, 30], b: SOCK.PE, label: 'V~', live: true, extra: 'switch', caption: 'Schalter aus: am Leuchtenanschluss keine Spannung gegen PE' },
  zs: { a: SOCK.L, b: SOCK.PE, label: 'Zs', live: true, caption: 'L ↔ PE an der entferntesten Stelle' },
  rcd: { a: SOCK.L, b: SOCK.PE, label: 'RCD', live: true, extra: 'rcd', caption: 'Prüftaste am RCD, dann hinter dem RCD zwischen L und PE' },
  drehfeld: { a: [203, 40], b: [237, 40], label: 'V~', live: true, extra: 'three', caption: 'Zwischen den Außenleitern L1, L2, L3' },
  last: { a: SOCK.L, b: SOCK.N, label: 'V~', live: true, extra: 'load', caption: 'L–N erst ohne, dann mit Verbraucher am selben Stromkreis' },
  funktion: { a: [130, 96], b: [130, 96], label: '✓', live: true, extra: 'check', caption: 'Schalter, Steckdosen, Leuchten, Beschriftung' },
};

export function MeasureArt({ step }: { step: string }) {
  const s = SPECS[step];
  if (!s) return null;
  const m: P = [130, 108];
  const lead = (p: P, from: number, cls: string) => <path d={`M${from} ${m[1]} C ${from} ${m[1] - 30}, ${p[0]} ${p[1] + 34}, ${p[0]} ${p[1]}`} className={`ma-lead ${cls}`} />;
  return (
    <figure className="measure-art" data-measure-art={step}>
      <svg viewBox="0 0 270 150" role="img" aria-label={`Skizze: ${s.caption}`}>
        {/* Verteiler */}
        <rect x={8} y={12} width={62} height={70} rx={5} className="ma-box" />
        <text x={39} y={94} className="ma-t" textAnchor="middle">Verteiler</text>
        {(['L', 'N', 'PE'] as const).map((k) => <g key={k}><line x1={18} y1={DIST[k][1]} x2={60} y2={DIST[k][1]} className={`ma-bar ${k}`} /><text x={14} y={DIST[k][1] + 3} className="ma-s" textAnchor="end">{k}</text></g>)}
        {s.extra === 'rcd' && <g><rect x={74} y={24} width={26} height={40} rx={3} className="ma-box" /><rect x={81} y={30} width={12} height={9} rx={2} className="ma-test" /><text x={87} y={37} className="ma-s" textAnchor="middle">T</text><text x={87} y={76} className="ma-t" textAnchor="middle">RCD</text></g>}
        {/* Leitung */}
        <line x1={70} y1={48} x2={186} y2={48} className="ma-cable" />
        {/* Steckdose bzw. Anschlussstelle */}
        {s.extra === 'three' ? (
          <g><circle cx={220} cy={48} r={30} className="ma-box" />{[[203, 40, 'L1'], [237, 40, 'L2'], [220, 66, 'L3']].map(([x, y, t]) => <g key={t as string}><circle cx={x as number} cy={y as number} r={4} className="ma-hole" /><text x={x as number} y={(y as number) - 7} className="ma-s" textAnchor="middle">{t}</text></g>)}</g>
        ) : s.extra === 'switch' ? (
          <g><rect x={190} y={18} width={30} height={30} rx={4} className="ma-box" /><line x1={198} y1={40} x2={212} y2={26} className="ma-bar L" /><text x={205} y={60} className="ma-t" textAnchor="middle">Schalter aus</text><circle cx={245} cy={34} r={10} className="ma-box" /><path d="M239 28 l12 12 M251 28 l-12 12" className="ma-bar N" /></g>
        ) : s.extra === 'check' ? (
          <g><circle cx={220} cy={48} r={30} className="ma-box" /><path d="M205 48 l10 11 l20 -22" className="ma-ok" /></g>
        ) : (
          <g>
            <circle cx={220} cy={52} r={30} className="ma-box" />
            <circle cx={SOCK.L[0]} cy={SOCK.L[1]} r={4} className="ma-hole" /><circle cx={SOCK.N[0]} cy={SOCK.N[1]} r={4} className="ma-hole" />
            <rect x={216} y={22} width={8} height={7} className="ma-pe" /><rect x={216} y={75} width={8} height={7} className="ma-pe" />
            <text x={196} y={56} className="ma-s" textAnchor="end">L</text><text x={244} y={56} className="ma-s">N</text><text x={230} y={30} className="ma-s">PE</text>
            {s.bridge && <path d={`M${SOCK.L[0]} ${SOCK.L[1] + 5} q 15 12 30 0`} className="ma-lead b" />}
            {s.extra === 'load' && <g><rect x={228} y={96} width={34} height={22} rx={3} className="ma-box" /><text x={245} y={111} className="ma-s" textAnchor="middle">2 kW</text><line x1={245} y1={96} x2={235} y2={78} className="ma-cable" /></g>}
          </g>
        )}
        <text x={220} y={96} className="ma-t" textAnchor="middle">{s.extra === 'three' ? 'CEE-Steckdose' : s.extra === 'switch' || s.extra === 'check' || s.extra === 'load' ? '' : 'entfernteste Steckdose'}</text>
        {/* Messgerät */}
        {s.extra !== 'check' && <>
          {lead(s.a, m[0] - 12, 'a')}{lead(s.b, m[0] + 12, 'b')}
          <circle cx={s.a[0]} cy={s.a[1]} r={3.2} className="ma-tip a" /><circle cx={s.b[0]} cy={s.b[1]} r={3.2} className="ma-tip b" />
          <rect x={m[0] - 26} y={m[1]} width={52} height={32} rx={5} className="ma-meter" />
          <text x={m[0]} y={m[1] + 21} className="ma-m" textAnchor="middle">{s.label}</text>
        </>}
        <g transform="translate(8 104)"><rect width={58} height={18} rx={9} className={`ma-live ${s.live ? 'on' : 'off'}`} /><text x={29} y={12.5} className="ma-s ma-livet" textAnchor="middle">{s.live ? 'Spannung!' : 'spannungsfrei'}</text></g>
      </svg>
      <figcaption>{s.caption}</figcaption>
    </figure>
  );
}
