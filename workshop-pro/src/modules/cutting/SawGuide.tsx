import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Rect, SheetLayout } from '../../calc/cutting/panel';
import { sawSteps, type PieceInfo, type SawStep } from '../../calc/cutting/sawGuide';
import { CalcError, fmt } from '../../core/num';
import { fmtLength } from '../../core/units';
import { useSettings } from '../../store/settings';
import { recommend, SAW_TYPES } from '../../calc/cutting/machines';
import { useMachines } from '../../store/machines';
import { useGuide } from '../../ui/useGuide';
import { ToolAdvice } from './MachinePark';
import { partColor } from './SheetSvg';

function pieceText(info: PieceInfo | null, r: Rect | null, lu: Parameters<typeof fmtLength>[1]): { title: string; sub: string } {
  if (!info || !r) return { title: 'Sägespäne', sub: 'kein Reststück' };
  const size = `${fmtLength(r.w, lu, false)} × ${fmtLength(r.h, lu)}`;
  if (info.kind === 'teil') return { title: `Teil ${info.part!.label} · ${info.part!.name}`, sub: `${size} – fertig` };
  if (info.kind === 'zwischen') return { title: `Zwischenstück mit ${info.count} ${info.count === 1 ? 'Teil' : 'Teilen'}`, sub: `${size} – beiseitelegen, wird weiter geschnitten` };
  if (info.kind === 'rest') return { title: 'Reststück', sub: `${size} – verwertbar` };
  return { title: 'Abfall', sub: size };
}

/** Zeichnung eines Schnitts: ganze Platte, aktuelles Werkstück hervorgehoben, Schnittlinie und Anschlagmaß. */
export function SawStepSvg({ sheet, step, partIndex }: { sheet: SheetLayout; step: SawStep; partIndex: (id: string) => number }) {
  const { length: L, width: W } = sheet;
  const fs = Math.max(L, W) / 45;
  const sw = Math.max(L, W) / 700;
  const { piece: pc, a, cut, horizontal } = step;
  const inPiece = (p: Rect) => p.x >= pc.x - 1e-6 && p.y >= pc.y - 1e-6 && p.x + p.w <= pc.x + pc.w + 1e-6 && p.y + p.h <= pc.y + pc.h + 1e-6;
  // Maßlinie quer zum Schnitt, von der Bezugskante des Werkstücks bis zur Schnittkante
  const dx = horizontal ? pc.x + Math.min(pc.w * 0.12, fs * 4) : pc.x;
  const dy = horizontal ? pc.y : pc.y + Math.min(pc.h * 0.12, fs * 4);
  const ex = horizontal ? dx : a.x + a.w;
  const ey = horizontal ? a.y + a.h : dy;
  return (
    <svg className="saw-svg" viewBox={`${-fs} ${-fs} ${L + 2 * fs} ${W + 2 * fs}`} role="img" aria-label={`Schnitt ${step.index + 1}: Anschlagmaß ${fmt(step.fence, 1)} mm`}>
      <rect x={0} y={0} width={L} height={W} className="sheet-bg" strokeWidth={sw} />
      {sheet.placements.map((p) => (
        <rect key={p.label} x={p.x} y={p.y} width={p.w} height={p.h} fill={partColor(partIndex(p.partId))} className={`part ${inPiece(p) ? '' : 'dim'}`} strokeWidth={sw} />
      ))}
      {sheet.placements.filter(inPiece).map((p) => (Math.min(p.w, p.h) > fs * 1.3 && Math.max(p.w, p.h) > fs * 3 ? (
        <text key={`t${p.label}`} x={p.x + p.w / 2} y={p.y + p.h / 2} fontSize={Math.min(fs, Math.min(p.w, p.h) * 0.6)} className="part-label" textAnchor="middle" dominantBaseline="central" fontWeight="700" transform={p.h > p.w * 1.3 ? `rotate(-90 ${p.x + p.w / 2} ${p.y + p.h / 2})` : undefined}>{p.label}</text>
      ) : null))}
      <rect data-piece x={pc.x} y={pc.y} width={pc.w} height={pc.h} className="saw-piece" strokeWidth={sw * 3} />
      <line data-saw-cut x1={cut.x1} y1={cut.y1} x2={cut.x2} y2={cut.y2} className="saw-cut" strokeWidth={sw * 5} />
      <g className="saw-dim">
        <line x1={dx} y1={dy} x2={ex} y2={ey} strokeWidth={sw * 2} />
        <line x1={horizontal ? dx - fs / 2 : dx} y1={horizontal ? dy : dy - fs / 2} x2={horizontal ? dx + fs / 2 : dx} y2={horizontal ? dy : dy + fs / 2} strokeWidth={sw * 2} />
        <line x1={horizontal ? ex - fs / 2 : ex} y1={horizontal ? ey : ey - fs / 2} x2={horizontal ? ex + fs / 2 : ex} y2={horizontal ? ey : ey + fs / 2} strokeWidth={sw * 2} />
        <text x={horizontal ? dx + fs * 0.7 : (dx + ex) / 2} y={horizontal ? (dy + ey) / 2 : dy + fs * 1.3} fontSize={fs * 1.25} textAnchor={horizontal ? 'start' : 'middle'} dominantBaseline="central">{fmt(step.fence, 1)}</text>
      </g>
    </svg>
  );
}

