import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { BEFORE_TEST, boardPrecheck, TIGHT_SHARE, type PreState } from '../calc/boardPrecheck';
import { DROP_LIMIT } from '../calc/boardPlan';
import type { Board } from '../calc/distribution';
import { EMPTY_PLAN, updateBoard } from '../store/distribution';
import { Card, Field, Notice, NumInput } from '../ui/components';

const de = (v: number, d = 2) => (Number.isFinite(v) ? (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',') : '–');
const STATE: Record<PreState, { label: string; cls: string }> = { ok: { label: 'im grünen Bereich', cls: 'ok' }, knapp: { label: 'knapp', cls: 'pruef' }, fail: { label: 'reicht nicht', cls: 'todo' }, offen: { label: 'Angabe fehlt', cls: 'info' } };

/** Mess-Vorschau: erwartete Anzeige des Installationstesters je Stromkreis, gegen den Grenzwert gestellt. */
export function BoardPrecheckCard({ board }: { board: Board }) {
  const p = boardPrecheck(board);
  const setZv = (v: number) => updateBoard(board.id, (b) => { const plan = { ...(b.plan ?? EMPTY_PLAN) }; if (Number.isFinite(v) && v > 0) plan.zv = v; else delete plan.zv; return { ...b, plan }; });
  const hasZv = Number.isFinite(p.zv);
  return (
    <Card title="Mess-Vorschau: Hält der Verteiler die Prüfung?">
      <div data-precheck>
        <p className="small muted">Die App rechnet aus Leitungslänge, Querschnitt und Sicherung aus, was der Installationstester ungefähr anzeigen wird – und ob das unter dem Grenzwert bleibt. So siehst du vor dem Bauen, wo es eng wird.</p>
        <div className="form-grid">
          <Field label="Schleifenimpedanz am Verteiler (L–PE)" help="Am Einspeisepunkt des Verteilers messen oder beim Netzbetreiber erfragen. Beispiel: 0,35 Ω"><NumInput ariaLabel="Schleifenimpedanz am Verteiler" unit="Ω" allowEmpty value={p.zv} onChange={setZv} /></Field>
        </div>
        {!board.circuits.length ? <Notice kind="info">Noch keine Stromkreise.</Notice> : <>
          <p className="bc-sum" data-precheck-sum><strong>{p.ok}</strong> im grünen Bereich · <strong>{p.tight}</strong> knapp · <strong>{p.fail}</strong> reicht nicht · <strong>{p.open}</strong> ohne Angabe</p>
          {Number.isFinite(p.zvMax) && <p className="small" data-precheck-zvmax>{p.zvMax > 0 ? <>Am Verteiler dürfen höchstens <strong>{de(p.zvMax)} Ω</strong> anliegen, damit jeder berechnete Stromkreis seinen Grenzwert hält.{hasZv ? (p.zv <= p.zvMax ? ' Dein Wert liegt darunter.' : ' Dein Wert liegt darüber.') : ' Trage oben deinen Wert ein, dann rechnet die App jeden Stromkreis durch.'}</> : <>Mindestens eine Leitung ist allein schon zu lang oder zu dünn für ihre Sicherung – unabhängig vom Wert am Verteiler.</>}</p>}
          <div className="table-wrap">
            <table className="grid" data-precheck-table>
              <thead><tr><th>Nr.</th><th>Versorgt</th><th>Schutzleiter erwartet</th><th>Schleife erwartet</th><th>Grenzwert Messung</th><th>Spannungsfall</th><th>Ergebnis</th></tr></thead>
              <tbody>{p.rows.map((r) => (
                <tr key={r.id} data-precheck-row={r.id} data-precheck-state={r.state}>
                  <td>{r.nr}</td>
                  <td>{r.name || '–'}</td>
                  <td>{Number.isFinite(r.rpe) ? `ca. ${de(r.rpe)} Ω` : '–'}</td>
                  <td>{Number.isFinite(r.zs) ? `ca. ${de(r.zs)} Ω` : Number.isFinite(r.loop) ? `Verteiler + ${de(r.loop)} Ω` : '–'}</td>
                  <td>{Number.isFinite(r.zsLimit) ? `≤ ${de(r.zsLimit)} Ω` : '–'}</td>
                  <td>{Number.isFinite(r.drop) ? `${de(r.drop, 1)} %${r.dropState === 'fail' ? ` (über ${DROP_LIMIT} %)` : ''}` : '–'}</td>
                  <td><span className={`bc-badge ${STATE[r.state].cls}`}>{STATE[r.state].label}</span>{r.betterArea !== undefined && <span className="small muted" data-precheck-better> mit {de(r.betterArea, 1)} mm² im grünen Bereich</span>}{r.missing.length > 0 && <span className="small muted"> {r.missing.join(', ')}</span>}{r.state === 'offen' && !r.missing.length && !hasZv && <span className="small muted"> Wert am Verteiler</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {p.notes.map((n) => <Notice key={n} kind="warn">{n}</Notice>)}
        </>}
        <h4 className="pre-h">Das zeigt nur die Messung – vorher durchgehen</h4>
        <ol className="pre-list" data-precheck-before>{BEFORE_TEST.map((b) => <li key={b.title}><strong>{b.title}:</strong> {b.text}</li>)}</ol>
        <p className="no-print"><Link className="btn small" to="/elektro?reiter=pruefung"><ClipboardList size={15} /> Messwerte ins Protokoll eintragen</Link></p>
        <Notice kind="info">Die Vorschau findet Auslegungsfehler: Leitung zu lang, Querschnitt zu klein, Sicherung zu groß. Sie findet keine Montagefehler wie lose oder vertauschte Adern und keine beschädigte Isolierung – deshalb nennt die App keine Trefferquote in Prozent. Gerechnet wird mit kaltem Kupfer ohne Übergangswiderstände, gleichem Querschnitt für den Schutzleiter und dem üblichen Prüffaktor 2/3; „knapp“ heißt mehr als {Math.round(TIGHT_SHARE * 100)} % des Grenzwerts (Festlegung der App). Ob die Anlage in Ordnung ist, entscheidet allein die Messung durch die Elektrofachkraft.</Notice>
      </div>
    </Card>
  );
}
