import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pencil, PencilLine, Printer, RefreshCw, Ruler, Search, X } from 'lucide-react';
import { checkOnline, fitFor, needText, printable, type Fit, type Online } from '../../print/compat';
import { BAND_MIN, CATEGORIES, designOf, editableHead, fitBandLength, LIBRARY, libraryFormat, libraryTemplate, maxLenOf, MEDIA_OVERVIEW, squeezeOf } from '../../print/library';
import { fieldsOf, resolve, type Data, type LabelTemplate } from '../../print/model';
import { usePrinters, type PrinterProfile } from '../../print/printers';
import { printApi } from '../../print/queue';
import { records, SOURCE_LABEL } from '../../print/sources';
import { duplicateTemplate } from '../../print/templates';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { LabelPreview } from './LabelPreview';

interface WinPrinter { name: string; status?: number | null }
const listWin = (): Promise<WinPrinter[]> | undefined => (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<WinPrinter[]> } }).workshopDesktop?.listPrinters?.();
const PAGE = 24;
const ONLINE_TEXT: Record<Online, string> = { ja: 'bereit', nein: 'nicht erreichbar', unbekannt: 'Verbindung erst beim Druck prüfbar' };
const FIELD_LABEL: Record<string, string> = { text: 'Text', zeile2: 'Zweite Zeile', zeile3: 'Dritte Zeile' };
type FitRow = { p: PrinterProfile; fit: Fit; why: string; on: Online };
const stateOf = (x: FitRow) => (printable(x.fit, x.on) ? (x.on === 'ja' ? 'ja' : 'unbekannt') : 'nein');

/** Eigene Angaben je Gestaltung (gelten für alle Größen) bzw. je Vorlage (Bandlänge). */
interface Custom { vals: Record<string, Data>; heads: Record<string, string>; lens: Record<string, number>; recs: Record<string, string> }

