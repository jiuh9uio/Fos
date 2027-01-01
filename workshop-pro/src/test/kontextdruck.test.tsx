import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ElektroBoard as ElektroBoardPage } from '../modules/ElektroBoard';
import InventoryPage from '../modules/InventoryPage';
import PrintPage from '../modules/PrintPage';
import { CATEGORIES, LIBRARY, designOf } from '../print/library';
import { BUILTIN } from '../print/templates';
import { emptyProfile, printerStore } from '../print/printers';
import { addAsset, addLog, addTask, assetStore } from '../store/assets';
import { addBoard, distributionStore, newCircuit, updateBoard } from '../store/distribution';
import { identOf, resolveScan } from '../store/ident';

beforeEach(() => { localStorage.clear(); assetStore.set((d) => ({ ...d, assets: [] })); printerStore.set(() => ({ profiles: [], defaults: {} })); distributionStore.set(() => ({ boards: [] })); });
afterEach(() => cleanup());

describe('Kontextdruck aus den Datensätzen', () => {
  it('Inventar: QR mit stabiler Kennung; Wartungs- und Prüfetikett mit dem richtigen Datensatz', () => {
    const a = addAsset('werkzeug', 'Bohrhammer');
    let v = render(<MemoryRouter initialEntries={[`/inventar?id=${a.id}`]}><InventoryPage /></MemoryRouter>);
    expect(v.container.textContent).toContain(identOf('inv', a.id));
    expect(v.container.textContent).toContain('erst eine Prüfung in der Historie eintragen');
    cleanup();
    addTask(a.id, 'DGUV V3', 365);
    const t = assetStore.get().assets[0].tasks[0];
    const log = addLog(a.id, { date: '2026-12-01', type: 'pruefung', text: 'i. O.', measurements: '', cost: 0, by: 'M. Muster', taskId: t.id, partsUsed: [] });
    v = render(<MemoryRouter initialEntries={[`/inventar?id=${a.id}`]}><InventoryPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-print-maint]')!.getAttribute('href')).toBe(`/drucken?vorlage=std-wartung&satz=${encodeURIComponent(`${a.id}:${t.id}`)}`);
    expect(v.container.querySelector('[data-print-check-label]')!.getAttribute('href')).toBe(`/drucken?vorlage=std-pruefung&satz=${encodeURIComponent(`${a.id}:${log.id}`)}`);
    // alte Web-Etiketten öffnen weiter das Gerät
    expect(resolveScan(`https://beispiel.de/werkstatt/#/inventar?id=${a.id}`)).toMatchObject({ kind: 'inv', id: a.id });
  });
  it('Verteiler: Etikett je Stromkreis mit diesem Stromkreis', () => {
    const id = addBoard('UV 1');
    updateBoard(id, (b) => ({ ...b, circuits: [newCircuit(1)] }));
    const c = distributionStore.get().boards[0].circuits[0];
    const v = render(<MemoryRouter><ElektroBoardPage /></MemoryRouter>);
    expect(v.container.querySelector('[data-circuit-label]')!.getAttribute('href')).toBe(`/drucken?vorlage=std-sicherung&satz=${encodeURIComponent(`vt:${id}:${c.id}`)}`);
  });
});

describe('Bibliothek: Bereiche und Druckerauswahl', () => {
  it('neue Bereiche belegt, Vorlagen in jedem Bereich', () => {
    expect(CATEGORIES).not.toContain('Maschinen & Werkstatt');
    expect(CATEGORIES).not.toContain('Inventar & Geräte');
    for (const c of ['Geräte & Maschinen', 'Warnung, Prüfung & Wartung', 'Sanitär, Heizung & Kühlung']) expect(CATEGORIES).toContain(c);
    for (const c of CATEGORIES) expect(LIBRARY.filter((t) => t.group === c).length, c).toBeGreaterThan(2);
    const warn = ['spannung', 'heiss', 'quetsch', 'zutritt', 'psa', 'nothalt'];
    expect(LIBRARY.filter((t) => warn.includes(designOf(t.id)?.design.id ?? '')).every((t) => (t.note ?? '').includes('ISO 7010') || (t.note ?? '').includes('13850'))).toBe(true);
  });
  it('„nur für P-touch“ zeigt nur Band und Schlauch', () => {
    printerStore.set(() => ({ profiles: [emptyProfile({ id: 'pt', name: 'P-touch', adapter: 'ptouch-win', ptTape: 12, model: 'PT-E560BT' })], defaults: {} }));
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=bibliothek']}><PrintPage /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Für Drucker'), { target: { value: 'pt' } });
    const ids = [...v.container.querySelectorAll('[data-lib-grid] [data-lib]')].map((e) => e.getAttribute('data-lib')!);
    expect(ids.length).toBeGreaterThan(10);
    // Bibliotheks-Vorlagen tragen die Formatkennung im Namen; die wenigen sonstigen sichtbaren Vorlagen (eigene, std-qr/std-laufnummer)
    // müssen dafür selbst Endlosband sein – std-qr (Stanzetikett) darf hier nicht erscheinen.
    expect(ids.every((i) => /-(band|hse)\d+$/.test(i) || BUILTIN.find((t) => t.id === i)?.doc.continuous || !BUILTIN.some((t) => t.id === i))).toBe(true);
    expect(ids).not.toContain('std-qr');
  });
});
