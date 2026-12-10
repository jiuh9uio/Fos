import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, ChevronDown, ChevronRight, ExternalLink, FolderOpen, ImageOff, LayoutGrid, Minus, Plus, Search, ShoppingCart, Store, Trash2, Wrench, X } from 'lucide-react';
import { listTotal } from '../calc/shopping';
import { departmentOf, DEPARTMENTS, OTHER_DEPT, parseQuick } from '../calc/smartShopping';
import { catalogByDept, DEPTS, searchCatalog, type CatalogItem, type Dept } from '../data/bauCatalog';
import { useProjects } from '../store/projects';
import { useRooms } from '../store/rooms';
import { useSettings } from '../store/settings';
import { addListItem, createShopList, patchShopList, removeShopList, setListItemQty, setShopItemPrice, setShopListRoom, toggleShopItem, useShopping, type ShopList } from '../store/shopping';
import { Card, NumInput } from '../ui/components';
import { reward } from '../ui/reward';
import { FixingAdvisor } from './FixingAdvisor';
import { ScrewPicker, type ScrewChoice } from './print/ScrewPicker';
import { sizeText } from '../print/screwPresets';
import { DRIVES } from '../data/screwCatalog';
import { readSlipImage } from '../print/slipImage';
import { addShop, allShops, removeShop, SHOP_NAME_MAX, SHOP_PRESETS, useOwnShops } from '../store/shops';
import { imageSearchUrl, PRODUCT_IMAGE_MAX, removeProductImage, setOwnProductImage, setProductImageFrom, useProductCredits, useProductImages } from '../store/productImages';
import { commonsCredit, searchCommons, type CommonsHit } from '../data/commonsImages';
import './shoplists.css';
import { money } from '../core/num';

const SCREW_DEPT = 'Schrauben, Dübel & Beschläge';

/** Eigenen Laden eintippen und anlegen. */
function ShopAdd({ onAdded, onCancel }: { onAdded: (name: string) => void; onCancel: () => void }) {
  const [v, setV] = useState('');
  const ok = () => { const n = addShop(v); if (n) onAdded(n); };
  return (
    <span className="sl-shopadd" data-shop-add>
      <input type="text" value={v} autoFocus maxLength={SHOP_NAME_MAX} placeholder="Name, z. B. Baustoffhandel Meier" aria-label="Name des eigenen Ladens" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape') onCancel(); }} />
      <button type="button" className="btn small primary" data-shop-add-ok disabled={!v.trim()} onClick={ok}>Speichern</button>
      <button type="button" className="btn small ghost icon" aria-label="Abbrechen" onClick={onCancel}><X size={15} /></button>
    </span>
  );
}

/** Laden wählen: Vorschläge, eigene Läden, neuen anlegen, eigene wieder löschen. */
export function ShopChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const own = useOwnShops();
  const [adding, setAdding] = useState(false);
  return (
    <div className="sl-shops" data-shops>
      <span className="field-label"><Store size={15} aria-hidden /> Wo kaufst du ein?</span>
      <div className="choice-row compact" role="group" aria-label="Laden">
        {SHOP_PRESETS.map((m) => <button key={m.name} type="button" className={`choice-btn ${value === m.name ? 'on' : ''}`} aria-pressed={value === m.name} data-shop={m.name} title={m.kind} onClick={() => onChange(value === m.name ? '' : m.name)}>{m.name}</button>)}
        {own.map((m) => (
          <span key={m} className="sl-ownshop">
            <button type="button" className={`choice-btn ${value === m ? 'on' : ''}`} aria-pressed={value === m} data-shop={m} data-shop-own onClick={() => onChange(value === m ? '' : m)}>{m}</button>
            <button type="button" className="btn icon ghost small" aria-label={`Eigenen Laden ${m} löschen`} data-shop-del={m} onClick={() => { if (confirm(`Eigenen Laden „${m}“ aus der Auswahl löschen? Bestehende Listen behalten den Namen.`)) { removeShop(m); if (value === m) onChange(''); } }}><X size={13} /></button>
          </span>
        ))}
        {!adding && <button type="button" className="choice-btn sl-shopnew" data-shop-new onClick={() => setAdding(true)}><Plus size={15} /> Eigener Laden</button>}
      </div>
      {adding && <ShopAdd onAdded={(n) => { onChange(n); setAdding(false); }} onCancel={() => setAdding(false)} />}
    </div>
  );
}