/** Vollbild-Sägeführung: ein Schnitt je Bildschirm, große Maße, Weiter/Zurück wie an einer Maschinensteuerung. */
export function SawGuide({ sheet, sheetNo, kerf, trim, thickness, partIndex, done, markDone, onClose, sig }: {
  sig: string; thickness: number; sheet: SheetLayout; sheetNo: number; kerf: number; trim: number; partIndex: (id: string) => number;
  done: Set<string>; markDone: (label: string) => void; onClose: () => void;
}) {
  const { lengthUnit: lu } = useSettings();
  const guide = useMemo(() => {
    try {
      return { steps: sawSteps(sheet, kerf, trim), error: null as string | null };
    } catch (e) {
      if (e instanceof CalcError) return { steps: [] as SawStep[], error: e.message };
      throw e;
    }
  }, [sheet, kerf, trim]);
  const n = guide.steps.length;
  // i = n bedeutet: alle Schnitte erledigt
  const [i, setI] = useGuide(`saege|${sig}`, n, onClose);
  const step = i < n ? guide.steps[i] : null;
  const finish = () => {
    if (!step) return;
    for (const info of [step.aInfo, step.bInfo]) if (info?.kind === 'teil' && !done.has(info.part!.label)) markDone(info.part!.label);
    setI(i + 1);
  };
  const machines = useMachines();
  const rec = step ? recommend(machines, { kind: 'platte', cutLength: step.horizontal ? step.piece.w : step.piece.h, fence: step.fence, pieceLong: Math.max(step.piece.w, step.piece.h), thickness }) : null;
  const a = step ? pieceText(step.aInfo, step.a, lu) : null;
  const b = step ? pieceText(step.bInfo, step.b, lu) : null;
  return createPortal(
    <div className="saw-guide no-print" role="dialog" aria-modal="true" aria-label={`Sägeführung Platte ${sheetNo}`}>
      <header>
        <strong>Sägeführung · Platte {sheetNo}</strong>
        <span className="muted small ellipsis">{sheet.stockName} {fmtLength(sheet.length, lu, false)} × {fmtLength(sheet.width, lu)}</span>
        <button className="btn icon ghost" aria-label="Sägeführung schließen" onClick={onClose}><X size={20} /></button>
      </header>
      <div className="saw-progress" aria-hidden>{guide.steps.map((s, k) => <i key={s.cut.seq} className={k < i ? 'past' : k === i ? 'now' : ''} />)}</div>
      {guide.error ? <p className="saw-done">{guide.error}</p> : step ? (
        <div className="saw-body">
          <div className="saw-view"><SawStepSvg sheet={sheet} step={step} partIndex={partIndex} /></div>
          <div className="saw-panel">
            <span className="saw-kicker">Schnitt {i + 1} von {n} · {step.horizontal ? 'Längsschnitt' : 'Querschnitt'}</span>
            <div className="saw-fence">
              <span>Anschlagmaß</span>
              <b data-fence>{fmtLength(step.fence, lu)}</b>
              <small>Fertigmaß ohne Sägefuge · Schnittlänge {fmtLength(step.horizontal ? step.piece.w : step.piece.h, lu)}</small>
            </div>
            {rec && <ToolAdvice rec={rec} count={machines.filter((m) => SAW_TYPES.includes(m.type)).length} />}
            <dl>
              <dt>Werkstück auf der Säge</dt>
              <dd>{i === 0 ? (trim > 0 ? `Ganze Platte, rundum ${fmtLength(trim, lu)} besäumt` : 'Ganze Platte') : 'Zwischenstück'} · {fmtLength(step.piece.w, lu, false)} × {fmtLength(step.piece.h, lu)}</dd>
              <dt>Am Anschlag entsteht</dt>
              <dd><strong>{a!.title}</strong><br /><span className="muted small">{a!.sub}</span></dd>
              <dt>Es bleibt</dt>
              <dd><strong>{b!.title}</strong><br /><span className="muted small">{b!.sub}</span></dd>
            </dl>
          </div>
        </div>
      ) : (
        <p className="saw-done"><Check size={28} /> Alle {n} Schnitte dieser Platte sind erledigt.</p>
      )}
      {!guide.error && (
        <footer>
          <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={18} /> Zurück</button>
          {i > 0 && <button className="btn" onClick={() => setI(0)}>Von vorn</button>}
          {step ? <button className="btn primary saw-next" onClick={finish}><Check size={18} /> Schnitt erledigt <ChevronRight size={18} /></button> : <button className="btn primary saw-next" onClick={onClose}>Fertig</button>}
        </footer>
      )}
    </div>,
    document.body,
  );
}
