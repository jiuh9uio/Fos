import { SymbolInput } from '../../ui/SymbolInput';
import { IconPicker } from '../../ui/IconPicker';
import { withIcon } from '../../print/icons';
import { effectiveIcon, symbolRule } from '../../print/symbolRules';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pencil, PencilLine, Printer, RefreshCw, Ruler, Search, X } from 'lucide-react';
import { canPrint, checkOnline, fitFor, needText, printable, realPrinters, type Fit, type Online } from '../../print/compat';
import { exampleData, hintExample, hintLabel, withExamples } from '../../print/examples';
import { BAND_MIN, CATEGORIES, SUBCATS, designOf, editableHead, fitBandLength, libraryFormat, libraryTemplate, maxLenOfId, squeezeOf } from '../../print/library';
import { fieldsOf, resolve, type Data, type LabelTemplate } from '../../print/model';
import { usePrinters, type PrinterProfile } from '../../print/printers';
import { printApi } from '../../print/queue';
import { records, SOURCE_LABEL } from '../../print/sources';
import { allTemplates, duplicateTemplate, useOwnTemplates } from '../../print/templates';
import { Card, Field, Notice, NumInput, useHiddenHint } from '../../ui/components';
import { LabelPreview } from './LabelPreview';
import { ScrewPicker } from './ScrewPicker';
import { ELEKTRO_DESIGNS, ElektroPicker } from './ElektroPicker';
import { PrinterPanel } from './PrinterPanel';
import { TZE_LIBRARY } from '../../print/tze';
import { SCREW_DESIGNS } from '../../print/screwPresets';
import { searchCatalog } from '../../data/screwCatalog';

interface WinPrinter { name: string; status?: number | null }
const listWin = (): Promise<WinPrinter[]> | undefined => (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<WinPrinter[]> } }).workshopDesktop?.listPrinters?.();
const PAGE = 24;
const ONLINE_TEXT: Record<Online, string> = { ja: 'bereit', nein: 'nicht erreichbar', unbekannt: 'Verbindung erst beim Druck prüfbar' };
const FIELD_LABEL: Record<string, string> = { text: 'Text', zeile2: 'Zweite Zeile', zeile3: 'Dritte Zeile' };
/** Was der Datensatz ist – in einfachen Worten */
const PICK_LABEL: Partial<Record<string, string>> = { inventar: 'Welches Gerät?', pruefung: 'Welches geprüfte Gerät?', wartung: 'Welche Wartung?', lager: 'Welcher Artikel oder Lagerplatz?', raum: 'Welcher Raum?', stromkreis: 'Welcher Stromkreis?' };
type FitRow = { p: PrinterProfile; fit: Fit; why: string; on: Online };
const stateOf = (x: FitRow) => (printable(x.fit, x.on) ? (x.on === 'ja' ? 'ja' : 'unbekannt') : 'nein');
const has = (v?: string) => !!v && v.trim() !== '';

const FIELD_ONLY = /^\{\{\s*([a-zA-Z0-9_äöüß]+)\s*\}\}$/;
const tableOf = (t: LabelTemplate) => t.doc.elements.find((e) => e.type === 'table');
/** Felder, die in einer Tabelle stehen – sie werden als Tabelle zum Ausfüllen gezeigt statt als lange Liste. */
const tableFields = (t: LabelTemplate): Set<string> => { const tb = tableOf(t); return new Set(tb && tb.type === 'table' ? tb.rows.flat().map((c) => FIELD_ONLY.exec(c)?.[1]).filter((x): x is string => !!x) : []); };

/** Tabelle zum Ausfüllen: feste Texte als Überschrift, jedes Feld ein Eingabefeld mit Beispiel. */
function TableInputs({ t, vals, onChange }: { t: LabelTemplate; vals: Data; onChange: (k: string, v: string) => void }) {
  const tb = tableOf(t);
  if (!tb || tb.type !== 'table') return null;
  return (
    <div className="table-wrap"><table className="grid lib-table-input" data-lib-table>
      <tbody>{tb.rows.map((row, r) => (
        <tr key={r}>{row.map((cell, c) => {
          const k = FIELD_ONLY.exec(cell)?.[1];
          if (!k) return r === 0 && tb.head ? <th key={c} scope="col">{cell}</th> : <th key={c} scope="row">{cell}</th>;
          const h = t.hints?.[k] ?? '';
          return <td key={c}><input type="text" aria-label={h ? hintLabel(h) : k} placeholder={h ? hintExample(h) : ''} value={vals[k] ?? ''} onChange={(e) => onChange(k, e.target.value)} /></td>;
        })}</tr>
      ))}</tbody>
    </table></div>
  );
}

