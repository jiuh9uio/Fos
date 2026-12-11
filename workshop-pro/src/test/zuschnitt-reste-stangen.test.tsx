import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LinearPage } from '../modules/cutting/LinearPage';
import { remnantStore } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); remnantStore.set([]); });

describe('Stangen-Zuschnitt: Reststücklager', () => {
  it('Verwenden nur einmal, danach „im Plan“ und „Gesägt – austragen“', () => {
    remnantStore.set([
      { id: 'r1', kind: 'leiste', name: 'Rest Kiefer', length: 900, width: 0, material: 'Kiefer', addedAt: '' },
      { id: 'r2', kind: 'leiste', name: 'Rest Alu', length: 700, width: 0, material: 'Alu', addedAt: '' },
    ] as never);
    const v = render(<MemoryRouter><LinearPage /></MemoryRouter>);
    const q = (s: string) => v.container.querySelector(s) as HTMLElement | null;
    fireEvent.click(q('[data-lin-remnant="r1"] [data-lin-remnant-use]')!);
    expect(q('[data-lin-remnant="r1"] [data-lin-remnant-use]')).toBeNull();
    expect(q('[data-lin-remnant="r1"] [data-lin-remnant-inuse]')).not.toBeNull();
    fireEvent.click(q('[data-lin-remnant="r1"] [data-lin-remnant-done]')!);
    expect(remnantStore.get().map((r) => r.id)).toEqual(['r2']);
    // Material passt nicht zur eingestellten Leiste → markiert
    expect(q('[data-lin-remnant="r2"] [data-lin-remnant-other]')).not.toBeNull();
  });
});
