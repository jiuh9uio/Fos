import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../print/library';
import { resolve } from '../print/model';
import { emptyProfile } from '../print/printers';
import { codeModules } from '../print/renderSvg';
import { validateDoc } from '../print/validate';
import { quickLabelPath } from '../print/quickLabel';

const PT = (mm = 12) => emptyProfile({ adapter: 'ptouch-win', deviceName: 'PT', model: 'PT-E560BT', ptTape: mm, device: 'pt-e560bt' });

describe('Raum-QR auf 12-mm-Band', () => {
  it('gibt es als Vorlage; QR-Code passt in den Druckbereich und hat keine Fehler', () => {
    const t = LIBRARY.find((x) => x.id === 'lib-raum-qr-kurz-band12')!;
    expect(t).toBeTruthy();
    const data = { name: 'Zimmer 111', bereich: '1. OG', art: 'Hotelzimmer', kennung: 'FOS:raum:rm_mj2k3x9a_4f2', adresse: '' };
    const doc = resolve(t.doc, data);
    const qr = doc.elements.find((e) => e.type === 'qr')!;
    expect(qr).toBeTruthy();
    const issues = validateDoc(doc, PT(12));
    console.log(JSON.stringify({ size: (qr as { size: number }).size, modules: codeModules('qrcode', data.kennung), issues: issues.map((i) => `${i.level}: ${i.text}`) }));
    expect(issues.filter((i) => i.level === 'fehler')).toEqual([]);
    // nur Name und Code – keine Art, keine Etage
    const texts = doc.elements.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text);
    expect(texts).toEqual(['Zimmer 111']);
  });
  it('bei eingelegtem 12-mm-Band wählt „QR-Etikett drucken“ das 12-mm-Format', () => {
    const db = { profiles: [{ ...PT(12), id: 'p1' }], defaults: { etikett: 'p1' } } as never;
    expect(quickLabelPath('raum', ['rm_1'], db)).toBe('/drucken?vorlage=lib-raum-qr-kurz-band12&satz=rm_1');
  });
});

import { addRoom, addRoomKind, defaultRoomKind, moveRoomKindFirst, removeRoomKind, renameRoomKind, roomKindStore, roomStore, ROOM_KINDS } from '../store/rooms';
import { afterEach } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import RoomsPage from '../modules/RoomsPage';
import { bandLabelPath } from '../print/quickLabel';

describe('Raumarten selbst bearbeiten', () => {
  afterEach(() => { cleanup(); localStorage.clear(); roomStore.set([]); roomKindStore.set([...ROOM_KINDS]); });
  it('umbenennen ändert die Liste und alle Räume dieser Art; Vorgabe für neue Räume folgt', () => {
    addRoom('Zimmer 101'); addRoom('Zimmer 102'); addRoom('Bad 1', '', 'Bad');
    expect(roomStore.get().map((r) => r.kind)).toEqual(['Gästezimmer', 'Gästezimmer', 'Bad']);
    expect(renameRoomKind('Gästezimmer', '  Hotelzimmer ')).toBe(2);
    expect(roomKindStore.get()[0]).toBe('Hotelzimmer');
    expect(roomStore.get().map((r) => r.kind)).toEqual(['Hotelzimmer', 'Hotelzimmer', 'Bad']);
    expect(addRoom('Zimmer 103').kind).toBe('Hotelzimmer');
    expect(() => renameRoomKind('Bad', 'hotelzimmer')).toThrow(/gibt es schon/);
    expect(() => renameRoomKind('Bad', '  ')).toThrow(/Namen/);
  });
  it('entfernen nur, wenn kein Raum die Art hat; ergänzen ohne Doppel; Vorgabe ändern', () => {
    addRoom('Bad 1', '', 'Bad');
    expect(() => removeRoomKind('Bad')).toThrow(/ein Raum/);
    removeRoomKind('Küche');
    expect(roomKindStore.get()).not.toContain('Küche');
    expect(addRoomKind('Ferienwohnung')).toBe('Ferienwohnung');
    expect(() => addRoomKind('ferienwohnung')).toThrow(/gibt es schon/);
    moveRoomKindFirst('Ferienwohnung');
    expect(defaultRoomKind()).toBe('Ferienwohnung');
  });
  it('kaputte gespeicherte Liste fällt auf die Vorgabe zurück', () => {
    localStorage.setItem('wp.raumarten', JSON.stringify([1, '', null]));
    roomKindStore.set(JSON.parse(localStorage.getItem('wp.raumarten')!));
    expect(roomKindStore.get().length).toBeGreaterThan(0);
  });
  it('Oberfläche: Raumart umbenennen und QR auf 12-mm-Band am Raum', () => {
    const r = addRoom('Zimmer 104', '1. OG');
    const { container, getAllByText } = render(createElement(MemoryRouter, { initialEntries: ['/raeume'] }, createElement(RoomsPage)));
    fireEvent.click(getAllByText('Raumarten')[0]);
    const row = container.querySelector('[data-room-kind="Gästezimmer"]')!;
    fireEvent.change(row.querySelector('input')!, { target: { value: 'Hotelzimmer' } });
    fireEvent.click(container.querySelector('[data-room-kind-save="Gästezimmer"]')!);
    expect(container.textContent).toContain('„Gästezimmer“ heißt jetzt „Hotelzimmer“ – bei einem Raum geändert.');
    expect(roomStore.get()[0].kind).toBe('Hotelzimmer');
    cleanup();
    const v = render(createElement(MemoryRouter, { initialEntries: [`/raeume?id=${r.id}`] }, createElement(RoomsPage)));
    expect(v.container.querySelector('[data-room-qr-12]')!.getAttribute('href')).toBe(`/drucken?vorlage=lib-raum-qr-kurz-band12&satz=${r.id}`);
    expect(bandLabelPath('raum-kurz', 12, ['a', 'b'])).toBe('/drucken?vorlage=lib-raum-qr-kurz-band12&saetze=a,b');
    expect(() => bandLabelPath('raum', 12, ['a'])).toThrow(/12-mm/);
  });
});
