import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Grid2x2, ShoppingCart } from 'lucide-react';
import { boxing, BOX_DEFAULTS, type BoxInput } from '../calc/boxing';
import { optimizePanels } from '../calc/cutting/panel';
import { cutShopItems } from '../calc/cutting/shop';
import type { ShopItem } from '../calc/shopping';
import { fmt } from '../core/num';
import { draftKeyFor, PROJECT_SCOPED, type Project } from '../store/projects';
import { updateSettings } from '../store/settings';
import { putOnShoppingList } from '../store/shopping';
import { readJson } from '../store/storage';
import { Card, Notice } from '../ui/components';
import { reward } from '../ui/reward';
import { GK_MODULE, PANEL_MODULE, type PanelState } from './cutting/PanelPage';

/** Stand eines Rechners in genau diesem Projekt (unabhängig davon, welches Projekt gerade aktiv ist). */
const projectDraft = <T,>(p: Project, moduleId: string): T | null => readJson<T | null>(draftKeyFor(moduleId, PROJECT_SCOPED.has(moduleId) ? p.id : null), null);

export interface ResultBlock { id: string; title: string; lines: string[]; href: string; items: ShopItem[] }

/** Was ist im Projekt schon geplant? Zuschnitt (Holz, Gipskarton) und Verkofferung – mit Einkaufsmengen. */
export function projectResults(p: Project): ResultBlock[] {
  const out: ResultBlock[] = [];
  const panel = (moduleId: string, title: string, href: string) => {
    const s = projectDraft<PanelState>(p, moduleId);
    if (!s || !Array.isArray(s.parts) || !s.parts.length || !Array.isArray(s.stocks)) return;
    try {
      const best = optimizePanels(s.parts, s.stocks, s.options).best;
      if (!best) return;
      const parts = s.parts.reduce((a, x) => a + (x.qty || 0), 0);
      const items = cutShopItems(best.sheets.map((sh) => ({ stockId: sh.stockId, stockName: `${s.material} ${sh.stockName}`.trim(), price: sh.price, remnant: sh.remnant, detail: `${fmt(sh.length, 0)} × ${fmt(sh.width, 0)} mm, ${fmt(s.thickness, 1)} mm dick` })), 'Platten');
      const buy = items.reduce((a, i) => a + i.qty, 0);
      out.push({ id: moduleId, title, href, items, lines: [
        `${parts} Teile auf ${best.stats.sheetCount} Platte(n)${buy < best.stats.sheetCount ? ` – davon ${best.stats.sheetCount - buy} Reststück(e)` : ''}`,
        `Material: ${s.material}, ${fmt(s.thickness, 1)} mm · Ausnutzung ${fmt(best.stats.utilization * 100, 0)} %`,
        ...(best.unplaced.length ? [`Achtung: ${best.unplaced.reduce((a, u) => a + u.qty, 0)} Teil(e) passen auf keine Platte`] : []),
      ] });
    } catch { /* unvollständiger Stand – im Rechner prüfen */ }
  };
  const box = projectDraft<BoxInput>(p, 'verkofferung');
  if (box) {
    try {
      const r = boxing({ ...BOX_DEFAULTS, ...box });
      out.push({ id: 'verkofferung', title: 'Verkofferung', href: '/verkofferung', items: r.items.filter((i) => i.key !== 'gk'), lines: [
        `${fmt(box.width, 0)} × ${fmt(box.depth, 0)} × ${fmt(box.length, 0)} mm, Gerüst aus ${box.frame === 'metall' ? 'Metallprofilen' : 'Holzlatten'}`,
        `${r.parts.reduce((a, x) => a + x.qty, 0)} Gipskarton-Teile · ${box.frame === 'metall' ? `${r.uwBars} UW + ${r.bars} CW` : `${r.bars} Latten`}`,
      ] });
    } catch { /* Maße unvollständig */ }
  }
  panel(PANEL_MODULE, 'Zuschnitt Holzplatten', '/zuschnitt');
  panel(GK_MODULE, 'Zuschnitt Gipskarton', '/zuschnitt?art=gipskarton');
  return out;
}

/** Projekt-Ergebnis an einem Ort: was zugeschnitten wird und was man kaufen muss. */
export function ProjectResult({ p }: { p: Project }) {
  const blocks = useMemo(() => projectResults(p), [p]);
  const [msg, setMsg] = useState('');
  if (!blocks.length) return null;
  const items = blocks.flatMap((b) => b.items.map((i) => ({ ...i, key: `${b.id}:${i.key}`, group: i.group === 'Platten' ? `Platten – ${b.title.replace('Zuschnitt ', '')}` : i.group })));
  const activate = () => updateSettings({ activeProjectId: p.id });
  return (
    <Card title="Dein Ergebnis: Zuschnitt und Einkauf" className="no-print project-result">
      <div className="pr-blocks">
        {blocks.map((b) => (
          <div key={b.id} className="pr-block" data-result={b.id}>
            <strong>{b.title}</strong>
            {b.lines.map((l, i) => <span key={i} className={`small ${l.startsWith('Achtung') ? 'warn-text' : 'muted'}`}>{l}</span>)}
            <Link className="btn small" to={b.href} onClick={activate}><Grid2x2 size={14} /> Ansehen</Link>
          </div>
        ))}
      </div>
      {items.length > 0 && (
        <p className="row-actions">
          <button type="button" className="btn primary" data-result-shop onClick={() => { activate(); putOnShoppingList(`${p.name}: Material`, 'Projekt-Ergebnis', items); setMsg(`${items.length} Positionen stehen jetzt auf dem Einkaufszettel dieses Projekts.`); reward('done', 'Auf dem Einkaufszettel'); }}>
            <ShoppingCart size={16} /> Alles auf den Einkaufszettel ({items.length})
          </button>
        </p>
      )}
      {msg && <Notice kind="ok"><span data-result-msg>{msg}</span></Notice>}
      <p className="small muted">Ändert sich etwas im Rechner, steht es hier sofort neu. Beschläge und Kanten fürs Möbel stehen in der Einkaufsliste im Möbelbau.</p>
    </Card>
  );
}
