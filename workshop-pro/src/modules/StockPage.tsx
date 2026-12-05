import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { fmt, money } from '../core/num';
import { addArticle, book, orderList, removeArticle, STOCK_CATEGORIES, stockValue, updateArticle, useStock, type Article } from '../store/stock';
import { Card, Field, Notice, NumInput, Stat, Tabs } from '../ui/components';
import { LabelShortcuts } from './print/LabelShortcuts';
import { fmtDate } from '../core/date';
import { quickLabelPath } from '../print/quickLabel';
import { binPath } from '../calc/shelves';
import { allBins, useShelves } from '../store/shelves';
import ShelvesTab from './ShelvesTab';


function ArticleRow({ a, focus = false }: { a: Article; focus?: boolean }) {
  const [open, setOpen] = useState(focus);
  const li = useRef<HTMLLIElement>(null);
  useEffect(() => { if (focus) li.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); }, [focus]);
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const navigate = useNavigate();
  const low = a.minQty > 0 && a.qty < a.minQty;
  const doBook = (sign: 1 | -1) => {
    if (!(qty > 0)) { setErr('Bitte eine Menge größer als 0 eingeben – ob Zugang oder Entnahme, entscheidet der Knopf.'); return; }
    try {
      book(a.id, sign * qty, reason);
      setErr(null);
      setReason('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Buchung fehlgeschlagen.');
    }
  };
  return (
    <li ref={li} className={focus ? 'scan-focus' : undefined} data-article={a.id}>
      <div className="grow">
        <button className="linklike" onClick={() => setOpen((o) => !o)} aria-expanded={open}><strong>{a.name}</strong> <span className="muted small">{a.number}{a.location ? ` · ${a.location}` : ''}</span></button>
        <div className="row-actions">
          <span className={`badge ${low ? 'bad' : 'good'}`}>{fmt(a.qty, 2)} {a.unit}{a.minQty > 0 ? ` / min. ${fmt(a.minQty, 2)}` : ''}</span>
          <span className="copies-wrap"><input className="copies" type="number" min={0} step="any" value={qty} aria-label={`Menge für ${a.name}`} onChange={(e) => setQty(Number(e.target.value))} /></span>
          <button className="btn small" onClick={() => doBook(1)} aria-label="Zugang buchen"><Plus size={14} /> Zugang</button>
          <button className="btn small" onClick={() => doBook(-1)} aria-label="Entnahme buchen"><Minus size={14} /> Entnahme</button>
        </div>
        {err && <Notice kind="error">{err}</Notice>}
        {open && (
          <div className="subform">
            <div className="form-grid">
              <Field label="Bezeichnung"><input type="text" value={a.name} onChange={(e) => updateArticle(a.id, { name: e.target.value })} /></Field>
              <Field label="Artikelnummer"><input type="text" value={a.number} onChange={(e) => updateArticle(a.id, { number: e.target.value })} /></Field>
              <Field label="Kategorie"><select value={a.category} onChange={(e) => updateArticle(a.id, { category: e.target.value })}>{STOCK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <BinSelect a={a} />
              <Field label="Lagerort"><input type="text" value={a.location} placeholder="z. B. Regal 2, Kasten B4" onChange={(e) => updateArticle(a.id, { location: e.target.value })} /></Field>
              <Field label="Einheit"><input type="text" value={a.unit} onChange={(e) => updateArticle(a.id, { unit: e.target.value })} /></Field>
              <Field label="Mindestbestand"><NumInput value={a.minQty} onChange={(v) => updateArticle(a.id, { minQty: Number.isFinite(v) && v >= 0 ? v : 0 })} ariaLabel="Mindestbestand" /></Field>
              <Field label="Einkaufspreis netto je Einheit"><NumInput value={a.price ?? NaN} allowEmpty unit="€" onChange={(v) => updateArticle(a.id, { price: Number.isNaN(v) ? null : v })} ariaLabel="Einkaufspreis" /></Field>
              <Field label="Lieferant"><input type="text" value={a.supplier} onChange={(e) => updateArticle(a.id, { supplier: e.target.value })} /></Field>
              <Field label="Buchungsgrund (für die nächste Buchung)"><input type="text" value={reason} placeholder="z. B. Projekt Schrank Müller" onChange={(e) => setReason(e.target.value)} /></Field>
            </div>
            <div className="row-actions">
              <button className="btn small primary" data-art-print-qr onClick={() => navigate(quickLabelPath('art', [a.id]))}><Tag size={14} /> Etikett mit QR-Code</button>
              <button className="btn small" onClick={() => navigate(`/drucken?vorlage=std-ersatzteil&satz=${a.id}`)}><Tag size={14} /> Etikett mit Strichcode</button>
              {a.location.trim() && <button className="btn small" onClick={() => navigate(`/drucken?vorlage=std-lagerplatz&satz=${encodeURIComponent(`platz:${a.location.trim()}`)}`)}><Tag size={14} /> Etikett für Lagerplatz</button>}
              <button className="btn small danger" onClick={() => { if (confirm(`Artikel „${a.name}“ mit allen Buchungen löschen?`)) removeArticle(a.id); }}><Trash2 size={14} /> Artikel löschen</button>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

/** Lagerartikel einem Regalfach zuordnen (Reiter „Regale & Fächer“) */
function BinSelect({ a }: { a: Article }) {
  const db = useShelves();
  const bins = allBins(db);
  if (!bins.length && !a.binId) return null;
  const known = bins.some((x) => x.bin.id === a.binId);
  return (
    <Field label="Fach im Regal" help="Setzt auch den Lagerort. Regale legst du im Reiter „Regale & Fächer“ an.">
      <select value={a.binId ?? ''} aria-label="Fach im Regal" onChange={(e) => { const f = bins.find((x) => x.bin.id === e.target.value); updateArticle(a.id, f ? { binId: f.bin.id, location: binPath(f.depot, f.shelf, f.bin) } : { binId: undefined }); }}>
        <option value="">– kein Fach –</option>
        {a.binId && !known && <option value={a.binId}>(Fach gelöscht)</option>}
        {bins.map((x) => <option key={x.bin.id} value={x.bin.id}>{binPath(x.depot, x.shelf, x.bin)}</option>)}
      </select>
    </Field>
  );
}

/** Material & Lager – Reiter im Modul „Werkstatt & Lager“ (früher eigener Menüpunkt /lager). */
export default function StockPage() {
  const db = useStock();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'bestand' | 'bestellen' | 'buchungen' | 'regale'>(() => { const t = params.get('tab'); return t === 'bestellen' || t === 'buchungen' || t === 'regale' ? t : 'bestand'; });
  const [name, setName] = useState('');
  const [justAdded, setJustAdded] = useState('');
  const focusId = params.get('artikel') ?? justAdded;
  const [q, setQ] = useState(() => params.get('platz') ?? '');
  const [cat, setCat] = useState('Alle');
  const needle = q.trim().toLowerCase();
  const list = db.articles.filter((a) => (cat === 'Alle' || a.category === cat) && (!needle || [a.name, a.number, a.location, a.supplier, a.category].join(' ').toLowerCase().includes(needle)));
  const orders = orderList(db.articles);
  const bySupplier = [...new Set(orders.map((o) => o.article.supplier || 'ohne Lieferant'))];
  return (
    <>
      <div className="stats">
        <Stat primary label="Artikel" value={db.articles.length} />
        <Stat label="Unter Mindestbestand" value={orders.length} />
        <Stat label="Lagerwert netto" value={money(stockValue(db.articles))} sub="Bestand × Einkaufspreis" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'bestand', label: 'Bestand' }, { id: 'bestellen', label: `Bestellliste (${orders.length})` }, { id: 'buchungen', label: 'Buchungen' }, { id: 'regale', label: 'Regale & Fächer' }]} />
      {tab === 'regale' && <ShelvesTab focusBin={params.get('fach') ?? ''} />}
      {tab === 'regale' && <LabelShortcuts cat="Lager & Ordnung" sub="plaetze" title="Regale und Plätze beschriften" />}
      {tab === 'bestand' && (
        <Card>
          <form className="savebar" onSubmit={(e) => { e.preventDefault(); const a = addArticle(name); setName(''); setQ(''); setCat('Alle'); setJustAdded(a.id); }}>
            <input type="text" value={name} placeholder="Artikel anlegen – Bezeichnung" aria-label="Bezeichnung des neuen Artikels" onChange={(e) => setName(e.target.value)} />
            <button className="btn primary" type="submit"><Plus size={16} /> Artikel</button>
          </form>
          {db.articles.length > 0 && (
            <div className="form-grid">
              <Field label="Suchen"><input type="search" value={q} placeholder="Name, Nummer, Lagerort, Lieferant …" onChange={(e) => setQ(e.target.value)} /></Field>
              <Field label="Kategorie"><select value={cat} onChange={(e) => setCat(e.target.value)}><option>Alle</option>{STOCK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
          )}
          {justAdded && db.articles.some((x) => x.id === justAdded) && <Notice kind="ok"><span data-art-added>Angelegt – unten Kategorie, Lagerort und Einheit eintragen, dann „Etikett mit QR-Code“ drucken. Der Scan öffnet den Artikel zum Buchen.</span></Notice>}
          <ul className="plain-list">{list.map((a) => <ArticleRow key={a.id} a={a} focus={a.id === focusId} />)}</ul>
          {list.length === 0 && <p className="muted">{db.articles.length ? 'Kein Treffer.' : 'Noch keine Artikel. Auf den Namen tippen öffnet später die Stammdaten.'}</p>}
          <p className="muted small">Der Bestand ändert sich nur über Buchungen und kann nicht negativ werden. Ersatzteile lassen sich auch direkt aus einem Wartungseintrag im Inventar ausbuchen.</p>
        </Card>
      )}
      {tab === 'bestand' && db.articles.length > 0 && <LabelShortcuts cat="Lager & Ordnung" sub="artikel" title="Artikel beschriften" />}
      {tab === 'bestellen' && (
        <Card title="Bestellvorschlag" actions={<button className="btn no-print" onClick={() => window.print()}>Drucken / PDF</button>}>
          {orders.length === 0 && <p className="muted">Kein Artikel liegt unter seinem Mindestbestand.</p>}
          {bySupplier.map((sup) => (
            <div key={sup}>
              <h3>{sup}</h3>
              <table className="list"><thead><tr><th>Artikel</th><th>Nummer</th><th>Bestand</th><th>Mindestbestand</th><th>Fehlmenge</th></tr></thead>
                <tbody>{orders.filter((o) => (o.article.supplier || 'ohne Lieferant') === sup).map(({ article: a, missing }) => <tr key={a.id}><td><strong>{a.name}</strong></td><td>{a.number}</td><td>{fmt(a.qty, 2)} {a.unit}</td><td>{fmt(a.minQty, 2)}</td><td><strong>{fmt(missing, 2)} {a.unit}</strong></td></tr>)}</tbody></table>
            </div>
          ))}
          <p className="muted small">Fehlmenge = Mindestbestand − Bestand. Bestellmengen (Verpackungseinheiten, Reserve) legst du selbst fest. Fürs Einkaufen: im <Link to="/einkauf">Einkaufszettel</Link> unter „Alles zusammen“ „Fehlendes aus dem Lager mit aufnehmen“ einschalten – dann steht es mit auf dem Zettel.</p>
        </Card>
      )}
      {tab === 'buchungen' && (
        <Card title="Letzte Buchungen">
          {db.movements.length === 0 && <p className="muted">Noch keine Buchungen.</p>}
          <div className="table-wrap"><table className="list"><thead><tr><th>Datum</th><th>Artikel</th><th>Menge</th><th>Bestand danach</th><th>Grund</th></tr></thead>
            <tbody>{db.movements.slice(0, 200).map((m) => { const a = db.articles.find((x) => x.id === m.articleId); return <tr key={m.id}><td>{fmtDate(m.date)}</td><td>{a?.name ?? (m.name ? `${m.name} (gelöscht)` : '–')}</td><td className={m.delta < 0 ? 'bad-mark' : 'ok-mark'}>{m.delta > 0 ? '+' : ''}{fmt(m.delta, 2)}</td><td>{fmt(m.balance, 2)} {a?.unit}</td><td>{m.reason}</td></tr>; })}</tbody></table></div>
        </Card>
      )}
    </>
  );
}
