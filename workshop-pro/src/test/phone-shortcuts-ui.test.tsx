import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { addMeter, meterStore } from '../store/meters';
import { addRoom, roomStore } from '../store/rooms';
import { ShortcutGuide } from '../ui/DesktopCards';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const URL0 = 'http://192.168.178.20:47781/h/0123456789abcdef0123456789abcdef';

describe('Kurzbefehl-Anleitung', () => {
  it('zeigt echte Adresse, Kopfzeile und Inhalt für den gewählten Raum und Zähler', () => {
    addRoom('Keller'); addRoom('Werkstatt');
    addMeter({ name: 'Strom Haus', number: '1', unit: 'kWh' } as Parameters<typeof addMeter>[0]);
    const room = roomStore.get().find((r) => r.name === 'Werkstatt')!, meter = meterStore.get().meters[0];
    const { container, getByLabelText } = render(<MemoryRouter><ShortcutGuide url={URL0} /></MemoryRouter>);
    fireEvent.change(getByLabelText('Raum für den Kurzbefehl'), { target: { value: room.id } });
    const mangel = container.querySelector('[data-shortcut="mangel"]')!.textContent!;
    expect(mangel).toContain(`${URL0}/mangel`); expect(mangel).toContain('X-FOS: 1'); expect(mangel).toContain(`"roomId": "${room.id}"`);
    expect(container.querySelector('[data-shortcut="zaehler"]')!.textContent).toContain(`"meterId": "${meter.id}"`);
    expect(container.querySelector('[data-shortcut="oeffnen"]')!.textContent).toContain(`${URL0}/`);
    expect(container.textContent).toContain('noch nicht ausprobiert');
  });
});
