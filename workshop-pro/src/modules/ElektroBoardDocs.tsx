import { terminalPlan } from '../calc/terminalPlan';
import { useMemo, useState } from 'react';
import { caseFit, labelStrips, placeLines, singleLine } from '../calc/boardDocs';
import { boardLayout } from '../calc/boardLayout';
import { updateBoard } from '../store/distribution';
import { Board3D } from '../ui/Board3D';
import type { Board } from '../calc/distribution';
import { Card, Notice, NumField } from '../ui/components';

const PH_COL = { L1: '#7a4a1e', L2: '#16181d', L3: '#8a9099' } as const;
const cut = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/**
 * Einpoliger Übersichtsplan: Einspeisung oben, darunter die Gruppen (direkt / je Fehlerstromschutz) mit ihren Stromkreisen.
 * Vereinfachte Kästchen statt Normschaltzeichen – eine Übersicht zum Planen und Wiederfinden, kein Stromlaufplan nach Norm.
 */
/** Schaltzeichen in einpoliger Darstellung, angelehnt an DIN EN 60617 (vereinfacht): Schaltglied, Auslöser, Polzahl */
function Breaker({ x, y, poles, rcd }: { x: number; y: number; poles: number; rcd?: boolean }) {
  // Leiter läuft von (x, y) nach (x, y + 40); dazwischen das geöffnete Schaltglied
  return (
    <g className="sl-sym" data-sl-symbol={rcd ? 'rcd' : 'ls'}>
      <line x1={x} y1={y} x2={x} y2={y + 8} /><line x1={x} y1={y + 26} x2={x} y2={y + 40} />
      <line x1={x} y1={y + 26} x2={x - 9} y2={y + 9} />
      {/* Kreuz am festen Schaltstück: Leistungsschalter-Funktion */}
      <line x1={x - 3} y1={y + 5} x2={x + 3} y2={y + 11} /><line x1={x + 3} y1={y + 5} x2={x - 3} y2={y + 11} />
      {rcd
        ? <><ellipse cx={x} cy={y + 33} rx={9} ry={4} className="nofill" /><line x1={x - 9} y1={y + 33} x2={x - 14} y2={y + 33} /><line x1={x - 14} y1={y + 33} x2={x - 14} y2={y + 18} className="dash" /><line x1={x - 14} y1={y + 18} x2={x - 5} y2={y + 18} className="dash" /></>
        : <><path d={`M${x + 5},${y + 13} h7 v7 h-7`} className="nofill" /><path d={`M${x + 5},${y + 23} a4,4 0 0 1 8,0`} className="nofill" /></>}
      {/* Polzahl: Schrägstrich mit Zahl */}
      <line x1={x - 5} y1={y + 40} x2={x + 5} y2={y + 34} /><text x={x + 8} y={y + 41} className="sl-t s">{poles}</text>
    </g>
  );
}

