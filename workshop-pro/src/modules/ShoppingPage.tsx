import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Copy, Hammer, Printer, Share2, Trash2 } from 'lucide-react';
import { shopText } from '../calc/shopping';
import { smartPlan, smartText } from '../calc/smartShopping';
import { shoppingStore, useShopping, useSmart } from '../store/shopping';
import { useStock } from '../store/stock';
import { SmartShopping } from './SmartShopping';
import { FixingDialog, ShopLists } from './ShopLists';
import { useProjects } from '../store/projects';
import { Notice, PageHeader, Tabs } from '../ui/components';

export const SHOPPING_MODULE = 'einkauf';

export default function ShoppingPage() {
  const allLists = useShopping();
  const [params] = useSearchParams();
  const [view, setView] = useState<'listen' | 'smart'>('listen');
  const projects = useProjects();
  const [scope, setScope] = useState<string>('alle');
  const known = (id?: string | null) => !!id && projects.some((p) => p.id === id);
  // „Alles zusammen“ zeigt, kopiert und teilt nur den gewählten Bereich
  const lists = view === 'listen' || scope === 'alle' ? allLists : allLists.filter((l) => (scope === 'frei' ? !known(l.projectId) : l.projectId === scope));
  const [fixing, setFixing] = useState(() => params.get('befestigung') === '1');
  const smart = useSmart();
  const articles = useStock().articles;
  const plan = useMemo(() => smartPlan({ lists: lists.map((l) => ({ title: l.title, items: l.items })), manual: smart.extras, stock: articles.map((a) => ({ name: a.name, unit: a.unit, qty: a.qty, minQty: a.minQty, price: a.price })), useStock: smart.useStock, reorder: smart.reorder, prices: smart.prices }), [lists, smart, articles]);
  const [msg, setMsg] = useState('');
  const title = `Einkaufszettel (${lists.length} ${lists.length === 1 ? 'Liste' : 'Listen'})`;
  const text = view === 'smart' ? smartText(plan) : lists.map((l) => shopText(`${l.title} (${l.source})`, l.items)).join('\n\n');
  return (
    <>
      <PageHeader moduleId={SHOPPING_MODULE} title="Einkaufszettel" subtitle="Alles für einen Gang in den Baumarkt: zusammengeführt, mit dem Lager abgeglichen, nach Abteilungen sortiert">
        <button className="btn small ghost no-print" data-fixing onClick={() => setFixing(true)} title="Welcher Dübel, welche Schraube für welche Wand?"><Hammer size={15} /> Befestigungsberater</button>
        {plan.rows.length > 0 && <>
          <button className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken</button>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setMsg('Einkaufszettel kopiert.'); } catch { setMsg('Kopieren nicht möglich.'); } }}><Copy size={16} /> Kopieren</button>
          {typeof navigator.share === 'function' && <button className="btn" onClick={() => { navigator.share({ title, text }).catch(() => {}); }}><Share2 size={16} /> Teilen</button>}
        </>}
      </PageHeader>
      {msg && <Notice kind="ok">{msg}</Notice>}
      {fixing && <FixingDialog onClose={() => setFixing(false)} />}
      {(
        <>
          <Tabs value={view} onChange={setView} tabs={[{ id: 'listen', label: `Meine Listen (${lists.length})` }, { id: 'smart', label: 'Alles zusammen' }]} />
          {view === 'listen' && <ShopLists />}
          {view === 'smart' && projects.some((p) => allLists.some((l) => l.projectId === p.id)) && (
            <div className="choice-row compact no-print" role="group" aria-label="Welche Listen">
              <button type="button" className={`choice-btn ${scope === 'alle' ? 'on' : ''}`} aria-pressed={scope === 'alle'} onClick={() => setScope('alle')}>Alle Listen</button>
              {projects.filter((p) => allLists.some((l) => l.projectId === p.id)).map((p) => <button key={p.id} type="button" className={`choice-btn ${scope === p.id ? 'on' : ''}`} aria-pressed={scope === p.id} onClick={() => setScope(p.id)}>{p.name}</button>)}
              <button type="button" className={`choice-btn ${scope === 'frei' ? 'on' : ''}`} aria-pressed={scope === 'frei'} onClick={() => setScope('frei')}>Ohne Projekt</button>
            </div>
          )}
          {view === 'smart' && <SmartShopping scope={scope} />}
          {view === 'listen' && lists.length > 0 && <p className="no-print"><button className="btn danger" onClick={() => { if (confirm('Alle Listen löschen?')) shoppingStore.set([]); }}><Trash2 size={16} /> Alle Listen löschen</button></p>}
        </>
      )}
    </>
  );
}
