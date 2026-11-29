import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Ruler } from 'lucide-react';
import { autoFlips, cornerName, emptySurvey, reflexCorners, SURVEY_SHAPES, surveyPolygon, surveySteps, type Survey, type SurveyStep } from '../calc/roomSurvey';
import type { Pt } from '../calc/flooring';
import { fmt } from '../core/num';
import { Notice, NumInput } from '../ui/components';
import { SurveySvg } from './RoomSurvey';
import { Plan3D } from '../ui/Plan3D';

/** Regelmäßiges n-Eck als Beispiel für „andere Form“. */
const regular = (n: number): Pt[] => Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return { x: Math.round(2200 * Math.cos(a)), y: Math.round(2200 * Math.sin(a)) }; });
const m = (mm: number) => `${(mm / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 3 })} m`;

/** Beispielskizze: die gerade zu messende Strecke leuchtet, schon gemessene sind beschriftet. */
function ExampleSketch({ pts, step, s, small }: { pts: Pt[]; step?: SurveyStep; s?: Survey; small?: boolean }) {
  const n = pts.length;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const big = Math.max(x1 - x0, y1 - y0), pad = big * 0.28, fs = big * (small ? 0.09 : 0.05);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const out = (p: Pt, k: number) => { const dx = p.x - cx, dy = p.y - cy, l = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / l) * k, y: p.y + (dy / l) * k }; };
  const done = (k: SurveyStep['kind'], i: number) => !!s && (k === 'wall' ? s.walls[i] > 0 : k === 'diag' ? s.diags[i] > 0 : s.check > 0);
  const line = (a: number, b: number) => ({ x1: pts[a].x, y1: pts[a].y, x2: pts[b].x, y2: pts[b].y });
  const on = step && step.kind !== 'height' ? line(step.from, step.to) : null;
  return (
    <svg className={`gs-svg ${small ? 'small' : ''}`} viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`} role="img" aria-label="Beispielskizze">
      <polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} className="gs-room" />
      {!small && s && pts.slice(2, n - 1).map((_, k) => done('diag', k) && <line key={`d${k}`} {...line(0, k + 2)} className="gs-diag done" />)}
      {!small && s && pts.map((p, i) => {
        if (!done('wall', i)) return null;
        const q = pts[(i + 1) % n], mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        // Beschriftung senkrecht zur Wand nach außen (Seite vom Raummittelpunkt weg)
        let nx = -(q.y - p.y) / len, ny = (q.x - p.x) / len;
        if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
        const t = { x: mx + nx * fs * 1.1, y: my + ny * fs * 1.1 };
        return <text key={`l${i}`} x={t.x} y={t.y} fontSize={fs * 0.8} className="gs-val" textAnchor="middle" dominantBaseline="central">{m(s.walls[i])}</text>;
      })}
      {on && <line {...on} className={`gs-on ${step!.kind}`} />}
      {on && <><circle cx={on.x1} cy={on.y1} r={fs * 0.45} className="gs-from" /><circle cx={on.x2} cy={on.y2} r={fs * 0.45} className="gs-to" /></>}
      {step?.kind === 'height' && <text x={cx} y={cy} fontSize={fs * 1.1} className="gs-val" textAnchor="middle" dominantBaseline="central">↕ Boden → Decke</text>}
      {pts.map((p, i) => { const t = out(p, fs * 1.2); return <text key={i} x={t.x} y={t.y} fontSize={fs} className={`gs-corner ${on && (i === step!.from || i === step!.to) ? 'on' : ''}`} textAnchor="middle" dominantBaseline="central">{cornerName(i)}</text>; })}
    </svg>
  );
}

/**
 * Raum genau vermessen – geführt: Form wählen (Beispiel), dann Maß für Maß („Miss jetzt von A nach B“) mit Skizze,
 * in der die Strecke leuchtet. Mit verbundenem Laser springt es nach jeder Messung von selbst weiter.
 */
export function GuidedSurvey({ onDone, onCancel, height: h0 = 2500 }: { onDone: (r: { survey: Survey; height: number; pts: Pt[] }) => void; onCancel: () => void; height?: number }) {
  const [shape, setShape] = useState<Pt[] | null>(null);
  const [other, setOther] = useState(7);
  const [s, setS] = useState<Survey | null>(null);
  const [height, setHeight] = useState(h0);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const steps = useMemo(() => (shape ? surveySteps(shape.length) : []), [shape]);
  const step = steps[at] as SurveyStep | undefined;
  const value = !s || !step ? 0 : step.kind === 'wall' ? s.walls[step.i] : step.kind === 'diag' ? s.diags[step.i] : step.kind === 'check' ? s.check : height;
  const setValue = (v: number) => {
    if (!s || !step) return;
    const val = Number.isFinite(v) ? v : 0;
    if (step.kind === 'height') { setHeight(val); return; }
    setS({ ...s, walls: step.kind === 'wall' ? s.walls.map((w, k) => (k === step.i ? val : w)) : s.walls, diags: step.kind === 'diag' ? s.diags.map((d, k) => (k === step.i ? val : d)) : s.diags, check: step.kind === 'check' ? val : s.check });
  };
  const start = (pts: Pt[]) => { setShape(pts); setS(emptySurvey(pts.length)); setAt(0); };
  const ok = value > 0 || step?.kind === 'check';
  const next = () => { if (ok) setAt((a) => a + 1); };
  // Laser: nach jeder Messung von selbst zum nächsten Maß
  const nextRef = useRef(next); nextRef.current = () => setAt((a) => a + 1);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLInputElement>('input[data-length]');
    if (!el) return;
    el.focus();
    const hnd = (e: Event) => { const mm = (e as CustomEvent<number>).detail; if (mm > 0) window.setTimeout(() => { nextRef.current(); }, 400); };
    el.addEventListener('wp-laser', hnd);
    return () => el.removeEventListener('wp-laser', hnd);
  }, [at, shape]);

  if (!shape || !s) return (
    <div className="gs" data-guided-survey="form">
      <h3 className="sub-h">Welche Form hat der Raum?</h3>
      <p className="small muted">Von oben betrachtet. Die Ecken heißen A, B, C … – du gehst einmal im Kreis herum.</p>
      <div className="gs-shapes">
        {SURVEY_SHAPES.map((x) => (
          <button key={x.id} type="button" className="gs-shape" data-shape={x.id} onClick={() => start(x.pts)}>
            <ExampleSketch pts={x.pts} small />
            <strong>{x.label}</strong><span className="small muted">{x.text}</span>
          </button>
        ))}
        <div className="gs-shape other">
          <ExampleSketch pts={regular(other)} small />
          <strong>Andere Form</strong>
          <label className="small">Ecken: <input type="number" min={3} max={12} value={other} aria-label="Anzahl Ecken" onChange={(e) => setOther(Math.max(3, Math.min(12, Number(e.target.value) || 3)))} /></label>
          <button type="button" className="btn small" onClick={() => start(regular(other))}>Mit {other} Ecken messen</button>
        </div>
      </div>
      <p><button type="button" className="btn ghost" onClick={onCancel}>Abbrechen</button></p>
    </div>
  );

  if (!step) {
    // fertig gemessen: Ecken legen, Ergebnis zeigen
    const t = autoFlips(s, reflexCorners(shape));
    const r = t ? (() => { try { return surveyPolygon(t); } catch { return null; } })() : null;
    return (
      <div className="gs" data-guided-survey="ergebnis">
        {r && t ? (
          <>
            <h3 className="sub-h">So sieht dein Raum aus</h3>
            <div className="gs-result"><SurveySvg s={t} r={r} focus={null} /><Plan3D rooms={[{ pts: r.pts, height }]} small label="Gemessener Raum in 3D" /></div>
            <p><strong>{fmt(r.area / 1e6, 2)} m²</strong> Boden · Höhe {m(height)}{r.checkDiff !== null ? ` · Kontrollmaß weicht ${fmt(Math.abs(r.checkDiff), 0)} mm ab` : ''}</p>
            {r.checkDiff !== null && Math.abs(r.checkDiff) > 20 && <Notice kind="warn">Die Kontrolle B–D passt nicht genau (über 2 cm). Am besten die Diagonale A–C und die Wände noch einmal messen.</Notice>}
            <div className="row-actions">
              <button type="button" className="btn ghost" onClick={() => setAt(steps.length - 1)}><ArrowLeft size={16} /> Zurück</button>
              <button type="button" className="btn primary" data-survey-done onClick={() => onDone({ survey: t, height, pts: r.pts })}><Check size={16} /> Übernehmen</button>
            </div>
          </>
        ) : (
          <>
            <Notice kind="error">Die Maße passen nicht zusammen – ein Dreieck aus Wand und Diagonale lässt sich nicht bilden. Meist ist eine Diagonale oder eine Wand verlesen.</Notice>
            <ul className="plain-list">{steps.map((x, k) => <li key={k}><span>{x.label}</span><button type="button" className="btn small" onClick={() => setAt(k)}>{x.kind === 'height' ? m(height) : m(x.kind === 'wall' ? s.walls[x.i] : x.kind === 'diag' ? s.diags[x.i] : s.check)} ändern</button></li>)}</ul>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="gs" data-guided-survey="messen" ref={box}>
      <div className="gs-progress"><span style={{ width: `${(at / steps.length) * 100}%` }} /><b>Maß {at + 1} von {steps.length}</b></div>
      <div className="gs-body">
        <ExampleSketch pts={shape} step={step} s={s} />
        <div className="gs-ask">
          <p className="gs-now"><Ruler size={18} aria-hidden /> Miss jetzt:</p>
          <h3 className="gs-label" data-survey-step={at}>{step.label}</h3>
          <p className="small muted">{step.tip}</p>
          <NumInput key={at} length ariaLabel={step.label} value={value || NaN} allowEmpty onChange={setValue} />
          <p className="small muted">Mit verbundenem Laser: einfach messen – das Programm springt von selbst weiter.</p>
          <div className="row-actions">
            <button type="button" className="btn ghost" onClick={() => (at === 0 ? setShape(null) : setAt(at - 1))}><ArrowLeft size={16} /> Zurück</button>
            <button type="button" className="btn primary" disabled={!ok} onClick={next}>{step.kind === 'check' && !(value > 0) ? 'Überspringen' : at === steps.length - 1 ? 'Fertig' : 'Nächstes Maß'} <ArrowRight size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
