import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Share2, ShoppingCart } from 'lucide-react';
import { shopText, type ShopItem } from '../calc/shopping';
import { fmt } from '../core/num';
import { readJson, writeJson } from '../store/storage';
import { putOnShoppingList } from '../store/shopping';
import { reward } from './reward';

/** Positionen einer Einkaufsliste, nach Gruppen, zum Antippen und Abhaken. */
export function ShopItems({ items, checked, onToggle }: { items: ShopItem[]; checked: Set<string>; onToggle: (key: string) => void }) {
  const groups = [...new Set(items.map((i) => i.group))];
  const got = items.filter((i) => checked.has(i.key)).length;
  const toggle = (key: string) => {
    if (!checked.has(key)) reward(got + 1 === items.length ? 'big' : 'tick', got + 1 === items.length ? 'Alles im Wagen!' : undefined);
    onToggle(key);
  };
  return (
    <>
      {items.length > 0 && (
        <div className={`shop-progress no-print ${got === items.length ? 'full' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={got} aria-label="Besorgte Positionen">
          <span style={{ width: `${(got / items.length) * 100}%` }} /><b>{got} von {items.length}</b>
        </div>
      )}
      {groups.map((g) => (
        <div key={g} className="shop-group">
          <h4>{g}</h4>
          <ul className="shop-list">
            {items.filter((i) => i.group === g).map((i) => (
              <li key={i.key} data-item={i.key} className={checked.has(i.key) ? 'got' : ''} onClick={() => toggle(i.key)}>
                <input type="checkbox" className="no-print" checked={checked.has(i.key)} aria-label={`${i.name} besorgt`} onChange={() => toggle(i.key)} onClick={(e) => e.stopPropagation()} />
                <span className="shop-qty">{fmt(i.qty, 2)} <small>{i.unit}</small></span>
                <span className="grow"><strong>{i.name}</strong>{i.detail && <span className="muted small">{i.detail}</span>}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

/** Schaltflächen einer Liste: kopieren, teilen, auf den gemeinsamen Einkaufszettel legen. */
export function ShopActions({ title, source, items }: { title: string; source: string; items: ShopItem[] }) {
  const [msg, setMsg] = useState('');
  const text = shopText(title, items);
  return (
    <span className="no-print row-actions">
      <button className="btn" onClick={() => { putOnShoppingList(title, source, items); setMsg('Liegt auf dem Einkaufszettel.'); reward('done', 'Auf dem Einkaufszettel'); }}><ShoppingCart size={16} /> Auf den Einkaufszettel</button>
      <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setMsg('Liste kopiert.'); } catch { setMsg('Kopieren nicht möglich.'); } }}><Copy size={16} /> Kopieren</button>
      {typeof navigator.share === 'function' && <button className="btn" onClick={() => { navigator.share({ title, text }).catch(() => {}); }}><Share2 size={16} /> Teilen</button>}
      {msg && <span className="saved">{msg} {msg.startsWith('Liegt') && <Link to="/einkauf">öffnen</Link>}</span>}
    </span>
  );
}

/** Abhak-Zustand einer Liste im Arbeitsstand des Moduls. */
export function useChecked(storageKey: string): [Set<string>, (key: string) => void, () => void] {
  const [checked, setChecked] = useState<Set<string>>(() => new Set(readJson<string[]>(storageKey, [])));
  const toggle = (k: string) => setChecked((c) => {
    const n = new Set(c);
    if (!n.delete(k)) n.add(k);
    writeJson(storageKey, [...n]);
    return n;
  });
  const clear = () => { setChecked(new Set()); writeJson(storageKey, []); };
  return [checked, toggle, clear];
}
