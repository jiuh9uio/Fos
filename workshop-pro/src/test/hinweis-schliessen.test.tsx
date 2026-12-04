// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { printerStore } from '../print/printers';

beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); });
afterEach(cleanup);

describe('Hinweis „kein Drucker“ lässt sich schließen', () => {
  it('Bibliothek: Schließen blendet ihn aus und bleibt gemerkt', () => {
    const open = () => render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    let v = open();
    expect(v.queryByText(/Noch kein Drucker eingerichtet/)).toBeTruthy();
    fireEvent.click(v.getByRole('button', { name: 'Hinweis schließen' }));
    expect(v.queryByText(/Noch kein Drucker eingerichtet/)).toBeNull();
    cleanup();
    v = open();
    expect(v.queryByText(/Noch kein Drucker eingerichtet/)).toBeNull();
  });
  it('Etikett drucken: nach dem Schließen bleibt nur eine kleine Zeile mit dem Weg zum Einrichten', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-e62x29']}><PrintPage /></MemoryRouter>);
    fireEvent.click(v.getByRole('button', { name: 'Hinweis schließen' }));
    expect(v.queryByText(/Noch kein Drucker eingerichtet/)).toBeNull();
    expect(v.container.querySelector('[data-no-printer] a')!.getAttribute('href')).toContain('reiter=drucker');
  });
});
