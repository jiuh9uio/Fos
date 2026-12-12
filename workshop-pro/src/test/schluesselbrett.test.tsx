// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoomsPage from '../modules/RoomsPage';
import { codeModules } from '../print/renderSvg';
import { identOf, resolveScan, roomListUrl, ROOM_LIST_IDENT } from '../store/ident';
import { addRoom, roomStore } from '../store/rooms';

beforeEach(() => { localStorage.clear(); roomStore.set(() => []); });
afterEach(() => cleanup());

describe('Schlüsselbrett', () => {
  it('großer Code öffnet die Zimmerliste – auch als Internetadresse', () => {
    addRoom('Zimmer 111', '1. OG'); addRoom('Zimmer 112', '1. OG');
    expect(resolveScan(ROOM_LIST_IDENT)).toMatchObject({ kind: 'raum', id: '', title: 'Alle Zimmer', sub: '2 Räume angelegt', path: '/raeume?ansicht=alle' });
    expect(resolveScan(' fos:r:zimmer \n')).toMatchObject({ title: 'Alle Zimmer' });
    const url = roomListUrl('https://example.org/werkstatt');
    expect(url).toBe('https://example.org/werkstatt/#/raeume?ansicht=alle');
    expect(resolveScan(url)).toMatchObject({ title: 'Alle Zimmer' });
    expect(codeModules('qrcode', ROOM_LIST_IDENT)).toBe(21);
  });

  it('Bogen zeigt den Listen-Code und je Zimmer einen Code, filterbar nach Etage', () => {
    addRoom('Zimmer 111', '1. OG'); addRoom('Zimmer 112', '1. OG'); addRoom('Zimmer 201', '2. OG');
    const { container, getByLabelText } = render(<MemoryRouter initialEntries={['/raeume?ansicht=brett']}><RoomsPage /></MemoryRouter>);
    const sheet = container.querySelector('[data-key-sheet]')!;
    expect(sheet).toBeTruthy();
    expect(sheet.querySelector('[data-key-list]')).toBeTruthy();
    expect([...sheet.querySelectorAll('[data-key-cell]')].map((e) => e.getAttribute('data-key-cell'))).toEqual(['Zimmer 111', 'Zimmer 112', 'Zimmer 201']);
    fireEvent.change(getByLabelText('Welche Zimmer?'), { target: { value: '2. OG' } });
    expect([...container.querySelectorAll('[data-key-cell]')].map((e) => e.getAttribute('data-key-cell'))).toEqual(['Zimmer 201']);
    fireEvent.click(container.querySelector('[data-key-withlist]')!);
    expect(container.querySelector('[data-key-list]')).toBeNull();
    expect(container.querySelector('[data-key-print]')?.textContent).toContain('1 Zimmer');
  });

  it('Zimmer-Code auf dem Bogen führt zum Zimmer', () => {
    const r = addRoom('Zimmer 111', '1. OG');
    expect(resolveScan(identOf('raum', r.id))).toMatchObject({ kind: 'raum', path: `/raeume?id=${r.id}` });
  });
});
