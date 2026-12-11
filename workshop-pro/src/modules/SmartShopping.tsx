import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { parseQuick, smartPlan, STORES, storeSearchUrl, type StoreId } from '../calc/smartShopping';
import { addShopExtra, finishShopping, patchSmart, rememberPrice, removeShopExtra, toggleSmartRow, useShopping, useSmart } from '../store/shopping';
import { useStock } from '../store/stock';
import { useProjects } from '../store/projects';
import { Card, Notice, NumInput, Stat } from '../ui/components';
import { reward } from '../ui/reward';
import { money } from '../core/num';

const num = (v: number) => String(v).replace('.', ',');

/** Smarter Einkauf: eine Liste für alles, zusammengeführt, mit Lagerabgleich, nach Abteilungen sortiert. */
export function SmartShopping({ onPlan, scope = 'alle' }: { onPlan?: (text: string) => void; scope?: string }) {
  const all = useShopping();
  const projects = useProjects();
  const lists = scope === 'alle' ? all : scope === 'frei' ? all.filter((l) => !l.projectId || !projects.some((p) => p.id === l.projectId)) : all.filter((l) => l.projectId === scope);
  const smart = useSmart();
  const articles = useStock().articles;
  const [quick, setQuick] = useState('');
  const plan = useMemo(() => smartPlan({ lists: lists.map((l) => ({ title: l.title, items: l.items })), manual: smart.extras, stock: articles.map((a) => ({ name: a.name, unit: a.unit, qty: a.qty, minQty: a.minQty, price: a.price })), useStock: smart.useStock, reorder: smart.reorder, prices: smart.prices }), [lists, smart.extras, smart.useStock, smart.reorder, smart.prices, articles]);
  void onPlan;
  const buyRows = plan.rows.filter((r) => r.buy > 0), done = buyRows.filter((r) => smart.checked.includes(r.key)).length;
  const parsed = parseQuick(quick);
  const addQuick = () => { if (!parsed) return; addShopExtra(parsed); setQuick(''); reward('tick'); };
  const toggle = (key: string) => {
    if (!smart.checked.includes(key)) reward(done + 1 === buyRows.length ? 'big' : 'tick', done + 1 === buyRows.length ? 'Alles im Wagen!' : undefined);
    toggleSmartRow(key);
  };
  return (
    <>
      <Card className="no-print">
        <form className="quick-add" onSubmit={(e) => { e.preventDefault(); addQuick(); }}>
          <Plus size={20} aria-hidden />
          <input type="text" value={quick} placeholder="Schnell dazu: z. B. 3x Silikon weiß · 2 Rollen Malerkrepp · 5 m Kabelkanal" aria-label="Position hinzufügen" onChange={(e) => setQuick(e.target.value)} />
          <button className="btn primary" type="submit" disabled={!parsed}>Dazu</button>
        </form>
        {parsed && <p className="muted small">Wird zu: <strong>{num(parsed.qty)} {parsed.unit}</strong> – {parsed.name}</p>}
        <div className="smart-opts">
          <label className="check"><input type="checkbox" checked={smart.useStock} onChange={(e) => patchSmart({ useStock: e.target.checked })} /> Lagerbestand abziehen</label>
          <label className="check"><input type="checkbox" checked={smart.reorder} onChange={(e) => patchSmart({ reorder: e.target.checked })} /> Fehlendes aus dem Lager mit aufnehmen</label>
          <label className="field inline"><span className="field-label">Im Markt suchen bei</span>
            <select value={smart.store} aria-label="Markt für die Suche" onChange={(e) => patchSmart({ store: e.target.value as StoreId })}>{STORES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          </label>
        </div>
      </Card>

      {plan.rows.length === 0 ? (
        <Card><p className="muted">Noch nichts auf der Liste. Oben eine Position eintippen – oder in Trockenbau, Möbelbau, Boden und beim Dübel-Berater „Auf den Einkaufszettel“ drücken.</p></Card>
      ) : (
        <Card className="shop-card">
          <div className="stats no-print">
            <Stat primary label="Noch zu kaufen" value={`${buyRows.length - done} von ${buyRows.length}`} sub={plan.merged > 0 ? `${plan.merged} doppelte Positionen zusammengeführt` : 'keine doppelten Positionen'} />
            <Stat label="Voraussichtlich" value={plan.total > 0 ? money(plan.total) : '–'} sub={plan.missingPrices > 0 ? `${plan.missingPrices} Positionen ohne Preis` : 'alle Preise bekannt'} />
            {plan.savedByStock > 0 && <Stat label="Aus dem Lager" value={money(plan.savedByStock)} sub="muss nicht gekauft werden" />}
          </div>
          {buyRows.length > 0 && <div className={`shop-progress no-print ${done === buyRows.length ? 'full' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={buyRows.length} aria-valuenow={done} aria-label="Im Wagen"><span style={{ width: `${(done / buyRows.length) * 100}%` }} /><b>{done} von {buyRows.length} im Wagen</b></div>}
          {plan.depts.map((d) => (
            <div key={d} className="shop-group" data-dept={d}>
              <h4>{d}</h4>
              <ul className="shop-list smart-list">
                {plan.rows.filter((r) => r.dept === d).map((r) => {
                  const got = smart.checked.includes(r.key), extra = smart.extras.find((e) => r.sources.length === 1 && r.sources[0].title === 'Eigene Position' && e.name === r.name);
                  return (
                    <li key={r.key} data-row={r.key} className={`${got ? 'got' : ''} ${r.buy === 0 ? 'covered' : ''}`}>
                      <input type="checkbox" className="no-print" checked={got || r.buy === 0} disabled={r.buy === 0} aria-label={`${r.name} im Wagen`} onChange={() => toggle(r.key)} />
                      <span className="shop-qty" onClick={() => r.buy > 0 && toggle(r.key)}>{num(r.buy)} <small>{r.unit}</small></span>
                      <span className="grow" onClick={() => r.buy > 0 && toggle(r.key)}>
                        <strong>{r.name}</strong>
                        <span className="muted small">
                          {r.sources.length > 1 ? `zusammengeführt aus ${r.sources.map((s) => `${s.title} (${num(s.qty)})`).join(' + ')}` : r.sources[0].title}
                          {r.fromStock > 0 && ` · ${num(r.fromStock)} ${r.unit} sind im Lager${r.buy === 0 ? ' – nichts zu kaufen' : ''}`}
                        </span>
                      </span>
                      <span className="smart-price no-print"><NumInput value={r.price ?? NaN} allowEmpty unit="€" placeholder="Preis" ariaLabel={`Preis ${r.name}`} onChange={(v) => rememberPrice(r.key, Number.isFinite(v) ? v : undefined)} /></span>
                      <a className="btn icon ghost no-print" href={storeSearchUrl(r.name, smart.store)} target="_blank" rel="noreferrer noopener" aria-label={`${r.name} im Markt suchen`} title="Im Markt suchen"><Search size={16} /><ExternalLink size={11} /></a>
                      {extra && <button className="btn icon ghost no-print" aria-label={`${r.name} entfernen`} onClick={() => removeShopExtra(extra.id)}><Trash2 size={16} /></button>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <p className="muted small">Gleiche Artikel (gleiche Bezeichnung und Einheit) sind addiert, auch aus verschiedenen Vorhaben. Platten, Profile und Leisten werden dabei nicht neu auf Handelslängen verteilt. Vom Lager wird nur abgezogen, was über dem Mindestbestand liegt. „Im Markt suchen“ öffnet eine Websuche auf der Seite des Markts – Preise trägst du selbst ein, die App merkt sie sich für das nächste Mal.{articles.length === 0 && <> Für den Lagerabgleich Artikel unter <Link to="/inventar?reiter=lager">Material &amp; Lager</Link> anlegen.</>}</p>
          {done > 0 && done === buyRows.length && <Notice kind="ok">Alles im Wagen.</Notice>}
          <p className="no-print"><button className="btn primary" disabled={buyRows.length === 0} onClick={() => { const part = done > 0 && done < buyRows.length; const nothing = done === 0; if (confirm(part ? `Einkauf abschließen? ${done} abgehakte Position(en) werden entfernt, ${buyRows.length - done} noch nicht gekaufte bleiben auf dem Zettel. Die Preise bleiben gemerkt.` : nothing ? 'Es ist noch nichts abgehakt. Trotzdem ALLE Positionen dieses Bereichs entfernen? Die Preise bleiben gemerkt.' : scope === 'alle' ? 'Einkauf abschließen? Alle Listen und eigenen Positionen werden geleert, die Preise bleiben gemerkt.' : 'Einkauf abschließen? Nur die Listen dieses Bereichs werden geleert, die anderen bleiben; die Preise bleiben gemerkt.')) { finishShopping(scope, (id) => !!id && projects.some((p) => p.id === id), part ? smart.checked : undefined); reward('done', 'Einkauf abgeschlossen'); } }}><Check size={16} /> Einkauf abschließen</button></p>
        </Card>
      )}
    </>
  );
}
