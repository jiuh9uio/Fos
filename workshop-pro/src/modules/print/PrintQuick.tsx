import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Library, Printer } from 'lucide-react';
import { checkOnline, fitFor, type Online } from '../../print/compat';
import { consumableOf } from '../../print/consumables';
import { validateJob } from '../../print/validate';
import { exampleData, hintExample, hintLabel, withExamples } from '../../print/examples';
import { LIBRARY, libraryTemplate, type LibOptions } from '../../print/library';
import { fieldsOf, resolve, type Data, type LabelTemplate } from '../../print/model';
import { adapterOf, printerFor, usePrinters } from '../../print/printers';
import { enqueue, printApi, STATUS_LABEL, useJobs } from '../../print/queue';
import { records, SOURCE_LABEL } from '../../print/sources';
import { allTemplates, useOwnTemplates } from '../../print/templates';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { LabelPreview } from './LabelPreview';

/** Schnelldruck: Vorlage antippen, Datensätze wählen, drucken. Nach der Einrichtung zwei Schritte. */
export function PrintQuick({ initialTemplate, initialRecord, initialRecords, initialPrinter, initialFree, libOptions }: { initialTemplate?: string; initialRecord?: string; initialRecords?: string[]; initialPrinter?: string; initialFree?: Data; libOptions?: LibOptions }) {
  const own = useOwnTemplates(), db = usePrinters(), jobs = useJobs();
  const templates = allTemplates(own);
  /** Kacheln zeigen eigene und Standardvorlagen; die Bibliothek wird über ihren Reiter geöffnet. */
  const known = [...templates, ...LIBRARY];
  const [tid, setTid] = useState(initialTemplate && known.some((t) => t.id === initialTemplate) ? initialTemplate : '');
  // initialRecord: ein Datensatz; mehrere (z. B. drei eben angelegte Akkus) kommen als „saetze“ mit Komma
  const [picked, setPicked] = useState<string[]>(initialRecords?.length ? initialRecords : initialRecord ? [initialRecord] : []);
  const [q, setQ] = useState(''), [copies, setCopies] = useState(1), [count, setCount] = useState(1), [start, setStart] = useState(1);
  const [free, setFree] = useState<Data>({ text: '', zeile2: '', zeile3: '', ...initialFree });
  const [printerId, setPrinterId] = useState(initialPrinter ?? ''), [lastJob, setLastJob] = useState('');
  const [online, setOnline] = useState<Online>('unbekannt');
  const first = Number.isFinite(start) ? Math.round(start) : 1;
  const found = known.find((x) => x.id === tid);
  /** Bibliotheks-Vorlage mit eigener Überschrift bzw. Bandlänge aus der Bibliothek */
  const head = libOptions?.head, bandLen = libOptions?.bandLen;
  const t: LabelTemplate | undefined = useMemo(() => (found && tid === initialTemplate && tid.startsWith('lib-') && (head !== undefined || bandLen !== undefined) ? libraryTemplate(tid, { head, bandLen }) ?? found : found), [found, tid, initialTemplate, head, bandLen]);
  const recs = useMemo(() => (t ? records(t.source) : []), [t]);
  const printer = db.profiles.find((p) => p.id === printerId) ?? printerFor('etikett', db);
  // Erreichbarkeit des gewählten Druckers prüfen (ohne zu drucken)
  useEffect(() => {
    let live = true;
    setOnline('unbekannt');
    if (!printer) return;
    const win = (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<{ name: string; status?: number | null }[]> } }).workshopDesktop?.listPrinters?.();
    void (win ? win.catch(() => null) : Promise.resolve(null)).then((w) => checkOnline([printer], w, printApi())).then((r) => { if (live) setOnline(r[printer.id] ?? 'unbekannt'); });
    return () => { live = false; };
  }, [printer?.id, printer?.adapter, printer?.deviceName, printer?.host]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = [...new Set(templates.map((x) => x.group))];
  if (!t) return (
    <Card title="Was soll gedruckt werden?">
      <p className="row-actions"><Link className="btn" to="/drucken?reiter=bibliothek"><Library size={16} /> Bibliothek mit {LIBRARY.length} fertigen Etiketten öffnen</Link></p>
      {groups.map((g) => (
        <div key={g}><h3 className="sub-h">{g}</h3>
          <div className="part-grid">{templates.filter((x) => x.group === g).map((x) => <button key={x.id} type="button" className="part-tile print-tile" data-template={x.id} onClick={() => { setTid(x.id); setPicked([]); setLastJob(''); }}><strong>{x.name}</strong><div className="small muted">{x.doc.w} × {x.doc.h} mm{x.doc.continuous ? ' · Endlosband' : ''} · {SOURCE_LABEL[x.source]}</div></button>)}</div>
        </div>
      ))}
    </Card>
  );
  const isFree = t.source === 'frei';
  const needle = q.trim().toLowerCase();
  const shown = recs.filter((r) => !needle || `${r.title} ${r.sub}`.toLowerCase().includes(needle));
  const chosen = recs.filter((r) => picked.includes(r.id));
  const usesSerial = t.doc.elements.some((e) => (e.type === 'text' ? e.text : 'data' in e ? e.data : '').includes('{{nr'));
  const docs = isFree ? Array.from({ length: usesSerial ? Math.max(1, Math.min(500, Math.round(count) || 1)) : 1 }, (_, i) => resolve(t.doc, free, i, first)) : chosen.map((r, i) => resolve(t.doc, r.data, i, first));
  const freeFields = isFree ? fieldsOf(t.doc) : [];
  const nothingTyped = isFree && freeFields.length > 0 && freeFields.every((f) => !(free[f] ?? '').trim());
  /** Vorschau: was gedruckt wird; solange nichts eingetragen bzw. gewählt ist, ein Beispiel */
  const showExample = isFree ? nothingTyped : chosen.length === 0;
  const sample = showExample ? resolve(t.doc, isFree ? withExamples(free, exampleData(t)) : recs[0]?.data ?? exampleData(t), 0, first) : docs[0] ?? resolve(t.doc, {}, 0, first);
  const job = jobs.find((j) => j.id === lastJob);
  const fit = printer ? fitFor(t.doc, printer) : undefined;
  const issues = printer && docs.length && !nothingTyped ? validateJob(docs, printer, consumableOf(printer.consumable)) : [];
  const blocked = issues.some((i) => i.level === 'fehler') || online === 'nein';
  const print = () => { if (!printer || !docs.length) return; setLastJob(enqueue({ title: `${t.name}${docs.length > 1 ? ` (${docs.length})` : ''}`, profile: printer, docs, copies })); };
  return (
    <>
      <p className="row-actions no-print"><button type="button" className="btn ghost" onClick={() => setTid('')}>← Andere Vorlage</button></p>
      <Card title={t.name}>
        {t.note && <Notice>{t.note}</Notice>}
        <div className="print-quick">
          <div>
            {isFree ? (
              <div className="form-grid">
                {fieldsOf(t.doc).map((f) => { const h = t.hints?.[f]; return <Field key={f} label={h ? hintLabel(h) : f === 'text' ? 'Text' : f === 'zeile2' ? 'Zweite Zeile' : f === 'zeile3' ? 'Dritte Zeile' : f}><input type="text" aria-label={f === 'text' ? 'Text' : f} placeholder={h ? hintExample(h) : ''} value={free[f] ?? ''} onChange={(e) => setFree({ ...free, [f]: e.target.value })} /></Field>; })}
                {usesSerial && <><Field label="Anzahl Etiketten"><NumInput ariaLabel="Anzahl Etiketten" value={count} onChange={setCount} /></Field><Field label="Erste Nummer"><NumInput ariaLabel="Erste Nummer" value={start} onChange={setStart} /></Field></>}
              </div>
            ) : recs.length === 0 ? <Notice kind="warn">{t.source === 'pruefung' ? 'Es gibt noch kein Gerät mit dokumentierter Prüfung oder Kalibrierung. Prüfkennzeichnungen entstehen nur aus einem Eintrag „Prüfung“ in der Gerätehistorie (Inventar & Wartung).' : `Für „${SOURCE_LABEL[t.source]}“ sind noch keine Datensätze angelegt.`}</Notice> : (
              <>
                <input type="search" aria-label="Datensatz suchen" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
                <p className="row-actions small"><button type="button" className="btn small" onClick={() => setPicked(shown.map((r) => r.id))}>Alle {shown.length} wählen</button><button type="button" className="btn small ghost" onClick={() => setPicked([])}>Keine</button><span className="muted">{chosen.length} gewählt</span></p>
                <ul className="plain-list print-recs" data-print-records>{shown.slice(0, 200).map((r) => <li key={r.id}><label className="check grow"><input type="checkbox" checked={picked.includes(r.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} /> <span><strong>{r.title}</strong><br /><span className="small muted">{r.sub}</span></span></label></li>)}</ul>
              </>
            )}
          </div>
          <div className="print-side">
            <div className="label-stage"><LabelPreview doc={sample} zoom={Math.min(3, 70 / sample.w)} /></div>
            {showExample && <p className="lib-example" data-print-example>{isFree ? 'Beispiel – gedruckt wird nur, was du einträgst.' : 'Beispiel – gedruckt werden die Einträge, die du auswählst.'}</p>}
            <p className="small muted">Vorschau vergrößert. Gedruckt wird {t.doc.w} × {t.doc.h} mm.</p>

            {db.profiles.length === 0 ? <Notice kind="warn">Noch kein Drucker eingerichtet. <Link to="/drucken?reiter=drucker">Drucker einrichten</Link></Notice> : (
              <>
                <Field label="Drucker"><select aria-label="Drucker" value={printer?.id ?? ''} onChange={(e) => setPrinterId(e.target.value)}>{db.profiles.map((p) => <option key={p.id} value={p.id}>{p.name} – {adapterOf(p.adapter).label}</option>)}</select></Field>
                <div className="print-check" data-print-check {...(fit && fit.fit !== 'passt' ? { 'data-print-fit': fit.fit } : {})}>
                  {online === 'nein' && <Notice kind="error">{printer?.name} ist nicht erreichbar – einschalten, verbinden und erneut wählen.</Notice>}
                  {issues.map((i) => <Notice key={i.text} kind={i.level === 'fehler' ? 'error' : i.level === 'warnung' ? 'warn' : 'info'}>{i.text}</Notice>)}
                  {!nothingTyped && docs.length > 0 && issues.length === 0 && online !== 'nein' && <Notice kind="ok">Geprüft: passt zu Drucker und Material, alles im Druckbereich.</Notice>}
                </div>
                <Field label="Kopien je Etikett"><NumInput ariaLabel="Kopien je Etikett" value={copies} onChange={(v) => setCopies(Math.max(1, Math.min(999, Math.round(v) || 1)))} /></Field>
                <button type="button" className="btn primary print-go" data-print-go disabled={!printer || docs.length === 0 || nothingTyped || blocked} title={nothingTyped ? 'Erst oben eintragen, was draufstehen soll' : blocked ? 'Erst die rot markierten Punkte beheben' : undefined} onClick={print}><Printer size={22} /> {docs.length > 1 ? `${docs.length} Etiketten drucken` : 'Etikett drucken'}</button>
              </>
            )}
            {job && <div data-print-status={job.status}><Notice kind={job.status === 'bestaetigt' || job.status === 'uebergeben' || job.status === 'gespeichert' ? 'ok' : job.status === 'wartend' || job.status === 'laeuft' ? 'info' : 'warn'}><strong>{STATUS_LABEL[job.status]}.</strong> {job.message}{job.notes.map((n) => <div key={n} className="small">{n}</div>)}</Notice></div>}
          </div>
        </div>
      </Card>
    </>
  );
}
