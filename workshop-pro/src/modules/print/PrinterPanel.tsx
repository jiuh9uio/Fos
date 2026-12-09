import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { checkOnline, fitFor, type Online } from '../../print/compat';
import { consumableOf } from '../../print/consumables';
import type { LabelDoc } from '../../print/model';
import { cassetteMatch, cassetteOf, cassetteText, setCassette } from '../../print/cassette';
import { adapterOf, printerFor, usePrinters, type PrinterProfile } from '../../print/printers';
import { TAPE_INKS } from '../../print/signs';
import { PT_MODELS, ptPlan, ptTape, tapesFor } from '../../print/ptouch';
import { enqueue, printApi, STATUS_LABEL, useJobs } from '../../print/queue';
import { validateJob } from '../../print/validate';
import { Field, Notice, NumInput, useHiddenHint } from '../../ui/components';

/**
 * Drucker wählen, Druck prüfen, drucken, Ergebnis zeigen – gemeinsam für den Schnelldruck und das Geräte-Etikett.
 * `prepare` liefert beim Antippen die endgültigen Etiketten (z. B. erst nach dem Speichern ins Inventar); null = abbrechen.
 */
export function PrinterPanel({ docs, title, waitText, blockText, initialPrinter, prepare, goLabel, extraCheck }: {
  docs: LabelDoc[]; title: string; /** solange gesetzt: noch nicht druckbereit (Hinweis am Knopf) */ waitText?: string; blockText?: string;
  initialPrinter?: string; prepare?: () => LabelDoc[] | null; goLabel?: string; extraCheck?: ReactNode;
}) {
  const db = usePrinters(), jobs = useJobs();
  const [printerId, setPrinterId] = useState(initialPrinter ?? ''), [lastJob, setLastJob] = useState(''), [copies, setCopies] = useState(1);
  const [online, setOnline] = useState<Online>('unbekannt'), [err, setErr] = useState(''), [offClosed, setOffClosed] = useState(''), [jobClosed, setJobClosed] = useState('');
  const [noPrinterHidden, hideNoPrinter] = useHiddenHint('keinDrucker');
  const printer: PrinterProfile | null = db.profiles.find((p) => p.id === printerId) ?? printerFor('etikett', db);
  // Erreichbarkeit des gewählten Druckers prüfen (ohne zu drucken)
  useEffect(() => {
    let live = true;
    setOnline('unbekannt');
    if (!printer) return;
    const win = (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<{ name: string; status?: number | null }[]> } }).workshopDesktop?.listPrinters?.();
    void (win ? win.catch(() => null) : Promise.resolve(null)).then((w) => checkOnline([printer], w, printApi())).then((r) => { if (live) setOnline(r[printer.id] ?? 'unbekannt'); });
    return () => { live = false; };
  }, [printer?.id, printer?.adapter, printer?.deviceName, printer?.host]); // eslint-disable-line react-hooks/exhaustive-deps
  const job = jobs.find((j) => j.id === lastJob);
  const first = docs[0];
  const fit = printer && first ? fitFor(first, printer) : undefined;
  const issues = printer && docs.length && !waitText ? validateJob(docs, printer, consumableOf(printer.consumable)) : [];
  const blocked = issues.some((i) => i.level === 'fehler') || online === 'nein';
  // P-touch: eingelegtes Band direkt hier umstellen. Auslesen kann FacilityOS es nur über „Bluetooth direkt“, nicht über den Brother-Treiber.
  const isPt = !!printer && (printer.adapter === 'ptouch-win' || printer.adapter === 'ptouch-serial');
  const ptTapes = isPt ? tapesFor(PT_MODELS.includes(printer.model as never) ? printer.model : PT_MODELS[0]).filter((t) => (first?.tube ? t.kind === 'hse' : t.kind === 'tze')) : [];
  const needTape = isPt && first && fit?.fit === 'material' ? ptTapes.find((t) => !('error' in ptPlan(first, t))) : undefined;
  const curTape = isPt ? ptTape(printer.ptTape) : undefined;
  const cas = isPt ? cassetteOf(printer) : undefined, casHit = cas?.known ? cassetteMatch(cas) : undefined;
  const print = () => {
    if (!printer) return;
    setErr('');
    const final = prepare ? prepare() : docs;
    if (!final || !final.length) return;
    const bad = validateJob(final, printer, consumableOf(printer.consumable)).filter((i) => i.level === 'fehler');
    if (bad.length) { setErr(bad.map((b) => b.text).join(' ')); return; }
    setLastJob(enqueue({ title: `${title}${final.length > 1 ? ` (${final.length})` : ''}`, profile: printer, docs: final, copies }));
  };
  if (db.profiles.length === 0) return noPrinterHidden ? <p className="small muted" data-no-printer>Kein Drucker eingerichtet · <Link to="/drucken?reiter=drucker">Drucker einrichten</Link></p> : <Notice kind="warn" onClose={hideNoPrinter}>Noch kein Drucker eingerichtet. <Link to="/drucken?reiter=drucker">Drucker einrichten</Link></Notice>;
  return (
    <>
      <Field label="Drucker"><select aria-label="Drucker" value={printer?.id ?? ''} onChange={(e) => setPrinterId(e.target.value)}>{db.profiles.map((p) => <option key={p.id} value={p.id}>{p.name} – {adapterOf(p.adapter).label}</option>)}</select></Field>
      {isPt && printer && (
        <div className="field" data-tape-row>
          <span className="field-label">Eingelegte Kassette{cas ? <> – <strong data-cassette-now>{cas.known ? cassetteText(cas) : `${String(cas.mm).replace('.', ',')} mm`}</strong></> : null}</span>
          <div className="variants">{ptTapes.map((t) => <button key={t.mm} type="button" className={`btn small ${printer.ptTape === t.mm ? 'active' : ''}`} aria-pressed={printer.ptTape === t.mm} data-tape={t.mm} onClick={() => setCassette(printer, { mm: t.mm })}>{t.name}</button>)}</div>
          {cas && !first?.tube && <div className="cassette-colors" data-cassette-colors>
            <div><span className="small muted">Bandfarbe</span><div className="variants" data-cassette-tape>{TAPE_INKS.map((c) => <button key={c.id} type="button" className={`btn small ${cas.known && cas.tape === c.id ? 'active' : ''}`} aria-pressed={cas.known && cas.tape === c.id} data-cassette-tape-col={c.id} onClick={() => setCassette(printer, { tape: c.id, ...(cas.ink === c.id ? { ink: c.id === 'schwarz' ? 'weiss' : 'schwarz' } : {}) })}><span className="ink-dot" style={{ background: `rgb(${c.rgb.join(',')})` }} /> {c.label}</button>)}</div></div>
            <div><span className="small muted">Schriftfarbe</span><div className="variants" data-cassette-ink>{TAPE_INKS.map((c) => <button key={c.id} type="button" className={`btn small ${cas.known && cas.ink === c.id ? 'active' : ''}`} aria-pressed={cas.known && cas.ink === c.id} disabled={cas.tape === c.id} data-cassette-ink-col={c.id} onClick={() => setCassette(printer, { ink: c.id })}><span className="ink-dot" style={{ background: `rgb(${c.rgb.join(',')})` }} /> {c.label}</button>)}</div></div>
            {cas.known && <p className="small muted" data-cassette-code>{casHit ? `Brother-Kassette dazu: ${casHit.code}` : 'Für diese Breite und Farbe steht keine Brother-Kassette in der Liste – die Farbe gilt dann nur für die Vorschau.'}</p>}
          </div>}
          {needTape && <Notice kind="warn"><span data-tape-need>Diese Vorlage ist für {needTape.kind === 'hse' ? needTape.name : `Band ${needTape.name}`}, eingestellt ist {curTape ? curTape.name : '–'}. </span><button type="button" className="btn small" data-tape-switch onClick={() => setCassette(printer, { mm: needTape.mm })}>{needTape.name} ist eingelegt – umstellen</button></Notice>}
          <span className="field-help small muted">{printer.adapter === 'ptouch-win' ? 'Über den Brother-Treiber kann FacilityOS das Band nicht selbst auslesen – nach einem Kassettenwechsel hier Breite und Farbe antippen.' : '„Verbindung prüfen“ in der Einrichtung liest das Band aus; sonst hier antippen. Die Farbe liest FacilityOS nicht aus.'}</span>
        </div>
      )}
      <div className="print-check" data-print-check {...(fit && fit.fit !== 'passt' ? { 'data-print-fit': fit.fit } : {})}>
        {online === 'nein' && offClosed !== printer?.id && <Notice kind="error" onClose={() => setOffClosed(printer?.id ?? '')}>{printer?.name} ist nicht erreichbar – einschalten, verbinden und erneut wählen.</Notice>}
        {issues.map((i) => <Notice key={i.text} kind={i.level === 'fehler' ? 'error' : i.level === 'warnung' ? 'warn' : 'info'}>{i.text}</Notice>)}
        {extraCheck}
        {!waitText && docs.length > 0 && issues.length === 0 && online !== 'nein' && <Notice kind="ok">Geprüft: passt zu Drucker und Material, alles im Druckbereich.</Notice>}
      </div>
      <Field label="Kopien je Etikett"><NumInput ariaLabel="Kopien je Etikett" value={copies} onChange={(v) => setCopies(Math.max(1, Math.min(999, Math.round(v) || 1)))} /></Field>
      <button type="button" className="btn primary print-go" data-print-go disabled={!printer || docs.length === 0 || !!waitText || !!blockText || blocked} title={waitText ?? blockText ?? (blocked ? 'Erst die rot markierten Punkte beheben' : undefined)} onClick={print}><Printer size={22} /> {goLabel ?? (docs.length > 1 ? `${docs.length} Etiketten drucken` : 'Etikett drucken')}</button>
      {(waitText || blockText) && <p className="small muted" data-print-wait>{waitText ?? blockText}</p>}
      {err && <Notice kind="error" onClose={() => setErr('')}>{err}</Notice>}
      {job && jobClosed !== `${job.id}:${job.status}` && <div data-print-status={job.status}><Notice onClose={() => setJobClosed(`${job.id}:${job.status}`)} kind={job.status === 'bestaetigt' || job.status === 'uebergeben' || job.status === 'gespeichert' ? 'ok' : job.status === 'wartend' || job.status === 'laeuft' ? 'info' : 'warn'}><strong>{STATUS_LABEL[job.status]}.</strong> {job.message}{job.notes.map((n) => <div key={n} className="small">{n}</div>)}</Notice></div>}
    </>
  );
}
