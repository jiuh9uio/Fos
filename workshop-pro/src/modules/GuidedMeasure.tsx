import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Ruler } from 'lucide-react';
import { measureResult, type MeasurePlan, type MeasureResult, type MeasureStep } from '../calc/guidedMeasure';
import { Notice, NumInput } from '../ui/components';
import './projectwizard.css';

const m = (mm: number) => `${(mm / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 3 })} m`;

/** Ansicht von vorn: Wand (bzw. Nische) mit Tür/Fenster; die gerade zu messende Strecke leuchtet, gemessene sind dünn. */
function FrontSketch({ plan, step, done }: { plan: MeasurePlan; step?: MeasureStep; done: Set<string> }) {
  const W = 400, H = 260, nische = plan.sketch === 'nische';
  const door = { x: 250, y: 80, w: 80, h: 180 }, win = { x: 230, y: 70, w: 110, h: 90 };
  const part = plan.sketch === 'tuer' ? door : plan.sketch === 'fenster' ? win : null;
  const seg = (s: MeasureStep) => {
    const l = s.line;
    if (l.part && part) return l.dir === 'h' ? { x1: part.x, y1: part.y + part.h * l.at, x2: part.x + part.w, y2: part.y + part.h * l.at } : l.at < 0.3 ? { x1: part.x + part.w / 2, y1: H, x2: part.x + part.w / 2, y2: part.y + part.h } : { x1: part.x + part.w * l.at, y1: part.y, x2: part.x + part.w * l.at, y2: part.y + part.h };
    if (l.dir === 'h' && part) return { x1: 0, y1: H * l.at, x2: part.x, y2: H * l.at };
    if (l.dir === 'h') return { x1: 0, y1: H * (1 - l.at), x2: W, y2: H * (1 - l.at) };
    if (l.dir === 'v') return { x1: W * l.at, y1: H, x2: W * l.at, y2: 0 };
    return { x1: W * l.at, y1: H - 4, x2: W * l.at + 40, y2: H - 29 }; // Tiefe: am Boden von vorn nach hinten
  };
  return (
    <svg className="gs-svg" viewBox={`-30 -30 ${W + 60} ${H + 70}`} role="img" aria-label="Beispielskizze von vorn">
      {nische && <polygon points={`0,0 ${W},0 ${W + 40},-25 40,-25`} className="gs-depth" />}
      <rect x={0} y={0} width={W} height={H} className="gs-room" />
      {nische && <><line x1={W} y1={0} x2={W + 40} y2={-25} className="gs-edge" /><line x1={W} y1={H} x2={W + 40} y2={H - 25} className="gs-edge" /></>}
      {part && <rect x={part.x} y={part.y} width={part.w} height={part.h} className="gs-part" />}
      {plan.steps.filter((s) => done.has(s.key) && s !== step).map((s) => <line key={s.key} {...seg(s)} className="gs-diag done" />)}
      {step && <line {...seg(step)} className={`gs-on ${step.line.dir === 'd' ? 'diag' : ''}`} />}
      <line x1={-20} y1={H} x2={W + 50} y2={H} className="gs-floor" />
    </svg>
  );
}

/** Geführt messen: Maß für Maß mit Skizze; mit verbundenem Laser springt es von selbst weiter. */
export function GuidedMeasure({ plan, onDone, onCancel }: { plan: MeasurePlan; onDone: (r: MeasureResult) => void; onCancel: () => void }) {
  const [v, setV] = useState<Record<string, number>>({});
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const step = plan.steps[at] as MeasureStep | undefined;
  const nextRef = useRef(() => setAt((a) => a + 1));
  useEffect(() => {
    const el = box.current?.querySelector<HTMLInputElement>('input[data-length]');
    if (!el) return;
    el.focus();
    const h = (e: Event) => { if ((e as CustomEvent<number>).detail > 0) window.setTimeout(() => nextRef.current(), 400); };
    el.addEventListener('wp-laser', h);
    return () => el.removeEventListener('wp-laser', h);
  }, [at]);
  const done = new Set(Object.entries(v).filter(([, x]) => x > 0).map(([k]) => k));
  if (!step) {
    const r = measureResult(plan, v);
    const big = plan.id === 'nische' ? 'kleinste' : 'größte';
    return (
      <div className="gs" data-guided-measure="ergebnis">
        <h3 className="sub-h">{plan.title}: Ergebnis</h3>
        <p>{r.width !== undefined && <>Breite <strong>{m(r.width)}</strong> </>}{r.height !== undefined && <>· Höhe <strong>{m(r.height)}</strong> </>}{r.depth !== undefined && <>· Tiefe <strong>{m(r.depth)}</strong> </>}{r.x !== undefined && <>· von links {m(r.x)} </>}{r.y ? <>· Brüstung {m(r.y)}</> : null}</p>
        {(plan.id === 'wand' || plan.id === 'nische') && <p className="small muted">Übernommen wird jeweils das {big} Maß.</p>}
        {Math.max(r.spreadW, r.spreadH, r.spreadD) > 10 && <Notice kind="warn">Die Messstellen weichen bis zu {Math.round(Math.max(r.spreadW, r.spreadH, r.spreadD))} mm voneinander ab – {plan.id === 'nische' ? 'die Nische ist nicht gerade, beim Einbau Luft lassen bzw. ausgleichen.' : 'die Wand ist nicht gerade bzw. nicht rechtwinklig; Latten unterfüttern.'}</Notice>}
        <div className="row-actions">
          <button type="button" className="btn ghost" onClick={() => setAt(plan.steps.length - 1)}><ArrowLeft size={16} /> Zurück</button>
          <button type="button" className="btn primary" data-measure-done onClick={() => onDone(r)}><Check size={16} /> Übernehmen</button>
        </div>
      </div>
    );
  }
  const val = v[step.key] ?? NaN;
  return (
    <div className="gs" data-guided-measure={plan.id} ref={box}>
      <div className="gs-progress"><span style={{ width: `${(at / plan.steps.length) * 100}%` }} /><b>{plan.title} · Maß {at + 1} von {plan.steps.length}</b></div>
      {at === 0 && <p className="small muted">{plan.intro}</p>}
      <div className="gs-body">
        <FrontSketch plan={plan} step={step} done={done} />
        <div className="gs-ask">
          <p className="gs-now"><Ruler size={18} aria-hidden /> Miss jetzt:</p>
          <h3 className="gs-label">{step.label}</h3>
          <p className="small muted">{step.tip}</p>
          <NumInput key={at} length ariaLabel={step.label} value={val} allowEmpty onChange={(x) => setV((o) => ({ ...o, [step.key]: Number.isFinite(x) ? x : 0 }))} />
          <p className="small muted">Mit verbundenem Laser: einfach messen – es geht von selbst weiter.</p>
          <div className="row-actions">
            <button type="button" className="btn ghost" onClick={() => (at === 0 ? onCancel() : setAt(at - 1))}><ArrowLeft size={16} /> {at === 0 ? 'Abbrechen' : 'Zurück'}</button>
            <button type="button" className="btn primary" disabled={!(val > 0) && !step.optional} onClick={() => setAt(at + 1)}>{at === plan.steps.length - 1 ? 'Fertig' : 'Nächstes Maß'} <ArrowRight size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
