import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { checkOnline, fitFor, needText, printable } from '../print/compat';
import { BAND_MAX, BAND_MIN, fitBandLength, LIBRARY, libraryTemplate, squeezeOf } from '../print/library';
import { fieldsOf, outside, resolve } from '../print/model';
import { exampleData, hintExample, hintLabel, withExamples } from '../print/examples';
import { emptyProfile, printerStore } from '../print/printers';
import { jobStore } from '../print/queue';

const lib = (id: string) => { const t = LIBRARY.find((x) => x.id === `lib-${id}`); if (!t) throw new Error(id); return t; };
const PT = (x = {}) => emptyProfile({ id: 'pt', name: 'P-touch', adapter: 'ptouch-win', deviceName: 'Brother PT-E560BT', model: 'PT-E560BT', ptTape: 12, dpi: 180, ...x });
const MK = (x = {}) => emptyProfile({ id: 'mk', name: 'MakeID', adapter: 'makeid', deviceName: 'EP71', dpi: 300, media: { w: 100, h: 50, continuous: false } as never, ...x });
const setDesktop = (v: unknown) => { (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = v; };
beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); });
afterEach(() => { cleanup(); setDesktop(undefined); });

describe('Bibliothek – welches Material, welcher Drucker', () => {
  it('Materialangabe: Band mit TZe-Beispiel, Etikett mit Maßen', () => {
    expect(needText(lib('schraube-band12').doc)).toBe('TZe-Band 12 mm (z. B. TZe-231) oder Endlosrolle 12 mm');
    expect(needText(lib('schraube-e100x50').doc)).toBe('Etikett 100 × 50 mm');
  });
  it('P-touch: passendes Band = passt, anderes Band = Material, gestanzte Etiketten = nein', () => {
    expect(fitFor(lib('schraube-band12').doc, PT()).fit).toBe('passt');
    const m = fitFor(lib('schraube-band24').doc, PT());
    expect(m.fit).toBe('material'); expect(m.why).toContain('24 mm');
    expect(fitFor(lib('schraube-e50x25').doc, PT()).fit).toBe('nein');
  });
  it('Brother QL: eingelegte Rolle entscheidet', () => {
    const ql = emptyProfile({ adapter: 'brother-tcp', host: '1.2.3.4', model: 'QL-820NWB', qlLabel: '62x29', dpi: 300 });
    expect(fitFor(lib('schraube-e62x29').doc, ql).fit).toBe('passt');
    expect(fitFor(lib('schraube-e100x50').doc, ql).fit).not.toBe('passt');
    expect(fitFor(lib('schraube-e62x29').doc, { ...ql, model: '' }).fit).toBe('nein');
  });
  it('MakeID und andere: Material laut Profil, auch gedreht; PDF passt immer', () => {
    expect(fitFor(lib('schraube-e100x50').doc, MK()).fit).toBe('passt');
    expect(fitFor(lib('schraube-e100x50').doc, MK({ media: { w: 50, h: 100, continuous: false } })).fit).toBe('passt');
    expect(fitFor(lib('schraube-e50x25').doc, MK()).fit).toBe('material');
    expect(fitFor(lib('schraube-band12').doc, emptyProfile({ adapter: 'pdf' })).fit).toBe('passt');
  });
  it('Schrumpfschlauch: nur PT-E560BT mit eingelegtem Schlauch; PT-E310BT und andere Drucker nicht', () => {
    const doc = lib('leitung-hse58').doc;
    expect(doc.tube).toBe(true);
    expect(needText(doc)).toBe('Schrumpfschlauch Brother HSe 5,8 mm, 2:1 (z. B. HSe-211)');
    expect(fitFor(doc, PT({ ptTape: 5.8 })).fit).toBe('passt');
    expect(fitFor(doc, PT()).why).toBe('Braucht Schlauch 5,8 mm (eingelegt: Band 12 mm)');
    expect(fitFor(doc, PT({ model: 'PT-E310BT' })).fit).toBe('nein');
    expect(fitFor(doc, MK({ media: { w: 6, h: 6, continuous: true } })).fit).toBe('nein');
    expect(fitFor(lib('leitung-band6').doc, PT({ ptTape: 5.8 })).fit).toBe('material');
    expect(fitFor(lib('schraube-band24').doc, PT({ model: 'PT-E310BT', ptTape: 18 })).fit).toBe('nein');
  });
  it('druckbar nur bei passendem Material und nicht nachweislich getrennt', () => {
    expect(printable('passt', 'ja')).toBe(true);
    expect(printable('passt', 'unbekannt')).toBe(true);
    expect(printable('passt', 'nein')).toBe(false);
    expect(printable('material', 'ja')).toBe(false);
  });
  it('Verbindung prüfen: Windows-Liste mit Offline-Bit, MakeID-Dienstliste, Netzwerk-Abfrage, Bluetooth unbekannt', async () => {
    const profiles = [
      PT({ id: 'a' }), PT({ id: 'b', deviceName: 'Weg' }), PT({ id: 'c', deviceName: 'Offline' }),
      MK({ id: 'd' }), MK({ id: 'e', deviceName: 'EP53' }),
      emptyProfile({ id: 'f', adapter: 'zpl-tcp', host: '1.1.1.1' }), emptyProfile({ id: 'g', adapter: 'brother-tcp', host: '2.2.2.2' }),
      emptyProfile({ id: 'h', adapter: 'ptouch-serial', serial: 'COM5' }), emptyProfile({ id: 'i', adapter: 'pdf' }),
    ];
    const asked: string[] = [];
    const r = await checkOnline(profiles, [{ name: 'Brother PT-E560BT', status: 0 }, { name: 'Offline', status: 0x80 }], {
      makeid: async () => ({ state: 'ok', printers: [{ printer: 'EP71' }] }),
      ask: async (o) => { asked.push(o.what); return { state: o.host === '1.1.1.1' ? 'ok' : 'nicht-verbunden' }; },
    });
    expect(r).toEqual({ a: 'ja', b: 'nein', c: 'nein', d: 'ja', e: 'nein', f: 'ja', g: 'nein', h: 'unbekannt', i: 'ja' });
    expect(asked).toEqual(['zpl-status', 'brother-status']);
    expect(await checkOnline([PT()], null, undefined)).toEqual({ pt: 'unbekannt' });
  });
});

