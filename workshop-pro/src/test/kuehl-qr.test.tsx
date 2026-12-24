// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import CoolLogPage from '../modules/CoolLogPage';
import PrintPage from '../modules/PrintPage';
import { addEntry, coolStore, saveUnit } from '../store/coolLog';
import { identOf, parseIdent, resolveScan } from '../store/ident';

beforeEach(() => { localStorage.clear(); coolStore.set({ units: [], entries: [], lastBy: '' }); });
afterEach(cleanup);

describe('Kühlgerät: QR-Etikett und Scan', () => {
  it('Scan öffnet das Kühlgerät mit Grenzwerten und letzter echter Messung', () => {
    const u = saveUnit({ name: 'Kühlzelle', kind: 'kuehlschrank', max: 7, min: 1, checks: 2, location: 'Küche', active: true });
    expect(parseIdent(identOf('kuehl', u.id))).toMatchObject({ kind: 'kuehl', value: u.id });
    let hit = resolveScan(identOf('kuehl', u.id));
    expect(hit).toMatchObject({ kind: 'kuehl', title: 'Kühlzelle', path: `/kuehlprotokoll?geraet=${u.id}` });
    expect(JSON.stringify((hit as { details: unknown }).details)).toContain('noch keine');
    addEntry({ unitId: u.id, temp: '4,5', by: 'MK', action: '', note: '' });
    hit = resolveScan(identOf('kuehl', u.id));
    expect(JSON.stringify((hit as { details: unknown }).details)).toContain('4,5 °C');
    expect(resolveScan(identOf('kuehl', 'gibtsnicht'))).toHaveProperty('error');
  });
  it('QR-Link am Gerät führt zum fertig ausgefüllten Etikett; Scan-Adresse öffnet die Eingabe', () => {
    const u = saveUnit({ name: 'Tiefkühler', kind: 'tiefkuehl', max: -18, min: null, checks: 2, location: '', active: true });
    const v = render(<MemoryRouter initialEntries={['/kuehlprotokoll?ansicht=geraete']}><CoolLogPage /></MemoryRouter>);
    const href = v.container.querySelector(`[data-cool-qr="${u.id}"]`)!.getAttribute('href')!;
    expect(href).toContain('vorlage=lib-qr-frei-band18');
    expect(decodeURIComponent(href)).toContain(identOf('kuehl', u.id));
    cleanup();
    const p = render(<MemoryRouter initialEntries={[href]}><PrintPage /></MemoryRouter>);
    expect(p.container.querySelector('[data-print-example]')).toBeNull();
    expect((p.container.textContent ?? '')).toContain('Tiefkühler');
    cleanup();
    const c = render(<MemoryRouter initialEntries={[`/kuehlprotokoll?geraet=${u.id}`]}><CoolLogPage /></MemoryRouter>);
    expect(c.container.querySelector('[data-cool-measure]')).toBeNull(); // Eingabe ist schon offen
    expect(c.container.textContent).toContain('Tiefkühler');
    void fireEvent;
  });
});
