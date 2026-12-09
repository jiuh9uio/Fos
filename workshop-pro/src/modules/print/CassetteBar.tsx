import { cassetteCombos, cassetteMatch, cassetteOf, cassetteText, inkLabel, setCassette } from '../../print/cassette';
import type { PrinterProfile } from '../../print/printers';
import { PT_MODELS, tapesFor } from '../../print/ptouch';
import { inkRgb, TAPE_INKS } from '../../print/signs';

const rgb = (c: number[]) => `rgb(${c.join(',')})`;

/**
 * Eingelegte Kassette eines P-touch mit einem Antippen umstellen: Breite, darunter die Farben, die es in dieser Breite gibt,
 * jeweils so eingefärbt, wie das Band aussieht. Seltene Farben stehen unter „Andere Farbe".
 */
export function CassetteBar({ printer, tube = false, help, quick = false }: { printer: PrinterProfile; /** Vorlage ist für Schrumpfschlauch */ tube?: boolean; help?: string; /** Zeile oben auf der Seite */ quick?: boolean }) {
  const cas = cassetteOf(printer), hit = cas.known ? cassetteMatch(cas) : undefined;
  const tapes = tapesFor(PT_MODELS.includes(printer.model as never) ? printer.model : PT_MODELS[0]).filter((t) => (tube ? t.kind === 'hse' : t.kind === 'tze'));
  const combos = tube ? [] : cassetteCombos(printer.ptTape);
  return (
    <div className="field cassette-bar" {...(quick ? {} : { 'data-tape-row': true })}>
      <span className="field-label">Im Drucker eingelegt: <strong className="cassette-chip" data-cassette-now style={cas.known && !tube ? { background: rgb(inkRgb(cas.tape)), color: rgb(inkRgb(cas.ink)) } : undefined}>{cas.known && !tube ? cassetteText(cas) : `${String(cas.mm).replace('.', ',')} mm`}</strong></span>
      <span className="small muted">Andere Kassette drin? Einfach antippen:</span>
      <div className="variants" data-cassette-widths>{tapes.map((t) => <button key={t.mm} type="button" className={`btn small ${printer.ptTape === t.mm ? 'active' : ''}`} aria-pressed={printer.ptTape === t.mm} data-tape={t.mm} onClick={() => setCassette(printer, { mm: t.mm })}>{t.name}</button>)}</div>
      {!tube && <>
        {combos.length > 0 && <div className="variants" data-cassette-combos>{combos.map((c) => { const on = cas.known && cas.tape === c.tape && cas.ink === c.ink; return (
          <button key={`${c.tape}|${c.ink}`} type="button" className={`cassette-combo${on ? ' on' : ''}`} aria-pressed={on} title={c.code} data-cassette-combo={`${c.ink}-auf-${c.tape}`} style={{ background: rgb(inkRgb(c.tape)), color: rgb(inkRgb(c.ink)) }} onClick={() => setCassette(printer, { tape: c.tape, ink: c.ink })}>{inkLabel(c.ink)} auf {inkLabel(c.tape)}</button>); })}</div>}
        <details className="lib-more" data-cassette-colors><summary>Andere Farbe</summary>
          <div><span className="small muted">Bandfarbe</span><div className="variants" data-cassette-tape>{TAPE_INKS.map((c) => <button key={c.id} type="button" className={`btn small ${cas.known && cas.tape === c.id ? 'active' : ''}`} aria-pressed={cas.known && cas.tape === c.id} data-cassette-tape-col={c.id} onClick={() => setCassette(printer, { tape: c.id, ...(cas.ink === c.id ? { ink: c.id === 'schwarz' ? 'weiss' : 'schwarz' } : {}) })}><span className="ink-dot" style={{ background: rgb(c.rgb) }} /> {c.label}</button>)}</div></div>
          <div><span className="small muted">Schriftfarbe</span><div className="variants" data-cassette-ink>{TAPE_INKS.map((c) => <button key={c.id} type="button" className={`btn small ${cas.known && cas.ink === c.id ? 'active' : ''}`} aria-pressed={cas.known && cas.ink === c.id} disabled={cas.tape === c.id} data-cassette-ink-col={c.id} onClick={() => setCassette(printer, { ink: c.id })}><span className="ink-dot" style={{ background: rgb(c.rgb) }} /> {c.label}</button>)}</div></div>
        </details>
        {cas.known && <p className="small muted" data-cassette-code>{hit ? `Brother-Kassette dazu: ${hit.code}` : 'Für diese Breite und Farbe steht keine Brother-Kassette in der Liste – die Farbe gilt dann nur für die Vorschau.'}</p>}
      </>}
      {help && <span className="field-help small muted">{help}</span>}
    </div>
  );
}

/** Dieselbe Umstellung als eine Zeile zum Aufklappen – oben auf der Druckseite. */
export function CassetteQuick({ printer }: { printer: PrinterProfile }) {
  const cas = cassetteOf(printer);
  return (
    <details className="card cassette-quick no-print" data-cassette-quick>
      <summary>Im Drucker eingelegt: <strong className="cassette-chip" style={cas.known ? { background: rgb(inkRgb(cas.tape)), color: rgb(inkRgb(cas.ink)) } : undefined}>{cas.known ? cassetteText(cas) : `${String(cas.mm).replace('.', ',')} mm – Farbe noch nicht gewählt`}</strong> <span className="btn small">Kassette wechseln</span></summary>
      <CassetteBar quick printer={printer} help="Breite und Farbe gelten für alle Etiketten und Vorschauen, bis du sie wieder änderst." />
    </details>
  );
}
