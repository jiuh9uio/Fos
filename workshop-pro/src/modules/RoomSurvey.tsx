import { useMemo, useState } from 'react';
import type { FloorPlan } from '../calc/floorplan';
import { cornerName, defaultSurvey, surveyPolygon, type Survey, type SurveyResult } from '../calc/roomSurvey';
import { CalcError, fmt } from '../core/num';
import { Notice, NumInput } from '../ui/components';

/** Grundriss aus dem Aufmaß (freie Form, Koordinaten in mm). */
export function surveyPlan(r: SurveyResult): FloorPlan {
  const xs = r.pts.map((p) => p.x), ys = r.pts.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  const pts = r.pts.map((p) => ({ x: p.x - x, y: p.y - y }));
  return { rooms: [{ id: 'aufmass', name: 'Raum', x: 0, y: 0, w: Math.max(...xs) - x, h: Math.max(...ys) - y, pts }], cutouts: [] };
}

export type Focus = { kind: 'wall' | 'diag' | 'check'; i: number } | null;

/** Zeichnung des Aufmaßes: Wände mit Länge, Diagonalen gestrichelt, echte Eckwinkel; das gerade bearbeitete Maß leuchtet. */
export function SurveySvg({ s, r, focus }: { s: Survey; r: SurveyResult; focus: Focus }) {
  const n = r.pts.length;
  const xs = r.pts.map((p) => p.x), ys = r.pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const big = Math.max(x1 - x0, y1 - y0), m = big * 0.17, fs = big * 0.042;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const out = (px: number, py: number, k: number) => { const dx = px - cx, dy = py - cy, l = Math.hypot(dx, dy) || 1; return [px + (dx / l) * k, py + (dy / l) * k]; };
  const A = r.pts[0];
  return (
    <svg className="rs-svg" viewBox={`${x0 - m} ${y0 - m} ${x1 - x0 + 2 * m} ${y1 - y0 + 2 * m}`} role="img" aria-label="Aufmaß des Raums">
      <polygon points={r.pts.map((p) => `${p.x},${p.y}`).join(' ')} className="rs-floor" />
      {s.diags.map((_, i) => { const p = r.pts[i + 2]; const on = focus?.kind === 'diag' && focus.i === i; return <line key={`d${i}`} x1={A.x} y1={A.y} x2={p.x} y2={p.y} className={`rs-diag ${on ? 'on' : ''}`} />; })}
      {n === 4 && <line x1={r.pts[1].x} y1={r.pts[1].y} x2={r.pts[3].x} y2={r.pts[3].y} className={`rs-diag check ${focus?.kind === 'check' ? 'on' : ''}`} />}
      {r.pts.map((p, i) => {
        const q = r.pts[(i + 1) % n], on = focus?.kind === 'wall' && focus.i === i;
        const [tx, ty] = out((p.x + q.x) / 2, (p.y + q.y) / 2, fs * 1.6);
        return (
          <g key={`w${i}`}>
            <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={`rs-wall ${on ? 'on' : ''}`} />
            <text x={tx} y={ty} fontSize={fs} className={`rs-len ${on ? 'on' : ''}`} textAnchor="middle" dominantBaseline="central">{fmt(s.walls[i] / 1000, 3)} m</text>
          </g>
        );
      })}
      {r.pts.map((p, i) => {
        const [lx, ly] = out(p.x, p.y, fs * 1.5), [ax, ay] = out(p.x, p.y, -fs * 2.6);
        const ang = r.angles[i], off = Math.abs(ang - 90) >= 0.05 && Math.abs(ang - 90) < 15;
        return (
          <g key={`c${i}`}>
            <circle cx={p.x} cy={p.y} r={fs * 0.45} className="rs-corner" />
            <text x={lx} y={ly} fontSize={fs * 1.15} className="rs-name" textAnchor="middle" dominantBaseline="central">{cornerName(i)}</text>
            <text x={ax} y={ay} fontSize={fs * 0.85} className={`rs-ang ${off ? 'off' : ''}`} textAnchor="middle" dominantBaseline="central">{fmt(ang, 1)}°</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Genaues Aufmaß Wand für Wand – für Räume, die nicht exakt rechtwinklig sind. */
export function RoomSurvey({ survey, height, onChange }: { survey: Survey; height: number; onChange: (s: Survey, plan: FloorPlan | null) => void }) {
  const [focus, setFocus] = useState<Focus>(null);
  const res = useMemo((): { value?: SurveyResult; error?: string } => {
    try { return { value: surveyPolygon(survey) }; } catch (e) { return { error: e instanceof CalcError ? e.message : 'Die Maße ergeben keinen Raum.' }; }
  }, [survey]);
  const n = survey.walls.length;
  const set = (p: Partial<Survey>) => {
    const next = { ...survey, ...p };
    let plan: FloorPlan | null = null;
    try { plan = surveyPlan(surveyPolygon(next)); } catch { /* Fehler wird angezeigt */ }
    onChange(next, plan);
  };
  const setAt = (key: 'walls' | 'diags' | 'heights', i: number, v: number) => { const arr = [...survey[key]]; arr[i] = v; set({ [key]: arr }); };
  const fx = (f: Focus) => ({ onFocus: () => setFocus(f), onBlur: () => setFocus(null) });
  return (
    <div className="rs">
      <div className="field">
        <span className="field-label">Wie viele Ecken hat der Raum?</span>
        <div className="choice-row" role="group" aria-label="Anzahl Ecken">
          {[3, 4, 5, 6, 7, 8].map((k) => <button key={k} type="button" className={`choice-btn ${n === k ? 'on' : ''}`} aria-pressed={n === k} onClick={() => { const d = defaultSurvey(k); set({ ...d, heights: [] }); }}>{k}</button>)}
        </div>
      </div>
      <Notice>So misst du: Ecken im Uhrzeigersinn mit A, B, C … benennen. Jede Wand von Ecke zu Ecke messen, dann die Diagonalen von Ecke A zu jeder anderen Ecke (Laser). Alles in gleicher Höhe messen, z. B. knapp über der Fußleiste.</Notice>
      {res.value && <SurveySvg s={survey} r={res.value} focus={focus} />}
      {res.error && <Notice kind="error">{res.error}</Notice>}
      <div className="rs-grid">
        <div>
          <h3 className="sub-h">Wände</h3>
          {survey.walls.map((w, i) => (
            <label key={i} className="rs-in" {...fx({ kind: 'wall', i })}><span>Wand {cornerName(i)}–{cornerName((i + 1) % n)}</span><NumInput length value={w} ariaLabel={`Wand ${cornerName(i)}–${cornerName((i + 1) % n)}`} onChange={(v) => setAt('walls', i, v)} /></label>
          ))}
        </div>
        <div>
          <h3 className="sub-h">Diagonalen von A</h3>
          {survey.diags.length === 0 && <p className="muted small">Beim Dreieck reichen die drei Wände.</p>}
          {survey.diags.map((d, i) => (
            <label key={i} className="rs-in" {...fx({ kind: 'diag', i })}><span>Diagonale A–{cornerName(i + 2)}</span><NumInput length value={d} ariaLabel={`Diagonale A–${cornerName(i + 2)}`} onChange={(v) => setAt('diags', i, v)} /></label>
          ))}
          {n === 4 && (
            <label className="rs-in" {...fx({ kind: 'check', i: 0 })}><span>Kontrolle: Diagonale B–D <small className="muted">(optional)</small></span><NumInput length allowEmpty value={survey.check || NaN} ariaLabel="Kontrolldiagonale B–D" onChange={(v) => set({ check: Number.isFinite(v) ? v : 0 })} /></label>
          )}
          {res.value?.checkDiff != null && <p className={`small ${Math.abs(res.value.checkDiff) <= 5 ? 'ok-text' : 'warn-text'}`} data-check>Gemessen {fmt(survey.check / 1000, 3)} m, aus den anderen Maßen {fmt(res.value.checkComputed! / 1000, 3)} m – Abweichung {fmt(Math.abs(res.value.checkDiff), 0)} mm.{Math.abs(res.value.checkDiff) > 5 ? ' Ein Maß ist vermutlich ungenau – nachmessen (Richtwert der App: ab etwa 5 mm).' : ''}</p>}
          {n > 3 && (
            <details className="rs-more">
              <summary>Einspringende Ecke (z. B. L-Form)?</summary>
              {Array.from({ length: n - 2 }, (_, j) => j + 2).map((k) => (
                <label key={k} className="check"><input type="checkbox" checked={!!survey.flips[k]} onChange={(e) => { const f = [...survey.flips]; f[k] = e.target.checked; set({ flips: f }); }} /> Ecke {cornerName(k)} liegt auf der anderen Seite</label>
              ))}
            </details>
          )}
        </div>
      </div>
      <details className="rs-more" open={survey.heights.length > 0}>
        <summary>Decke ungleich hoch? Höhe je Wand eingeben</summary>
        <label className="check"><input type="checkbox" checked={survey.heights.length === n} onChange={(e) => set({ heights: e.target.checked ? Array(n).fill(height) : [] })} /> Für jede Wand eine eigene Höhe (Mittel aus links und rechts gemessen)</label>
        {survey.heights.length === n && <div className="rs-grid">{survey.heights.map((h, i) => <label key={i} className="rs-in"><span>Höhe an Wand {cornerName(i)}–{cornerName((i + 1) % n)}</span><NumInput length value={h} ariaLabel={`Höhe Wand ${cornerName(i)}–${cornerName((i + 1) % n)}`} onChange={(v) => setAt('heights', i, v)} /></label>)}</div>}
      </details>
      {res.value && <p className="small muted">Bodenfläche {fmt(res.value.area / 1e6, 3)} m² · Eckwinkel aus dem Aufmaß gerechnet, Abweichungen von 90° sind farbig markiert.</p>}
    </div>
  );
}
