import { useMemo, useState } from 'react';
import { Copy, Printer, Share2, Trash2 } from 'lucide-react';
import { listTotal, mergeItems, shopText } from '../calc/shopping';
import { useRooms } from '../store/rooms';
import { removeShopList, setShopItemPrice, setShopListRoom, shoppingStore, toggleShopItem, useShopping } from '../store/shopping';
import { Card, Notice, NumInput, PageHeader, Tabs } from '../ui/components';
import { ShopItems, useChecked } from '../ui/ShoppingList';

export const SHOPPING_MODULE = 'einkauf';

export default function ShoppingPage() {
  const lists = useShopping();
  const rooms = useRooms();
  const money = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const grand = lists.reduce((a, l) => a + listTotal(l.items).total, 0);
  const [view, setView] = useState<'einzeln' | 'gesamt'>('einzeln');
  const merged = useMemo(() => mergeItems(lists.map((l) => l.items)), [lists]);
  const [mergedChecked, toggleMerged, clearMerged] = useChecked('wp.draft.einkauf-gesamt');
  const [msg, setMsg] = useState('');
  const title = `Einkaufszettel (${lists.length} ${lists.length === 1 ? 'Liste' : 'Listen'})`;
  const text = view === 'gesamt' ? shopText(title, merged) : lists.map((l) => shopText(`${l.title} (${l.source})`, l.items)).join('\n\n');
  const open = lists.reduce((a, l) => a + l.items.filter((i) => !l.checked.includes(i.key)).length, 0);
  return (
    <>
      <PageHeader moduleId={SHOPPING_MODULE} title="Einkaufszettel" subtitle="Einkaufslisten aus allen Modulen gesammelt – für einen Gang in den Baumarkt">
        {lists.length > 0 && <>
          <button className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken</button>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setMsg('Einkaufszettel kopiert.'); } catch { setMsg('Kopieren nicht möglich.'); } }}><Copy size={16} /> Kopieren</button>
          {typeof navigator.share === 'function' && <button className="btn" onClick={() => { navigator.share({ title, text }).catch(() => {}); }}><Share2 size={16} /> Teilen</button>}
        </>}
      </PageHeader>
      {msg && <Notice kind="ok">{msg}</Notice>}
      {lists.length === 0 ? (
        <Card><p className="muted">Der Einkaufszettel ist leer. In Trockenbau, Möbelbau, Boden, Fliesen und Terrasse gibt es bei jeder Einkaufsliste den Knopf „Auf den Einkaufszettel“.</p></Card>
      ) : (
        <>
          <Tabs value={view} onChange={setView} tabs={[{ id: 'einzeln', label: `Je Vorhaben (${open} offen)` }, { id: 'gesamt', label: 'Zusammengefasst' }]} />
          {view === 'einzeln' ? lists.map((l) => (
            <Card key={l.id} className="shop-card" title={l.title} actions={<span className="no-print row-actions"><span className="badge">{l.source}</span><button className="btn icon ghost" aria-label={`${l.title} vom Einkaufszettel entfernen`} onClick={() => removeShopList(l.id)}><Trash2 size={16} /></button></span>}>
              {rooms.length > 0 && (
                <label className="field no-print room-pick"><span className="field-label">Raum</span>
                  <select value={l.roomId ?? ''} aria-label={`Raum für ${l.title}`} onChange={(e) => setShopListRoom(l.id, e.target.value || null)}><option value="">– keinem Raum zugeordnet –</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
                </label>
              )}
              <ShopItems items={l.items} checked={new Set(l.checked)} onToggle={(k) => toggleShopItem(l.id, k)} />
              <details className="advanced no-print">
                <summary>Preise eintragen{listTotal(l.items).total > 0 ? ` – Summe ${money(listTotal(l.items).total)}` : ''}</summary>
                <div className="table-wrap"><table className="list sums">
                  <thead><tr><th>Position</th><th>Menge</th><th>Preis je Einheit</th><th>Summe</th></tr></thead>
                  <tbody>{l.items.map((i) => <tr key={i.key}><td>{i.name}</td><td>{String(i.qty).replace('.', ',')} {i.unit}</td><td><NumInput value={i.price ?? NaN} allowEmpty unit="€" placeholder="–" ariaLabel={`Preis ${i.name}`} onChange={(v) => setShopItemPrice(l.id, i.key, Number.isNaN(v) ? undefined : v)} /></td><td>{typeof i.price === 'number' ? money(i.qty * i.price) : '–'}</td></tr>)}</tbody>
                  <tfoot><tr><td colSpan={3}><strong>Summe</strong>{listTotal(l.items).missing > 0 && <span className="muted small"> · {listTotal(l.items).missing} Positionen ohne Preis</span>}</td><td><strong data-list-total>{money(listTotal(l.items).total)}</strong></td></tr></tfoot>
                </table></div>
              </details>
            </Card>
          )) : (
            <Card className="shop-card" title="Alle Positionen" actions={mergedChecked.size > 0 && <button className="btn small no-print" onClick={clearMerged}>Haken entfernen</button>}>
              <p className="muted small">Positionen mit gleicher Bezeichnung und Einheit sind addiert. Profile, Platten und Leisten verschiedener Vorhaben werden dabei nicht neu auf Handelslängen verteilt.</p>
              <ShopItems items={merged} checked={mergedChecked} onToggle={toggleMerged} />
            </Card>
          )}
          {grand > 0 && <p><strong>Gesamtsumme aller Listen: <span data-grand>{money(grand)}</span></strong> <span className="muted small">(nur Positionen mit Preis)</span></p>}
          <p className="no-print"><button className="btn danger" onClick={() => { if (confirm('Alle Listen vom Einkaufszettel entfernen?')) shoppingStore.set([]); }}><Trash2 size={16} /> Einkaufszettel leeren</button></p>
        </>
      )}
    </>
  );
}
