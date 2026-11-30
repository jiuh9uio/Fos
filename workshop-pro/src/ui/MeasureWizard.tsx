import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Play, Zap, ZapOff } from 'lucide-react';
import { overall, type IoRow, type IoVerdict } from '../calc/ioCheck';
import { MeasureArt } from './MeasureArt';

export interface WizardStep { key: string; title: string; tool: string; how: string; live: boolean; rows: IoRow[] }
const TEXT: Record<IoVerdict, string> = { io: 'i. O.', nio: 'n. i. O.', offen: 'offen' };

/**
 * Geführte Messung: „Messung starten“ → Messung 1 von n … mit Gerät, Anleitung, Skizze des Messpunkts,
 * Eingabe, Prüfwert und sofortigem Ergebnis. Am Ende eine Übersicht.
 */
export function MeasureWizard({ steps, title, input, badge, onClose }: {
  steps: WizardStep[]; title: string;
  input: (row: IoRow) => ReactNode; badge: (v: IoVerdict, big?: boolean) => ReactNode; onClose?: () => void;
}) {
  const [idx, setIdx] = useState(-1);
  const n = steps.length;
  const all = overall(steps.flatMap((s) => s.rows));
  const stepV = (s: WizardStep): IoVerdict => (s.rows.some((r) => r.verdict === 'nio') ? 'nio' : s.rows.every((r) => r.verdict === 'io') ? 'io' : 'offen');
  if (idx < 0) return (
    <div className="mw no-print" data-wizard="start">
      <p className="mw-head"><strong>{title}</strong> – {n} Messungen, Schritt für Schritt. {all !== 'offen' && <>Bisher: {badge(all)}</>}</p>
      <ol className="mw-over">{steps.map((s, k) => <li key={s.key}><button type="button" className="linklike" onClick={() => setIdx(k)}>{s.title}</button> <span className={`mw-dot ${stepV(s)}`}>{TEXT[stepV(s)]}</span></li>)}</ol>
      <p className="row-actions"><button type="button" className="btn primary" data-wizard-start onClick={() => setIdx(Math.max(0, steps.findIndex((s) => stepV(s) === 'offen')))}><Play size={16} /> {all === 'offen' ? 'Messung starten' : 'Messung fortsetzen'}</button>{onClose && <button type="button" className="btn ghost" onClick={onClose}>Schließen</button>}</p>
    </div>
  );
  const s = steps[Math.min(idx, n - 1)];
  return (
    <div className="mw no-print" data-wizard={s.key}>
      <div className="mw-progress" role="progressbar" aria-valuemin={1} aria-valuemax={n} aria-valuenow={idx + 1}><span style={{ width: `${((idx + 1) / n) * 100}%` }} /></div>
      <p className="mw-count" data-wizard-count>Messung {idx + 1} von {n}</p>
      <h4 className="mw-title">{s.title} <span className={`live-tag ${s.live ? 'on' : 'off'}`}>{s.live ? <><Zap size={13} /> unter Spannung</> : <><ZapOff size={13} /> spannungsfrei</>}</span></h4>
      <div className="mw-body">
        <MeasureArt step={s.key} />
        <div>
          <p className="mw-tool"><span className="muted small">Gerät</span><br /><strong>{s.tool}</strong></p>
          <p>{s.how}</p>
        </div>
      </div>
      {s.rows.map((r) => (
        <div key={r.key} className="guided-row" data-check={r.key}>
          {input(r)}
          <span className="small"><span className="muted">Prüfwert</span><br /><strong className="mono">{r.limit}</strong>{r.key === 'drop' && r.measured !== '–' ? <><br /><span className="muted">ergibt {r.measured}</span></> : null}</span>
          {badge(r.verdict)}
          {r.note && <span className="small muted guided-note">{r.note}</span>}
        </div>
      ))}
      <p className="row-actions mw-nav">
        <button type="button" className="btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ArrowLeft size={16} /> Zurück</button>
        {idx < n - 1
          ? <button type="button" className="btn primary" data-wizard-next onClick={() => setIdx(idx + 1)}>Nächste Messung <ArrowRight size={16} /></button>
          : <button type="button" className="btn primary" data-wizard-done onClick={() => setIdx(-1)}><Check size={16} /> Fertig – zur Übersicht</button>}
        <button type="button" className="btn ghost" onClick={() => setIdx(-1)}>Übersicht</button>
      </p>
    </div>
  );
}
