import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { Suspense } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MODULES } from '../modules/registry';
import { ErrorBoundary } from '../ui/ErrorBoundary';

/** Rauchtest: jede Seite und jeder Reiter öffnet ohne Absturz und ohne React-Fehlermeldung (leere Daten). */
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Rauchtest aller Bereiche', () => {
  for (const m of MODULES.filter((x) => x.component)) {
    it(`${m.title} (${m.path})`, async () => {
      const errors: string[] = [];
      vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { errors.push(a.map(String).join(' ').slice(0, 300)); });
      const C = m.component!;
      const v = render(<MemoryRouter initialEntries={[m.path]}><Routes><Route path="*" element={<ErrorBoundary><Suspense fallback={<i data-lade />}><C /></Suspense></ErrorBoundary>} /></Routes></MemoryRouter>);
      await waitFor(() => expect(v.container.querySelector('[data-lade]')).toBeNull(), { timeout: 15000 });
      expect(v.container.querySelector('[data-error-boundary]'), v.container.textContent?.slice(0, 200)).toBeNull();
      // alle Reiter einmal antippen
      const tabs = [...v.container.querySelectorAll('[role="tab"]')] as HTMLElement[];
      for (let i = 0; i < Math.min(tabs.length, 25); i++) {
        const t = [...v.container.querySelectorAll('[role="tab"]')][i] as HTMLElement | undefined;
        if (!t) break;
        fireEvent.click(t);
        await waitFor(() => expect(v.container.querySelector('[data-lade]')).toBeNull(), { timeout: 15000 });
        expect(v.container.querySelector('[data-error-boundary]'), `Reiter ${t.textContent}`).toBeNull();
      }
      const real = errors.filter((e) => !/act\(|not wrapped in act|ReactDOMTestUtils|Could not parse CSS|Not implemented: (HTMLCanvasElement|navigation|window\.scrollTo)/i.test(e));
      expect(real, real.join('\n')).toEqual([]);
    }, 60000);
  }
});
