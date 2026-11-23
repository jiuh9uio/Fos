import { useMemo, useState } from 'react';
import { Copy, Printer, Share2, Trash2 } from 'lucide-react';
import { mergeItems, shopText } from '../calc/shopping';
import { removeShopList, shoppingStore, toggleShopItem, useShopping } from '../store/shopping';
import { Card, Notice, PageHeader, Tabs } from '../ui/components';
import { ShopItems, useChecked } from '../ui/ShoppingList';

export const SHOPPING_MODULE = 'einkauf';

export default function ShoppingPage() {
  const lists = useShopping();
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
              <ShopItems items={l.items} checked={new Set(l.checked)} onToggle={(k) => toggleShopItem(l.id, k)} />
            </Card>
          )) : (
            <Card className="shop-card" title="Alle Positionen" actions={mergedChecked.size > 0 && <button className="btn small no-print" onClick={clearMerged}>Haken entfernen</button>}>
              <p className="muted small">Positionen mit gleicher Bezeichnung und Einheit sind addiert. Profile, Platten und Leisten verschiedener Vorhaben werden dabei nicht neu auf Handelslängen verteilt.</p>
              <ShopItems items={merged} checked={mergedChecked} onToggle={toggleMerged} />
            </Card>
          )}
          <p className="no-print"><button className="btn danger" onClick={() => { if (confirm('Alle Listen vom Einkaufszettel entfernen?')) shoppingStore.set([]); }}><Trash2 size={16} /> Einkaufszettel leeren</button></p>
        </>
      )}
    </>
  );
}
