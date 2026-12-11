import { useState } from 'react';
import { LineLaserBar } from '../ui/LineLaser';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Ruler, Save, Trash2 } from 'lucide-react';
import { DOOR_PLAN, WALL_PLAN, WINDOW_PLAN } from '../calc/guidedMeasure';
import { emptyMeasurement, figures, FLOOR_PLAN, KIND_LABEL, measureError, openingsPlaced, skewHint, targetsFor, transferDrafts, type Measurement, type MeasureKind, type MOpening } from '../calc/measure';
import { fmtDate } from '../core/date';
import { fmt, uid } from '../core/num';
import { removeMeasurement, saveMeasurement, useMeasurements } from '../store/measurements';
import { readDraft, replaceDraft } from '../store/projects';
import { useModuleState } from '../store/useModuleState';
import { Card, Field, Notice, NumInput, PageHeader, Stat } from '../ui/components';
import { stepTitle } from '../ui/CalcPicker';
import { GuidedMeasure } from './GuidedMeasure';
import { GuidedSurvey } from './GuidedSurvey';

export const MEASURE_MODULE = 'messen';
type Draft = Omit<Measurement, 'id' | 'date'> & { id?: string };
const KINDS: { id: MeasureKind; text: string }[] = [{ id: 'wand', text: 'Breite und Höhe einer Wandfläche, mit Türen und Fenstern' }, { id: 'boden', text: 'Länge und Breite einer Bodenfläche, auf Wunsch mit Winkeln' }, { id: 'raum', text: 'Boden und Raumhöhe zusammen – für Wände, Decke und Boden' }];
const numOr = (v: unknown) => (typeof v === 'number' ? v : NaN);
const clean = (raw: unknown): Draft => { const r = (raw ?? {}) as Partial<Draft>; const kind: MeasureKind = r.kind === 'boden' || r.kind === 'raum' ? r.kind : 'wand'; return { ...emptyMeasurement(kind), ...r, kind, a: numOr(r.a), b: numOr(r.b), height: numOr(r.height), d1: numOr(r.d1), d2: numOr(r.d2), openings: Array.isArray(r.openings) ? r.openings.filter((o) => !!o && typeof o === 'object').map((o) => ({ ...o, w: numOr(o.w), h: numOr(o.h) })) : [], name: r.name ?? '', note: r.note ?? '' }; };

/** Maßstäbliche Skizze des Aufmaßes mit den Hauptmaßen – wird mitgedruckt. */
export function MeasureSketch({ m }: { m: Draft }) {
  const pts = m.pts?.length ? m.pts : [{ x: 0, y: 0 }, { x: m.a, y: 0 }, { x: m.a, y: m.b }, { x: 0, y: m.b }];
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  if (!(w > 0 && h > 0)) return null;
  const pad = Math.max(w, h) * 0.14, fs = Math.max(w, h) * 0.045;
  let ox = x0 + w * 0.08;
  return (
    <svg className="sheet-svg measure-sketch" data-measure-sketch viewBox={`${x0 - pad} ${y0 - pad} ${w + 2 * pad} ${h + 2 * pad}`} role="img" aria-label={`Skizze ${KIND_LABEL[m.kind]} ${fmt(w, 0)} × ${fmt(h, 0)} mm`}>
      <polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} className="part" />
      {m.kind === 'wand' && m.openings.filter((o) => Number.isFinite(o.w) && Number.isFinite(o.h) && Number.isInteger(o.count) && o.count >= 1).flatMap((o) => Array.from({ length: o.count }, (_, k) => { const px = typeof o.x === 'number' && Number.isFinite(o.x) ? x0 + o.x + k * (o.w + w * 0.05) : ox, py = typeof o.y === 'number' && Number.isFinite(o.y) ? o.y : o.kind === 'tuer' ? 0 : 900; const r = <rect key={`${o.id}-${k}`} x={px} y={y0 + h - py - o.h} width={o.w} height={o.h} className="waste" />; ox = Math.max(ox, px + o.w + w * 0.05); return r; }))}
      <text x={x0 + w / 2} y={y0 + h + pad * 0.6} fontSize={fs} textAnchor="middle" className="dim">{fmt(w, 0)} mm</text>
      <text x={x0 - pad * 0.3} y={y0 + h / 2} fontSize={fs} textAnchor="middle" className="dim" transform={`rotate(-90 ${x0 - pad * 0.3} ${y0 + h / 2})`}>{fmt(h, 0)} mm</text>
    </svg>
  );
}

