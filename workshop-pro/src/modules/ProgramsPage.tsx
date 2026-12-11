import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Download, FlipHorizontal2, FlipVertical2, FolderOpen, Play, Plus, Printer, Save, Trash2, Upload, X } from 'lucide-react';
import { buildPlan, mirrorOps, OP_LABEL, parseProgramFile, programFile, type Op, type OpType, type Plan, type PlanStep, type WorkPart } from '../calc/workplan';
import { fmt, uid } from '../core/num';
import { fmtLength } from '../core/units';
import { programExists, removeProgram, saveProgram, usePrograms } from '../store/programs';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { recommendWork, WORK_TYPES } from '../calc/cutting/machines';
import { useMachines } from '../store/machines';
import { useGuide } from '../ui/useGuide';
import { MachinePark, ToolAdvice } from './cutting/MachinePark';
import { Card, Errors, Notice, NumField, PageHeader, SelectField, Tabs } from '../ui/components';
import { stepTitle } from '../ui/CalcPicker';
import { fmtDate } from '../core/date';

export const PROGRAM_MODULE = 'programme';

interface ProgState { tab: 'programm' | 'bibliothek'; qty: number; name: string; note: string; part: WorkPart; ops: Op[] }

const DEFAULTS: ProgState = {
  tab: 'programm', qty: 1, name: 'Beispiel Schrankseite', note: '',
  part: { length: 720, width: 560, thickness: 19 },
  ops: [
    { id: 'o1', type: 'lochreihe', axis: 'x', x: 48, y: 37, spacing: 32, count: 20, d: 5, depth: 13 },
    { id: 'o2', type: 'lochreihe', axis: 'x', x: 48, y: 517, spacing: 32, count: 20, d: 5, depth: 13 },
    { id: 'o3', type: 'nut', axis: 'x', pos: 540, width: 8, depth: 8, from: 0, to: 0 },
    { id: 'o4', type: 'bohrung', x: 360, y: 280, d: 8, depth: 0 },
  ],
};

function newOp(type: OpType, part: WorkPart): Op {
  const id = uid('op');
  const cx = Math.round(part.length / 2), cy = Math.round(part.width / 2);
  switch (type) {
    case 'bohrung': return { id, type, x: cx, y: cy, d: 8, depth: 0 };
    case 'lochreihe': return { id, type, axis: 'x', x: 50, y: 37, spacing: 32, count: 5, d: 5, depth: Math.min(13, Math.max(1, part.thickness - 4)) };
    case 'nut': return { id, type, axis: 'x', pos: 20, width: 8, depth: Math.round(part.thickness / 2), from: 0, to: 0 };
    case 'falz': return { id, type, edge: 'hinten', width: 10, depth: Math.round(part.thickness / 2) };
    case 'tasche': return { id, type, x: Math.max(0, cx - 50), y: Math.max(0, cy - 25), w: 100, h: 50, depth: Math.round(part.thickness / 2), toolD: 12 };
  }
}

/** Draufsicht des Werkstücks, Bezugsecke (0/0) vorn links = unten links in der Zeichnung. Maßstäblich aus den Eingaben. */
export function PartSvg({ part, plan, current, doneIds, onPick }: { part: WorkPart; plan: Plan | { shapes: Plan['shapes'] }; current?: string | null; doneIds?: Set<string>; onPick?: (id: string) => void }) {
  const { length: L, width: W } = part;
  const m = Math.max(L, W) * 0.06;
  const sw = Math.max(L, W) / 500;
  const fs = Math.max(L, W) / 32;
  return (
    <svg className="saw-svg part-svg" viewBox={`${-m} ${-m} ${L + 2 * m} ${W + 2 * m}`} role="img" aria-label={`Werkstück ${fmt(L, 1)} × ${fmt(W, 1)} mm mit ${plan.shapes.length} Bearbeitungen`}>
      <rect x={0} y={0} width={L} height={W} className="work-part" strokeWidth={sw * 1.5} />
      {plan.shapes.map(({ opId, shapes }) => (
        <g key={opId} data-op={opId} className={`op-shape ${current === opId ? 'now' : ''} ${doneIds?.has(opId) ? 'past' : ''} ${current && current !== opId ? 'dim' : ''}`} onClick={onPick ? () => onPick(opId) : undefined}>
          {shapes.map((s, i) => (s.kind === 'circle'
            ? <circle key={i} cx={s.cx} cy={W - s.cy} r={Math.max(s.r, sw * 1.5)} strokeWidth={sw} />
            : <rect key={i} x={s.x} y={W - s.y - s.h} width={s.w} height={s.h} strokeWidth={sw} />))}
        </g>
      ))}
      <g className="origin">
        <circle cx={0} cy={W} r={fs * 0.45} />
        <text x={-m * 0.15} y={W + m * 0.75} fontSize={fs} textAnchor="start">0 · Anschlag vorn links</text>
        <text x={L} y={W + m * 0.75} fontSize={fs} textAnchor="end">X → {fmt(L, 1)}</text>
        <text x={-m * 0.3} y={W / 2} fontSize={fs} textAnchor="middle" transform={`rotate(-90 ${-m * 0.3} ${W / 2})`}>Y → {fmt(W, 1)}</text>
      </g>
    </svg>
  );
}