/** Laden einer bestehenden Liste ändern (Auswahlfeld mit „eigener Laden“). */
function ShopSelect({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const own = useOwnShops();
  const [adding, setAdding] = useState(false);
  const names = allShops(own);
  return (
    <label className="field inline"><span className="field-label">Laden</span>
      {adding ? <ShopAdd onAdded={(n) => { onChange(n); setAdding(false); }} onCancel={() => setAdding(false)} /> : (
        <select value={value} aria-label={label} data-shop-select onChange={(e) => { if (e.target.value === '__neu') setAdding(true); else onChange(e.target.value); }}>
          <option value="">– egal –</option>
          {names.map((m) => <option key={m} value={m}>{m}</option>)}
          {value && !names.includes(value) && <option value={value}>{value}</option>}
          <option value="__neu">+ Eigener Laden …</option>
        </select>
      )}
    </label>
  );
}

/** Bild zum Artikel: bei Wikimedia Commons suchen und übernehmen, eigenes Foto, oder Bildersuche im Browser. */
function ProductPicture({ id, name }: { id: string; name: string }) {
  const src = useProductImages()[id];
  const credit = useProductCredits()[id];
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState<string | null>(null);
  const [hits, setHits] = useState<CommonsHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const take = async (f: File | undefined) => {
    if (!f) return;
    try { const { orig } = await readSlipImage(f, PRODUCT_IMAGE_MAX); setOwnProductImage(id, orig); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Das Bild ließ sich nicht öffnen.'); }
  };
  const search = async (text: string) => {
    if (!text.trim()) return;
    setBusy(true); setErr(''); setHits(null);
    try { setHits(await searchCommons(text)); } catch (e) { setErr(e instanceof Error && !/fetch/i.test(e.message) ? e.message : 'Keine Verbindung zum Bilderdienst – bist du im Internet?'); } finally { setBusy(false); }
  };
  const use = async (h: CommonsHit) => {
    setBusy(true); setErr('');
    try {
      const res = await fetch(h.thumb);
      if (!res.ok) throw new Error(`Das Bild ließ sich nicht laden (Fehler ${res.status}).`);
      const { orig } = await readSlipImage(await res.blob(), PRODUCT_IMAGE_MAX);
      setProductImageFrom(id, orig, { text: commonsCredit(h), page: h.page });
      setQ(null); setHits(null);
    } catch (e) { setErr(e instanceof Error && !/fetch/i.test(e.message) ? e.message : 'Das Bild ließ sich nicht laden.'); } finally { setBusy(false); }
  };
  return (
    <div className="sl-picbox" data-product-pic>
      <div className="sl-pic">
        {src ? <img src={src} alt={`Bild: ${name}`} /> : <span className="sl-pic-none" aria-hidden><ImageOff size={26} /></span>}
        <div className="sl-pic-actions">
          <button type="button" className="btn small primary" data-pic-find onClick={() => { const t = q ?? name; setQ(t); void search(t); }}><Search size={14} /> {src ? 'Anderes Bild suchen' : 'Bild suchen'}</button>
          <button type="button" className="btn small" data-pic-own onClick={() => file.current?.click()}><Camera size={14} /> Eigenes Foto</button>
          {src && <button type="button" className="btn small ghost" data-pic-del onClick={() => removeProductImage(id)}><Trash2 size={14} /> Bild entfernen</button>}
          <input ref={file} type="file" accept="image/*" hidden data-pic-file onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </div>
      {src && credit && <p className="small muted sl-credit" data-pic-credit><a href={credit.page} target="_blank" rel="noreferrer noopener">{credit.text}</a></p>}
      {q !== null && (
        <div className="sl-picsearch" data-pic-results>
          <form className="sl-picq" onSubmit={(e) => { e.preventDefault(); void search(q); }}>
            <input type="text" value={q} aria-label="Suchwort für das Bild" data-pic-q onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="btn small" disabled={busy || !q.trim()}>Suchen</button>
            <button type="button" className="btn small ghost icon" aria-label="Bildersuche schließen" onClick={() => { setQ(null); setHits(null); setErr(''); }}><X size={15} /></button>
          </form>
          {busy && <p className="small muted" role="status">Suche läuft …</p>}
          {hits && hits.length > 0 && <>
            <p className="small muted">Antippen, dann wird das Bild am Artikel gespeichert. Freie Bilder von Wikimedia Commons – die Quelle steht danach unter dem Bild.</p>
            <div className="sl-pichits">{hits.map((h) => <button key={h.page} type="button" className="sl-pichit" data-pic-hit title={`${h.title} – ${commonsCredit(h)}`} disabled={busy} onClick={() => void use(h)}><img src={h.thumb} alt={h.title} loading="lazy" /></button>)}</div>
          </>}
          {hits && hits.length === 0 && <p className="small" data-pic-none>Dazu gibt es dort kein Bild. Anderes Suchwort probieren (oft hilft ein einfacheres Wort oder Englisch) – oder:</p>}
          {(hits?.length === 0 || err) && <p><a className="btn small" href={imageSearchUrl(q || name)} target="_blank" rel="noreferrer noopener" data-pic-search><Search size={14} /> Bilder im Browser ansehen <ExternalLink size={11} /></a></p>}
        </div>
      )}
      {err && <p className="small" role="alert" data-pic-err>{err}</p>}
    </div>
  );
}

/** Name für den Einkaufszettel aus der Schrauben-Auswahl, z. B. „Spanplattenschraube Senkkopf 4 × 40, TX 20“. */
export function screwShopName(c: ScrewChoice): string {
  const size = c.sel[0] ? sizeText(c.preset, c.sel[0]) : '';
  const drive = c.drive ? [DRIVES[c.drive.id].text(c.drive.n), c.drive.also ? DRIVES[c.drive.also.id].text(c.drive.also.n) : ''].filter(Boolean).join(' + ') : '';
  return [[c.preset.name, c.head, size].filter(Boolean).join(' '), drive].filter(Boolean).join(', ');
}

/** Schraube oder Dübel wie bei den Etiketten auswählen (mit Bild), dann Menge – und auf die Liste. */
export function ScrewShopDialog({ onAdd, onClose }: { onAdd: (it: { name: string; qty: number; unit: string; group: string }) => void; onClose: () => void }) {
  const [kind, setKind] = useState<'schraube' | 'duebel'>('schraube');
  const [choice, setChoice] = useState<ScrewChoice | null>(null);
  const [qty, setQty] = useState(1);
  const [unit, setUnit] = useState<'Packung' | 'Stück'>('Packung');
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[data-screw-dialog]')) onClose(); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [onClose]);
  const name = choice ? screwShopName(choice) : '';
  const needsSize = !!choice && choice.sel.length === 0;
  return (
    <div className="sl-modal" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sl-dialog" role="dialog" aria-modal="true" aria-label="Schraube oder Dübel auswählen" data-screw-shop>
        <div className="lib-edit-head"><h2>Schraube oder Dübel auswählen</h2><button type="button" className="btn small ghost icon" aria-label="Fenster schließen" data-screw-shop-close onClick={onClose}><X size={18} /></button></div>
        <div className="choice-row compact" role="group" aria-label="Schraube oder Dübel">
          <button type="button" className={`choice-btn ${kind === 'schraube' ? 'on' : ''}`} aria-pressed={kind === 'schraube'} data-screw-kind="schraube" onClick={() => { setKind('schraube'); setChoice(null); }}>Schraube, Mutter, Scheibe</button>
          <button type="button" className={`choice-btn ${kind === 'duebel' ? 'on' : ''}`} aria-pressed={kind === 'duebel'} data-screw-kind="duebel" onClick={() => { setKind('duebel'); setChoice(null); }}>Dübel oder Anker</button>
        </div>
        <ScrewPicker key={kind} templateId={kind === 'schraube' ? 'lib-schraube-e62x29' : 'lib-duebel-e62x29'} values={{}} onFill={() => {}} onPick={setChoice} />
        {choice && (
          <div className="sl-pick" data-screw-shop-pick>
            <strong data-screw-shop-name>{name}</strong>
            {needsSize && <span className="small muted">Noch keine Größe gewählt – so kommt nur die Art auf die Liste.</span>}
            <div className="sl-qtyrow">
              <QtyStepper value={qty} onChange={setQty} label={name} />
              <span className="choice-row compact" role="group" aria-label="Einheit">{(['Packung', 'Stück'] as const).map((u) => <button key={u} type="button" className={`choice-btn ${unit === u ? 'on' : ''}`} aria-pressed={unit === u} data-screw-unit={u} onClick={() => setUnit(u)}>{u}</button>)}</span>
              <button type="button" className="btn primary" data-screw-shop-add disabled={!(qty > 0)} onClick={() => { if (!(qty > 0)) return; onAdd({ name, qty, unit, group: SCREW_DEPT }); setDone((d) => [...d, name]); reward('tick', `${num(qty)} ${unit} ${name}`); }}><Plus size={16} /> Auf die Liste</button>
            </div>
          </div>
        )}
        {done.length > 0 && <p className="small sl-done" data-added>Auf der Liste: {done.join(' · ')}</p>}
      </div>
    </div>
  );
}
const num = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
const todayLabel = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });

