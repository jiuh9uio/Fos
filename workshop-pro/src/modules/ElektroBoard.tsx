import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pin, Plus, Printer, Trash2 } from 'lucide-react';
import { balance, circuitCurrent, fixAssignment, rcdGroups, type DbCircuit, type Phase } from '../calc/distribution';
import { addBoard, newCircuit, removeBoard, updateBoard, useDistribution } from '../store/distribution';
import { Card, Field, Notice, NumInput, Stat } from '../ui/components';
import { useRooms } from '../store/rooms';
import { PrintDialog, pageApi } from '../ui/PrintDialog';
import { BoardBuilder, BoardCheckCard } from './ElektroBoardBuilder';
import { BoardPrecheckCard } from './ElektroBoardPrecheck';
import { BoardEvalCard } from './ElektroBoardBewertung';
import { BoardPlanCard, BoardSupply, BoardWizard, ExtraCell, UseCell } from './ElektroBoardPlan';
import { Board3DCard, BoardCaseCard, BoardLabelStrips, BoardSingleLine, BoardTerminalPlan } from './ElektroBoardDocs';
import { BoardWiring } from './ElektroBoardWiring';
import { isBlankBoard } from '../calc/boardLayout';

type Step = 1 | 2 | 3 | 4 | 5;
const STEPS: { n: Step; label: string; hint: string }[] = [
  { n: 1, label: 'Bedarf', hint: 'Was soll dran? Das Programm schlägt die Stromkreise vor.' },
  { n: 2, label: 'Bestücken', hint: 'Geräte auf die Hutschienen setzen.' },
  { n: 3, label: 'Stromkreise', hint: 'Namen, Leistung, Leitung und Verteilung auf L1–L3.' },
  { n: 4, label: 'Prüfen', hint: 'Fehlt etwas? Hält der Verteiler die Messung?' },
  { n: 5, label: 'Unterlagen', hint: 'Übersichtsplan, Beschriftung, Material – zum Drucken.' },
];

const RATED = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63];
const AREAS = [1.5, 2.5, 4, 6, 10, 16, 25];
const de = (v: number, d = 1) => (Number.isFinite(v) ? String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',') : '–');