function stepLead(s: PlanStep): string {
  return s.type === 'bohrung' || s.type === 'lochreihe' ? 'Bohren' : 'Fräsen';
}

/** Vollbild-Führung durch die Bearbeitungsschritte, wie die Sägeführung. */
function WorkGuide({ name, part, plan, qty, onClose }: { name: string; part: WorkPart; plan: Plan; qty: number; onClose: () => void }) {
  const { lengthUnit: lu } = useSettings();
  const n = plan.steps.length;
  const total = n * qty;
  const sig = useMemo(() => `programm|${qty}|${JSON.stringify([part, plan.steps.map((s) => [s.title, s.tool, s.main, s.settings])])}`, [part, plan, qty]);
  const [g, setG] = useGuide(sig, total, onClose);
  // g zählt über alle Werkstücke: Stück = g / n, Schritt = g mod n
  const piece = Math.min(qty, Math.floor(g / n) + 1);
  const i = g < total ? g % n : n;
  const step = g < total ? plan.steps[i] : null;
  const doneIds = useMemo(() => new Set(plan.steps.slice(0, i).map((s) => s.opId)), [plan, i]);
  const lastOfPiece = step !== null && i === n - 1;
  const machines = useMachines();
  const rec = step ? recommendWork(machines, step.job) : null;
  return createPortal(
    <div className="saw-guide no-print" role="dialog" aria-modal="true" aria-label={`Bearbeitungsführung ${name}`}>
      <header>
        <strong>Bearbeitung · {name || 'Werkstück'}</strong>
        <span className="muted small ellipsis">{fmtLength(part.length, lu, false)} × {fmtLength(part.width, lu, false)} × {fmtLength(part.thickness, lu)}</span>
        {qty > 1 && <span className="badge" data-piece>Stück {piece} von {qty}</span>}
        <button className="btn icon ghost" aria-label="Führung schließen" onClick={onClose}><X size={20} /></button>
      </header>
      <div className="saw-progress" aria-hidden>{plan.steps.map((s, k) => <i key={s.opId} className={k < i ? 'past' : k === i ? 'now' : ''} />)}</div>
      {step ? (
        <div className="saw-body">
          <div className="saw-view"><PartSvg part={part} plan={plan} current={step.opId} doneIds={doneIds} /></div>
          <div className="saw-panel">
            <span className="saw-kicker">Schritt {i + 1} von {n} · {stepLead(step)} · {step.title}</span>
            {(step.toolChange || (i === 0 && piece > 1)) && <div className="tool-change" data-toolchange><strong>Werkzeug einsetzen:</strong> {step.tool}</div>}
            <div className="saw-fence two">
              {step.main.map((mv) => <div key={mv.label}><span>{mv.label}</span><b data-main>{fmtLength(mv.value, lu)}</b></div>)}
            </div>
            {rec && <ToolAdvice rec={rec} count={machines.filter((m) => WORK_TYPES.includes(m.type)).length} />}
            <dl>
              {!step.toolChange && i > 0 && <><dt>Werkzeug</dt><dd>{step.tool} (bleibt eingespannt)</dd></>}
              {step.settings.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.text}</dd></div>)}
              {step.positions.length > 0 && <div><dt>Alle Positionen (X / Y in mm)</dt><dd className="pos-list">{step.positions.map((p, k) => <span key={k}>{k + 1}: {fmt(p.x, 2)} / {fmt(p.y, 2)}</span>)}</dd></div>}
            </dl>
          </div>
        </div>
      ) : <p className="saw-done"><Check size={28} /> {qty > 1 ? `Alle ${qty} Werkstücke sind fertig bearbeitet.` : `Alle ${n} Bearbeitungen sind erledigt.`}</p>}
      <footer>
        <button className="btn" disabled={g === 0} onClick={() => setG(g - 1)}><ChevronLeft size={18} /> Zurück</button>
        {g > 0 && <button className="btn" onClick={() => setG(0)}>Von vorn</button>}
        {step ? <button className="btn primary saw-next" onClick={() => setG(g + 1)}><Check size={18} /> {lastOfPiece && piece < qty ? `Erledigt – weiter mit Stück ${piece + 1}` : 'Erledigt'} <ChevronRight size={18} /></button> : <button className="btn primary saw-next" onClick={onClose}>Fertig</button>}
      </footer>
    </div>,
    document.body,
  );
}