/** Bibliothek: fertige Etiketten zum direkten Beschriften, mit benötigtem Material und welchen Drucker sie gerade druckbar machen. */
export function PrintLibrary() {
  const db = usePrinters(), navigate = useNavigate();
  const [cat, setCat] = useState<string>(''), [q, setQ] = useState(''), [only, setOnly] = useState(false), [shown, setShown] = useState(PAGE), [kind, setKind] = useState<'' | 'band' | 'etikett'>('');
  const [online, setOnline] = useState<Record<string, Online>>({}), [checking, setChecking] = useState(false);
  const [open, setOpen] = useState(''), [c, setC] = useState<Custom>({ vals: {}, heads: {}, lens: {}, recs: {} });
  const check = useCallback(async () => {
    setChecking(true);
    const win = await (listWin()?.catch(() => null) ?? Promise.resolve(null));
    setOnline(await checkOnline(db.profiles, win, printApi()));
    setChecking(false);
  }, [db.profiles]);
  useEffect(() => { void check(); }, [check]);
  const recCache = useMemo(() => new Map<string, ReturnType<typeof records>>(), []);
  const recsOf = (t: LabelTemplate) => { if (t.source === 'frei') return []; if (!recCache.has(t.source)) recCache.set(t.source, records(t.source)); return recCache.get(t.source)!; };

  /** Vorlage mit eigenen Angaben, Daten für die Vorschau und Passung je Drucker */
  const view = (base: LabelTemplate) => {
    const d = designOf(base.id)?.design.id ?? base.id;
    const t = libraryTemplate(base.id, { head: c.heads[d], bandLen: c.lens[base.id] }) ?? base;
    const rec = base.source === 'frei' ? undefined : recsOf(base).find((r) => r.id === c.recs[d]);
    const vals = c.vals[d] ?? {};
    const data: Data | undefined = base.source === 'frei' ? (Object.values(vals).some((v) => v.trim()) ? vals : undefined) : rec?.data;
    const fits: FitRow[] = db.profiles.map((p) => ({ p, ...fitFor(t.doc, p), on: online[p.id] ?? 'unbekannt' }));
    const best = fits.find((f) => printable(f.fit, f.on) && f.on === 'ja') ?? fits.find((f) => printable(f.fit, f.on));
    const params = new URLSearchParams({ vorlage: base.id });
    if (best) params.set('drucker', best.p.id);
    if (c.heads[d] !== undefined) params.set('kopf', c.heads[d]);
    if (c.lens[base.id] !== undefined) params.set('laenge', String(c.lens[base.id]));
    if (base.source === 'frei') { for (const [k, v] of Object.entries(vals)) if (v.trim()) params.set(`feld.${k}`, v); }
    else if (rec) params.set('satz', rec.id);
    return { t, d, rec, vals, doc: data ? resolve(t.doc, data) : t.doc, filled: !!data, fits, best, href: `/drucken?${params.toString()}` };
  };

  const needle = q.trim().toLowerCase();
  const rows = LIBRARY.map((t) => ({ base: t, v: view(t) }));
  const list = rows.filter(({ base, v }) => (!cat || base.group === cat) && (!only || !!v.best) && (!kind || (kind === 'band') === !!base.doc.continuous) && (!needle || `${base.name} ${base.group} ${needText(base.doc)}`.toLowerCase().includes(needle)));
  const adapt = (t: LabelTemplate) => { duplicateTemplate(t); navigate('/drucken?reiter=editor'); };
  const set = <K extends keyof Custom>(k: K, key: string, v: Custom[K][string] | undefined) => setC((s) => { const m = { ...s[k] } as Record<string, unknown>; if (v === undefined) delete m[key]; else m[key] = v; return { ...s, [k]: m }; });

  const printBtn = (v: ReturnType<typeof view>, big = false) => v.best
    ? <Link className={`btn ${big ? '' : 'small '}primary`} data-lib-print to={v.href}><Printer size={big ? 18 : 15} /> Drucken{big ? ` auf ${v.best.p.name}` : ''}</Link>
    : <button type="button" className={`btn ${big ? '' : 'small'}`} data-lib-print disabled title="Kein passender Drucker verbunden oder anderes Material nötig"><Printer size={big ? 18 : 15} /> Drucken</button>;
  const fitList = (v: ReturnType<typeof view>) => <div className="lib-fit">{v.fits.length === 0 ? <span className="small muted">kein Drucker eingerichtet</span> : v.fits.map((x) => <span key={x.p.id} className={`lib-dot ${stateOf(x)}`} title={`${x.why}${x.on === 'nein' ? ' – Drucker nicht erreichbar' : ''}`}><i />{x.p.name}{x.fit !== 'passt' && <span className="small muted"> · {x.why}</span>}{x.fit === 'passt' && x.on === 'nein' && <span className="small muted"> · nicht erreichbar</span>}</span>)}</div>;

  const editor = (base: LabelTemplate) => {
    const v = view(base), ref = designOf(base.id)!, f = libraryFormat(base)!, head = editableHead(ref.design);
    const siblings = LIBRARY.filter((x) => designOf(x.id)?.design.id === v.d);
    const recs = recsOf(base), squeeze = squeezeOf(v.doc);
    const headShown = head !== undefined && base.doc.elements.some((e) => e.type === 'text' && e.text === head);
    return (
      <article key={base.id} className="lib-card lib-open" data-lib={base.id} data-lib-editor>
        <div className="lib-edit-head"><h3>{ref.design.name}</h3><button type="button" className="btn small ghost icon" aria-label="Bearbeiten schließen" onClick={() => setOpen('')}><X size={16} /></button></div>
        <div className="lib-edit">
          <div className="form-grid">
            <Field label="Größe"><div className="variants" data-lib-formats>{siblings.map((s) => { const sv = view(s); const st = sv.best ? (sv.best.on === 'ja' ? 'ja' : 'unbekannt') : 'nein'; return <button key={s.id} type="button" className={`btn small ${s.id === base.id ? 'active' : ''}`} data-lib-format={s.id} onClick={() => setOpen(s.id)}><span className={`lib-dot ${st}`}><i />{libraryFormat(s)!.name}</span></button>; })}</div></Field>
            {base.source === 'frei' ? fieldsOf(base.doc).map((k) => (
              <Field key={k} label={base.hints?.[k] ?? FIELD_LABEL[k] ?? k}><input type="text" aria-label={FIELD_LABEL[k] ?? k} value={v.vals[k] ?? ''} onChange={(e) => set('vals', v.d, { ...v.vals, [k]: e.target.value })} /></Field>
            )) : recs.length === 0 ? <Notice kind="warn">{base.source === 'pruefung' ? 'Es gibt noch kein Gerät mit dokumentierter Prüfung oder Kalibrierung. Prüfkennzeichnungen entstehen nur aus einem Eintrag „Prüfung“ in der Gerätehistorie.' : `Für „${SOURCE_LABEL[base.source]}“ sind noch keine Datensätze angelegt.`}</Notice> : (
              <Field label={`Datensatz (${SOURCE_LABEL[base.source]})`}><select aria-label="Datensatz" value={v.rec?.id ?? ''} onChange={(e) => set('recs', v.d, e.target.value || undefined)}><option value="">– wählen –</option>{recs.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></Field>
            )}
            {head !== undefined && (headShown || c.heads[v.d] !== undefined) && <Field label="Überschrift (leer = ohne)"><input type="text" aria-label="Überschrift" value={c.heads[v.d] ?? head} onChange={(e) => set('heads', v.d, e.target.value)} /></Field>}
            {f.band && (
              <Field label="Bandlänge">
                <span className="row-actions"><NumInput ariaLabel="Bandlänge" unit="mm" value={v.t.doc.w} onChange={(n) => set('lens', base.id, Number.isFinite(n) ? n : undefined)} />
                  <button type="button" className="btn small" data-lib-fitlen onClick={() => { const n = fitBandLength(base.id, v.filled ? (base.source === 'frei' ? v.vals : v.rec!.data) : {}, c.heads[v.d]); if (n) set('lens', base.id, n); }}><Ruler size={15} /> an Text anpassen</button></span>
              </Field>
            )}
          </div>
          <div className="print-side">
            <div className="label-stage"><LabelPreview doc={v.doc} zoom={Math.min(3, 300 / Math.max(v.doc.w, 1), 140 / Math.max(v.doc.h, 1))} /></div>
            <p className="small"><strong>Benötigt:</strong> {needText(v.t.doc)}{f.band ? ` · Länge ${String(v.t.doc.w).replace('.', ',')} mm` : ''}</p>
            {squeeze > 1.15 && <div data-lib-squeeze><Notice kind="warn">Text ist zu lang und wird schmaler gedruckt{f.band ? ' – mit „an Text anpassen“ wird das Band passend länger' : ' – kürzer fassen oder eine größere Größe wählen'}.</Notice></div>}
            {f.band && <p className="small muted">Länge {BAND_MIN}–{maxLenOf(f.id)} mm.</p>}
            {fitList(v)}
            <p className="row-actions">{printBtn(v, true)}<button type="button" className="btn ghost" onClick={() => adapt(v.t)}><Pencil size={15} /> Im Editor gestalten</button></p>
            {base.note && <p className="small muted">{base.note}</p>}
          </div>
        </div>
      </article>
    );
  };

  const visible = list.slice(0, shown);
  const openBase = open ? LIBRARY.find((x) => x.id === open) : undefined;
  return (
    <>
      <Card title={`Etiketten-Bibliothek (${LIBRARY.length} Vorlagen)`} actions={<button type="button" className="btn small" data-check-online disabled={checking} onClick={() => { void check(); }}><RefreshCw size={15} /> {checking ? 'Prüfe …' : 'Verbindungen prüfen'}</button>}>
        {db.profiles.length === 0 ? <Notice kind="warn">Noch kein Drucker eingerichtet – drucken lässt sich erst danach. <Link to="/drucken?reiter=drucker">Drucker einrichten</Link></Notice> : (
          <div className="lib-printers" data-lib-printers>{db.profiles.map((p) => { const on = online[p.id] ?? 'unbekannt'; return <span key={p.id} className={`lib-dot ${on}`} title={ONLINE_TEXT[on]}><i />{p.name}<span className="small muted"> · {ONLINE_TEXT[on]}</span></span>; })}</div>
        )}
        <label className="search"><Search size={18} aria-hidden /><input type="search" aria-label="Bibliothek durchsuchen" placeholder="Suchen, z. B. Schraube, Stromkreis, 12 mm …" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} /></label>
        <div className="variants" data-lib-cats>
          <button type="button" className={`btn small ${cat === '' ? 'active' : ''}`} onClick={() => { setCat(''); setShown(PAGE); }}>Alle</button>
          {CATEGORIES.map((x) => <button key={x} type="button" className={`btn small ${cat === x ? 'active' : ''}`} onClick={() => { setCat(x); setShown(PAGE); }}>{x}</button>)}
        </div>
        <p className="row-actions">
          <select aria-label="Art" value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setShown(PAGE); }}><option value="">Band und Etiketten</option><option value="band">nur Band und Schlauch (P-touch)</option><option value="etikett">nur Etiketten</option></select>
          <label className="check"><input type="checkbox" checked={only} onChange={(e) => { setOnly(e.target.checked); setShown(PAGE); }} /> nur, was ich gerade drucken kann</label>
          <span className="small muted">{list.length} Treffer</span>
        </p>
        <p className="small muted">„Beschriften“ öffnet die Vorlage zum direkten Ausfüllen – der Text gilt für alle Größen derselben Vorlage.</p>
        <p className="small muted"><span className="lib-dot ja"><i />grün</span> passendes Material eingelegt und Drucker meldet sich bereit · <span className="lib-dot unbekannt"><i />gelb</span> passt, Verbindung erst beim Druck prüfbar · <span className="lib-dot nein"><i />grau</span> anderes Material nötig oder nicht erreichbar</p>
      </Card>
      <details className="card lib-media" data-lib-media>
        <summary><strong>Material-Übersicht Brother und MakeID</strong> <span className="small muted">– was es gibt, welches Gerät es kann, was FacilityOS druckt</span></summary>
        <div className="table-wrap"><table className="grid">
          <thead><tr><th>Marke</th><th>Material</th><th>Größen</th><th>Gerät</th><th>In FacilityOS</th></tr></thead>
          <tbody>{MEDIA_OVERVIEW.map((m) => <tr key={m.brand + m.material}><td>{m.brand}</td><td>{m.material}<div className="small muted">{m.note}</div></td><td>{m.sizes}</td><td>{m.devices}</td><td><span className={`lib-dot ${m.status === 'angebunden' ? 'ja' : 'nein'}`}><i />{m.status}</span></td></tr>)}</tbody>
        </table></div>
        <p className="small muted">Quellen: Brother-Anleitung und Kompatibilitätstabelle PT-E560BT, Brother-Rasterreferenz PT-E550W/P750W/P710BT (zitiert in den offenen Projekten ptouch-go und nbuchwitz/ptouch), ptouch-print; MakeID-Angaben aus Händlerseiten.</p>
      </details>
      {openBase && !visible.some((r) => r.base.id === open) && <div className="lib-grid">{editor(openBase)}</div>}
      <div className="lib-grid" data-lib-grid>{visible.map(({ base, v }) => base.id === open ? editor(base) : (
        <article key={base.id} className="lib-card" data-lib={base.id}>
          <button type="button" className="lib-preview" aria-label={`${base.name} beschriften`} onClick={() => setOpen(base.id)}><LabelPreview doc={v.doc} zoom={Math.min(1.6, 150 / Math.max(v.doc.w, 1), 80 / Math.max(v.doc.h, 1))} /></button>
          <h3>{base.name}</h3>
          <p className="small"><strong>Benötigt:</strong> {needText(v.t.doc)}{libraryFormat(base)?.band ? <span className="muted"> · Länge {String(v.t.doc.w).replace('.', ',')} mm</span> : null}</p>
          <p className="small muted">{base.group} · Daten: {SOURCE_LABEL[base.source]}</p>
          {fitList(v)}
          <p className="row-actions">
            {printBtn(v)}
            <button type="button" className="btn small" data-lib-edit onClick={() => setOpen(base.id)}><PencilLine size={15} /> Beschriften</button>
          </p>
        </article>))}</div>
      {shown < list.length && <p className="row-actions"><button type="button" className="btn" onClick={() => setShown((s) => s + PAGE)}>Weitere {Math.min(PAGE, list.length - shown)} zeigen</button></p>}
    </>
  );
}
