import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import type { ShopItem } from '../calc/shopping';
import { updateSettings } from '../store/settings';
import { onReward, progressStore, reward, type RewardEvent } from '../ui/reward';
import { EMPTY_PROGRESS } from '../calc/progress';
import { RewardLayer } from '../ui/RewardLayer';
import { ShopItems } from '../ui/ShoppingList';

afterEach(() => { cleanup(); localStorage.clear(); progressStore.set(EMPTY_PROGRESS); updateSettings({ effects: true, sounds: true }); });

const items: ShopItem[] = [{ key: 'a', group: 'G', name: 'Platte', qty: 2, unit: 'Stück', detail: '' }, { key: 'b', group: 'G', name: 'Schrauben', qty: 1, unit: 'Paket', detail: '' }];
function List() {
  const [c, setC] = useState<Set<string>>(new Set());
  return <ShopItems items={items} checked={c} onToggle={(k) => setC((s) => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n; })} />;
}

describe('Belohnung', () => {
  it('nur noch ein Zähler: der alte Speicher „wp.erfolge“ wird nicht mehr geschrieben', () => {
    reward('done');
    expect(localStorage.getItem('wp.erfolge')).toBeNull();
    expect(progressStore.get().done).toBe(1);
  });

  it('Einkaufsliste: Fortschritt wächst, letzte Position löst die große Meldung aus', () => {
    const seen: RewardEvent[] = [];
    const off = onReward((e) => seen.push(e));
    const { container } = render(<><List /><RewardLayer /></>);
    const bar = container.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    fireEvent.click(container.querySelector('[data-item="a"]')!);
    expect(bar.getAttribute('aria-valuenow')).toBe('1');
    expect(seen.map((e) => e.kind)).toEqual(['tick']);
    expect(container.querySelector('.confetti')).toBeNull();
    fireEvent.click(container.querySelector('[data-item="b"]')!);
    expect(seen.map((e) => e.kind)).toEqual(['tick', 'big']);
    expect(container.querySelector('.confetti')).not.toBeNull();
    expect(container.textContent).toContain('Alles im Wagen!');
    // Haken wieder entfernen belohnt nicht
    fireEvent.click(container.querySelector('[data-item="b"]')!);
    expect(seen).toHaveLength(2);
    off();
  });

  it('Effekte abgeschaltet: keine Meldung, gezählt wird trotzdem', () => {
    updateSettings({ effects: false, sounds: false });
    const { container } = render(<RewardLayer />);
    act(() => reward('big', 'Fertig'));
    expect(container.querySelector('.reward-toast')).toBeNull();
    expect(progressStore.get().bigs).toBe(1);
  });
});