function OpFields({ op, set }: { op: Op; set: (p: Partial<Op>) => void }) {
  const depthHelp = '0 = durchgehend';
  switch (op.type) {
    case 'bohrung':
      return <>
        <NumField label="X ab linker Kante" length value={op.x} onChange={(v) => set({ x: v })} />
        <NumField label="Y ab Vorderkante" length value={op.y} onChange={(v) => set({ y: v })} />
        <NumField label="Durchmesser" length value={op.d} onChange={(v) => set({ d: v })} />
        <NumField label="Tiefe" length value={op.depth} onChange={(v) => set({ depth: v })} help={depthHelp} />
      </>;
    case 'lochreihe':
      return <>
        <SelectField label="Richtung" value={op.axis} onChange={(v) => set({ axis: v })} options={[{ value: 'x', label: 'entlang der Länge (X)' }, { value: 'y', label: 'entlang der Breite (Y)' }]} />
        <NumField label="Erstes Loch X" length value={op.x} onChange={(v) => set({ x: v })} />
        <NumField label="Erstes Loch Y" length value={op.y} onChange={(v) => set({ y: v })} />
        <NumField label="Lochabstand" length value={op.spacing} onChange={(v) => set({ spacing: v })} />
        <NumField label="Anzahl Löcher" value={op.count} onChange={(v) => set({ count: v })} />
        <NumField label="Durchmesser" length value={op.d} onChange={(v) => set({ d: v })} />
        <NumField label="Tiefe" length value={op.depth} onChange={(v) => set({ depth: v })} help={depthHelp} />
      </>;
    case 'nut':
      return <>
        <SelectField label="Verlauf" value={op.axis} onChange={(v) => set({ axis: v })} options={[{ value: 'x', label: 'längs (parallel zur Länge)' }, { value: 'y', label: 'quer (parallel zur Breite)' }]} />
        <NumField label={op.axis === 'x' ? 'Abstand ab Vorderkante' : 'Abstand ab linker Kante'} length value={op.pos} onChange={(v) => set({ pos: v })} help="bis zur nahen Nutflanke" />
        <NumField label="Nutbreite" length value={op.width} onChange={(v) => set({ width: v })} />
        <NumField label="Nuttiefe" length value={op.depth} onChange={(v) => set({ depth: v })} />
        <NumField label="Anfang" length value={op.from} onChange={(v) => set({ from: v })} help="0 = ab Kante" />
        <NumField label="Ende" length value={op.to} onChange={(v) => set({ to: v })} help="0 = bis zur Kante" />
      </>;
    case 'falz':
      return <>
        <SelectField label="Kante" value={op.edge} onChange={(v) => set({ edge: v })} options={[{ value: 'vorn', label: 'vordere Längskante' }, { value: 'hinten', label: 'hintere Längskante' }, { value: 'links', label: 'linke Querkante' }, { value: 'rechts', label: 'rechte Querkante' }]} />
        <NumField label="Falzbreite" length value={op.width} onChange={(v) => set({ width: v })} />
        <NumField label="Falztiefe" length value={op.depth} onChange={(v) => set({ depth: v })} />
      </>;
    case 'tasche':
      return <>
        <NumField label="X ab linker Kante" length value={op.x} onChange={(v) => set({ x: v })} />
        <NumField label="Y ab Vorderkante" length value={op.y} onChange={(v) => set({ y: v })} />
        <NumField label="Länge (in X)" length value={op.w} onChange={(v) => set({ w: v })} />
        <NumField label="Breite (in Y)" length value={op.h} onChange={(v) => set({ h: v })} />
        <NumField label="Tiefe" length value={op.depth} onChange={(v) => set({ depth: v })} help={depthHelp} />
        <NumField label="Fräser Ø" length value={op.toolD} onChange={(v) => set({ toolD: v })} />
      </>;
  }
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileName = (s: string) => `${s.replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 60) || 'programm'}.wpprog.json`;

export default function ProgramsPage() {
  const { lengthUnit: lu } = useSettings();
  const { state: s, setState, patch } = useModuleState<ProgState>(PROGRAM_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<ProgState>;
    return { tab: r.tab === 'bibliothek' ? 'bibliothek' : 'programm', qty: typeof r.qty === 'number' ? r.qty : 1, name: typeof r.name === 'string' ? r.name : d.name, note: typeof r.note === 'string' ? r.note : '', part: { ...d.part, ...(r.part ?? {}) }, ops: Array.isArray(r.ops) ? r.ops : d.ops };
  });
  const programs = usePrograms();
  const plan = useMemo(() => buildPlan(s.part, s.ops), [s.part, s.ops]);
  const [guide, setGuide] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const setOp = (id: string, p: Partial<Op>) => setState((st) => ({ ...st, ops: st.ops.map((o) => (o.id === id ? ({ ...o, ...p } as Op) : o)) }));
  const setPart = (p: Partial<WorkPart>) => patch({ part: { ...s.part, ...p } });
  const nr = (op: Op) => s.ops.filter((o) => o.type === op.type).indexOf(op) + 1;
  const load = (p: { name: string; note: string; part: WorkPart; ops: Op[] }, start = false) => {
    setState((st) => ({ ...st, tab: 'programm', name: p.name, note: p.note, part: { ...p.part }, ops: p.ops.map((o) => ({ ...o, id: uid('op') })) }));
    setMsg(null);
    if (start) setGuide(true);
  };
  const qty = Number.isInteger(s.qty) && s.qty >= 1 && s.qty <= 999 ? s.qty : 1;
  // Übergabe aus dem Zuschnitt: neues, leeres Programm mit den Maßen des Teils
  const [params, setParams] = useSearchParams();
  const neu = params.get('neu');
  useEffect(() => {
    if (!neu) return;
    try {
      const x = JSON.parse(neu) as { name?: string; length?: number; width?: number; thickness?: number | null; ops?: unknown };
      // null = Angabe fehlt (wird nicht erfunden, sondern bleibt leer zum Eintragen)
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
      if (typeof x.length === 'number' && typeof x.width === 'number' && (typeof x.thickness === 'number' || x.thickness === null)) {
        const ops = Array.isArray(x.ops) ? (x.ops as Record<string, unknown>[]).filter((o) => o && o.type === 'lochreihe').map((o) => ({ id: uid('op'), type: 'lochreihe' as const, axis: o.axis === 'y' ? 'y' as const : 'x' as const, x: n(o.x), y: n(o.y), spacing: n(o.spacing), count: n(o.count), d: n(o.d), depth: n(o.depth) })) : [];
        const fromRows = ops.length > 0;
        setState((st) => ({ ...st, tab: 'programm', qty: 1, name: typeof x.name === 'string' ? x.name : 'Werkstück', note: fromRows ? 'aus Möbelbau (Lochreihe) übernommen' : 'aus Zuschnitt übernommen', part: { length: x.length!, width: x.width!, thickness: n(x.thickness) }, ops }));
        setMsg(fromRows
          ? { kind: 'ok', text: 'Seite und Lochreihen aus dem Möbelbau übernommen. Bitte noch Plattenstärke, Bohrdurchmesser und Bohrtiefe eintragen – die kennt der Lochreihen-Rechner nicht (bei „System 32“ üblich: Ø 5 mm; Tiefe nach Beschlag).' }
          : { kind: 'ok', text: 'Maße aus dem Zuschnitt übernommen – jetzt Bearbeitungen hinzufügen.' });
      }
    } catch { /* ungültiger Link – ignorieren */ }
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neu]);
  const shapesOnly = useMemo(() => ({ shapes: plan.errors.length ? [] : plan.shapes }), [plan]);

  return (
    <>
      <PageHeader moduleId={PROGRAM_MODULE} title="Werkstückprogramme" subtitle="Bohrungen, Lochreihen, Nuten, Falze und Taschen am Werkstück planen, als Programm speichern und Schritt für Schritt abarbeiten" />
      <Tabs value={s.tab} onChange={(tab) => patch({ tab })} tabs={[{ id: 'programm', label: 'Programm' }, { id: 'bibliothek', label: `Bibliothek (${programs.length})` }]} />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {s.tab === 'programm' && (
        <>
          <Card title={stepTitle(1, 'Werkstück beschreiben')} className="no-print">
            <div className="form-grid">
              <label className="field"><span className="field-label">Programmname</span><input type="text" value={s.name} onChange={(e) => patch({ name: e.target.value })} /></label>
              <NumField label="Länge (X)" length value={s.part.length} onChange={(v) => setPart({ length: v })} />
              <NumField label="Breite (Y)" length value={s.part.width} onChange={(v) => setPart({ width: v })} />
              <NumField label="Materialstärke" length value={s.part.thickness} onChange={(v) => setPart({ thickness: v })} />
              <NumField label="Stückzahl" value={s.qty} onChange={(v) => patch({ qty: v })} help={Number.isInteger(s.qty) && s.qty >= 1 && s.qty <= 999 ? 'gleiche Werkstücke nacheinander abarbeiten' : 'Bitte eine ganze Zahl von 1 bis 999 eintragen – gerechnet wird gerade mit 1 Stück.'} />
            </div>
            <label className="field"><span className="field-label">Notiz (Material, Sichtseite, Kante am Anschlag …)</span><input type="text" value={s.note} onChange={(e) => patch({ note: e.target.value })} /></label>
            <p className="muted small">Alle Maße beziehen sich auf die Bezugsecke vorn links: X entlang der Länge, Y entlang der Breite. Das Werkstück liegt mit der Bearbeitungsseite nach oben.</p>
          </Card>

          <Card title={stepTitle(2, `Bearbeitungen hinzufügen (${s.ops.length})`)} className="no-print" actions={<>{(Object.keys(OP_LABEL) as OpType[]).map((t) => <button key={t} className="btn small" onClick={() => setState((st) => ({ ...st, ops: [...st.ops, newOp(t, st.part)] }))}><Plus size={14} /> {OP_LABEL[t]}</button>)}</>}>
            {s.ops.length > 0 && (
              <div className="variants">
                <span className="muted small">Spiegeln (z. B. linke → rechte Seite):</span>
                <button className="btn small" onClick={() => setState((st) => ({ ...st, ops: mirrorOps(st.part, st.ops, 'y') }))}><FlipVertical2 size={14} /> vorn ↔ hinten</button>
                <button className="btn small" onClick={() => setState((st) => ({ ...st, ops: mirrorOps(st.part, st.ops, 'x') }))}><FlipHorizontal2 size={14} /> links ↔ rechts</button>
              </div>
            )}
            {s.ops.length === 0 && <p className="muted">Noch keine Bearbeitung. Oben Bohrung, Lochreihe, Nut, Falz oder Tasche hinzufügen.</p>}
            {s.ops.map((op) => (
              <div key={op.id} className={`subform op-row ${picked === op.id ? 'picked' : ''}`} onFocus={() => setPicked(op.id)}>
                <div className="card-head"><h3>{OP_LABEL[op.type]} {nr(op)}</h3><button className="btn icon ghost" aria-label={`${OP_LABEL[op.type]} ${nr(op)} entfernen`} onClick={() => setState((st) => ({ ...st, ops: st.ops.filter((o) => o.id !== op.id) }))}><Trash2 size={16} /></button></div>
                <div className="form-grid"><OpFields op={op} set={(p) => setOp(op.id, p)} /></div>
              </div>
            ))}
          </Card>

          <MachinePark types={WORK_TYPES} title="Meine Fräsen und Bohrmaschinen" />

          <Errors errors={plan.errors} />
          <Card
            title="Werkstück und Arbeitsplan"
            actions={<span className="no-print row-actions">
              <button className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>
              <button className="btn" data-prg-save onClick={() => { try { if (plan.errors.length) { setMsg({ kind: 'error', text: 'Das Programm hat noch Fehler (siehe rote Hinweise). Bitte erst beheben, dann speichern.' }); return; } if (programExists(s.name) && !confirm(`Es gibt schon ein Programm „${s.name.trim()}“. Durch dieses ersetzen?`)) return; saveProgram(s); setMsg({ kind: 'ok', text: `„${s.name.trim()}“ in der Bibliothek gespeichert.` }); } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); } }}><Save size={16} /> In Bibliothek speichern</button>
              <button className="btn primary" disabled={plan.steps.length === 0} onClick={() => setGuide(true)}><Play size={16} /> Bearbeitung starten{qty > 1 ? ` (${qty} Stück)` : ''}</button>
            </span>}
          >
            <p className="print-only"><strong>{s.name}</strong> · {fmtLength(s.part.length, lu, false)} × {fmtLength(s.part.width, lu, false)} × {fmtLength(s.part.thickness, lu)}{s.note ? ` · ${s.note}` : ''}</p>
            <div className="part-view"><PartSvg part={s.part} plan={shapesOnly} current={picked && s.ops.some((o) => o.id === picked) ? picked : null} onPick={setPicked} /></div>
            {plan.steps.length > 0 && (
              <div className="table-wrap">
                <table className="list">
                  <thead><tr><th>Nr.</th><th>Bearbeitung</th><th>Werkzeug</th><th>Einstellmaße</th><th>Weitere Angaben</th></tr></thead>
                  <tbody>
                    {plan.steps.map((st, k) => (
                      <tr key={st.opId} className={`pickable ${picked === st.opId ? 'current' : ''}`} onClick={() => setPicked(st.opId)}>
                        <td>{k + 1}</td><td>{st.title}</td><td>{st.toolChange ? <strong>{st.tool}</strong> : <span className="muted">wie zuvor</span>}</td>
                        <td>{st.main.map((mv) => `${mv.label} ${fmtLength(mv.value, lu)}`).join(' · ')}</td>
                        <td className="small">{st.settings.map((x) => `${x.label}: ${x.text}`).join(' · ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Notice>Der Plan prüft nur die Geometrie (liegt alles im Werkstück, Tiefe passt zur Stärke). Drehzahl, Vorschub und Zustellung liefern die Rechner „Fräsen“ und „Bohren“ bzw. der Werkzeughersteller. Die App steuert keine Maschine – die Maße werden von Hand an Anschlag und Werkzeug eingestellt.</Notice>
          </Card>
        </>
      )}

      {s.tab === 'bibliothek' && (
        <Card title="Programmbibliothek" actions={<>
          <button className="btn" onClick={() => file.current?.click()}><Upload size={16} /> Datei hochladen</button>
          <button className="btn" disabled={programs.length === 0} onClick={() => download('facilityos-programme.wpprog.json', programFile(programs))}><Download size={16} /> Alle exportieren</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const list = parseProgramFile(await f.text());
              list.forEach((p) => saveProgram(p));
              setMsg({ kind: 'ok', text: `${list.length} Programm(e) aus „${f.name}“ übernommen.` });
            } catch (err) {
              setMsg({ kind: 'error', text: (err as Error).message });
            }
          }} />
        </>}>
          {programs.length === 0 ? <p className="muted">Noch kein Programm gespeichert. Im Reiter „Programm“ ein Werkstück anlegen und „In Bibliothek speichern“ wählen – oder eine Programmdatei hochladen.</p> : (
            <ul className="plain-list">
              {programs.map((p) => (
                <li key={p.id}>
                  <span className="grow"><strong>{p.name}</strong><span className="muted small">{fmtLength(p.part.length, lu, false)} × {fmtLength(p.part.width, lu, false)} × {fmtLength(p.part.thickness, lu)} · {p.ops.length} Bearbeitung(en) · {fmtDate(p.savedAt)}{p.note ? ` · ${p.note}` : ''}</span></span>
                  <span className="row-actions">
                    <button className="btn small primary" onClick={() => load(p, true)}><Play size={14} /> Starten</button>
                    <button className="btn small" onClick={() => load(p)}><FolderOpen size={14} /> Öffnen</button>
                    <button className="btn small" onClick={() => download(fileName(p.name), programFile([p]))}><Download size={14} /> Datei</button>
                    <button className="btn icon ghost" aria-label={`${p.name} löschen`} onClick={() => { if (confirm(`Programm „${p.name}“ löschen?`)) removeProgram(p.id); }}><Trash2 size={16} /></button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small">Programme liegen lokal auf diesem Gerät und sind in der Datensicherung enthalten. Über „Datei“ lassen sie sich auf ein anderes Gerät übertragen (z. B. vom Büro-PC aufs Werkstatt-Tablet).</p>
        </Card>
      )}
      {guide && plan.steps.length > 0 && <WorkGuide name={s.name} part={s.part} plan={plan} qty={qty} onClose={() => setGuide(false)} />}
    </>
  );
}
