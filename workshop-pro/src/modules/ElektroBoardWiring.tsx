import { useMemo } from 'react';
import { boardWiring, type Conductor, type WireBranch, type WireSeg } from '../calc/boardWiring';
import type { Board, Phase } from '../calc/distribution';
import { Card, Notice } from '../ui/components';

const COL: Record<Conductor, string> = { L1: '#7a4a1e', L2: '#16181d', L3: '#8a9099', N: '#2563eb', PE: '#2e9e3e' };
const PH: Phase[] = ['L1', 'L2', 'L3'];
const LW = 13, LINE_H = 372, MAXL = 70;
const cut = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** Schaltglied (geöffnet) auf einem senkrechten Leiter von y bis y + 26; mit Kreuz = Schutzschalter */
function Contact({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g stroke={color} className="wr-sym">
      <line x1={x} y1={y} x2={x} y2={y + 6} /><line x1={x} y1={y + 22} x2={x} y2={y + 26} />
      <line x1={x} y1={y + 22} x2={x - 7} y2={y + 7} />
      <line x1={x - 2.5} y1={y + 3.5} x2={x + 2.5} y2={y + 8.5} /><line x1={x + 2.5} y1={y + 3.5} x2={x - 2.5} y2={y + 8.5} />
    </g>
  );
}

/**
 * Allpoliger Stromlaufplan: alle Leiter einzeln gezeichnet. Oben die Schienen L1, L2, L3, N; unten die PE-Schiene.
 * Punkt = Verbindung, Kreuzung ohne Punkt = keine Verbindung.
 */
