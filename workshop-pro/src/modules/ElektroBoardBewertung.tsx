import { useState } from 'react';
import { BadgeCheck, CircleAlert, Info, Search, ShieldCheck, TriangleAlert } from 'lucide-react';
import { boardEvaluation, boardStamp } from '../calc/boardBewertung';
import { EVAL_META, FINDING_ORDER, type EvalState, type Finding } from '../calc/bewertung';
import type { Board } from '../calc/distribution';
import { updateBoard } from '../store/distribution';
import { Card, Field, Notice } from '../ui/components';

const BASIS: Record<Finding['basis'], string> = { Rechnung: 'aus der Rechnung', Norm: 'Norm (über Fachartikel)', Hersteller: 'Herstellerangabe', Praxis: 'übliche Praxis' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const deDate = (iso: string) => iso.split('-').reverse().join('.');
const icon = (s: EvalState) => (s === 'unzulaessig' ? <CircleAlert size={16} /> : s === 'unvollstaendig' ? <Info size={16} /> : s === 'pruefung' ? <Search size={16} /> : s === 'warnung' ? <TriangleAlert size={16} /> : s === 'geprueft' ? <ShieldCheck size={16} /> : <BadgeCheck size={16} />);

/** Gesamtbewertung des Verteilers auf der zentralen Skala – mit Freigabe-Eintrag der Fachkraft. */
export function BoardEvalCard({ board }: { board: Board }) {
  const ev = boardEvaluation(board), meta = EVAL_META[ev.state];
  const [name, setName] = useState(''), [note, setNote] = useState(''), [sure, setSure] = useState(false);
  const [showOk, setShowOk] = useState(false);
  const release = () => { if (!ev.canRelease || !name.trim() || !sure) return; updateBoard(board.id, (b) => ({ ...b, release: { name: name.trim().slice(0, 60), date: today(), stamp: boardStamp(b), ...(note.trim() ? { note: note.trim().slice(0, 200) } : {}) } })); setSure(false); };
  const revoke = () => updateBoard(board.id, (b) => { const { release: _r, ...rest } = b; return rest; });
  const shown = ev.findings.filter((f) => showOk || f.state !== 'plausibel');
  return (
    <Card title="Gesamtbewertung">
      <div data-eval data-eval-state={ev.state}>
        <p className={`ev-state ${meta.cls}`} data-eval-label><span aria-hidden>{icon(ev.state)}</span> <strong>{meta.label}</strong></p>
        <p className="small" data-eval-help>{meta.help}</p>
        <p className="bc-sum" data-eval-sum>{FINDING_ORDER.map((s, i) => <span key={s}>{i > 0 && ' · '}<strong>{ev.counts[s]}</strong> {EVAL_META[s].label}</span>)}</p>
        {ev.stale && <Notice kind="warn"><span data-eval-stale>Die Freigabe von {board.release!.name} ({deDate(board.release!.date)}) gilt nicht mehr: Die Planung wurde danach geändert. Bitte neu prüfen und freigeben.</span></Notice>}
        {ev.released && <Notice kind="ok"><span data-eval-released>Freigegeben von <strong>{board.release!.name}</strong> am {deDate(board.release!.date)}{board.release!.note ? ` – ${board.release!.note}` : ''}. Das ist ein Eintrag des Nutzers; das Programm prüft nicht, ob die Person Elektrofachkraft ist.</span></Notice>}
        <ol className="bc-list" data-eval-list>
          {shown.map((f) => (
            <li key={f.id} className={`bc-item ${EVAL_META[f.state].cls}`} data-eval-item={f.state}>
              <span className="bc-icon" aria-hidden>{icon(f.state)}</span>
              <div>
                <p className="bc-head"><strong>{f.title}</strong> <span className={`bc-badge ${EVAL_META[f.state].cls}`}>{EVAL_META[f.state].label}</span> <span className="bc-src">{BASIS[f.basis]}</span></p>
                <p className="bc-text">{f.text}</p>
              </div>
            </li>
          ))}
        </ol>
        {ev.counts.plausibel > 0 && <p className="no-print"><button type="button" className="btn small" data-eval-toggle onClick={() => setShowOk(!showOk)}>{showOk ? 'Plausible Stromkreise ausblenden' : ev.counts.plausibel === 1 ? '1 plausiblen Stromkreis zeigen' : `${ev.counts.plausibel} plausible Stromkreise zeigen`}</button></p>}
        <div className="ev-release no-print" data-eval-release>
          <h4>Freigabe durch die Elektrofachkraft</h4>
          {ev.released ? <p><button type="button" className="btn small" data-eval-revoke onClick={revoke}>Freigabe zurücknehmen</button></p> : !ev.canRelease ? (
            <p className="small muted" data-eval-blocked>Eine Freigabe lässt sich erst eintragen, wenn nichts mehr als „{EVAL_META.unzulaessig.label}“ oder „{EVAL_META.unvollstaendig.label}“ gemeldet wird.</p>
          ) : (
            <>
              <p className="small muted">Erst nach eigener Prüfung ausfüllen. Offene Punkte „Prüfung erforderlich“ und „Warnung“ bestätigt die Fachkraft mit ihrer Freigabe als beurteilt.</p>
              <div className="form-grid">
                <Field label="Name der Elektrofachkraft" help="Beispiel: Max Mustermann"><input type="text" maxLength={60} value={name} data-eval-name onChange={(e) => setName(e.target.value)} /></Field>
                <Field label="Bemerkung (freiwillig)" help="Beispiel: Risikobewertung AFDD liegt bei"><input type="text" maxLength={200} value={note} data-eval-note onChange={(e) => setNote(e.target.value)} /></Field>
              </div>
              <label className="ev-sure"><input type="checkbox" checked={sure} data-eval-sure onChange={(e) => setSure(e.target.checked)} /> <span>Ich bin Elektrofachkraft und habe diese Planung selbst geprüft.</span></label>
              <p><button type="button" className="btn primary" data-eval-do disabled={!name.trim() || !sure} onClick={release}><ShieldCheck size={16} /> Freigabe eintragen</button></p>
            </>
          )}
        </div>
        <Notice>Die Bewertung folgt festen Rechenregeln und den Richtwert-Tabellen des Programms. Sie ersetzt keine Messung an der fertigen Anlage, keine Prüfung nach den gültigen Regeln und keine fachliche Qualifikation. Fehlende Angaben werden nicht geschätzt.</Notice>
      </div>
    </Card>
  );
}
