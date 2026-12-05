// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { canPrint } from '../print/compat';
import { defaultDevFormat, devFormats } from '../print/deviceLabel';
import { LIBRARY } from '../print/library';
import { emptyProfile, printerStore, saveProfile } from '../print/printers';
import { quickTemplate } from '../print/quickLabel';
import { ptouchProfile } from '../modules/print/PtouchSetup';
import PrintPage from '../modules/PrintPage';
import { addAsset, assetStore } from '../store/assets';

const reset = () => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); assetStore.set(() => ({ sites: [], assets: [], counters: {} })); };
beforeEach(reset);
afterEach(cleanup);
const pt = () => saveProfile(ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 24 }));
const lib = (id: string) => LIBRARY.find((t) => t.id === id)!.doc;

describe('Nur Formate, die ein eingerichteter Drucker drucken kann', () => {
  it('ohne Drucker alles; nur P-touch: Bänder ja, gestanzte Etiketten nein; „Als PDF“ zählt nicht als Drucker', () => {
    expect(canPrint(lib('lib-werkzeug-qr-e62x29'), [])).toBe(true);
    const p = pt(), pdf = emptyProfile({ name: 'PDF', adapter: 'pdf' });
    expect(canPrint(lib('lib-werkzeug-qr-e62x29'), [p, pdf])).toBe(false);
    expect(canPrint(lib('lib-fach-qr-e100x50'), [p])).toBe(false);
    expect(canPrint(lib('lib-fach-qr-band24'), [p])).toBe(true);
    // anderer Drucker mit Etiketten: wieder druckbar
    expect(canPrint(lib('lib-werkzeug-qr-e62x29'), [p, emptyProfile({ name: 'Zebra', adapter: 'zpl-tcp', host: '10.0.0.5' })])).toBe(true);
  });
  it('Geräte-Etikett: Auswahl und Vorgabe nur Bänder; Schnelldruck nimmt nie ein Etikettformat', () => {
    expect(devFormats()).toContain('e100x50');
    pt();
    expect(devFormats()).toEqual(['band9', 'band12', 'band18', 'band24']);
    expect(defaultDevFormat()).toBe('band24');
    for (const k of ['inv', 'art', 'raum', 'raum-web', 'fach'] as const) expect(quickTemplate(k), k).toMatch(/-band\d+$/);
  });
  it('Oberfläche: Formatliste des Geräte-Etiketts ohne 62 × 29 und 100 × 50; gemerktes Etikettformat wird ersetzt', () => {
    pt();
    localStorage.setItem('wp.devLabel', JSON.stringify({ format: 'e100x50' }));
    const a = addAsset('werkzeug', 'Kantenfräse', null, {});
    const v = render(<MemoryRouter initialEntries={[`/drucken?geraet=${a.id}`]}><PrintPage /></MemoryRouter>);
    const sel = v.getByLabelText('Etikettformat') as HTMLSelectElement;
    expect([...sel.options].map((o) => o.value)).toEqual(['band9', 'band12', 'band18', 'band24']);
    expect(sel.value).toBe('band24');
  });
});
