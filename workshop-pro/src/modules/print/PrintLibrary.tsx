import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pencil, Printer, RefreshCw, Search } from 'lucide-react';
import { checkOnline, fitFor, needText, printable, type Online } from '../../print/compat';
import { CATEGORIES, LIBRARY, libraryFormat } from '../../print/library';
import { usePrinters } from '../../print/printers';
import { printApi } from '../../print/queue';
import { SOURCE_LABEL } from '../../print/sources';
import { duplicateTemplate } from '../../print/templates';
import { Card, Notice } from '../../ui/components';
import { LabelPreview } from './LabelPreview';

interface WinPrinter { name: string; status?: number | null }
const listWin = (): Promise<WinPrinter[]> | undefined => (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<WinPrinter[]> } }).workshopDesktop?.listPrinters?.();
const PAGE = 24;
const ONLINE_TEXT: Record<Online, string> = { ja: 'bereit', nein: 'nicht erreichbar', unbekannt: 'Verbindung erst beim Druck prüfbar' };

/** Bibliothek: alle fertigen Etiketten, mit benötigtem Material und welchen Drucker sie gerade druckbar machen. */
export function PrintLibrary() {
  const db = usePrinters(), navigate = useNavigate();
  const [cat, setCat] = useState<string>(''), [q, setQ] = useState(''), [only, setOnly] = useState(false), [shown, setShown] = useState(PAGE), [kind, setKind] = useState<'' | 'band' | 'etikett'>('');
  const [online, setOnline] = useState<Record<string, Online>>({}), [checking, setChecking] = useState(false);
  const check = useCallback(async () => {
    setChecking(true);
    const win = await (listWin()?.catch(() => null) ?? Promise.resolve(null));
    setOnline(await checkOnline(db.profiles, win, printApi()));
    setChecking(false);
  }, [db.profiles]);
  useEffect(() => { void check(); }, [check]);
  const needle = q.trim().toLowerCase();
  const rows = useMemo(() => LIBRARY.map((t) => {
    const fits = db.profiles.map((p) => ({ p, ...fitFor(t.doc, p), on: online[p.id] ?? 'unbekannt' as Online }));
    return { t, fits, ok: fits.some((f) => printable(f.fit, f.on)) };
  }), [db.profiles, online]);
  const list = rows.filter(({ t, ok }) => (!cat || t.group === cat) && (!only || ok) && (!kind || (kind === 'band') === !!t.doc.continuous) && (!needle || `${t.name} ${t.group} ${needText(t.doc)}`.toLowerCase().includes(needle)));
  const best = (r: (typeof rows)[number]) => r.fits.find((f) => printable(f.fit, f.on) && f.on === 'ja') ?? r.fits.find((f) => printable(f.fit, f.on));
  const adapt = (id: string) => { const t = LIBRARY.find((x) => x.id === id); if (!t) return; duplicateTemplate(t); navigate('/drucken?reiter=editor'); };
  return (
    <>
      <Card title={`Etiketten-Bibliothek (${LIBRARY.length} Vorlagen)`} actions={<button type="button" className="btn small" data-check-online disabled={checking} onClick={() => { void check(); }}><RefreshCw size={15} /> {checking ? 'Prüfe …' : 'Verbindungen prüfen'}</button>}>
        {db.profiles.length === 0 ? <Notice kind="warn">Noch kein Drucker eingerichtet – drucken lässt sich erst danach. <Link to="/drucken?reiter=drucker">Drucker einrichten</Link></Notice> : (
          <div className="lib-printers" data-lib-printers>{db.profiles.map((p) => { const on = online[p.id] ?? 'unbekannt'; return <span key={p.id} className={`lib-dot ${on}`} title={ONLINE_TEXT[on]}><i />{p.name}<span className="small muted"> · {ONLINE_TEXT[on]}</span></span>; })}</div>
        )}
        <label className="search"><Search size={18} aria-hidden /><input type="search" aria-label="Bibliothek durchsuchen" placeholder="Suchen, z. B. Schraube, Stromkreis, 12 mm …" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} /></label>
        <div className="variants" data-lib-cats>
          <button type="button" className={`btn small ${cat === '' ? 'active' : ''}`} onClick={() => { setCat(''); setShown(PAGE); }}>Alle</button>
          {CATEGORIES.map((c) => <button key={c} type="button" className={`btn small ${cat === c ? 'active' : ''}`} onClick={() => { setCat(c); setShown(PAGE); }}>{c}</button>)}
        </div>
        <p className="row-actions">
          <select aria-label="Art" value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setShown(PAGE); }}><option value="">Band und Etiketten</option><option value="band">nur Band (P-touch)</option><option value="etikett">nur Etiketten</option></select>
          <label className="check"><input type="checkbox" checked={only} onChange={(e) => { setOnly(e.target.checked); setShown(PAGE); }} /> nur, was ich gerade drucken kann</label>
          <span className="small muted">{list.length} Treffer</span>
        </p>
        <p className="small muted"><span className="lib-dot ja"><i />grün</span> passendes Material eingelegt und Drucker meldet sich bereit · <span className="lib-dot unbekannt"><i />gelb</span> passt, Verbindung erst beim Druck prüfbar · <span className="lib-dot nein"><i />grau</span> anderes Material nötig oder nicht erreichbar</p>
      </Card>
      <div className="lib-grid" data-lib-grid>{list.slice(0, shown).map((r) => { const b = best(r), f = libraryFormat(r.t); return (
        <article key={r.t.id} className="lib-card" data-lib={r.t.id}>
          <div className="lib-preview"><LabelPreview doc={r.t.doc} zoom={Math.min(1.6, 150 / Math.max(r.t.doc.w, 1), 80 / Math.max(r.t.doc.h, 1))} /></div>
          <h3>{r.t.name}</h3>
          <p className="small"><strong>Benötigt:</strong> {needText(r.t.doc)}{f?.band ? <span className="muted"> · Länge {String(r.t.doc.w).replace('.', ',')} mm</span> : null}</p>
          <p className="small muted">{r.t.group} · Daten: {SOURCE_LABEL[r.t.source]}</p>
          {r.t.note && <p className="small muted">{r.t.note}</p>}
          <div className="lib-fit">{r.fits.length === 0 ? <span className="small muted">kein Drucker eingerichtet</span> : r.fits.map((x) => { const st = printable(x.fit, x.on) ? (x.on === 'ja' ? 'ja' : 'unbekannt') : 'nein'; return <span key={x.p.id} className={`lib-dot ${st}`} title={`${x.why}${x.on === 'nein' ? ' – Drucker nicht erreichbar' : ''}`}><i />{x.p.name}{x.fit !== 'passt' && <span className="small muted"> · {x.why}</span>}</span>; })}</div>
          <p className="row-actions">
            {b ? <Link className="btn small primary" data-lib-print to={`/drucken?vorlage=${encodeURIComponent(r.t.id)}&drucker=${encodeURIComponent(b.p.id)}`}><Printer size={15} /> Drucken</Link>
              : <button type="button" className="btn small" data-lib-print disabled title="Kein passender Drucker verbunden oder anderes Material nötig"><Printer size={15} /> Drucken</button>}
            <button type="button" className="btn small ghost" onClick={() => adapt(r.t.id)}><Pencil size={15} /> Anpassen</button>
          </p>
        </article>); })}</div>
      {shown < list.length && <p className="row-actions"><button type="button" className="btn" onClick={() => setShown((s) => s + PAGE)}>Weitere {Math.min(PAGE, list.length - shown)} zeigen</button></p>}
    </>
  );
}