/** Artikel eintippen mit Vorschlägen aus der Datenbank – oder nach Abteilungen stöbern. */
export function ItemAdder({ onAdd }: { onAdd: (it: { name: string; qty: number; unit: string; group: string }) => void }) {
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<CatalogItem | null>(null);
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [browse, setBrowse] = useState<Dept | 'zu' | null>(null);
  const [brandOpen, setBrandOpen] = useState<string | null>(null);
  const [screw, setScrew] = useState(false);
  const hits = useMemo(() => (q.trim().length >= 2 && !pick ? searchCatalog(parseQuick(q)?.name ?? q, 10) : []), [q, pick]);
  const choose = (it: CatalogItem) => {
    setPick(it);
    // eingetippte Größe übernehmen, z. B. „Dübel 8“ → 8 mm
    const tokens = q.toLowerCase().split(/\s+/).filter((t) => /\d/.test(t));
    const hit = it.sizes?.find((sz) => tokens.some((t) => new RegExp(`(^|[^\\d,])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\d,]|$)`).test(sz.toLowerCase())));
    setSize(hit ?? it.sizes?.[0] ?? '');
    const p = parseQuick(q); setQty(p && /^\d/.test(q.trim()) ? p.qty : 1);
    setTimeout(() => document.querySelector('.sl-pick')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 60);
  };
  const commit = (it: CatalogItem, sz: string, n: number) => {
    if (!(n > 0)) return;
    onAdd({ name: sz ? `${it.name} ${sz}` : it.name, qty: n, unit: it.unit, group: it.dept });
    reward('tick', `${num(n)} ${it.unit} ${it.name}`);
    setPick(null); setQ(''); setSize(''); setQty(1);
  };
  const free = () => {
    const p = parseQuick(q); if (!p) return;
    const top = searchCatalog(p.name, 1)[0];
    if (top && top.name.toLowerCase() === p.name.toLowerCase()) { commit(top, '', p.qty); return; }
    onAdd({ name: p.name, qty: p.qty, unit: p.unit, group: '' }); reward('tick'); setQ('');
  };
  return (
    <div className="sl-adder">
      <form className="quick-add" onSubmit={(e) => { e.preventDefault(); if (pick) commit(pick, size, qty); else if (hits[0] && !/^\d/.test(q.trim())) choose(hits[0]); else free(); }}>
        <Search size={20} aria-hidden />
        <input type="text" value={q} placeholder="Artikel eintippen, z. B. Silikon, Dübel 8, E27, Kreppband" aria-label="Artikel suchen" onChange={(e) => { setQ(e.target.value); setPick(null); }} />
        <button type="button" className={`btn ${browse ? 'active' : ''}`} onClick={() => setBrowse(browse ? null : 'zu')}><LayoutGrid size={16} /> Stöbern</button>
        <button type="button" className="btn" data-screw-shop-open title="Schraube oder Dübel mit Bild auswählen – wie bei den Etiketten" onClick={() => setScrew(true)}><Wrench size={16} /> Schraube / Dübel</button>
      </form>
      {screw && <ScrewShopDialog onAdd={onAdd} onClose={() => setScrew(false)} />}
      {hits.length > 0 && (
        <ul className="sl-hits" role="listbox" aria-label="Vorschläge">
          {hits.map((h) => <li key={h.id}><button type="button" className="sl-hit" data-hit={h.id} onClick={() => choose(h)}><strong>{h.name}</strong><span className="muted small">{h.brand ? <span className="sl-brandtag">Marke</span> : null}{h.dept} · {h.sub}</span>{h.desc && <span className="sl-hit-desc small" data-hit-desc>{h.desc}</span>}</button></li>)}
          <li><button type="button" className="sl-hit free" onClick={free}><Plus size={14} /> „{q.trim()}“ so übernehmen</button></li>
        </ul>
      )}
      {pick && <PickPanel key={pick.id + size} item={pick} initialSize={size} initialQty={qty} onCommit={(sz, n) => commit(pick, sz, n)} onCancel={() => setPick(null)} />}
      {browse && (
        <div className="sl-browse">
          <div className="sl-depts" role="group" aria-label="Abteilung">
            {DEPTS.map((d) => <button key={d} type="button" className={`choice-btn ${browse === d ? 'on' : ''}`} aria-pressed={browse === d} onClick={() => setBrowse(d)}>{d}</button>)}
          </div>
          {browse !== 'zu' && catalogByDept(browse).map((g) => {
            const generic = g.items.filter((it) => !it.brand);
            const brands = [...new Set(g.items.map((it) => it.brand).filter((b): b is string => !!b))].sort((a, b) => a.localeCompare(b, 'de'));
            const tap = (it: CatalogItem) => { if (it.sizes?.length) choose(it); else commit(it, '', 1); };
            const openB = brandOpen?.startsWith(`${g.sub}|`) ? brandOpen.slice(g.sub.length + 1) : null;
            return (
              <div key={g.sub} className="sl-sub">
                <h4>{g.sub}</h4>
                {generic.length > 0 && <div className="sl-items">{generic.map((it) => <button key={it.id} type="button" className="sl-item" data-item={it.id} onClick={() => tap(it)}>{it.name}</button>)}</div>}
                {brands.length > 0 && (
                  <div className="sl-brands" role="group" aria-label={`Marken in ${g.sub}`}>
                    <span className="small muted">Marken:</span>
                    {brands.map((b) => { const n = g.items.filter((it) => it.brand === b).length; return <button key={b} type="button" className={`sl-brand ${openB === b ? 'on' : ''}`} aria-pressed={openB === b} data-brand={b} onClick={() => setBrandOpen(openB === b ? null : `${g.sub}|${b}`)}>{b} <small>{n}</small></button>; })}
                  </div>
                )}
                {openB && <div className="sl-items brand-items">{g.items.filter((it) => it.brand === openB).map((it) => <button key={it.id} type="button" className="sl-item" data-item={it.id} onClick={() => tap(it)}>{it.name.slice(openB.length + 1)}</button>)}</div>}
              </div>
            );
          })}
          {browse === 'zu' && <p className="muted small">Abteilung antippen – wie im Baumarkt.</p>}
        </div>
      )}
    </div>
  );
}

