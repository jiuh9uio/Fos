import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LaserPage from '../modules/LaserPage';
import { LineLaserBar } from '../ui/LineLaser';
import { COMMON_SERVICES, connectLine, fullUuid, lineState, lineStore, parseHex, resetLineForTest, shortUuid, toHex, validUuid } from '../ui/lineLaserLink';

afterEach(() => { cleanup(); localStorage.clear(); resetLineForTest(); lineStore.set({ commands: [], extraServices: [], enabled: true }); delete (navigator as unknown as { bluetooth?: unknown }).bluetooth; });

const SVC = '0000ffe0-0000-1000-8000-00805f9b34fb', RX = '0000ffe1-0000-1000-8000-00805f9b34fb', TX = '0000ffe2-0000-1000-8000-00805f9b34fb';
/** Nachgebauter Linienlaser: ein Dienst mit Melde- und Schreib-Merkmal; schickt bei jedem Befehl seinen Zustand zurück. */
function fakeLaser() {
  const written: number[][] = []; let listener: ((e: Event) => void) | null = null, requested: { optionalServices: string[] } | null = null;
  const notify = { uuid: RX, properties: { notify: true }, value: undefined as DataView | undefined, startNotifications: async () => undefined, addEventListener: (_t: string, f: (e: Event) => void) => { listener = f; } };
  const emit = (b: number[]) => { notify.value = new DataView(new Uint8Array(b).buffer); listener?.({ target: notify } as unknown as Event); };
  const write = { uuid: TX, properties: { write: true }, startNotifications: async () => undefined, addEventListener: () => undefined, writeValueWithResponse: async (b: BufferSource) => { const a = [...new Uint8Array(b as ArrayBuffer)]; written.push(a); emit([0xa5, ...a.slice(1)]); } };
  const bt = { requestDevice: async (o: { optionalServices: string[] }) => { requested = o; return { name: 'CM-S02', addEventListener: () => undefined, gatt: { connect: async () => ({ getPrimaryServices: async () => [{ uuid: SVC, getCharacteristics: async () => [notify, write] }] }), disconnect: () => undefined } }; } };
  return { bt, written, emit, requested: () => requested };
}

describe('Kreuzlinienlaser – Helfer', () => {
  it('Kennungen und Hex', () => {
    expect(shortUuid(SVC)).toBe('FFE0'); expect(fullUuid('ffe0')).toBe(SVC);
    expect(validUuid('FFE0')).toBe(true); expect(validUuid('6e400001-b5a3-f393-e0a9-e50e24dcca9e')).toBe(true); expect(validUuid('xyz')).toBe(false);
    expect(parseHex('A5 01,0x02')).toEqual([0xa5, 1, 2]); expect(parseHex('A5 0')).toBeNull(); expect(toHex([165, 1])).toBe('A5 01');
    expect(COMMON_SERVICES).toContain(SVC);
  });
});

describe('Kreuzlinienlaser – erkunden und anlernen', () => {
  it('verbinden zeigt Dienste; Tastendruck am Laser erscheint im Mitschnitt; Bytes senden, als Befehl speichern, Knopf im Modul', async () => {
    const f = fakeLaser();
    (navigator as unknown as { bluetooth: unknown }).bluetooth = f.bt;
    lineStore.set({ commands: [], extraServices: ['ab12'], enabled: true });
    const { container, getByLabelText } = render(<MemoryRouter initialEntries={['/laser?reiter=linie']}><LaserPage /><LineLaserBar /></MemoryRouter>);
    expect(container.textContent).toContain('kein Protokoll veröffentlicht');
    fireEvent.click(container.querySelector('[data-line-connect]')!);
    await waitFor(() => expect(container.querySelector('[data-line-on]')).not.toBeNull());
    expect(f.requested()!.optionalServices).toContain('0000ab12-0000-1000-8000-00805f9b34fb'); // eigene Kennung wird mit angefragt
    expect(container.querySelector('[data-line-services]')!.textContent).toMatch(/FFE0.*FFE1.*melden.*FFE2.*schreiben/);
    act(() => f.emit([0xa5, 0x01, 0x01]));
    expect(container.querySelector('[data-line-log]')!.textContent).toContain('[FFE1] A5 01 01');

    fireEvent.change(getByLabelText('Bytes'), { target: { value: 'a5 02 01' } });
    fireEvent.click(container.querySelector('[data-line-send]')!);
    await waitFor(() => expect(f.written).toEqual([[0xa5, 2, 1]]));
    fireEvent.click(container.querySelector('[data-line-keep]')!);
    expect(lineStore.get().commands).toEqual([]); // ohne Namen wird nichts gespeichert
    fireEvent.change(getByLabelText('Name des Befehls'), { target: { value: 'Horizontale Linie' } });
    fireEvent.click(container.querySelector('[data-line-keep]')!);
    expect(lineStore.get().commands[0]).toMatchObject({ label: 'Horizontale Linie', hex: 'A5 02 01', char: TX, service: SVC });

    const cmd = container.querySelector('[data-line-bar] [data-line-cmd]')!;
    expect(cmd.textContent).toBe('Horizontale Linie');
    fireEvent.click(cmd);
    await waitFor(() => expect(f.written.length).toBe(2));
    expect(lineState().log.some((l) => l.dir === 'tx' && l.text.includes('Horizontale Linie'))).toBe(true);
  });
  it('Leiste im Modul: ohne angelernte Befehle Verweis zur Einrichtung; abschaltbar; ohne Bluetooth Hinweis', async () => {
    const { container, rerender } = render(<MemoryRouter><LineLaserBar hint="Test" /></MemoryRouter>);
    expect(container.querySelector('[data-line-bar]')!.textContent).toMatch(/Bluetooth nur im Windows-Programm.*Befehle einrichten/);
    act(() => lineStore.set((s) => ({ ...s, enabled: false })));
    rerender(<MemoryRouter><LineLaserBar /></MemoryRouter>);
    expect(container.querySelector('[data-line-bar]')).toBeNull();
    await connectLine(undefined);
    expect(lineState().status).toBe('fehler');
  });
});
