import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { codeSearchUrl } from '../calc/deviceSearch';
import { isGtin, placeScan } from '../calc/gtin';
import { assetStore, assetsInRoom } from '../store/assets';
import { addRoom, roomStore } from '../store/rooms';
import { RoomDeviceAdd } from '../modules/rooms/RoomDeviceAdd';

beforeEach(() => { roomStore.set(() => []); assetStore.set((d) => ({ ...d, assets: [] })); });
afterEach(() => cleanup());

describe('Strichcode-Nummern', () => {
  it('Prüfziffer nach GS1', () => {
    for (const ok of ['4006381333931', '96385074', '036000291452', '00012345600012']) expect(isGtin(ok), ok).toBe(true);
    for (const bad of ['4006381333932', '1234567', '40063813339310', 'ABC4006381333', '', '4006 381333931']) expect(isGtin(bad), bad).toBe(false);
  });
  it('Zuordnung: Handelscode → EAN, sonst Seriennummer, dann Modell; nichts doppelt', () => {
    const e = { serial: '', model: '', ean: '' };
    expect(placeScan('4006381333931', e)).toEqual({ field: 'ean', fields: { ...e, ean: '4006381333931' } });
    const a = placeScan(' 0ABC3HDT700123 ', e)!;
    expect(a).toMatchObject({ field: 'serial', fields: { serial: '0ABC3HDT700123' } });
    expect(placeScan('UE43TU7090', a.fields)!.field).toBe('model');
    expect(placeScan('0ABC3HDT700123', a.fields)).toBeNull();
    expect(placeScan('   ', e)).toBeNull();
  });
  it('Suchadresse enthält nur die Nummer', () => {
    expect(codeSearchUrl(' 4006381333931 ')).toBe('https://www.google.com/search?q=%224006381333931%22');
  });
});

describe('Raum – Gerät per Scan anlegen', () => {
  it('Name wählen, zwei Codes scannen, anlegen: Gerät steht im Raum, danach Suche angeboten', () => {
    const room = addRoom('Zimmer 101');
    const { container } = render(<MemoryRouter><RoomDeviceAdd room={room} /></MemoryRouter>);
    const q = (s: string) => container.querySelector(s) as HTMLInputElement;
    fireEvent.click(q('[data-room-device-new]'));
    expect((q('[data-room-device-save]') as unknown as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(q('[data-room-device-name]'), { target: { value: 'Fernseher' } });
    const scan = (v: string) => { fireEvent.change(q('[data-room-device-scan]'), { target: { value: v } }); fireEvent.keyDown(q('[data-room-device-scan]'), { key: 'Enter' }); };
    scan('0ABC3HDT700123');
    expect(q('[data-room-device-serial]').value).toBe('0ABC3HDT700123');
    expect(q('[data-room-device-msg]').textContent).toContain('Seriennummer');
    expect(q('[data-room-device-scan]').value).toBe('');
    scan('4006381333931');
    expect(q('[data-room-device-ean]').value).toBe('4006381333931');
    fireEvent.change(q('[data-room-device-maker]'), { target: { value: 'Beispielmarke' } });
    fireEvent.click(q('[data-room-device-save]'));
    const own = assetsInRoom(assetStore.get().assets, room.id);
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ kind: 'anlage', category: 'Sonstiges', name: 'Fernseher', manufacturer: 'Beispielmarke', serial: '0ABC3HDT700123', model: '', notes: 'Strichcode-Nummer (EAN): 4006381333931' });
    expect(q('[data-room-device-done]').textContent).toContain('keine eigene Gerätedatenbank');
    expect((q('[data-room-device-ean-search]') as unknown as HTMLAnchorElement).href).toContain('4006381333931');
    fireEvent.click(q('[data-room-device-again]'));
    expect(q('[data-room-device-name]').value).toBe('');
  });
});