export function BoardSingleLine({ board }: { board: Board }) {
  const [sym, setSym] = useState(false);
  const s = useMemo(() => singleLine(board), [board]);
  const PER = 12, CW = 84, LH = 250, X0 = 70, TOP = 96;
  const { places, lines } = useMemo(() => placeLines(s.groups, PER), [s]);
  const cols = Math.max(1, ...places.map((p) => p.col + p.span));
  const W = X0 + cols * CW + 20, H = TOP + lines * LH + 10;
  const busY = (line: number) => TOP + line * LH;
  return (
    <Card title="Übersichtsplan (einpolig)">
      <p className="muted small">Von oben nach unten: Zuleitung, Geräte im Einspeisefeld, dann jeder Fehlerstromschutz mit seinen Sicherungen. Unter jeder Sicherung stehen Leitung und was sie versorgt.</p>
      <p className="row-actions no-print" role="group" aria-label="Darstellung">
        <button type="button" className={`btn small ${sym ? '' : 'active'}`} data-sl-mode="einfach" onClick={() => setSym(false)}>Einfach (Kästchen)</button>
        <button type="button" className={`btn small ${sym ? 'active' : ''}`} data-sl-mode="zeichen" onClick={() => setSym(true)}>Mit Schaltzeichen</button>
      </p>
      {s.count === 0 || !places.length ? <p className="muted">Noch keine Stromkreise – erst in Schritt 2 den Verteiler bestücken.</p> : (
        <div className="table-wrap">
          <svg className="sl-svg" data-single-line viewBox={`0 0 ${W} ${H}`} style={{ minWidth: Math.min(W, 900) }} role="img" aria-label={`Übersichtsplan ${board.name}: ${s.count} Stromkreise`}>
            {/* Einspeisung */}
            <text x={28} y={14} className="sl-t b">Zuleitung</text>
            <text x={28} y={28} className="sl-t">{s.supply || 'noch nicht eingetragen (Schritt 3)'}</text>
            <line x1={18} y1={4} x2={18} y2={busY(lines - 1)} className="sl-w" />
            {s.extras.map((e, i) => <g key={e} data-sl-extra><rect x={28 + i * 150} y={40} width={140} height={26} rx={5} className="sl-box x" /><text x={98 + i * 150} y={57} textAnchor="middle" className="sl-t b">{e}</text><line x1={18} y1={53} x2={28 + i * 150} y2={53} className="sl-w thin" /></g>)}
            {Array.from({ length: lines }, (_, l) => { const last = Math.max(...places.filter((p) => p.line === l).map((p) => p.col + p.span)); return <line key={l} x1={18} y1={busY(l)} x2={X0 + last * CW - CW / 2} y2={busY(l)} className="sl-w" />; })}
            {places.map((p, k) => {
              const g = s.groups[p.group], x = X0 + p.col * CW, y = busY(p.line), mid = x + (p.span * CW) / 2, subY = y + 74;
              return (
                <g key={k} data-sl-group={g.rcd || 'direkt'}>
                  <line x1={mid} y1={y} x2={mid} y2={g.rcd ? y + 18 : subY} className="sl-w" />
                  {g.rcd && sym ? <>
                    <Breaker x={mid} y={y + 18} poles={4} rcd />
                    <text x={mid + 22} y={y + 34} className="sl-t b">{cut(g.rcd, 18)}{p.first ? '' : ' (weiter)'}</text>
                    <text x={mid + 22} y={y + 48} className="sl-t s">{g.rcdText}</text>
                    <line x1={mid} y1={y + 58} x2={mid} y2={subY} className="sl-w" />
                  </> : g.rcd ? <>
                    <rect x={mid - 62} y={y + 18} width={124} height={38} rx={6} className="sl-box rcd" />
                    <text x={mid} y={y + 34} textAnchor="middle" className="sl-t b">{cut(g.rcd, 18)}{p.first ? '' : ' (weiter)'}</text>
                    <text x={mid} y={y + 48} textAnchor="middle" className="sl-t s">{g.rcdText}</text>
                    <line x1={mid} y1={y + 56} x2={mid} y2={subY} className="sl-w" />
                  </> : <text x={mid + 6} y={y + 40} className="sl-t s">ohne gemeinsamen FI</text>}
                  {p.branches.length > 0 && <line x1={x + CW / 2} y1={subY} x2={x + (p.branches.length - 0.5) * CW} y2={subY} className="sl-w" />}
                  {p.branches.length === 0 && <text x={mid} y={subY + 16} textAnchor="middle" className="sl-t s">noch leer</text>}
                  {p.branches.map((b, i) => {
                    const cx = x + i * CW + CW / 2;
                    return (
                      <g key={b.circuit.id} data-sl-branch={b.circuit.id}>
                        <line x1={cx} y1={subY} x2={cx} y2={subY + 12} className="sl-w" />
                        {sym ? <>
                          <Breaker x={cx} y={subY + 12} poles={b.circuit.kind === '3' ? 3 : 1} rcd={b.circuit.rcbo} />
                          <text x={cx + 16} y={subY + 22} className="sl-t b">{cut(b.circuit.nr || '–', 7)}</text>
                          <text x={cx + 18} y={subY + 40} className="sl-t s">{cut(b.device.replace(' 3-polig', '').replace('FI/LS ', ''), 10)}</text>
                        </> : <>
                          <rect x={cx - 37} y={subY + 12} width={74} height={40} rx={6} className={`sl-box ${b.circuit.rcbo ? 'rcd' : ''}`} />
                          <text x={cx} y={subY + 28} textAnchor="middle" className="sl-t b">{cut(b.circuit.nr || '–', 9)}</text>
                          <text x={cx} y={subY + 43} textAnchor="middle" className="sl-t s">{cut(b.device, 14)}</text>
                        </>}
                        <line x1={cx} y1={subY + 52} x2={cx} y2={subY + 78} className="sl-w" />
                        {b.phases.map((ph, j) => <circle key={ph} cx={cx - (b.phases.length - 1) * 5 + j * 10} cy={subY + 62} r={4} fill={PH_COL[ph]}><title>{ph}</title></circle>)}
                        <text x={cx} y={subY + 92} textAnchor="middle" className="sl-t s">{b.phases.length === 3 ? 'L1 L2 L3' : b.phases[0]}</text>
                        <text x={cx} y={subY + 106} textAnchor="middle" className="sl-t s">{b.cable}</text>
                        <text x={cx} y={subY + 122} textAnchor="middle" className="sl-t">{cut(b.circuit.name || '–', 13)}</text>
                        {b.circuit.name.length > 13 && <text x={cx} y={subY + 135} textAnchor="middle" className="sl-t">{cut(b.circuit.name.slice(12), 13)}</text>}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>
      )}
      <Notice>{sym ? <>Die Schaltzeichen sind an DIN EN 60617 <strong>angelehnt und vereinfacht</strong> (Schaltglied mit Kreuz = Leitungsschutzschalter, mit Ring = Fehlerstromschutz, Zahl = Pole) – der Plan ist <strong>nicht normgeprüft</strong> und keine Verdrahtungsanleitung.</> : <>Vereinfachte Übersicht mit Kästchen statt Normschaltzeichen – <strong>kein Stromlaufplan nach Norm</strong> und keine Verdrahtungsanleitung.</>} Neutral- und Schutzleiter sind nicht gezeichnet. Der Außenleiter (Punkt unter der Sicherung) ist der Vorschlag aus der Lastverteilung.</Notice>
    </Card>
  );
}

/** Beschriftungsstreifen je Reihe in Originalgröße (mm). Breite je Platz und Höhe sind Eingaben – am eigenen Verteiler nachmessen. */
export function BoardLabelStrips({ board }: { board: Board }) {
  const [te, setTe] = useState(17.5), [h, setH] = useState(10);
  const strips = useMemo(() => labelStrips(board), [board]);
  const ok = te > 5 && te < 40 && h > 3 && h < 40;
  const anyDevice = strips.some((s) => s.cells.some((c) => c.kind !== 'frei'));
  return (
    <Card title="Beschriftungsstreifen">
      <p className="muted small">Ein Streifen je Reihe, passend zu den Plätzen aus Schritt 2. Ausdrucken, ausschneiden und in die Abdeckung des Verteilers schieben.</p>
      <div className="form-grid no-print">
        <NumField label="Breite je Platz (1 TE)" unit="mm" value={te} onChange={setTe} help="Vorgabe 17,5 mm – am eigenen Verteiler nachmessen" />
        <NumField label="Höhe des Streifens" unit="mm" value={h} onChange={setH} help="Beispiel 10 mm – am Beschriftungsfeld nachmessen" />
      </div>
      {!ok ? <Notice kind="warn">Bitte Breite (5–40 mm) und Höhe (3–40 mm) eintragen.</Notice> : !anyDevice ? <p className="muted">Noch keine Geräte – erst in Schritt 2 den Verteiler bestücken.</p> : (
        <div className="strip-list" data-label-strips>
          {strips.map((s) => {
            const W = s.perRow * te;
            return (
              <div key={s.row} className="strip-row">
                <span className="small muted no-print">Reihe {s.row + 1} · {s.perRow} Plätze · {String(Math.round(W * 10) / 10).replace('.', ',')} mm</span>
                <div className="table-wrap">
                  <svg data-label-strip={s.row} width={`${W}mm`} height={`${h}mm`} viewBox={`0 0 ${W} ${h}`} className="strip-svg">
                    <rect x={0} y={0} width={W} height={h} className="strip-edge" />
                    {s.cells.map((c, i) => {
                      const x = c.col * te, w = c.te * te, room = Math.max(2, Math.floor(w / (h * 0.14)));
                      return (
                        <g key={i} data-strip-cell={c.kind}>
                          {c.col > 0 && <line x1={x} y1={0} x2={x} y2={h} className="strip-cut" />}
                          <text x={x + w / 2} y={c.text ? h * 0.42 : h * 0.62} textAnchor="middle" fontSize={h * 0.34} className="strip-head">{cut(c.head, Math.max(2, Math.floor(w / (h * 0.2))))}</text>
                          {c.text && <text x={x + w / 2} y={h * 0.82} textAnchor="middle" fontSize={h * 0.25} className="strip-text">{cut(c.text, room)}</text>}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            );
          })}
          <div className="strip-row">
            <span className="small muted">Kontrollmaß: Diese Linie muss gedruckt genau 50 mm lang sein.</span>
            <svg width="50mm" height="3mm" viewBox="0 0 50 3" data-strip-check><line x1={0} y1={1.5} x2={50} y2={1.5} className="strip-edge" /><line x1={0.1} y1={0} x2={0.1} y2={3} className="strip-edge" /><line x1={49.9} y1={0} x2={49.9} y2={3} className="strip-edge" /></svg>
          </div>
        </div>
      )}
      <Notice>Im Druckdialog <strong>„Tatsächliche Größe“ bzw. 100 %</strong> wählen (nicht „an Seite anpassen“) und das Kontrollmaß nachmessen. Lange Texte werden gekürzt – kurze Namen wie „Küche“ oder „Bad OG“ passen am besten. Die Plätze folgen dem Schema aus Schritt 2; sitzen die Geräte bei dir anders, stimmt der Streifen nicht.</Notice>
    </Card>
  );
}

/** Gehäuse: Wie viele Hutschienenreihen hat der Kasten? Prüft, ob die Bestückung aus dem Baukasten hineinpasst. */
export function BoardCaseCard({ board }: { board: Board }) {
  const lay = useMemo(() => boardLayout(board), [board]);
  const rows = board.caseRows, f = rows ? caseFit(lay, rows) : null;
  return (
    <Card title="Gehäuse: Passt alles hinein?">
      <p className="muted small">Trage ein, wie viele Reihen (Hutschienen) dein Verteilerkasten hat. Die Plätze je Reihe stellst du oben am Schema ein (zurzeit {lay.perRow}).</p>
      <div className="row-actions" role="group" aria-label="Reihen im Gehäuse">
        {[1, 2, 3, 4, 5, 6].map((n) => <button key={n} type="button" className={`btn ${rows === n ? 'active' : ''}`} aria-pressed={rows === n} data-case-rows={n} onClick={() => updateBoard(board.id, (b) => ({ ...b, caseRows: rows === n ? undefined : n }))}>{n} {n === 1 ? 'Reihe' : 'Reihen'}</button>)}
      </div>
      {!f ? <p className="muted">Noch kein Gehäuse gewählt.</p> : (
        <div data-case-fit={f.fits ? 'ok' : 'zu-klein'}>
          <Notice kind={f.fits ? undefined : 'warn'}>
            {f.fits
              ? <><strong>Passt.</strong> {f.places} Plätze ({f.rows} × {f.perRow}), davon {f.used} belegt – <strong>{f.free} frei</strong> ({Math.round(f.freeShare)} %).</>
              : <><strong>Zu klein.</strong> Das Schema braucht {f.needRows} {f.needRows === 1 ? 'Reihe' : 'Reihen'}, das Gehäuse hat {f.rows}. Größeres Gehäuse wählen oder mehr Plätze je Reihe einstellen.</>}
          </Notice>
          {f.fits && f.needRows < f.rows && <p className="small muted">{f.rows - f.needRows} {f.rows - f.needRows === 1 ? 'Reihe bleibt' : 'Reihen bleiben'} ganz frei.</p>}
        </div>
      )}
      <p className="small muted">Gezählt wird das Schema aus dem Baukasten: Jeder Fehlerstromschutz beginnt mit seinen Sicherungen in einer eigenen Reihe. Echte Gerätebreiten und der Platz für Klemmen stehen im Datenblatt des Herstellers – Reserve für später einplanen (siehe Schritt 4).</p>
    </Card>
  );
}

/** Der bestückte Verteilerkasten als drehbares 3D-Modell */
export function Board3DCard({ board }: { board: Board }) {
  const lay = useMemo(() => boardLayout(board), [board]);
  return (
    <Card title="So sieht der Verteiler aus (3D)">
      {lay.devices.length === 0 ? <p className="muted">Noch keine Geräte – erst den Verteiler bestücken.</p> : <Board3D lay={lay} caseRows={board.caseRows} label={`Verteiler ${board.name} in 3D`} />}
      <p className="small muted">Plätze und Reihen kommen aus dem Baukasten{board.caseRows ? `, das Gehäuse hat ${board.caseRows} ${board.caseRows === 1 ? 'Reihe' : 'Reihen'}` : ''}. Die Geräte sind echten Reiheneinbaugeräten nachempfunden, aber keinem bestimmten Hersteller – echte Geräte sehen etwas anders aus und sind teils breiter. Ohne Abdeckung siehst du die Leitungen: oben die Einspeisung in den Hauptschalter, links die Zuleitungen zu den FI-Schaltern, rechts die Abgänge nach oben (braun, schwarz, grau = Außenleiter, blau = Neutralleiter). Das ist eine Veranschaulichung, kein Verdrahtungsplan: Neutral- und Schutzleiter der einzelnen Stromkreise sind nicht einzeln gezeichnet. Das Anschließen ist Sache der Elektrofachkraft.</p>
    </Card>
  );
}

/** Klemmenplan: jede Klemme mit Ziel innen (Sicherung/RCD/Schiene) und außen (Leitung, Leiter) – zum Drucken. */
export function BoardTerminalPlan({ board }: { board: Board }) {
  const t = useMemo(() => terminalPlan(board), [board]);
  return (
    <Card title="Klemmenplan">
      <p className="muted small">Eine Klemmleiste {t.strip}, fortlaufend nummeriert: je Stromkreis Außenleiter, Neutralleiter und Schutzleiter. Zum Ausdrucken und Abhaken beim Anklemmen.</p>
      {t.rows.length === 0 ? <p className="muted">Noch keine Stromkreise – erst in Schritt 2 den Verteiler bestücken.</p> : (
        <div className="table-wrap">
          <table className="list" data-terminal-plan>
            <thead><tr><th>Klemme</th><th>Stromkreis</th><th>Leiter</th><th>innen an</th><th>außen</th><th>mm²</th><th className="print-only">✓</th></tr></thead>
            <tbody>{t.rows.map((r) => <tr key={r.term} data-terminal={r.term}><td><strong>{r.term}</strong></td><td>{r.circuit}</td><td>{r.conductor}</td><td>{r.inside}</td><td className="small">{r.outside}</td><td>{r.area}</td><td className="print-only">☐</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <ul className="small" data-terminal-notes>{t.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </Card>
  );
}
