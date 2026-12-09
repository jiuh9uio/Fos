import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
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
      <span className="field-label">Jetzt eingestellt: <strong className="cassette-chip" data-cassette-set style={cas.known && !tube ? { background: rgb(inkRgb(cas.tape)), color: rgb(inkRgb(cas.ink)) } : undefined}>{cas.known && !tube ? cassetteText(cas) : `${String(cas.mm).replace('.', ',')} mm`}</strong></span>
      <span className="small muted">Breite antippen, dann die Farbe:</span>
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

/** Kassetten-Symbol in Band- und Schriftfarbe (schematisch: Gehäuse, zwei Spulen, Bandfenster). */
function CassetteIcon({ tape, ink }: { tape: string; ink: string }) {
  return (
    <svg className="cassette-icon" viewBox="0 0 44 30" width="44" height="30" aria-hidden="true">
      <rect x="1" y="1" width="42" height="28" rx="4" fill="#3a3f45" stroke="#111" strokeWidth="1.5" />
      <circle cx="13" cy="12" r="5" fill="#d9d4c7" stroke="#111" /><circle cx="31" cy="12" r="5" fill="#d9d4c7" stroke="#111" />
      <rect x="6" y="20" width="32" height="6.5" rx="1" fill={tape} stroke="#111" />
      <rect x="10" y="22.3" width="12" height="2" fill={ink} /><rect x="25" y="22.3" width="8" height="2" fill={ink} />
    </svg>
  );
}

/**
 * Kassetten-Knopf: zeigt, was eingelegt ist; Antippen öffnet ein kleines Fenster zum Umstellen von Breite und Farbe.
 * `row`: mit Beschriftung und Hinweis als Zeile im Druckdialog.
 */
export function CassetteButton({ printer, tube = false, help, row = false }: { printer: PrinterProfile; tube?: boolean; help?: string; row?: boolean }) {
  const [open, setOpen] = useState(false);
  const cas = cassetteOf(printer), col = cas.known && !tube;
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]);
  const btn = (
    <button type="button" className="cassette-btn" data-cassette-open aria-haspopup="dialog" aria-label={`Eingelegte Kassette: ${col ? cassetteText(cas) : `${cas.mm} mm`} – ändern`} onClick={() => setOpen(true)}>
      <CassetteIcon tape={col ? rgb(inkRgb(cas.tape)) : '#fff'} ink={col ? rgb(inkRgb(cas.ink)) : '#111'} />
      <span><strong data-cassette-now>{col ? cassetteText(cas) : `${String(cas.mm).replace('.', ',')} mm`}</strong><span className="small muted">Kassette wechseln</span></span>
    </button>
  );
  return (
    <>
      {row ? <div className="field cassette-row no-print" data-tape-row><span className="field-label">Im Drucker eingelegt</span>{btn}{help && <span className="field-help small muted">{help}</span>}</div> : <div className="cassette-top no-print" data-cassette-quick>{btn}</div>}
      {open && createPortal(
        <div className="palette-wrap no-print" role="dialog" aria-modal="true" aria-label="Kassette wechseln" data-cassette-dialog onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="palette cassette-dialog">
            <div className="lib-edit-head" style={{ padding: '0.8rem 1rem 0.3rem' }}><h2>Welche Kassette ist drin?</h2><button type="button" className="btn small ghost icon" aria-label="Fenster schließen" onClick={() => setOpen(false)}><X size={18} /></button></div>
            <div className="screw-dialog-body">
              <CassetteBar quick printer={printer} tube={tube} help="Gilt für alle Etiketten und Vorschauen, bis du es wieder änderst. Die Farbe kommt von der Kassette – der Drucker druckt immer einfarbig." />
              <p className="row-actions"><button type="button" className="btn primary" data-cassette-done onClick={() => setOpen(false)}>Fertig</button></p>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}