describe('Bibliothek – Oberfläche', () => {
  const open = () => render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
  const edit = (v: ReturnType<typeof open>, id: string) => { fireEvent.click(v.container.querySelector(`[data-lib="${id}"] [data-lib-edit]`)!); return () => v.container.querySelector('[data-lib-editor]')!; };
  const search = (v: ReturnType<typeof open>) => fireEvent.change(v.getByLabelText('Bibliothek durchsuchen'), { target: { value: 'Schrauben, Muttern' } });
  it('Karten zeigen Beispiele statt Platzhalter; ohne Drucker ist Drucken ausgegraut mit Begründung', () => {
    const v = open();
    expect(v.getByText(/Noch kein Drucker eingerichtet/)).toBeTruthy();
    const previews = [...v.container.querySelectorAll('[data-lib-grid] [data-label-preview]')];
    expect(previews.length).toBe(24);
    for (const p of previews) expect(p.textContent).not.toContain('{{');
    // die ersten Plätze sind eigene/sonstige Vorlagen (std-qr, std-laufnummer) ohne eigenes „Beschriften“, der Rest Bibliotheks-Karten
    const plain = v.container.querySelectorAll('[data-lib-grid] [data-lib-plain]').length;
    expect(v.container.querySelectorAll('[data-lib-grid] [data-lib-edit]').length).toBe(24 - plain);
    search(v);
    const ed = edit(v, 'lib-schraube-band12');
    expect(ed().querySelector('[data-lib-example]')).toBeTruthy();
    expect(ed().querySelector('[data-label-preview]')!.textContent).toContain('M6 × 20');
    expect((ed().querySelector('[data-lib-print]') as HTMLButtonElement).disabled).toBe(true);
    expect(ed().querySelector('[data-lib-why]')!.textContent).toContain('Tippe zuerst');
    fireEvent.change(v.getByLabelText('Text'), { target: { value: 'M8' } });
    expect(ed().querySelector('[data-lib-why]')!.textContent).toContain('Richte zuerst einen Drucker ein');
  });
  it('P-touch mit 12-mm-Band verbunden: 12 mm druckbar, bei 24 mm sagt es, was fehlt', async () => {
    printerStore.set(() => ({ profiles: [PT()], defaults: {} }));
    setDesktop({ listPrinters: async () => [{ name: 'Brother PT-E560BT', status: 0 }], print: {} });
    const v = open();
    search(v);
    await waitFor(() => expect(v.container.querySelector('[data-lib-printers] .lib-dot.ja')).toBeTruthy());
    expect(v.container.querySelector('[data-lib-size="lib-schraube-band12"].lib-dot.ja')).toBeTruthy();
    expect(v.container.querySelector('[data-lib-size="lib-schraube-band24"]')!.getAttribute('title')).toContain('Braucht Band 24 mm (eingelegt: Band 12 mm)');
    const ed = edit(v, 'lib-schraube-band12');
    fireEvent.change(v.getByLabelText('Text'), { target: { value: 'M8 × 30' } });
    // Schrauben-Etiketten druckt man gleich hier – danach die nächste Schraube wählen, ohne die Seite zu wechseln
    const here = ed().querySelector('[data-lib-print-here]')!;
    expect(here).toBeTruthy(); expect(here.textContent).toContain('P-touch');
    expect(ed().querySelector('[data-lib-next]')).toBeTruthy();
    expect(ed().querySelector('[data-lib-example]')).toBeTruthy(); // Zeilen 2 und 3 noch leer → Beispiel
    fireEvent.click(ed().querySelector('[data-lib-format="lib-schraube-band24"]')!);
    expect((ed().querySelector('[data-lib-print]') as HTMLButtonElement).disabled).toBe(true);
    expect(ed().querySelector('[data-lib-why]')!.textContent).toBe('P-touch: Braucht Band 24 mm (eingelegt: Band 12 mm).');
  });
  it('Drucker nicht erreichbar: ausgegraut mit Hinweis zum Einschalten', async () => {
    printerStore.set(() => ({ profiles: [PT()], defaults: {} }));
    setDesktop({ listPrinters: async () => [], print: {} });
    const v = open();
    await waitFor(() => expect(v.container.querySelector('[data-lib-printers] .lib-dot.nein')).toBeTruthy());
    search(v);
    const ed = edit(v, 'lib-schraube-band12');
    fireEvent.change(v.getByLabelText('Text'), { target: { value: 'M8' } });
    expect((ed().querySelector('[data-lib-print]') as HTMLButtonElement).disabled).toBe(true);
    expect(ed().querySelector('[data-lib-why]')!.textContent).toContain('nicht erreichbar');
  });
  it('Schnelldruck: kurze Feldnamen, Beispiel als Vorschlag, leer nicht druckbar', () => {
    printerStore.set(() => ({ profiles: [MK(), PT()], defaults: {} }));
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-schraube-band12&drucker=pt']}><PrintPage /></MemoryRouter>);
    expect(v.getByText('Größe')).toBeTruthy();
    expect((v.getByLabelText('Text') as HTMLInputElement).placeholder).toBe('M6 × 20');
    expect(v.container.querySelector('[data-print-example]')).toBeTruthy();
    expect(v.container.querySelector('[data-label-preview]')!.textContent).toContain('M6 × 20');
    expect((v.container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(v.getByLabelText('Text'), { target: { value: 'M5' } });
    expect((v.container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(false);
    expect(v.container.querySelector('[data-print-example]')).toBeNull();
    expect(v.container.querySelector('[data-label-preview]')!.textContent).not.toContain('M6 × 20');
    expect((v.getByLabelText('Drucker') as HTMLSelectElement).value).toBe('pt');
    expect(v.container.querySelector('[data-print-fit]')).toBeNull();
    fireEvent.change(v.getByLabelText('Drucker'), { target: { value: 'mk' } });
    expect(v.container.querySelector('[data-print-fit="material"]')).toBeTruthy();
  });
});

describe('Bibliothek – direkt beschriften', () => {
  it('eigene Überschrift, ohne Überschrift, Datenfeld-Überschrift bleibt', () => {
    const texts = (t: ReturnType<typeof libraryTemplate>) => t!.doc.elements.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text);
    expect(texts(libraryTemplate('lib-verteiler-e62x29'))).toContain('VERTEILER');
    expect(texts(libraryTemplate('lib-verteiler-e62x29', { head: 'UNTERVERTEILUNG' }))).toContain('UNTERVERTEILUNG');
    const none = texts(libraryTemplate('lib-verteiler-e62x29', { head: '' }));
    expect(none).not.toContain('VERTEILER'); expect(none).toHaveLength(3);
    expect(texts(libraryTemplate('lib-pruefung-e62x29', { head: 'X' }))).toContain('{{pruefart}}');
    expect(libraryTemplate('lib-gibtsnicht-e62x29')).toBeUndefined();
  });
  it('Bandlänge: frei wählbar in Grenzen, nur bei Band; alles bleibt auf dem Etikett', () => {
    expect(libraryTemplate('lib-schraube-band12', { bandLen: 120 })!.doc.w).toBe(120);
    expect(libraryTemplate('lib-schraube-band12', { bandLen: 2 })!.doc.w).toBe(BAND_MIN);
    expect(libraryTemplate('lib-schraube-band12', { bandLen: 5000 })!.doc.w).toBe(BAND_MAX);
    expect(libraryTemplate('lib-schraube-e100x50', { bandLen: 300 })!.doc.w).toBe(100);
    for (const len of [15, 40, 333, 1000]) expect(outside(libraryTemplate('lib-schraube-band24', { bandLen: len })!.doc)).toEqual([]);
  });
  it('„an Text anpassen“: langer Text → längeres Band, danach nichts gestaucht', () => {
    const short = fitBandLength('lib-schraube-band12', { text: 'M6', zeile2: 'ISO 4762' })!;
    const long = fitBandLength('lib-schraube-band12', { text: 'M6 × 20 Zylinderkopf', zeile2: 'ISO 4762 Innensechskant, 8.8 verzinkt' })!;
    expect(long).toBeGreaterThan(short);
    expect(squeezeOf(resolve(libraryTemplate('lib-schraube-band12', { bandLen: long })!.doc, { text: 'M6 × 20 Zylinderkopf', zeile2: 'ISO 4762 Innensechskant, 8.8 verzinkt' }))).toBe(1);
    expect(squeezeOf(resolve(libraryTemplate('lib-schraube-band12', { bandLen: long - 5 })!.doc, { text: 'M6 × 20 Zylinderkopf', zeile2: 'ISO 4762 Innensechskant, 8.8 verzinkt' }))).toBeGreaterThan(1);
    expect(fitBandLength('lib-schraube-e100x50', { text: 'x' })).toBeUndefined();
  });
  it('Schlauch-Vorlagen: 5,8 mm höchstens 500 mm; die Bibliothek zeigt nur noch TZe-Band (keine Material-Übersicht anderer Marken)', () => {
    expect(libraryTemplate('lib-leitung-hse58', { bandLen: 900 })!.doc.w).toBe(500);
    expect(libraryTemplate('lib-leitung-hse117', { bandLen: 900 })!.doc.w).toBe(900);
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-lib-media]')).toBeNull();
    expect(v.container.querySelector('[data-lib^="lib-leitung-hse"]')).toBeNull();
    expect(v.container.querySelector('[data-lib^="lib-"][data-lib$="-e62x29"]')).toBeNull();
  });
  it('Oberfläche: Text eintippen → Vorschau in allen Größen, Band wächst mit, Drucken übernimmt alles', async () => {
    printerStore.set(() => ({ profiles: [PT()], defaults: {} }));
    setDesktop({ listPrinters: async () => [{ name: 'Brother PT-E560BT', status: 0 }], print: {} });
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Bibliothek durchsuchen'), { target: { value: 'Schrauben, Muttern' } });
    fireEvent.click(v.container.querySelector('[data-lib="lib-schraube-band12"] [data-lib-edit]')!);
    const ed = () => v.container.querySelector('[data-lib-editor]')!;
    expect(ed().getAttribute('data-lib')).toBe('lib-schraube-band12');
    const long = 'Zylinderkopfschraube ISO 4762 mit Innensechskant, galvanisch verzinkt, 8.8';
    fireEvent.change(v.getByLabelText('Text'), { target: { value: 'M6 × 20' } });
    fireEvent.change(v.getByLabelText('Zweite Zeile'), { target: { value: long } });
    expect(ed().querySelector('[data-lib-example]')).toBeNull();
    expect(ed().querySelector('[data-label-preview]')!.textContent).toContain(long);

    // automatisch verlängert, nichts gestaucht
    const len = Number((v.getByLabelText('Bandlänge') as HTMLInputElement).value.replace(',', '.'));
    expect(len).toBeGreaterThan(60);
    expect(ed().querySelector('[data-lib-squeeze]')).toBeNull();
    expect(squeezeOf(resolve(libraryTemplate('lib-schraube-band12', { bandLen: len })!.doc, { text: 'M6 × 20', zeile2: long }))).toBe(1);
    await waitFor(() => expect(ed().querySelector('a[data-lib-print-page]')).toBeTruthy());
    expect(ed().querySelector('[data-lib-print-here]')).toBeTruthy();
    const href = ed().querySelector('a[data-lib-print-page]')!.getAttribute('href')!;
    const p = new URLSearchParams(href.split('?')[1]);
    expect([p.get('vorlage'), p.get('drucker'), p.get('feld.text'), p.get('laenge')]).toEqual(['lib-schraube-band12', 'pt', 'M6 × 20', String(len)]);
    // „so kurz wie möglich“ setzt die Länge von Hand
    fireEvent.click(ed().querySelector('[data-lib-fitlen]')!);
    expect(Number((v.getByLabelText('Bandlänge') as HTMLInputElement).value.replace(',', '.'))).toBeLessThanOrEqual(len);
    fireEvent.click(ed().querySelector('[data-lib-format="lib-schraube-band24"]')!);
    expect(ed().getAttribute('data-lib')).toBe('lib-schraube-band24');
    expect((v.getByLabelText('Text') as HTMLInputElement).value).toBe('M6 × 20');
    cleanup();
    const q = render(<MemoryRouter initialEntries={[href]}><PrintPage /></MemoryRouter>);
    expect((q.getByLabelText('Text') as HTMLInputElement).value).toBe('M6 × 20');
    expect(q.getByText(`Vorschau vergrößert. Gedruckt wird ${len} × 12 mm.`)).toBeTruthy();
  });
  it('Beispiele: jedes freie Feld hat einen Namen und ein Beispiel; keine Vorschau zeigt Platzhalter', () => {
    for (const t of LIBRARY) {
      if (t.source === 'frei') for (const f of fieldsOf(t.doc)) { expect(hintLabel(t.hints![f]), `${t.id} ${f}`).toBeTruthy(); expect(hintExample(t.hints![f]), `${t.id} ${f}`).toBeTruthy(); }
      const ex = resolve(t.doc, exampleData(t));
      for (const e of ex.elements) if (e.type === 'text') expect(e.text, t.id).not.toMatch(/\{\{|\}\}/);
    }
    expect(withExamples({ text: ' ', zeile2: 'eigen' }, { text: 'Bsp', zeile2: 'x' })).toEqual({ text: 'Bsp', zeile2: 'eigen' });
  });
  it('Schnelldruck übernimmt eigene Überschrift', () => {
    const q = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-verteiler-e62x29&kopf=UNTERVERTEILUNG&feld.text=UV%201.OG']}><PrintPage /></MemoryRouter>);
    const prev = q.container.querySelector('[data-label-preview]')!.textContent!;
    expect(prev).toContain('UNTERVERTEILUNG'); expect(prev).toContain('UV 1.OG'); expect(prev).not.toContain('VERTEILER ');
  });
});