/** Ausführung und Menge wählen, dann auf die Liste. */
export function PickPanel({ item, initialSize, initialQty = 1, onCommit, onCancel }: { item: CatalogItem; initialSize?: string; initialQty?: number; onCommit: (size: string, qty: number) => void; onCancel: () => void }) {
  const [size, setSize] = useState(initialSize ?? item.sizes?.[0] ?? '');
  const [qty, setQty] = useState(initialQty);
  return (
    <div className="sl-pick" data-pick={item.id}>
      <div><strong className="sl-pick-name">{item.name}</strong> <span className="muted small">{item.dept} · {item.sub}</span></div>
      {item.desc && <p className="sl-desc" data-pick-desc>{item.desc}</p>}
      <ProductPicture id={item.id} name={item.name} />
      {item.sizes && item.sizes.length > 0 && (
        <div className="choice-row compact" role="group" aria-label="Ausführung">
          {item.sizes.map((x) => <button key={x} type="button" className={`choice-btn ${size === x ? 'on' : ''}`} aria-pressed={size === x} onClick={() => setSize(x)}>{x}</button>)}
          <button type="button" className={`choice-btn ${size === '' ? 'on' : ''}`} aria-pressed={size === ''} onClick={() => setSize('')}>egal</button>
        </div>
      )}
      <div className="sl-qtyrow">
        <QtyStepper value={qty} onChange={setQty} label={item.name} />
        <span>{item.unit}</span>
        <button type="button" className="btn primary" disabled={!(qty > 0)} onClick={() => { if (qty > 0) onCommit(size, qty); }}><Plus size={16} /> Auf die Liste</button>
        <button type="button" className="btn ghost" aria-label="Abbrechen" onClick={onCancel}><X size={16} /></button>
      </div>
    </div>
  );
}

