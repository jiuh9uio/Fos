import { IconPicker } from '../../ui/IconPicker';
import { withIcon } from '../../print/icons';
import { symbolRule } from '../../print/symbolRules';
import { SymbolInput } from '../../ui/SymbolInput';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cable, Plus, Tag } from 'lucide-react';
import { exampleData, hintExample, hintLabel, withExamples } from '../../print/examples';
import { LIBRARY, designOf, libraryTemplate, type LibOptions } from '../../print/library';
import { printableOnTze, TZE_LIBRARY } from '../../print/tze';
import { libraryFormat } from '../../print/library';
import { canAutoLength, fitResolve } from '../../print/autoLength';
import { fieldsOf, resolve, type Data, type LabelTemplate } from '../../print/model';
import { records, SOURCE_LABEL } from '../../print/sources';
import { allTemplates, useOwnTemplates } from '../../print/templates';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { LabelPreview } from './LabelPreview';
import { LayoutControls } from './LayoutControls';
import { PrinterPanel } from './PrinterPanel';
import { ScrewPicker } from './ScrewPicker';
import { ElektroPicker } from './ElektroPicker';

/** Schnelldruck: Vorlage antippen, Datensätze wählen, drucken. Nach der Einrichtung zwei Schritte. */
export function PrintQuick({ initialTemplate, initialRecord, initialRecords, initialPrinter, initialFree, libOptions }: { initialTemplate?: string; initialRecord?: string; initialRecords?: string[]; initialPrinter?: string; initialFree?: Data; libOptions?: LibOptions }) {
  const own = useOwnTemplates();
  const templates = allTemplates(own);
  /** Kacheln zeigen eigene und Standardvorlagen; die Bibliothek wird über ihren Reiter geöffnet. */
  const known = [...templates, ...LIBRARY];
  const [tid, setTid] = useState(initialTemplate && known.some((t) => t.id === initialTemplate) ? initialTemplate : '');
  // initialRecord: ein Datensatz; mehrere (z. B. drei eben angelegte Akkus) kommen als „saetze“ mit Komma
  const [picked, setPicked] = useState<string[]>(initialRecords?.length ? initialRecords : initialRecord ? [initialRecord] : []);
  const [q, setQ] = useState(''), [count, setCount] = useState(1), [start, setStart] = useState(1);
  const [free, setFree] = useState<Data>({ text: '', zeile2: '', zeile3: '', ...initialFree });
  /** Sammeldruck bei Schrauben: je gewählter Größe ein Satz Felder */
  const [batch, setBatch] = useState<Data[]>([]);
  /** weitere Größen derselben Vorlage, die im selben Auftrag mitgedruckt werden */
  const [alsoSizes, setAlsoSizes] = useState<string[]>([]);
  const [autoLen, setAutoLen] = useState(libOptions?.bandLen === undefined);
  const [fixLen, setFixLen] = useState(libOptions?.bandLen ?? 0), [side, setSide] = useState<'links' | 'rechts'>('links');
  const first = Number.isFinite(start) ? Math.round(start) : 1;
  const found = known.find((x) => x.id === tid);
  /** Bibliotheks-Vorlage mit eigener Überschrift bzw. Bandlänge aus der Bibliothek */
  const head = libOptions?.head, bandLen = libOptions?.bandLen;
  const [icon, setIcon] = useState(() => { const v = libOptions?.icon ?? (initialTemplate ? designOf(initialTemplate)?.design.icon : undefined) ?? ''; return v === 'ohne' ? '' : v; });
  const t0: LabelTemplate | undefined = useMemo(() => (found && tid === initialTemplate && tid.startsWith('lib-') && (head !== undefined || bandLen !== undefined) ? libraryTemplate(tid, { head, bandLen }) ?? found : found), [found, tid, initialTemplate, head, bandLen]);
  const rule = symbolRule(t0?.group);
  const t = useMemo(() => (t0 && icon && symbolRule(t0.group).icon ? { ...t0, doc: withIcon(t0.doc, icon) } : t0), [t0, icon]);
  const recs = useMemo(() => (t ? records(t.source) : []), [t]);
  /** Kacheln: nur, was auf TZe-Band geht (eigene Vorlagen bleiben immer sichtbar) */
  const tiles = templates.filter((x) => !x.builtin || printableOnTze(x.doc));
  const groups = [...new Set(tiles.map((x) => x.group))];
  if (!t) return (
    <Card title="Was soll gedruckt werden?">
      <Link className="dl-start" to="/drucken?geraet=neu" data-device-label-start><Plus size={26} aria-hidden /><span><strong>Neues Gerät anlegen und Etikett drucken</strong><span className="small muted">Eintragen, Etikett sehen, Werte wählen – landet gleich im Inventar</span></span></Link>
      <Link className="dl-start" to="/drucken?frei=1" data-free-start><Tag size={26} aria-hidden /><span><strong>Eigene Beschriftung: 1, 2 oder 3 Zeilen</strong><span className="small muted">Text und Sonderzeichen eintippen, mehrere Etiketten auf einmal drucken – jedes nur so lang wie nötig</span></span></Link>
      <p className="row-actions"><Link className="btn" to="/drucken?geraet=vorhanden"><Tag size={16} /> Geräte-Etikett für ein vorhandenes Gerät</Link><Link className="btn" to="/drucken?kabel=1" data-tube-start><Cable size={16} /> Kabel beschriften (Schlauch, Fahne oder Etikett)</Link></p>
      {groups.map((g) => (
        <div key={g}><h3 className="sub-h">{g}</h3>
          <div className="part-grid">{tiles.filter((x) => x.group === g).map((x) => <button key={x.id} type="button" className="part-tile print-tile" data-template={x.id} onClick={() => { setTid(x.id); setPicked([]); }}><strong>{x.name}</strong><div className="small muted">{x.doc.w} × {x.doc.h} mm{x.doc.continuous ? ' · Endlosband' : ''} · {SOURCE_LABEL[x.source]}</div></button>)}</div>
        </div>
      ))}
    </Card>
  );
  const isFree = t.source === 'frei';
  const needle = q.trim().toLowerCase();
  const shown = recs.filter((r) => !needle || `${r.title} ${r.sub}`.toLowerCase().includes(needle));
  const chosen = recs.filter((r) => picked.includes(r.id));
  const usesSerial = t.doc.elements.some((e) => (e.type === 'text' ? e.text : 'data' in e ? e.data : '').includes('{{nr'));
  const many = isFree && batch.length > 1;
  const fit = canAutoLength(t0!) && autoLen;
  const manual = canAutoLength(t0!) && !autoLen;
  const mk = (data: Data, i: number) => fitResolve(t0!, data, fit, { head, icon, iconOk: rule.icon, index: i, first, side, ...(manual ? { fixedLen: fixLen > 0 ? fixLen : t0!.doc.w } : {}) });
  const docs = many ? batch.map((b, i) => mk({ ...free, ...b }, i)) : isFree ? Array.from({ length: usesSerial ? Math.max(1, Math.min(500, Math.round(count) || 1)) : 1 }, (_, i) => mk(free, i)) : chosen.map((r, i) => mk(r.data, i));
  /** gleiche Vorlage in anderen Größen (Band 12/18/24 mm …) – umschalten oder zusätzlich mitdrucken */
  const designId = tid.startsWith('lib-') ? designOf(tid)?.design.id : undefined;
  const siblings = designId ? TZE_LIBRARY.filter((x) => designOf(x.id)?.design.id === designId) : [];
  const extraTpls = many ? [] : alsoSizes.map((id) => siblings.find((x) => x.id === id)).filter((x): x is LabelTemplate => !!x && x.id !== tid);
  const dataList: Data[] = isFree ? Array.from({ length: docs.length }, () => free) : chosen.map((r) => r.data);
  const sizeDocs = extraTpls.flatMap((tpl) => dataList.map((d, i) => fitResolve(tpl, d, true, { head, icon, iconOk: symbolRule(tpl.group).icon, index: i, first, side })));
  const allDocs = [...docs, ...sizeDocs];
  const freeFields = isFree ? fieldsOf(t.doc) : [];
  const nothingTyped = isFree && freeFields.length > 0 && freeFields.every((f) => !(free[f] ?? '').trim());
  /** Vorschau: was gedruckt wird; solange nichts eingetragen bzw. gewählt ist, ein Beispiel */
  const showExample = isFree ? nothingTyped : chosen.length === 0;
  const sample = showExample ? resolve(t.doc, isFree ? withExamples(free, exampleData(t)) : recs[0]?.data ?? exampleData(t), 0, first) : docs[0] ?? resolve(t.doc, {}, 0, first);
  return (
    <>
      <p className="row-actions no-print"><button type="button" className="btn ghost" onClick={() => setTid('')}>← Andere Vorlage</button></p>
      <Card title={t.name}>
        {t.note && <Notice>{t.note}</Notice>}
        {siblings.length > 1 && <div className="size-switch" data-size-switch>
          <h4 className="sub-h">Welche Größe?</h4>
          <p className="row-actions">{siblings.map((x) => <button key={x.id} type="button" className={`btn small${x.id === tid ? ' primary' : ''}`} aria-pressed={x.id === tid} data-size-set={x.id} onClick={() => { setTid(x.id); setAlsoSizes([]); setPicked([]); }}>{libraryFormat(x)?.name ?? x.name}</button>)}</p>
          {!many && <p className="row-actions small">Gleich mitdrucken: {siblings.filter((x) => x.id !== tid).map((x) => <label key={x.id} className="check"><input type="checkbox" data-size-also={x.id} checked={alsoSizes.includes(x.id)} onChange={(e) => setAlsoSizes((a) => (e.target.checked ? [...a, x.id] : a.filter((i) => i !== x.id)))} /> {libraryFormat(x)?.name ?? x.name}</label>)}</p>}
          <p className="muted small">Das Etikett wird für jede Größe automatisch neu angeordnet; die Eingaben bleiben.</p>
        </div>}
        {isFree && <ElektroPicker key={`e-${t.id}`} templateId={t.id} values={free} onFill={(d) => setFree((f) => ({ ...f, ...d }))} />}
        {isFree && <ScrewPicker key={t.id} templateId={t.id} values={free} onFill={(d) => setFree((f) => ({ ...f, ...d }))} onBatch={(list) => setBatch((b) => (list.length === 0 && b.length === 0 ? b : list))} />}
        <div className="print-quick">
          <div>
            {isFree ? (
              <div className="form-grid">
                {fieldsOf(t.doc).map((f) => { const h = t.hints?.[f]; return <Field key={f} label={h ? hintLabel(h) : f === 'text' ? 'Text' : f === 'zeile2' ? 'Zweite Zeile' : f === 'zeile3' ? 'Dritte Zeile' : f}><SymbolInput groups={rule.groups} ariaLabel={f === 'text' ? 'Text' : f} placeholder={h ? hintExample(h) : ''} value={free[f] ?? ''} onChange={(x) => setFree({ ...free, [f]: x })} /></Field>; })}
                {rule.icon && <IconPicker groups={rule.icons} value={icon} onChange={setIcon} />}
                {usesSerial && <><Field label="Anzahl Etiketten"><NumInput ariaLabel="Anzahl Etiketten" value={count} onChange={setCount} /></Field><Field label="Erste Nummer"><NumInput ariaLabel="Erste Nummer" value={start} onChange={setStart} /></Field></>}
              </div>
            ) : recs.length === 0 ? <Notice kind="warn">{t.source === 'pruefung' ? 'Es gibt noch kein Gerät mit dokumentierter Prüfung oder Kalibrierung. Prüfkennzeichnungen entstehen nur aus einem Eintrag „Prüfung“ in der Gerätehistorie (Werkstatt & Lager).' : t.source === 'inventar' ? <>Im Inventar ist noch kein Gerät. <Link to="/drucken?geraet=neu" data-device-label-new>Gerät gleich hier anlegen</Link> – mit Vorschau des Etiketts.</> : `Für „${SOURCE_LABEL[t.source]}“ sind noch keine Datensätze angelegt.`}</Notice> : (
              <>
                {t.source === 'inventar' && <p className="row-actions"><Link className="btn small" to="/drucken?geraet=neu" data-device-label-new><Plus size={14} /> Neues Gerät hier anlegen</Link></p>}
                <input type="search" aria-label="Datensatz suchen" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
                <p className="row-actions small"><button type="button" className="btn small" onClick={() => setPicked(shown.map((r) => r.id))}>Alle {shown.length} wählen</button><button type="button" className="btn small ghost" onClick={() => setPicked([])}>Keine</button><span className="muted">{chosen.length} gewählt</span></p>
                <ul className="plain-list print-recs" data-print-records>{shown.slice(0, 200).map((r) => <li key={r.id}><label className="check grow"><input type="checkbox" checked={picked.includes(r.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} /> <span><strong>{r.title}</strong><br /><span className="small muted">{r.sub}</span></span></label></li>)}</ul>
              </>
            )}
          </div>
          <div className="print-side">
            {!many && <div className="label-stage"><LabelPreview doc={sample} zoom={Math.min(3, 70 / sample.w)} /></div>}
            {showExample && <p className="lib-example" data-print-example>{isFree ? 'Beispiel – gedruckt wird nur, was du einträgst.' : 'Beispiel – gedruckt werden die Einträge, die du auswählst.'}</p>}
            <p className="small muted">Vorschau vergrößert. Gedruckt wird {showExample ? t.doc.w : docs[0]?.w ?? t.doc.w} × {t.doc.h} mm{docs.length > 1 && fit ? ' (je Etikett so lang wie nötig)' : ''}.</p>
            <LayoutControls canLen={canAutoLength(t0!)} auto={autoLen} onAuto={(v) => { setAutoLen(v); if (!v && fixLen <= 0) setFixLen(Math.round(t0!.doc.w)); }} len={fixLen > 0 ? fixLen : Math.round(t0!.doc.w)} onLen={setFixLen} side={side} onSide={setSide} sideWhat={icon && rule.icon ? 'Symbol' : null} />

            {sizeDocs.length > 0 && <div data-print-sizes>
              <p><strong>Zusätzlich in {extraTpls.length === 1 ? 'einer weiteren Größe' : `${extraTpls.length} weiteren Größen`}</strong> – automatisch angeordnet, im selben Druckauftrag:</p>
              <ul className="lib-batch-list">{sizeDocs.map((d, i) => <li key={i} data-print-size-item><LabelPreview doc={d} zoom={Math.min(1.6, 120 / Math.max(d.w, 1))} /></li>)}</ul>
            </div>}
            {many && <div data-print-batch>
              <p><strong>{docs.length} Etiketten</strong> – je Größe eines, alle in einem Druckauftrag:</p>
              <ul className="lib-batch-list">{docs.map((d, i) => <li key={i} data-print-batch-item><LabelPreview doc={d} zoom={Math.min(1.6, 120 / Math.max(d.w, 1))} /></li>)}</ul>
              <p className="small muted">Die Texte kommen aus der Auswahl in Schritt 1. Was du selbst in die Felder getippt hast, gilt beim Druck mehrerer Größen nicht.</p>
            </div>}
            <PrinterPanel docs={allDocs} title={allDocs.length > 1 ? `${allDocs.length} × ${t.name}` : t.name} initialPrinter={initialPrinter} goLabel={many || sizeDocs.length ? `Alle ${allDocs.length} Etiketten drucken` : undefined} waitText={nothingTyped ? 'Erst oben eintragen, was draufstehen soll' : undefined} />
          </div>
        </div>
      </Card>
    </>
  );
}
