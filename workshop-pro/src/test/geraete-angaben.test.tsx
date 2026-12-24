import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InventoryPage from '../modules/InventoryPage';
import { addAsset, addLog, assetStore } from '../store/assets';
import { records } from '../print/sources';
import { BUILTIN } from '../print/templates';
import { printableOnTze } from '../print/tze';
import { resolve } from '../print/model';

beforeEach(() => { localStorage.clear(); assetStore.set((d) => ({ ...d, assets: [] })); });
afterEach(cleanup);

describe('Gerät: eigene Angaben und Prüfplakette mit QR-Code', () => {
  it('Angaben anlegen, ändern, entfernen – bleiben am Gerät gespeichert', () => {
    const a = addAsset('werkzeug', 'Handkreissäge');
    const v = render(<MemoryRouter initialEntries={[`/inventar?id=${a.id}`]}><InventoryPage /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-asset-extra-add]')!);
    fireEvent.change(v.getByLabelText('Name der Angabe'), { target: { value: 'Nennleistung' } });
    fireEvent.change(v.getByLabelText('Wert von Nennleistung'), { target: { value: '1400 W' } });
    expect(assetStore.get().assets[0].extra).toMatchObject([{ name: 'Nennleistung', value: '1400 W' }]);
    fireEvent.click(v.getByLabelText('Angabe Nennleistung entfernen'));
    expect(assetStore.get().assets[0].extra).toBeUndefined();
  });
  it('Historie: Reparatur und Prüfung stehen am Gerät, Prüfplakette-Link erst nach einer Prüfung', () => {
    const a = addAsset('werkzeug', 'Bohrmaschine');
    let v = render(<MemoryRouter initialEntries={[`/inventar?id=${a.id}`]}><InventoryPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-print-check-qr]')).toBeNull();
    cleanup();
    addLog(a.id, { date: '2026-12-01', type: 'reparatur', text: 'Kohlebürsten getauscht', measurements: '', cost: 12, by: 'ich' });
    addLog(a.id, { date: '2026-12-02', type: 'pruefung', text: 'Sichtprüfung', measurements: '', cost: 0, by: 'ich', result: 'bestanden' });
    v = render(<MemoryRouter initialEntries={[`/inventar?id=${a.id}`]}><InventoryPage /></MemoryRouter>);
    expect(v.container.textContent).toContain('Kohlebürsten getauscht');
    expect(v.container.querySelector('[data-print-check-qr]')!.getAttribute('href')).toContain('vorlage=std-pruefung18');
  });
  it('Plakette 18/24 mm: nur aus dokumentierter, bestandener Prüfung; QR trägt die Gerätekennung', () => {
    const a = addAsset('werkzeug', 'Schleifer');
    expect(records('pruefung')).toHaveLength(0);
    addLog(a.id, { date: '2026-12-02', type: 'pruefung', text: '', measurements: '', cost: 0, by: 'ich', result: 'nicht' });
    expect(records('pruefung')).toHaveLength(0);
    addLog(a.id, { date: '2026-12-03', type: 'pruefung', text: '', measurements: '', cost: 0, by: 'ich', result: 'bestanden' });
    const rec = records('pruefung')[0];
    expect(rec.data.kennung).toBeTruthy();
    for (const id of ['std-pruefung18', 'std-pruefung24']) {
      const t = BUILTIN.find((x) => x.id === id)!;
      expect(printableOnTze(t.doc), id).toBe(true);
      const d = resolve(t.doc, rec.data);
      const qr = d.elements.find((e) => e.type === 'qr')!;
      expect(qr.type === 'qr' && qr.data).toBe(rec.data.kennung);
      expect(d.elements.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text).join('|')).toContain('03.12.2026');
    }
  });
});