export default function MeasurePage() {
  const { state: m, patch, setState } = useModuleState<Draft>(MEASURE_MODULE, emptyMeasurement('wand'), (raw) => clean(raw));
  const saved = useMeasurements();
  const navigate = useNavigate();
  const [guide, setGuide] = useState<'' | 'maß' | 'form' | 'tuer' | 'fenster'>('');
  const [msg, setMsg] = useState('');
  const wall = m.kind === 'wand';
  const error = measureError(m);
  const f = error ? null : figures(m as Measurement);
  const hint = f ? skewHint(f) : null;
  const setOpen = (id: string, p: Partial<MOpening>) => patch({ openings: m.openings.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const addOpen = (kind: 'tuer' | 'fenster') => patch({ openings: [...m.openings, { id: uid('of'), kind, w: NaN, h: NaN, count: 1 }] }); // Maße bleiben leer: gezählt wird nur, was wirklich gemessen ist
  const store = () => { const s = saveMeasurement(m); patch({ id: s.id }); setMsg(`„${s.name || KIND_LABEL[s.kind]}“ gespeichert.`); return s; };
  const transfer = (targetId: string, path: string, label: string) => {
    try {
      const s = store();
      for (const [moduleId, draft] of transferDrafts(s, targetId, (id) => readDraft(id, null))) if (!replaceDraft(moduleId, draft, `Aufmaß „${s.name || KIND_LABEL[s.kind]}“ übernommen`)) throw new Error('Der lokale Speicher ist nicht verfügbar.');
      navigate(path);
    } catch (e) { setMsg(''); alert(`Übertragen nach „${label}“ nicht möglich: ${e instanceof Error ? e.message : e}`); }
  };
  return (
    <>
      <PageHeader moduleId={MEASURE_MODULE} title="Messen" subtitle="Wand, Boden oder Raum aufmessen – und die Maße direkt in den passenden Rechner übernehmen" />
      <LineLaserBar hint="Höhen und Fluchten beim Aufmessen übertragen" />
      <Card title={stepTitle(1, 'Was willst du messen?')} className="no-print">
        <div className="part-grid">{KINDS.map((k) => <button key={k.id} type="button" className={`part-tile ${m.kind === k.id ? 'on' : ''}`} data-measure-kind={k.id} aria-pressed={m.kind === k.id} onClick={() => { setState(() => ({ ...emptyMeasurement(k.id), name: m.name })); setGuide(''); setMsg(''); }}><strong>{KIND_LABEL[k.id]}</strong><div className="small muted">{k.text}</div></button>)}</div>
      </Card>

      <Card title={stepTitle(2, `${KIND_LABEL[m.kind]} aufmessen`)}>
        {guide === 'maß' ? <GuidedMeasure plan={wall ? WALL_PLAN : FLOOR_PLAN} onCancel={() => setGuide('')} onDone={(r) => { patch({ a: r.width ?? m.a, b: r.height ?? m.b, pts: undefined }); setGuide(''); }} />
          : guide === 'tuer' || guide === 'fenster' ? <GuidedMeasure plan={guide === 'tuer' ? DOOR_PLAN : WINDOW_PLAN} onCancel={() => setGuide('')} onDone={(r) => { patch({ openings: [...m.openings, { id: uid('of'), kind: guide, w: r.width ?? 0, h: r.height ?? 0, count: 1, x: r.x ?? 0, y: r.y ?? 0 }] }); setGuide(''); }} />
          : guide === 'form' ? <GuidedSurvey height={Number.isFinite(m.height) ? m.height : 2500} onCancel={() => setGuide('')} onDone={(r) => { const xs = r.pts.map((p) => p.x), ys = r.pts.map((p) => p.y); patch({ pts: r.pts, a: Math.round(Math.max(...xs) - Math.min(...xs)), b: Math.round(Math.max(...ys) - Math.min(...ys)), ...(m.kind === 'raum' ? { height: r.height } : {}) }); setGuide(''); }} />
            : (
              <>
                <p className="row-actions no-print">
                  <button type="button" className="btn" data-measure-guide onClick={() => setGuide('maß')}><Ruler size={16} /> Geführt messen (auch mit Laser)</button>
                  {!wall && <button type="button" className="btn" onClick={() => setGuide('form')}><Ruler size={16} /> Genaue Form mit Winkeln (Wand für Wand)</button>}
                </p>
                <div className="form-grid">
                  <Field label="Bezeichnung"><input type="text" aria-label="Bezeichnung" value={m.name} placeholder={wall ? 'z. B. Flur, linke Wand' : 'z. B. Küche'} onChange={(e) => patch({ name: e.target.value })} /></Field>
                  <Field label={wall ? 'Breite' : 'Länge'} help={m.pts?.length ? 'aus der genauen Form (größte Ausdehnung)' : undefined}><NumInput length allowEmpty ariaLabel={wall ? 'Breite' : 'Länge'} value={m.a} onChange={(v) => patch({ a: v, pts: undefined })} /></Field>
                  <Field label={wall ? 'Höhe' : 'Breite'}><NumInput length allowEmpty ariaLabel={wall ? 'Höhe' : 'Breite'} value={m.b} onChange={(v) => patch({ b: v, pts: undefined })} /></Field>
                  {m.kind === 'raum' && <Field label="Raumhöhe"><NumInput length allowEmpty ariaLabel="Raumhöhe" value={m.height} onChange={(v) => patch({ height: v })} /></Field>}
                  {!wall && !m.pts?.length && <Field label="Diagonale 1" help="optional – Kontrolle, ob der Boden rechtwinklig ist"><NumInput length allowEmpty ariaLabel="Diagonale 1" value={m.d1} onChange={(v) => patch({ d1: v })} /></Field>}
                  {!wall && !m.pts?.length && <Field label="Diagonale 2"><NumInput length allowEmpty ariaLabel="Diagonale 2" value={m.d2} onChange={(v) => patch({ d2: v })} /></Field>}
                </div>
                {m.pts?.length ? <p className="small">Genaue Form mit {m.pts.length} Ecken übernommen. <button type="button" className="btn small ghost no-print" onClick={() => patch({ pts: undefined })}>Wieder als Rechteck</button></p> : null}
                {m.kind !== 'boden' && (
                  <>
                    <h3 className="sub-h">Türen und Fenster (werden von der Wandfläche abgezogen)</h3>
                    {m.openings.map((o, k) => (
                      <span key={o.id} className="door-row" data-opening={k}>
                        <Field label="Art"><select aria-label={`Art Öffnung ${k + 1}`} value={o.kind} onChange={(e) => setOpen(o.id, { kind: e.target.value as MOpening['kind'] })}><option value="tuer">Tür</option><option value="fenster">Fenster</option></select></Field>
                        <Field label="Breite"><NumInput length allowEmpty placeholder={o.kind === 'tuer' ? 'z. B. 885' : 'z. B. 1200'} ariaLabel={`Breite Öffnung ${k + 1}`} value={o.w} onChange={(v) => setOpen(o.id, { w: v })} /></Field>
                        <Field label="Höhe"><NumInput length allowEmpty placeholder={o.kind === 'tuer' ? 'z. B. 2010' : 'z. B. 1300'} ariaLabel={`Höhe Öffnung ${k + 1}`} value={o.h} onChange={(v) => setOpen(o.id, { h: v })} /></Field>
                        <Field label="Anzahl"><NumInput ariaLabel={`Anzahl Öffnung ${k + 1}`} value={o.count} onChange={(v) => setOpen(o.id, { count: v })} /></Field>
                        {wall && <Field label="von links"><NumInput length allowEmpty ariaLabel={`Abstand links Öffnung ${k + 1}`} value={o.x ?? NaN} placeholder="Lage" onChange={(v) => setOpen(o.id, { x: Number.isFinite(v) ? v : undefined })} /></Field>}
                        {wall && <Field label="vom Boden"><NumInput length allowEmpty ariaLabel={`Abstand Boden Öffnung ${k + 1}`} value={o.y ?? NaN} placeholder={o.kind === 'fenster' ? '900' : '0'} onChange={(v) => setOpen(o.id, { y: Number.isFinite(v) ? v : undefined })} /></Field>}
                        <button type="button" className="btn icon ghost no-print" aria-label={`Öffnung ${k + 1} entfernen`} onClick={() => patch({ openings: m.openings.filter((x) => x.id !== o.id) })}><Trash2 size={16} /></button>
                      </span>
                    ))}
                    <p className="row-actions no-print"><button type="button" className="btn small" onClick={() => addOpen('tuer')}><Plus size={15} /> Tür</button><button type="button" className="btn small" onClick={() => addOpen('fenster')}><Plus size={15} /> Fenster</button>{wall && <><button type="button" className="btn small" onClick={() => setGuide('tuer')}><Ruler size={15} /> Tür geführt messen</button><button type="button" className="btn small" onClick={() => setGuide('fenster')}><Ruler size={15} /> Fenster geführt messen</button></>}</p>
                    {wall && m.openings.length > 0 && !openingsPlaced(m) && <p className="small muted" data-measure-lage>Tipp: Mit „von links“ (und beim Fenster „vom Boden“) sitzen Türen und Fenster nach dem Übertragen gleich an der richtigen Stelle – sonst setzt die App sie nebeneinander und du trägst die Lage im Rechner nach.</p>}
                  </>
                )}
                <Field label="Notiz"><input type="text" aria-label="Notiz" value={m.note} placeholder="z. B. Wand schief, Heizkörper unter dem Fenster" onChange={(e) => patch({ note: e.target.value })} /></Field>
              </>
            )}
      </Card>

      {!guide && error && <Notice>{error}</Notice>}
      {!guide && f && (
        <>
          <Card title={stepTitle(3, 'Ergebnis')}>
            <div className="stats" data-measure-result>
              <Stat primary label={wall ? 'Wandfläche' : 'Bodenfläche'} value={`${fmt(f.area, 2)} m²`} sub={wall && f.openingArea > 0 ? `ohne Öffnungen ${fmt(f.net, 2)} m²` : undefined} />
              <Stat label="Umfang" value={`${fmt(f.perimeter, 2)} m`} />
              {f.wall !== null && <Stat label="Wandfläche (ohne Öffnungen)" value={`${fmt(f.wall, 2)} m²`} />}
              {f.ceiling !== null && <Stat label="Decke" value={`${fmt(f.ceiling, 2)} m²`} />}
              {f.diagonal !== null && <Stat label="Diagonale rechnerisch" value={`${fmt(f.diagonal, 0)} mm`} sub="so lang müssten beide Diagonalen sein" />}
            </div>
            {hint && <Notice kind={hint.level === 'ok' ? 'ok' : 'warn'}>{hint.text}</Notice>}
            <MeasureSketch m={m} />
            {m.note && <p className="small">Notiz: {m.note}</p>}
            <p className="row-actions no-print"><button type="button" className="btn" data-measure-save onClick={() => store()}><Save size={16} /> Aufmaß speichern</button>{msg && <span className="small" data-measure-msg>{msg}</span>}</p>
          </Card>
          <Card title={stepTitle(4, 'Werte übertragen in …')} className="no-print">
            <p className="small muted">Angeboten wird nur, was zu einem Aufmaß „{KIND_LABEL[m.kind]}“ passt. Der bisherige Stand des Rechners wird vorher gesichert und lässt sich dort wiederherstellen.</p>
            <ul className="plain-list" data-measure-targets>{targetsFor(m.kind).map((t) => <li key={t.id}><button type="button" className="linklike grow" data-target={t.id} onClick={() => transfer(t.id, t.path, t.label)}><strong>{t.label}</strong><span className="small muted">{t.text}</span></button><ArrowRight size={18} aria-hidden /></li>)}</ul>
          </Card>
        </>
      )}

      <Card title="Gespeicherte Aufmaße" className="no-print">
        {saved.length === 0 ? <p className="muted">Noch keine. Ein Aufmaß bleibt als Entwurf erhalten; mit „Aufmaß speichern“ landet es dauerhaft in dieser Liste.</p> : (
          <ul className="plain-list" data-measure-saved>{saved.map((s) => (
            <li key={s.id}>
              <button type="button" className="linklike grow" onClick={() => { setState(() => ({ ...s })); setGuide(''); setMsg(''); }}><strong>{s.name || KIND_LABEL[s.kind]}</strong><span className="small muted">{KIND_LABEL[s.kind]} · {fmt(s.a, 0)} × {fmt(s.b, 0)} mm{s.kind === 'raum' && Number.isFinite(s.height) ? ` × ${fmt(s.height, 0)} mm hoch` : ''} · {fmtDate(s.date)}</span></button>
              <button type="button" className="btn icon ghost" aria-label={`Aufmaß ${s.name || KIND_LABEL[s.kind]} löschen`} onClick={() => { if (confirm(`Aufmaß „${s.name}“ löschen?`)) removeMeasurement(s.id); }}><Trash2 size={16} /></button>
            </li>
          ))}</ul>
        )}
      </Card>
    </>
  );
}