/** Eigene Angaben je Gestaltung (gelten für alle Größen) bzw. je Vorlage (Bandlänge). */
interface Custom { vals: Record<string, Data>; heads: Record<string, string>; lens: Record<string, number>; recs: Record<string, string>; icons: Record<string, string> }

/** Bibliothek: fertige Etiketten zum Beschriften – mit Beispiel, benötigtem Material und welchem Drucker sie gerade druckbar sind. */
export function PrintLibrary({ initialCat = '', initialSub = '' }: { initialCat?: string; initialSub?: string } = {}) {
  const db = usePrinters(), navigate = useNavigate();
  const [sub, setSub] = useState(initialSub);
  const [cat, setCat] = useState<string>((CATEGORIES as readonly string[]).includes(initialCat) ? initialCat : ''), [q, setQ] = useState(''), [only, setOnly] = useState(false), [shown, setShown] = useState(PAGE);
  /** auch Formate zeigen, die kein eingerichteter Drucker drucken kann */
  const [all, setAll] = useState(false);
  const [online, setOnline] = useState<Record<string, Online>>({}), [checking, setChecking] = useState(false);
  const [forP, setForP] = useState(''), [open, setOpen] = useState(''), [c, setC] = useState<Custom>({ vals: {}, heads: {}, lens: {}, recs: {}, icons: {} });
  /** Sammeldruck je Gestaltung: je Etikett die Felder aus der Schrauben-Auswahl */
  const [batches, setBatches] = useState<Record<string, Data[]>>({});
  const [noPrinterHidden, hideNoPrinter] = useHiddenHint('keinDrucker');
  const check = useCallback(async () => {
    setChecking(true);
    const win = await (listWin()?.catch(() => null) ?? Promise.resolve(null));
    setOnline(await checkOnline(db.profiles, win, printApi()));
    setChecking(false);
  }, [db.profiles]);
  useEffect(() => { void check(); }, [check]);
  const recCache = useMemo(() => new Map<string, ReturnType<typeof records>>(), []);
  const recsOf = (t: LabelTemplate) => { if (t.source === 'frei') return []; if (!recCache.has(t.source)) recCache.set(t.source, records(t.source)); return recCache.get(t.source)!; };

  /** Vorlage mit eigenen Angaben, Vorschau (mit Beispiel, wo nichts eingetragen ist) und Passung je Drucker */
  const view = (base: LabelTemplate, over?: Data) => {
    const d = designOf(base.id)?.design.id ?? base.id, free = base.source === 'frei', fields = fieldsOf(base.doc);
    const rec = free ? undefined : recsOf(base).find((r) => r.id === c.recs[d]);
    const vals = over ? { ...(c.vals[d] ?? {}), ...over } : c.vals[d] ?? {};
    const typed = free ? fields.some((f) => has(vals[f])) : !!rec;
    const data: Data = free ? Object.fromEntries(fields.map((f) => [f, vals[f] ?? ''])) : rec?.data ?? {};
    let t = libraryTemplate(base.id, { head: c.heads[d], bandLen: c.lens[base.id] }) ?? base, auto = false;
    // Band wächst mit dem Text, solange keine Länge von Hand gesetzt ist
    if (typed && t.doc.continuous && !designOf(base.id)?.design.mini && c.lens[base.id] === undefined && squeezeOf(resolve(t.doc, data)) > 1) {
      const n = fitBandLength(base.id, data, c.heads[d], t.doc.w);
      if (n) { t = libraryTemplate(base.id, { head: c.heads[d], bandLen: n }) ?? t; auto = true; }
    }
    const example = exampleData(base);
    const bandW = t.doc.w; // Länge ohne Schaltzeichen – das Zeichen kommt beim Drucken wieder dazu
    const icon = symbolRule(base.group).icon ? effectiveIcon(c.icons[d], designOf(base.id)?.design.icon) : '';
    if (icon) t = { ...t, doc: withIcon(t.doc, icon) };
    // Tabellen: sobald etwas eingetragen ist, zeigt die Vorschau genau den Druck (leere Zeilen bleiben leer statt Beispiel)
    const exact = free && typed && !!tableOf(base);
    const isExample = free ? !exact && fields.some((f) => !has(vals[f])) : !rec;
    const doc = resolve(t.doc, free ? (exact ? vals : withExamples(vals, example)) : rec?.data ?? example);
    const fits: FitRow[] = db.profiles.map((p) => ({ p, ...fitFor(t.doc, p), on: online[p.id] ?? 'unbekannt' }));
    const best = fits.find((f) => printable(f.fit, f.on) && f.on === 'ja') ?? fits.find((f) => printable(f.fit, f.on));
    const params = new URLSearchParams({ vorlage: base.id });
    if (best) params.set('drucker', best.p.id);
    if (c.heads[d] !== undefined) params.set('kopf', c.heads[d]);
    if (symbolRule(base.group).icon && (c.icons[d] || designOf(base.id)?.design.icon)) params.set('zeichen', icon || 'ohne');
    if (c.lens[base.id] !== undefined || auto) params.set('laenge', String(bandW));
    if (free) { for (const [k, v] of Object.entries(vals)) if (has(v)) params.set(`feld.${k}`, v); }
    else if (rec) params.set('satz', rec.id);
    return { t, d, rec, vals, data, typed, auto, doc, isExample, fits, best, href: `/drucken?${params.toString()}` };
  };

  const needle = q.trim().toLowerCase();
  const rows = TZE_LIBRARY.map((t) => ({ base: t, v: view(t) }));
  /** Suche nach einer Schraubenart (z. B. „Betonschraube“, „DIN 912“) findet die Schrauben-Vorlagen */
  const screwHit = !!needle && searchCatalog(needle).length > 0;
  const can = (t: LabelTemplate) => all || t.id === open || canPrint(t.doc, db.profiles);
  const hiddenCount = all ? 0 : new Set(TZE_LIBRARY.filter((t) => !canPrint(t.doc, db.profiles)).map((t) => t.id)).size;
  const subs = SUBCATS[cat as keyof typeof SUBCATS] ?? [], subNow = subs.find((x) => x.id === sub);
  const list = rows.filter(({ base, v }) => can(base) && (!subNow || subNow.designs.includes(v.d)) && (!forP || v.fits.some((x) => x.p.id === forP && x.fit !== 'nein')) && (!cat || base.group === cat) && (!only || !!v.best) && (!needle || `${base.name} ${base.group} ${needText(base.doc)}`.toLowerCase().includes(needle) || (screwHit && !!SCREW_DESIGNS[v.d])));
  /** Eine Karte je Gestaltung – die Größe (Band, Etikett) wird erst beim Beschriften gewählt. Gezeigt wird die geöffnete, sonst eine druckbare, sonst die erste Größe. */
  const groups = new Map<string, typeof list>();
  for (const r of list) groups.set(r.v.d, [...(groups.get(r.v.d) ?? []), r]);
  const cards = [...groups.values()].map((rs) => ({ rs, main: rs.find((r) => r.base.id === open) ?? rs.find((r) => r.v.best?.on === 'ja') ?? rs.find((r) => r.v.best) ?? rs[0] }));
  const designCount = new Set(TZE_LIBRARY.map((t) => designOf(t.id)?.design.id ?? t.id)).size;
  const adapt = (t: LabelTemplate) => { duplicateTemplate(t); navigate('/drucken?reiter=editor'); };
  const set = <K extends keyof Custom>(k: K, key: string, v: Custom[K][string] | undefined) => setC((s) => { const m = { ...s[k] } as Record<string, unknown>; if (v === undefined) delete m[key]; else m[key] = v; return { ...s, [k]: m }; });
  const fitList = (v: { fits: FitRow[] }) => <div className="lib-fit">{v.fits.length === 0 ? <span className="small muted">kein Drucker eingerichtet</span> : v.fits.map((x) => <span key={x.p.id} className={`lib-dot ${stateOf(x)}`} title={`${x.why}${x.on === 'nein' ? ' – Drucker nicht erreichbar' : ''}`}><i />{x.p.name}{x.fit !== 'passt' && <span className="small muted"> · {x.why}</span>}{x.fit === 'passt' && x.on === 'nein' && <span className="small muted"> · nicht erreichbar</span>}</span>)}</div>;

  /** Eigene und eingebaute Vorlagen ohne Bibliotheks-Entsprechung (z. B. „Fortlaufende Nummer“) – feste Größe, kein Sammeldruck hier: Ausfüllen öffnet „Etikett drucken“. */
  const own = useOwnTemplates();
  const plainAll = allTemplates(own).filter((t) => !t.hidden);
  const plainRows = plainAll.map((t) => {
    const doc = resolve(t.doc, withExamples({}, exampleData(t)));
    const fits: FitRow[] = db.profiles.map((p) => ({ p, ...fitFor(t.doc, p), on: online[p.id] ?? 'unbekannt' }));
    const best = fits.find((f) => printable(f.fit, f.on) && f.on === 'ja') ?? fits.find((f) => printable(f.fit, f.on));
    return { t, doc, fits, best };
  });
  const plainList = plainRows.filter(({ t, fits }) => (all || t.id === open || canPrint(t.doc, db.profiles)) && !subNow && (!forP || fits.some((x) => x.p.id === forP && x.fit !== 'nein')) && (!cat || t.group === cat) && (!only || fits.some((x) => printable(x.fit, x.on))) && (!needle || `${t.name} ${t.group} ${needText(t.doc)}`.toLowerCase().includes(needle)));

  /** Mini-Etikett: kleinste Schriftgröße im Druckbild (null = nichts eingetragen) */
  const miniPt = (v: ReturnType<typeof view>): number | null => { if (!v.typed) return null; const ts = resolve(v.t.doc, v.data).elements.flatMap((e) => (e.type === 'text' && e.text.trim() ? [e.size] : [])); return ts.length ? Math.min(...ts) : null; };
  /** Warum (noch) nicht gedruckt werden kann – in einem Satz */
  const blocker = (base: LabelTemplate, v: ReturnType<typeof view>): ReactNode => {
    if (base.source === 'frei' && !v.typed) return 'Tippe zuerst oben ein, was draufstehen soll.';
    if (base.source !== 'frei' && !v.rec) return recsOf(base).length ? 'Wähle zuerst oben aus, was auf das Etikett soll.' : null;
    if (v.best) return null;
    if (v.fits.length === 0) return <>Richte zuerst einen Drucker ein. <Link to="/drucken?reiter=drucker">Drucker einrichten</Link></>;
    const off = v.fits.find((x) => x.fit === 'passt' && x.on === 'nein');
    if (off) return `${off.p.name} ist nicht erreichbar – einschalten und oben „Verbindungen prüfen“ antippen.`;
    const mat = v.fits.find((x) => x.fit === 'material');
    if (mat) return `${mat.p.name}: ${mat.why}.`;
    return 'Keiner deiner Drucker kann diese Größe. Wähle eine Größe mit grünem Punkt.';
  };

  const editor = (base: LabelTemplate) => {
    const v = view(base), ref = designOf(base.id)!, f = libraryFormat(base)!, head = editableHead(ref.design);
    const siblings = TZE_LIBRARY.filter((x) => designOf(x.id)?.design.id === v.d && (x.id === base.id || can(x)));
    const recs = recsOf(base), why = blocker(base, v);
    const squeezed = v.typed && squeezeOf(resolve(v.t.doc, v.data)) > 1.15;
    const batch = batches[v.d] ?? [];
    /** je Etikett des Sammeldrucks genau das Druckbild (ohne Beispieltexte) */
    const batchViews = batch.length > 1 ? batch.map((b) => { const bv = view(base, b); return { doc: resolve(bv.t.doc, bv.data) }; }) : [];
    const headShown = head !== undefined && base.doc.elements.some((e) => e.type === 'text' && e.text === head);
    return (
      <article key={v.d} className="lib-card lib-open" data-lib={base.id} data-lib-design={v.d} data-lib-editor>
        <div className="lib-edit-head"><h3>{ref.design.name}</h3><button type="button" className="btn small ghost icon" aria-label="Bearbeiten schließen" onClick={() => setOpen('')}><X size={18} /></button></div>
        <div className="lib-stage">
          <div className="label-stage"><LabelPreview doc={v.doc} zoom={Math.min(3, 180 / Math.max(v.doc.w, 1), 60 / Math.max(v.doc.h, 1))} /></div>
          {v.isExample && <p className="lib-example" data-lib-example>{base.source === 'frei' ? 'Beispiel – so sieht es aus. Gedruckt wird nur, was du einträgst.' : 'Beispiel – gedruckt werden die Daten, die du auswählst.'}</p>}
        </div>

        <section className="lib-step"><h4><span className="lib-step-nr">1</span> {SCREW_DESIGNS[v.d] ? (v.d === 'duebel' ? 'Welcher Dübel?' : 'Welche Schraube?') : ELEKTRO_DESIGNS[v.d] ? 'Welches Teil?' : base.source === 'frei' ? 'Was soll draufstehen?' : PICK_LABEL[base.source] ?? 'Was soll drauf?'}</h4>
          {SCREW_DESIGNS[v.d] && <ScrewPicker inStep templateId={base.id} values={v.vals} onFill={(d) => set('vals', v.d, { ...v.vals, ...d })} onBatch={(list) => setBatches((b) => (list.length === 0 && !b[v.d]?.length ? b : { ...b, [v.d]: list }))} />}
          {ELEKTRO_DESIGNS[v.d] && <ElektroPicker templateId={base.id} values={v.vals} onFill={(d) => set('vals', v.d, { ...v.vals, ...d })} />}
          {(SCREW_DESIGNS[v.d] || ELEKTRO_DESIGNS[v.d]) && <p className="small strong lib-own">Steht dann auf dem Etikett – hier lässt sich alles ändern oder selbst eintragen:</p>}
          {base.source === 'frei' && tableOf(base) && <TableInputs t={base} vals={v.vals} onChange={(k, x) => set('vals', v.d, { ...v.vals, [k]: x })} />}
          {base.source === 'frei' ? <div className="lib-inputs">{fieldsOf(base.doc).filter((k) => !tableFields(base).has(k)).map((k) => { const h = base.hints?.[k]; return (
            <Field key={k} label={h ? hintLabel(h) : FIELD_LABEL[k] ?? k}><SymbolInput className="big" groups={symbolRule(base.group).groups} ariaLabel={FIELD_LABEL[k] ?? k} placeholder={h ? hintExample(h) : ''} value={v.vals[k] ?? ''} onChange={(x) => set('vals', v.d, { ...v.vals, [k]: x })} /></Field>); })}</div>
            : recs.length === 0 ? <Notice kind="warn">{base.source === 'pruefung' ? 'Es gibt noch kein Gerät mit eingetragener Prüfung. Prüfetiketten entstehen nur aus einer Prüfung in der Gerätehistorie (Werkstatt & Lager).' : base.source === 'inventar' ? <>Im Inventar ist noch kein Gerät. <Link to="/drucken?geraet=neu" data-device-label-new>Gerät im Etikettendruck anlegen</Link>.</> : `Hier gibt es noch nichts zum Auswählen (${SOURCE_LABEL[base.source]}).`}</Notice>
            : <select className="big" aria-label="Datensatz" value={v.rec?.id ?? ''} onChange={(e) => set('recs', v.d, e.target.value || undefined)}><option value="">– bitte wählen –</option>{recs.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>}
          {!tableOf(base) && symbolRule(base.group).icon && <IconPicker groups={symbolRule(base.group).icons} value={effectiveIcon(c.icons[v.d], ref.design.icon)} onChange={(id) => set('icons', v.d, id || (ref.design.icon ? 'ohne' : undefined))} />}
        </section>

        <section className="lib-step"><h4><span className="lib-step-nr">2</span> Wie groß? Band oder Etikett</h4>
          <div className="variants" data-lib-formats>{siblings.map((s) => { const sv = view(s); const st = sv.best ? (sv.best.on === 'ja' ? 'ja' : 'unbekannt') : 'nein'; return <button key={s.id} type="button" className={`btn ${s.id === base.id ? 'active' : ''}`} data-lib-format={s.id} onClick={() => setOpen(s.id)}><span className={`lib-dot ${st}`}><i />{libraryFormat(s)!.name}</span></button>; })}</div>
          {ref.design.mini && f.band && <div className="lib-mini" data-lib-mini>
            <Field label="Wie breit ist das Schildfeld am Fach?" help="Mit dem Zollstock die Breite des Schildfelds messen – so lang wird das Etikett. Passt der Text nicht, wird er kleiner gedruckt."><NumInput ariaLabel="Breite des Schildfelds" unit="mm" value={v.t.doc.w} onChange={(n) => set('lens', base.id, Number.isFinite(n) ? n : undefined)} /></Field>
            {miniPt(v) !== null && miniPt(v)! < 5 && <p className="small" data-lib-mini-small>Die kleinste Schrift ist nur {String(miniPt(v)).replace('.', ',')} pt – auf dem Etikett schwer lesbar. Weniger Angaben wählen (Schritt 1, „Was soll auf dem Etikett stehen?“), das Schildfeld breiter messen oder ein breiteres Band nehmen.</p>}
          </div>}
          <p>Du brauchst: <strong>{needText(v.t.doc)}</strong>{f.band ? `, ${String(v.t.doc.w).replace('.', ',')} mm lang` : ''}{v.auto ? <span className="small muted"> (passend zum Text verlängert)</span> : null}</p>
          {squeezed && <div data-lib-squeeze><Notice kind="warn">Der Text ist sehr lang und wird schmaler gedruckt. Kürzer schreiben oder eine größere Größe wählen.</Notice></div>}
        </section>

        <section className="lib-step"><h4><span className="lib-step-nr">3</span> Drucken</h4>
          {batch.length > 1 ? <div data-lib-batch>
            <p><strong>{batch.length} Etiketten</strong> – je Größe eines, alle in einem Druckauftrag:</p>
            <ul className="lib-batch-list">{batchViews.map((b, i) => <li key={i} data-lib-batch-item><LabelPreview doc={b.doc} zoom={Math.min(1.6, 120 / Math.max(b.doc.w, 1))} /></li>)}</ul>
            <PrinterPanel docs={batchViews.map((b) => b.doc)} title={`${batch.length} × ${ref.design.name}`} initialPrinter={v.best?.p.id} goLabel={`Alle ${batch.length} Etiketten drucken`} />
            <p className="small muted">Die Texte kommen aus der Auswahl in Schritt 1. Was du selbst in die Felder getippt hast, gilt beim Druck mehrerer Größen nicht.</p>
          </div>
          : SCREW_DESIGNS[v.d] && why === null && v.best ? <div data-lib-print-here>
            <PrinterPanel docs={[resolve(v.t.doc, v.data)]} title={ref.design.name} initialPrinter={v.best.p.id} />
            <p className="small muted" data-lib-next>Gedruckt? Gleich oben die nächste Schraube oder Größe wählen und wieder drucken – du bleibst auf dieser Seite. <Link to={v.href} data-lib-print-page>Auf eigener Druckseite öffnen</Link></p>
          </div>
          : why === null && v.best ? <Link className="btn primary big" data-lib-print to={v.href}><Printer size={20} /> Drucken auf {v.best.p.name}</Link>
            : <><button type="button" className="btn big" data-lib-print disabled><Printer size={20} /> Drucken</button>{why && <p className="lib-why" data-lib-why>{why}</p>}</>}
        </section>

        <details className="lib-more"><summary>Mehr Einstellungen</summary>
          <div className="form-grid">
            {head !== undefined && (headShown || c.heads[v.d] !== undefined) && <Field label="Überschrift (leer = ohne)"><input type="text" aria-label="Überschrift" value={c.heads[v.d] ?? head} onChange={(e) => set('heads', v.d, e.target.value)} /></Field>}
            {f.band && (
              <Field label={`Länge (${BAND_MIN}–${maxLenOfId(base.id)} mm)`}>
                <span className="row-actions"><NumInput ariaLabel="Bandlänge" unit="mm" value={v.t.doc.w} onChange={(n) => set('lens', base.id, Number.isFinite(n) ? n : undefined)} />
                  <button type="button" className="btn small" data-lib-fitlen onClick={() => { const n = fitBandLength(base.id, v.data, c.heads[v.d]); if (n) set('lens', base.id, n); }}><Ruler size={15} /> so kurz wie möglich</button></span>
              </Field>
            )}
          </div>
          <p className="small"><strong>Deine Drucker:</strong></p>
          {fitList(v)}
          <p className="row-actions"><button type="button" className="btn small ghost" onClick={() => adapt(v.t)}><Pencil size={15} /> Frei gestalten (Vorlagen-Editor)</button></p>
          {base.note && <p className="small muted">{base.note}</p>}
        </details>
      </article>
    );
  };

  /** Eigene und die zwei einzigartigen eingebauten Vorlagen zuerst (meist wenige, sonst gehen sie in der großen Bibliothek unter) */
  const visiblePlain = plainList.slice(0, shown);
  const visible = cards.slice(0, Math.max(0, shown - plainList.length));
  const combinedTotal = cards.length + plainList.length;
  const openBase = open ? TZE_LIBRARY.find((x) => x.id === open) : undefined;
  const openDesign = openBase ? designOf(openBase.id)?.design.id ?? openBase.id : '';
  const sizeChips = (rs: typeof list) => <div className="lib-sizes" data-lib-sizes>{rs.map(({ base: s, v: sv }) => { const st = sv.best ? (sv.best.on === 'ja' ? 'ja' : 'unbekannt') : 'nein'; const why = sv.fits.filter((x) => x.fit !== 'passt').map((x) => `${x.p.name}: ${x.why}`).join(' · '); return <span key={s.id} className={`lib-dot ${st}`} data-lib-size={s.id} title={why || undefined}><i />{libraryFormat(s)?.name ?? s.name}</span>; })}</div>;
  return (
    <>
      <Card title={`Vorlagen (${designCount + plainAll.length})`} actions={<button type="button" className="btn small" data-check-online disabled={checking} onClick={() => { void check(); }}><RefreshCw size={15} /> {checking ? 'Prüfe …' : 'Verbindungen prüfen'}</button>}>
        {db.profiles.length === 0 ? (noPrinterHidden ? null : <Notice kind="warn" onClose={hideNoPrinter}>Noch kein Drucker eingerichtet – drucken lässt sich erst danach. <Link to="/drucken?reiter=drucker">Drucker einrichten</Link></Notice>) : (
          <div className="lib-printers" data-lib-printers>{db.profiles.map((p) => { const on = online[p.id] ?? 'unbekannt'; return <span key={p.id} className={`lib-dot ${on}`} title={ONLINE_TEXT[on]}><i />{p.name}<span className="small muted"> · {ONLINE_TEXT[on]}</span></span>; })}</div>
        )}
        <label className="search"><Search size={18} aria-hidden /><input type="search" aria-label="Bibliothek durchsuchen" placeholder="Suchen, z. B. Schraube, Stromkreis, 12 mm …" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} /></label>
        <div className="variants" data-lib-cats>
          <button type="button" className={`btn small ${cat === '' ? 'active' : ''}`} onClick={() => { setCat(''); setSub(''); setShown(PAGE); }}>Alle</button>
          {CATEGORIES.filter((x) => TZE_LIBRARY.some((t) => t.group === x)).map((x) => <button key={x} type="button" className={`btn small ${cat === x ? 'active' : ''}`} onClick={() => { setCat(x); setSub(''); setShown(PAGE); }}>{x}</button>)}
          {own.length > 0 && <button type="button" className={`btn small ${cat === 'Eigene Vorlagen' ? 'active' : ''}`} data-lib-cat-own onClick={() => { setCat('Eigene Vorlagen'); setSub(''); setShown(PAGE); }}>Eigene Vorlagen ({own.length})</button>}
        </div>
        {subs.length > 0 && <div className="variants" data-lib-subs>
          <button type="button" className={`btn small ${!subNow ? 'active' : ''}`} onClick={() => { setSub(''); setShown(PAGE); }}>alles in {cat}</button>
          {subs.map((x) => <button key={x.id} type="button" className={`btn small ${sub === x.id ? 'active' : ''}`} data-lib-sub={x.id} onClick={() => { setSub(x.id); setShown(PAGE); }}>{x.name}</button>)}
        </div>}
        <p className="row-actions">
          {db.profiles.length > 0 && <select aria-label="Für Drucker" data-lib-for value={forP} onChange={(e) => { setForP(e.target.value); setShown(PAGE); }}><option value="">für alle Drucker</option>{db.profiles.map((p) => <option key={p.id} value={p.id}>nur für {p.name}</option>)}</select>}
          <label className="check"><input type="checkbox" checked={only} onChange={(e) => { setOnly(e.target.checked); setShown(PAGE); }} /> nur, was ich gerade drucken kann</label>
{(hiddenCount > 0 || all) && realPrinters(db.profiles).length > 0 && <label className="check" data-lib-all><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setShown(PAGE); }} /> auch Größen zeigen, die meine Drucker nicht drucken können{hiddenCount > 0 ? ` (${hiddenCount} ausgeblendet)` : ''}</label>}
          <span className="small muted">{cards.length + plainList.length} Treffer</span>
        </p>
        <p className="small muted"><span className="lib-dot ja"><i />grün</span> passt und Drucker ist bereit · <span className="lib-dot unbekannt"><i />gelb</span> passt, Verbindung zeigt sich beim Druck · <span className="lib-dot nein"><i />grau</span> anderes Material nötig oder Drucker aus</p>
      </Card>
      {openBase && !visible.some((x) => x.main.v.d === openDesign) && <div className="lib-grid">{editor(openBase)}</div>}
      <div className="lib-grid" data-lib-grid>
        {visiblePlain.map(({ t, doc, fits }) => (
          <article key={t.id} className="lib-card" data-lib={t.id} data-lib-plain>
            <Link className="lib-preview" aria-label={`${t.name} ausfüllen`} to={`/drucken?vorlage=${encodeURIComponent(t.id)}`}><LabelPreview doc={doc} zoom={Math.min(1.6, 56 / Math.max(doc.w, 1), 28 / Math.max(doc.h, 1))} /></Link>
            <h3>{t.name}</h3>
            <p className="small muted">{t.builtin ? 'Eingebaute Vorlage' : 'Eigene Vorlage'} · Größe: {needText(t.doc)}</p>
            {fitList({ fits })}
            <p className="row-actions">
              <Link className="btn small primary" to={`/drucken?vorlage=${encodeURIComponent(t.id)}`}><PencilLine size={15} /> Ausfüllen &amp; drucken</Link>
              {t.builtin ? <button type="button" className="btn small ghost" onClick={() => adapt(t)}><Pencil size={15} /> Frei gestalten</button>
                : <Link className="btn small ghost" to={`/drucken?reiter=editor&vorlage=${encodeURIComponent(t.id)}`}><Pencil size={15} /> Bearbeiten</Link>}
            </p>
          </article>
        ))}
        {visible.map(({ rs, main: { base, v } }) => openBase && v.d === openDesign ? editor(openBase) : (
          <article key={v.d} className="lib-card" data-lib={base.id} data-lib-design={v.d}>
            <button type="button" className="lib-preview" aria-label={`${designOf(base.id)?.design.name ?? base.name} beschriften`} onClick={() => setOpen(base.id)}><LabelPreview doc={v.doc} zoom={Math.min(1.6, 56 / Math.max(v.doc.w, 1), 28 / Math.max(v.doc.h, 1))} /></button>
            <h3>{designOf(base.id)?.design.name ?? base.name}</h3>
            <p className="small muted">{rs.length > 1 ? `${rs.length} Größen – wählbar beim Beschriften:` : `Größe: ${needText(v.t.doc)}`}</p>
            {rs.length > 1 ? sizeChips(rs) : fitList(v)}
            <p className="row-actions"><button type="button" className="btn small primary" data-lib-edit onClick={() => setOpen(base.id)}><PencilLine size={15} /> Beschriften</button></p>
          </article>))}
      </div>
      {shown < combinedTotal && <p className="row-actions"><button type="button" className="btn" onClick={() => setShown((s) => s + PAGE)}>Weitere {Math.min(PAGE, combinedTotal - shown)} zeigen</button></p>}
    </>
  );
}