export function BoardWiring({ board }: { board: Board }) {
  const w = useMemo(() => boardWiring(board, MAXL), [board]);
  const X0 = w.spd ? 150 : 92, XS = 108; // mit Überspannungsschutz rücken die Abgänge nach rechts
  const lanes = Math.max(20, ...w.lines.map((l) => l.lanes));
  const W = X0 + lanes * LW + 16, TOP = 64, H = TOP + w.lines.length * LINE_H + 8;
  const lx = (lane: number) => X0 + lane * LW + LW / 2;
  const trunk: Record<Conductor, number> = { L1: 14, L2: 26, L3: 38, N: 50, PE: 66 };
  return (
    <Card title="Stromlaufplan (allpolig)">
      <p className="muted small">Jeder Leiter ist einzeln gezeichnet: oben die Schienen L1, L2, L3 und N, unten die Schutzleiterschiene PE. Ein <strong>Punkt</strong> heißt „hier verbunden“, eine Kreuzung ohne Punkt heißt „läuft nur vorbei“.</p>
      {w.lines.length === 0 ? <p className="muted">Noch keine Stromkreise – erst in Schritt 2 den Verteiler bestücken.</p> : (
        <div className="table-wrap">
          <svg className="wr-svg" data-wiring viewBox={`0 0 ${W} ${H}`} style={{ minWidth: Math.min(W, 1000) }} role="img" aria-label={`Allpoliger Stromlaufplan ${board.name}: ${w.count} Stromkreise`}>
            {/* Einspeisung */}
            <text x={4} y={12} className="wr-t b">Zuleitung</text><text x={64} y={12} className="wr-t">{w.supply || 'noch nicht eingetragen (Schritt 3)'}</text>
            {(['L1', 'L2', 'L3', 'N', 'PE'] as Conductor[]).map((c) => <text key={c} x={trunk[c]} y={26} textAnchor="middle" className="wr-t s" style={{ fill: COL[c] }}>{c}</text>)}
            {w.main && <g data-wr-main>
              {PH.map((p) => <Contact key={p} x={trunk[p]} y={30} color={COL[p]} />)}
              <line x1={trunk.L1 - 4} y1={44} x2={trunk.L3 - 4} y2={44} className="wr-link" />
              <text x={trunk.PE + 12} y={47} className="wr-t s">Hauptschalter</text>
            </g>}
            {w.lines.map((line, li) => {
              const y0 = TOP + li * LINE_H, bus: Record<'L1' | 'L2' | 'L3' | 'N', number> = { L1: y0, L2: y0 + 11, L3: y0 + 22, N: y0 + 33 };
              const sub = (c: 'L1' | 'L2' | 'L3' | 'N') => y0 + 118 + ['L1', 'L2', 'L3', 'N'].indexOf(c) * 10;
              const yPe = y0 + 262, yTerm = y0 + 236, xEnd = X0 + line.lanes * LW;
              const prevY = li === 0 ? (w.main ? 56 : 30) : TOP + (li - 1) * LINE_H;
              return (
                <g key={li} data-wr-line={li}>
                  {/* Stämme links und Schienen */}
                  {(['L1', 'L2', 'L3', 'N'] as const).map((c) => <g key={c} stroke={COL[c]} className="wr-w"><line x1={trunk[c]} y1={li === 0 ? (w.main && c !== 'N' ? 56 : 30) : prevY + ['L1', 'L2', 'L3', 'N'].indexOf(c) * 11} x2={trunk[c]} y2={bus[c]} /><line x1={trunk[c]} y1={bus[c]} x2={xEnd} y2={bus[c]} className="bus" /></g>)}
                  <g stroke={COL.PE} className="wr-w pe"><line x1={trunk.PE} y1={li === 0 ? 30 : prevY + 262} x2={trunk.PE} y2={yPe} /><line x1={trunk.PE} y1={yPe} x2={xEnd} y2={yPe} className="bus" /></g>
                  <text x={xEnd + 3} y={yPe + 4} className="wr-t s" style={{ fill: COL.PE }}>PE</text>
                  {li === 0 && w.spd && <g data-wr-spd>
                    <rect x={XS - 26} y={y0 + 50} width={52} height={24} rx={3} className="wr-box" /><text x={XS} y={y0 + 66} textAnchor="middle" className="wr-t b">SPD</text>
                    {(['L1', 'L2', 'L3', 'N'] as const).map((c, k) => <g key={c} stroke={COL[c]} className="wr-w"><line x1={XS - 18 + k * 12} y1={bus[c]} x2={XS - 18 + k * 12} y2={y0 + 50} /><circle cx={XS - 18 + k * 12} cy={bus[c]} r={2.6} fill={COL[c]} /></g>)}
                    <line x1={XS} y1={y0 + 74} x2={XS} y2={y0 + 92} stroke={COL.PE} className="wr-w pe" /><text x={XS + 6} y={y0 + 92} className="wr-t s" style={{ fill: COL.PE }}>→ PE</text>
                  </g>}
                  {line.segs.map((s, si) => <Seg key={si} s={s} lx={lx} xLeft={X0 - 6} bus={bus} sub={sub} yTerm={yTerm} yPe={yPe} y0={y0} />)}
                </g>
              );
            })}
          </svg>
        </div>
      )}
      {w.unprotected > 0 && <Notice kind="warn">{w.unprotected} {w.unprotected === 1 ? 'Stromkreis hängt' : 'Stromkreise hängen'} ohne Fehlerstromschutz direkt an den Hauptschienen – ob das zulässig ist, zeigt der Meister-Check in Schritt 4.</Notice>}
      <Notice>Der Plan zeigt, <strong>was womit verbunden ist</strong> – nicht, wo die Drähte im Kasten liegen. Schaltzeichen angelehnt an DIN EN 60617 und vereinfacht; der Plan ist <strong>nicht normgeprüft</strong>. Der Außenleiter je Stromkreis ist der Vorschlag aus der Lastverteilung. Löschmodul, Klemmenbezeichnungen und Hilfskontakte sind nicht gezeichnet. Anschließen, Prüfen und Inbetriebnehmen ist Sache der Elektrofachkraft.</Notice>
    </Card>
  );
}