/** Befestigungsberater als Fenster: Was, welche Wand, Empfehlung – auf eine gewählte Liste. */
export function FixingDialog({ onClose }: { onClose: () => void }) {
  const lists = useShopping();
  const { activeProjectId } = useSettings();
  const [target, setTarget] = useState<string>(lists[0]?.id ?? '__neu');
  const [pick, setPick] = useState<CatalogItem | null>(null);
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => { if (pick) setTimeout(() => document.querySelector('.sl-dialog .sl-pick')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 50); }, [pick]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const listId = () => {
    if (target !== '__neu' && lists.some((l) => l.id === target)) return target;
    const l = createShopList(`Befestigung – ${todayLabel()}`, { projectId: activeProjectId ?? null });
    setTarget(l.id);
    return l.id;
  };
  const add = (it: { name: string; qty: number; unit: string; group: string }) => { if (!(it.qty > 0)) return; addListItem(listId(), it); setDone((d) => [...d, it.name]); reward('tick', `${num(it.qty)} ${it.unit} ${it.name}`); };
  return (
    <div className="sl-modal" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sl-dialog" role="dialog" aria-modal="true" aria-label="Befestigungsberater">
        <label className="field inline sl-target"><span className="field-label">Auf die Liste</span>
          <select value={target} aria-label="Ziel-Liste" onChange={(e) => setTarget(e.target.value)}>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            <option value="__neu">+ Neue Liste „Befestigung – {todayLabel()}“</option>
          </select>
        </label>
        <FixingAdvisor onClose={onClose} onPick={setPick} onFree={(name) => add({ name, qty: 1, unit: 'Packung', group: 'Schrauben, Dübel & Beschläge' })} />
        {pick && <PickPanel key={pick.id} item={pick} onCommit={(sz, n) => { add({ name: sz ? `${pick.name} ${sz}` : pick.name, qty: n, unit: pick.unit, group: pick.dept }); setPick(null); }} onCancel={() => setPick(null)} />}
        {done.length > 0 && <p className="small sl-done" data-added>Auf der Liste: {done.join(' · ')}</p>}
      </div>
    </div>
  );
}

function QtyStepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const step = value < 1 ? 0.25 : 1;
  return (
    <span className="sl-step">
      <button type="button" className="btn icon" aria-label={`${label} weniger`} onClick={() => onChange(Math.max(0, Math.round((value - step) * 100) / 100))}><Minus size={16} /></button>
      <b aria-live="polite">{num(value)}</b>
      <button type="button" className="btn icon" aria-label={`${label} mehr`} onClick={() => onChange(Math.round((value + step) * 100) / 100)}><Plus size={16} /></button>
    </span>
  );
}

function ListCard({ l, open, onToggle }: { l: ShopList; open: boolean; onToggle: () => void }) {
  const projects = useProjects();
  const rooms = useRooms();
  const checked = new Set(l.checked);
  const done = l.items.filter((i) => checked.has(i.key)).length;
  const groups = useMemo(() => {
    const order = [...DEPARTMENTS.map((d) => d.id), OTHER_DEPT];
    const m = new Map<string, typeof l.items>();
    for (const i of l.items) { const d = departmentOf(i.name, i.group); m.set(d, [...(m.get(d) ?? []), i]); }
    return [...m.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }, [l.items]);
  const proj = projects.find((p) => p.id === l.projectId);
  const total = listTotal(l.items);
  return (
    <Card className={`sl-card ${open ? 'open' : ''}`}>
      <div className="sl-head" id={`liste-${l.id}`}>
        <button type="button" className="btn icon ghost" aria-label={open ? `${l.title} zuklappen` : `${l.title} aufklappen`} aria-expanded={open} onClick={onToggle}>{open ? <ChevronDown size={20} /> : <ChevronRight size={20} />}</button>
        <div className="grow" onClick={() => !open && onToggle()}>
          {open ? <input type="text" className="title-input" value={l.title} aria-label="Name der Liste" onChange={(e) => patchShopList(l.id, { title: e.target.value })} /> : <strong className="sl-title">{l.title}</strong>}
          <div className="sl-meta small muted">
            {l.store && <span className="badge">{l.store}</span>}
            {l.source !== 'Eigene Liste' && <span className="badge">aus {l.source}</span>}
            <span>{l.items.length} Positionen{done > 0 ? ` · ${done} im Wagen` : ''}</span>
          </div>
          {l.items.length > 0 && <div className="sl-bar" aria-hidden><span style={{ width: `${(done / l.items.length) * 100}%` }} /></div>}
        </div>
        <button className="btn icon ghost" aria-label={`Liste ${l.title} löschen`} onClick={() => { if (l.items.length === 0 || confirm(`Liste „${l.title}“ löschen?`)) removeShopList(l.id); }}><Trash2 size={16} /></button>
      </div>
      {open && (
        <>
          <div className="sl-opts">
            <label className="field inline"><span className="field-label">Projekt</span>
              <select value={l.projectId ?? ''} aria-label={`Projekt für ${l.title}`} onChange={(e) => patchShopList(l.id, { projectId: e.target.value || null })}><option value="">– ohne Projekt –</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </label>
            <ShopSelect value={l.store ?? ''} label={`Laden für ${l.title}`} onChange={(v) => patchShopList(l.id, { store: v || undefined })} />
            {rooms.length > 0 && (
              <label className="field inline"><span className="field-label">Raum</span>
                <select value={l.roomId ?? ''} aria-label={`Raum für ${l.title}`} onChange={(e) => setShopListRoom(l.id, e.target.value || null)}><option value="">–</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
              </label>
            )}
            {proj && <Link className="btn small" to={`/projekte?id=${proj.id}`}><FolderOpen size={14} /> Zum Projekt</Link>}
          </div>
          <ItemAdder onAdd={(it) => addListItem(l.id, it)} />
          {l.items.length === 0 && <p className="muted">Noch leer – oben eintippen oder stöbern.</p>}
          {groups.map(([dept, items]) => (
            <div key={dept} className="shop-group" data-dept={dept}>
              <h4>{dept}</h4>
              <ul className="shop-list sl-rows">
                {items.map((i) => (
                  <li key={i.key} className={checked.has(i.key) ? 'got' : ''} data-pos={i.name}>
                    <input type="checkbox" checked={checked.has(i.key)} aria-label={`${i.name} im Wagen`} onChange={() => { if (!checked.has(i.key)) reward(done + 1 === l.items.length ? 'big' : 'tick', done + 1 === l.items.length ? 'Alles im Wagen!' : undefined); toggleShopItem(l.id, i.key); }} />
                    <span className="grow"><strong>{i.name}</strong>{i.detail && <span className="muted small"> {i.detail}</span>}</span>
                    <QtyStepper value={i.qty} label={i.name} onChange={(v) => setListItemQty(l.id, i.key, v)} />
                    <span className="sl-unit small">{i.unit}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {l.items.length > 0 && (
            <details className="advanced">
              <summary>Preise eintragen{total.total > 0 ? ` – Summe ${money(total.total)}` : ''}</summary>
              <div className="table-wrap"><table className="list sums">
                <thead><tr><th>Position</th><th>Menge</th><th>Preis je Einheit</th><th>Summe</th></tr></thead>
                <tbody>{l.items.map((i) => <tr key={i.key}><td>{i.name}</td><td>{num(i.qty)} {i.unit}</td><td><NumInput value={i.price ?? NaN} allowEmpty unit="€" placeholder="–" ariaLabel={`Preis ${i.name}`} onChange={(v) => setShopItemPrice(l.id, i.key, Number.isNaN(v) ? undefined : v)} /></td><td>{typeof i.price === 'number' ? money(i.qty * i.price) : '–'}</td></tr>)}</tbody>
                <tfoot><tr><td colSpan={3}><strong>Summe</strong>{total.missing > 0 && <span className="muted small"> · {total.missing} ohne Preis</span>}</td><td><strong data-list-total>{money(total.total)}</strong></td></tr></tfoot>
              </table></div>
            </details>
          )}
        </>
      )}
    </Card>
  );
}

/** Alle Listen: neue anlegen (frei oder zum Projekt), nach Projekten gruppiert. */
export function ShopLists() {
  const lists = useShopping();
  const projects = useProjects();
  const { activeProjectId } = useSettings();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<string | null>(params.get('liste'));
  const [name, setName] = useState('');
  const [market, setMarket] = useState('');
  const [proj, setProj] = useState<string>(activeProjectId ?? '');
  useEffect(() => {
    const id = params.get('liste');
    if (id) { setOpen(id); setTimeout(() => document.getElementById(`liste-${id}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 50); }
  }, [params]);
  const create = () => {
    const title = (name.trim() || `Einkauf vom ${todayLabel()}`) + (market && !name.includes(market) ? ` – ${market}` : '');
    const l = createShopList(title, { projectId: proj || null, store: market });
    setOpen(l.id); setName(''); reward('tick', 'Liste angelegt');
    const next = new URLSearchParams(params); next.set('liste', l.id); setParams(next, { replace: true });
  };
  const groups = [
    ...projects.map((p) => ({ key: p.id, label: p.name, project: p.id, items: lists.filter((l) => l.projectId === p.id) })),
    { key: 'frei', label: 'Ohne Projekt', project: null as string | null, items: lists.filter((l) => !l.projectId || !projects.some((p) => p.id === l.projectId)) },
  ].filter((g) => g.items.length > 0);
  return (
    <>
      <Card title="Neue Liste" className="no-print sl-new">
        <div className="form-grid">
          <label className="field"><span className="field-label">Name</span><input type="text" value={name} placeholder={`Einkauf vom ${todayLabel()}`} aria-label="Name der neuen Liste" onChange={(e) => setName(e.target.value)} /></label>
          <label className="field"><span className="field-label">Für Projekt</span>
            <select value={proj} aria-label="Projekt der neuen Liste" onChange={(e) => setProj(e.target.value)}><option value="">– ohne Projekt –</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </label>
        </div>
        <ShopChips value={market} onChange={setMarket} />
        <button className="btn primary big-btn" data-new-list onClick={create}><ShoppingCart size={20} /> Liste anlegen</button>
      </Card>
      {lists.length === 0 && <Card><p className="muted">Noch keine Liste. Oben eine anlegen – oder in Trockenbau, Möbelbau, Boden und beim Dübel-Berater „Auf den Einkaufszettel“ drücken; die Liste landet dann beim aktiven Projekt.</p></Card>}
      {groups.map((g) => (
        <section key={g.key} className="sl-group" data-project={g.label}>
          <h3 className="sub-h">{g.project ? <Link to={`/projekte?id=${g.project}`}>{g.label}</Link> : g.label} <span className="muted small">{g.items.length} {g.items.length === 1 ? 'Liste' : 'Listen'}</span></h3>
          {g.items.map((l) => <ListCard key={l.id} l={l} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)} />)}
        </section>
      ))}
    </>
  );
}

/** Im Projekt: dessen Einkaufslisten und eine neue anlegen. */
export function ProjectShopCard({ projectId, projectName }: { projectId: string; projectName: string }) {
  const lists = useShopping().filter((l) => l.projectId === projectId);
  const navigate = useNavigate();
  return (
    <Card title="Einkauf für dieses Projekt" className="no-print" actions={<button className="btn small primary" data-project-list onClick={() => { const l = createShopList(`${projectName} – Einkauf vom ${todayLabel()}`, { projectId }); reward('tick', 'Liste angelegt'); navigate(`/einkauf?liste=${l.id}`); }}><Plus size={14} /> Neue Einkaufsliste</button>}>
      {lists.length === 0 ? <p className="muted small">Noch keine Liste. Listen aus den Rechnern landen automatisch hier, solange das Projekt aktiv ist.</p> : (
        <ul className="plain-list">
          {lists.map((l) => {
            const done = l.items.filter((i) => l.checked.includes(i.key)).length;
            return <li key={l.id}><Link to={`/einkauf?liste=${l.id}`}><ShoppingCart size={14} /> {l.title}</Link><span className="muted small">{l.items.length} Positionen{done ? ` · ${done} erledigt` : ''}{l.store ? ` · ${l.store}` : ''}</span></li>;
          })}
        </ul>
      )}
    </Card>
  );
}