/** Verteiler planen: Stromkreisliste, Lastverteilung auf L1–L3, RCD-Gruppen, Beschriftung. */
export function ElektroBoard() {
  const { boards } = useDistribution();
  const rooms = useRooms();
  const [sel, setSel] = useState(''), [printing, setPrinting] = useState(false);
  const [stepRaw, setStep] = useState<Step | null>(null);
  const board = boards.find((b) => b.id === sel) ?? boards[0];
  if (!board) return (
    <Card title="Verteiler planen">
      <p>Stromkreise eines Verteilers erfassen, auf die drei Außenleiter verteilen und beschriften. Die Liste lässt sich drucken und als Etiketten ausgeben.</p>
      <p className="row-actions"><button type="button" className="btn primary" data-add-board onClick={() => setSel(addBoard('Hauptverteiler'))}><Plus size={16} /> Ersten Verteiler anlegen</button></p>
    </Card>
  );
  const b = balance(board.circuits), groups = rcdGroups(board.circuits);
  // neuer Verteiler beginnt beim Bedarf, ein bestückter beim Baukasten
  const step: Step = stepRaw ?? (isBlankBoard(board) ? 1 : 2);
  const pane = (n: Step) => (step === n ? 'area-on' : 'area-off');
  const nav = (n: Step) => (
    <div className="wiz-nav no-print">
      {n > 1 && <button type="button" className="btn big" onClick={() => setStep((n - 1) as Step)}>Zurück</button>}
      {n < 5 && <button type="button" className="btn big primary" data-board-next={n} onClick={() => setStep((n + 1) as Step)}>Weiter: {STEPS[n].label}</button>}
    </div>
  );
  const setC = (id: string, p: Partial<DbCircuit>) => updateBoard(board.id, (x) => ({ ...x, circuits: x.circuits.map((c) => (c.id === id ? { ...c, ...p } : c)) }));
  const maxI = Math.max(1, ...b.phases.map((p) => p.current));
  const autoCount = board.circuits.filter((c) => c.kind === '1' && c.phase === 'auto').length;
  return (
    <>
      <Card title="Verteiler">
        <div className="form-grid">
          {boards.length > 1 && <Field label="Verteiler wählen"><select aria-label="Verteiler wählen" value={board.id} onChange={(e) => setSel(e.target.value)}>{boards.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>}
          <Field label="Bezeichnung"><input type="text" aria-label="Bezeichnung des Verteilers" value={board.name} onChange={(e) => updateBoard(board.id, (x) => ({ ...x, name: e.target.value }))} /></Field>
        </div>
        <p className="row-actions no-print">
          <button type="button" className="btn small" onClick={() => setSel(addBoard(`Verteiler ${boards.length + 1}`))}><Plus size={15} /> Weiteren Verteiler anlegen</button>
          <button type="button" className="btn small" onClick={() => { if (confirm(`Verteiler „${board.name}“ mit allen Stromkreisen löschen?`)) { removeBoard(board.id); setSel(''); } }}><Trash2 size={15} /> Verteiler löschen</button>
        </p>
      </Card>
      <ol className="wiz-bar no-print" data-board-steps>{STEPS.map((x) => <li key={x.n}><button type="button" className={step === x.n ? 'on' : ''} aria-current={step === x.n ? 'step' : undefined} title={x.hint} data-board-step={x.n} onClick={() => setStep(x.n)}><span>{x.n}</span>{x.label}</button></li>)}</ol>
      <p className="muted no-print" data-board-hint>{STEPS[step - 1].hint}</p>
      <div className={pane(1)} data-board-pane="1">
      <BoardWizard key={board.id} board={board} />
      {nav(1)}
      </div>
      <div className={pane(2)} data-board-pane="2">
      <BoardBuilder key={`bb-${board.id}`} board={board} />
      <BoardCaseCard board={board} />
      {step === 2 && <Board3DCard board={board} />}
      {nav(2)}
      </div>
      <div className={pane(3)} data-board-pane="3">
      <Card title={`Stromkreise (${board.circuits.length})`} actions={<span className="row-actions no-print">{autoCount > 0 && <button type="button" className="btn small" data-fix-phases title="Die automatisch berechnete Verteilung fest eintragen" onClick={() => updateBoard(board.id, (x) => ({ ...x, circuits: fixAssignment(x.circuits) }))}><Pin size={15} /> Verteilung festschreiben</button>}<button type="button" className="btn small" data-add-circuit onClick={() => updateBoard(board.id, (x) => ({ ...x, circuits: [...x.circuits, newCircuit(x.circuits.length + 1)] }))}><Plus size={15} /> Stromkreis</button></span>}>
        <div className="table-wrap">
          <table className="grid board-table" data-board-table>
            <thead><tr><th>Nr.</th><th>Versorgt</th><th>Art</th><th>Außenleiter</th><th>Leistung</th><th>Schutz</th><th>RCD</th><th>Querschnitt</th><th>Strom</th><th /></tr></thead>
            <tbody>{board.circuits.map((c) => { const i = circuitCurrent(c), over = Number.isFinite(i) && Number.isFinite(c.rated) && i > c.rated + 1e-9; return (
              <Fragment key={c.id}><tr data-circuit={c.id}>
                <td><input type="text" aria-label="Nummer" className="short" value={c.nr} onChange={(e) => setC(c.id, { nr: e.target.value })} /></td>
                <td><input type="text" aria-label="Versorgt" placeholder="z. B. Küche Steckdosen" value={c.name} onChange={(e) => setC(c.id, { name: e.target.value })} /></td>
                <td><select aria-label="Art" value={c.kind} onChange={(e) => setC(c.id, { kind: e.target.value as DbCircuit['kind'] })}><option value="1">1-phasig</option><option value="3">3-phasig</option></select></td>
                <td>{c.kind === '3' ? <span className="small muted">L1 + L2 + L3</span> : <select aria-label="Außenleiter" value={c.phase} onChange={(e) => setC(c.id, { phase: e.target.value as Phase | 'auto' })}><option value="auto">auto{b.assigned[c.id] && c.phase === 'auto' ? ` → ${b.assigned[c.id]}` : ''}</option><option value="L1">L1</option><option value="L2">L2</option><option value="L3">L3</option></select>}</td>
                <td><NumInput ariaLabel="Leistung" unit="W" allowEmpty value={c.power} onChange={(v) => setC(c.id, { power: v })} /></td>
                <td className="nowrap"><select aria-label="Charakteristik" value={c.characteristic} onChange={(e) => setC(c.id, { characteristic: e.target.value as DbCircuit['characteristic'] })}>{['B', 'C', 'D'].map((x) => <option key={x}>{x}</option>)}</select><select aria-label="Nennstrom" value={Number.isFinite(c.rated) ? c.rated : ''} onChange={(e) => setC(c.id, { rated: Number(e.target.value) })}>{RATED.map((r) => <option key={r} value={r}>{r} A</option>)}</select></td>
                <td><input type="text" aria-label="RCD" className="short" placeholder="z. B. FI 1" value={c.rcd} onChange={(e) => setC(c.id, { rcd: e.target.value })} /></td>
                <td><select aria-label="Querschnitt" value={Number.isFinite(c.area) ? c.area : ''} onChange={(e) => setC(c.id, { area: Number(e.target.value) })}>{AREAS.map((a) => <option key={a} value={a}>{String(a).replace('.', ',')} mm²</option>)}</select></td>
                <td className={over ? 'bad' : ''}>{Number.isFinite(i) ? `${de(i)} A` : '–'}</td>
                <td className="no-print nowrap"><Link className="btn small icon" aria-label={`Etikett für Stromkreis ${c.nr || c.name}`} title="Sicherung beschriften" data-circuit-label to={`/drucken?vorlage=std-sicherung&satz=${encodeURIComponent(`vt:${board.id}:${c.id}`)}`}><Printer size={15} /></Link><button type="button" className="btn small icon" aria-label={`Stromkreis ${c.nr || c.name} entfernen`} onClick={() => updateBoard(board.id, (x) => ({ ...x, circuits: x.circuits.filter((y) => y.id !== c.id) }))}><Trash2 size={15} /></button></td>
              </tr>
              <tr className="board-sub" data-circuit-sub={c.id}><td colSpan={10}><span className="board-sub-row">
                <label className="bs-item"><span className="bs-label">Was hängt dran</span><UseCell c={c} set={(x) => setC(c.id, x)} /></label>
                <label className="bs-item"><span className="bs-label">Leitungslänge</span><NumInput ariaLabel="Länge" unit="m" allowEmpty value={c.length ?? NaN} onChange={(v) => setC(c.id, { length: Number.isFinite(v) && v > 0 ? v : undefined })} /></label>
                {rooms.length > 0 && <label className="bs-item"><span className="bs-label">Raum</span><select aria-label="Raum des Stromkreises" data-circuit-room value={c.roomId && rooms.some((r) => r.id === c.roomId) ? c.roomId : ''} onChange={(e) => setC(c.id, { roomId: e.target.value || undefined })}><option value="">–</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
                <ExtraCell c={c} set={(x) => setC(c.id, x)} />
              </span></td></tr></Fragment>); })}</tbody>
          </table>
        </div>
        <p className="small muted">Strom aus der Leistung mit cos φ = 1 (1-phasig ÷ 230 V, Drehstrom ÷ (1,732 · 400 V) je Außenleiter). Motoren und Geräte mit Netzteil ziehen mehr – dann die Scheinleistung (VA) eintragen.</p>
      </Card>
      <BoardSupply board={board} />
      <Card title="Lastverteilung">
        <div className="phase-bars" data-phase-bars>{b.phases.map((p) => (
          <div key={p.phase} className="phase-bar"><span className="pb-label">{p.phase}</span><span className="pb-track"><span className="pb-fill" style={{ width: `${(p.current / maxI) * 100}%` }} /></span><span className="pb-val">{de(p.current)} A · {de(p.power / 1000, 2)} kW · {p.count} Kreis(e)</span></div>
        ))}</div>
        <div className="stats">
          <Stat primary label="Unterschied größter – kleinster Außenleiter" value={`${de(b.spread)} A`} sub={`≈ ${de((b.spread * 230) / 1000, 2)} kW`} />
          <Stat label="Neutralleiterstrom (ohmsche Last)" value={`${de(b.neutral)} A`} sub="bei gleichzeitigem Betrieb aller Kreise" />
          <Stat label="Anschlusswert gesamt" value={`${de(b.totalPower / 1000, 2)} kW`} sub="Summe aller Kreise, ohne Gleichzeitigkeit" />
        </div>
        {b.issues.map((x) => <Notice key={x.id + x.text} kind={x.kind === 'warn' ? 'warn' : 'info'}>{x.text}</Notice>)}
        <ul className="hint-list small">
          <li>Ziel ist ein möglichst kleiner Unterschied zwischen L1, L2 und L3. Welche Unsymmetrie zulässig ist, steht in den Technischen Anschlussbedingungen (TAB) des Netzbetreibers.</li>
          <li>Die Summen sind Anschlusswerte: Es läuft selten alles gleichzeitig. Für die Bemessung von Hauptleitung und Vorsicherung gelten Gleichzeitigkeitsfaktoren (z. B. nach DIN 18015-1) – die rechnet dieser Planer nicht.</li>
          <li>Bei Oberschwingungen (LED-Treiber, Netzteile, Umrichter) kann der Neutralleiterstrom deutlich höher sein als hier gerechnet.</li>
        </ul>
      </Card>
      <Card title="RCD-Gruppen">
        <ul className="plain-list" data-rcd-groups>{groups.map((g) => (
          <li key={g.rcd || '-'}><span className="print-info"><strong>{g.rcd || 'ohne RCD'}</strong>{!g.rcd && <span className="badge warn">prüfen</span>}<br /><span className="small muted">{g.circuits.map((c) => [c.nr, c.name].filter(Boolean).join(' ') || 'Stromkreis').join(' · ')}</span></span></li>
        ))}</ul>
        <Notice>Zusätzlicher Schutz durch RCD mit höchstens 30 mA ist nach DIN VDE 0100-410 unter anderem für Steckdosen bis 32 A, für Endstromkreise im Außenbereich bis 32 A und in Wohnungen auch für Beleuchtungsstromkreise gefordert; in Räumen mit Badewanne oder Dusche grundsätzlich für alle Stromkreise (Ausnahmen regelt DIN VDE 0100-701). Im Einzelfall die geltende Norm heranziehen.</Notice>
        <p className="small muted">Ein RCD schützt nur, wenn N und L aller seiner Stromkreise durch ihn laufen – Neutralleiter verschiedener RCDs nie zusammenklemmen.</p>
      </Card>
      {nav(3)}
      </div>
      <div className={pane(4)} data-board-pane="4">
      <BoardEvalCard board={board} />
      <BoardCheckCard board={board} />
      <BoardPrecheckCard board={board} />
      {nav(4)}
      </div>
      <div className={pane(5)} data-board-pane="5">
      <BoardSingleLine board={board} />
      <BoardTerminalPlan board={board} />
      <BoardWiring board={board} />
      <BoardLabelStrips board={board} />
      <BoardPlanCard board={board} />
      <p className="row-actions no-print">
        <Link className="btn" to="/drucken?vorlage=std-sicherung"><Printer size={16} /> Sicherungen beschriften</Link>
        <Link className="btn" to="/drucken?vorlage=std-stromkreis"><Printer size={16} /> Stromkreis-Etiketten</Link>
        <button type="button" className="btn" data-print-board onClick={() => (pageApi()?.page ? setPrinting(true) : window.print())}><Printer size={16} /> Plan und Stromkreisliste drucken</button>
      </p>
      {nav(5)}
      </div>
      {printing && <PrintDialog title={`Stromkreisliste ${board.name}`} onClose={() => setPrinting(false)} />}
    </>
  );
}