function Seg({ s, lx, xLeft, bus, sub, yTerm, yPe, y0 }: { s: WireSeg; lx: (l: number) => number; xLeft: number; bus: Record<'L1' | 'L2' | 'L3' | 'N', number>; sub: (c: 'L1' | 'L2' | 'L3' | 'N') => number; yTerm: number; yPe: number; y0: number }) {
  const four = ['L1', 'L2', 'L3', 'N'] as const;
  // Quelle eines Leiters für die Abgänge: Abgangsschiene des RCD oder die Hauptschiene
  const src = (c: 'L1' | 'L2' | 'L3' | 'N') => (s.rcd ? sub(c) : bus[c]);
  const last = s.branches[s.branches.length - 1];
  const railEnd = last ? lx(last.lane + last.lanes - 2) : lx(s.lane + 4);
  return (
    <g data-wr-seg={s.rcd || 'direkt'}>
      {s.rcd && s.first && <g data-wr-rcd={s.rcd}>
        {four.map((c, k) => { const x = lx(s.lane + k); return (
          <g key={c} stroke={COL[c]} className="wr-w">
            <circle cx={x} cy={bus[c]} r={2.6} fill={COL[c]} />
            <line x1={x} y1={bus[c]} x2={x} y2={y0 + 52} /><Contact x={x} y={y0 + 52} color={COL[c]} /><line x1={x} y1={y0 + 78} x2={x} y2={sub(c)} />
          </g>); })}
        <line x1={lx(s.lane) - 5} y1={y0 + 66} x2={lx(s.lane + 3) - 5} y2={y0 + 66} className="wr-link" />
        <ellipse cx={(lx(s.lane) + lx(s.lane + 3)) / 2} cy={y0 + 94} rx={LW * 1.5 + 9} ry={6} className="wr-ring" />
        <text x={lx(s.lane + 3) + 16} y={y0 + 62} className="wr-t b">{cut(s.rcd, 16)}</text>
        <text x={lx(s.lane + 3) + 16} y={y0 + 76} className="wr-t s">{s.rcdText}</text>
      </g>}
      {s.rcd && four.map((c, k) => <line key={c} x1={s.first ? lx(s.lane + k) : xLeft} y1={sub(c)} x2={railEnd} y2={sub(c)} stroke={COL[c]} className="wr-w" />)}
      {s.rcd && !s.first && <text x={xLeft + 2} y={sub('L1') - 6} className="wr-t s">{cut(s.rcd, 16)} (weiter)</text>}
      {!s.rcd && <text x={lx(s.lane)} y={y0 + 52} className="wr-t s">ohne gemeinsamen FI</text>}
      {s.rcd && s.branches.length === 0 && <text x={lx(s.lane + 1)} y={sub('N') + 18} className="wr-t s">noch leer</text>}
      {s.branches.map((b) => <Branch key={b.circuit.id} b={b} lx={lx} src={src} yTerm={yTerm} yPe={yPe} y0={y0} />)}
    </g>
  );
}

function Branch({ b, lx, src, yTerm, yPe, y0 }: { b: WireBranch; lx: (l: number) => number; src: (c: 'L1' | 'L2' | 'L3' | 'N') => number; yTerm: number; yPe: number; y0: number }) {
  const n = b.phases.length, xN = lx(b.lane + n), xPe = lx(b.lane + n + 1), yC = y0 + 176, mid = (lx(b.lane) + xPe) / 2;
  const rcbo = !!b.circuit.rcbo;
  return (
    <g data-wr-branch={b.circuit.id}>
      {b.phases.map((p, k) => { const x = lx(b.lane + k); return (
        <g key={p} stroke={COL[p]} className="wr-w">
          <circle cx={x} cy={src(p)} r={2.6} fill={COL[p]} />
          <line x1={x} y1={src(p)} x2={x} y2={yC} /><Contact x={x} y={yC} color={COL[p]} /><line x1={x} y1={yC + 26} x2={x} y2={yTerm} />
          <circle cx={x} cy={yTerm} r={3} className="wr-term" />
        </g>); })}
      {n === 3 && <line x1={lx(b.lane) - 5} y1={yC + 14} x2={lx(b.lane + 2) - 5} y2={yC + 14} className="wr-link" />}
      <g stroke={COL.N} className="wr-w"><circle cx={xN} cy={src('N')} r={2.6} fill={COL.N} /><line x1={xN} y1={src('N')} x2={xN} y2={yTerm} /><circle cx={xN} cy={yTerm} r={3} className="wr-term" /></g>
      {rcbo && <ellipse cx={(lx(b.lane) + xN) / 2} cy={yC + 38} rx={(xN - lx(b.lane)) / 2 + 7} ry={5} className="wr-ring" />}
      <g stroke={COL.PE} className="wr-w pe"><line x1={xPe} y1={yTerm} x2={xPe} y2={yPe} /><circle cx={xPe} cy={yPe} r={2.6} fill={COL.PE} /><circle cx={xPe} cy={yTerm} r={3} className="wr-term" /></g>
      {b.terminals.map((t, k) => <text key={t} x={lx(b.lane + k)} y={yTerm - 7} textAnchor="middle" className="wr-t xs" style={{ fill: COL[t] }}>{t}</text>)}
      <text x={lx(b.lane) - 9} y={yC + 2} textAnchor="end" className="wr-t b" transform={`rotate(-90 ${lx(b.lane) - 9} ${yC + 2})`}>{cut(b.circuit.nr || '–', 6)} {cut(b.device, 12)}</text>
      <g transform={`translate(${mid + 3} ${yPe + 12}) rotate(55)`}>
        <text className="wr-t">{cut(b.circuit.name || '–', 20)}</text>
        <text y={12} className="wr-t s">{b.cable}</text>
      </g>
    </g>
  );
}
