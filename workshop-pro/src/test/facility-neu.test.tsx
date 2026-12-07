// @vitest-environment jsdom
import { createRequire } from 'node:module';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { intervals, monthly, sortReadings, yearly, type Reading } from '../calc/meters';
import EmergencyPage from '../modules/EmergencyPage';
import { cardContacts, cardPoints, emergencyStore, missingPoints, normalizeEmergency, POINT_KINDS, setContact, setPoint } from '../store/emergency';
import { roomStore } from '../store/rooms';
import { roomQrUrl, RoomQrStickers } from '../ui/DesktopCards';
import { qrMatrix } from '../ui/QrCode';

const req = createRequire(import.meta.url);
const rd = (date: string, value: number): Reading => ({ id: date, date, value, note: '', createdAt: `${date}T00:00:00.000Z` });

describe('Zähler: Verbrauch je Jahr', () => {
  it('summiert je Kalenderjahr und nennt ein Jahr nur vollständig, wenn alle zwölf Monate ganz abgelesen sind', () => {
    const ys = yearly(monthly(intervals(sortReadings([rd('2023-01-01', 0), rd('2024-01-01', 3650), rd('2025-01-01', 3650 + 7320), rd('2025-07-01', 12000)]))));
    expect(ys.map((y) => y.year)).toEqual(['2023', '2024', '2025']);
    expect(ys[0].amount).toBeCloseTo(3650, 6);
    expect(ys[1].amount).toBeCloseTo(7320, 6);
    expect([ys[0].complete, ys[1].complete, ys[2].complete]).toEqual([true, true, false]);
    expect([ys[0].daysInYear, ys[1].daysInYear]).toEqual([365, 366]);
    expect(ys[2].days).toBe(181);
    expect(yearly([])).toEqual([]);
  });
});

describe('QR-Aufkleber je Raum', () => {
  beforeEach(() => { localStorage.clear(); roomStore.set([]); });
  afterEach(() => cleanup());
  const url = 'http://192.168.1.20:47781/0123456789abcdef0123456789abcdef';

  it('Link trägt den Raum; die Handy-Seite wählt ihn vor', () => {
    expect(roomQrUrl(url, 'rm_1')).toBe(`${url}#raum=rm_1`);
    expect(roomQrUrl(`${url}#alt`, 'rm_1')).toBe(`${url}#raum=rm_1`);
    expect(qrMatrix(roomQrUrl(url, 'rm_abcdefgh12345678'))).not.toBeNull();
    const page = (req('../../electron/phone-core.cjs') as { page: () => string }).page();
    expect(page).toContain("location.hash.match(/raum=([A-Za-z0-9_-]{1,60})/)");
    expect(page).toContain("$('mRoom').value=want");
    expect(page).toContain("'Meldung für: '+wr.name");
  });

  it('ein Aufkleber je Raum mit Namen, deutliche Warnung zum Zugang; ohne Räume ein Hinweis statt leerem Bogen', () => {
    const none = render(<RoomQrStickers url={url} />);
    expect(none.container.querySelector('[data-room-qr-none]')).toBeTruthy();
    expect(document.querySelector('[data-room-qr-sheet]')).toBeNull();
    cleanup();
    roomStore.set([{ id: 'r1', name: 'Zimmer 1', area: 'EG', kind: 'Gästezimmer', status: 'ok', note: '', tasks: [], createdAt: '2026-01-01T00:00:00.000Z' }, { id: 'r2', name: 'Heizraum', area: 'Keller', kind: 'Technik / Lager', status: 'ok', note: '', tasks: [], createdAt: '2026-01-01T00:00:00.000Z' }] as never);
    const a = render(<RoomQrStickers url={url} />);
    expect(a.container.textContent).toMatch(/enthält den Zugang/);
    expect(a.container.textContent).toMatch(/Zugang erneuern.*ungültig/);
    const tags = document.querySelectorAll('[data-room-qr-tag]');
    expect(tags.length).toBe(2);
    expect([...tags].map((t) => t.querySelector('strong')!.textContent).sort()).toEqual(['Heizraum', 'Zimmer 1']);
    for (const t of tags) expect(t.querySelector('svg')).toBeTruthy();
    // Drucken setzt das Kennzeichen, das nur den Bogen druckt
    window.print = () => undefined;
    fireEvent.click(a.container.querySelector('[data-room-qr-print]')!);
    expect(document.documentElement.classList.contains('print-qr')).toBe(true);
    window.dispatchEvent(new Event('afterprint'));
    expect(document.documentElement.classList.contains('print-qr')).toBe(false);
  });
});

describe('Notfallkarte', () => {
  beforeEach(() => { localStorage.clear(); emergencyStore.set(normalizeEmergency(null)); roomStore.set([]); });
  afterEach(() => cleanup());

  it('nichts ist vorausgefüllt; leere Angaben verschwinden wieder; kaputte Daten werden bereinigt', () => {
    const db = emergencyStore.get();
    expect([db.address, db.points.length, db.contacts.length]).toEqual(['', 0, 0]);
    expect(missingPoints(db).length).toBe(POINT_KINDS.length);
    setPoint('wasser', { place: 'Keller, neben der Wasseruhr' });
    setPoint('gas', { place: 'kein Gas' });
    setPoint('gas', { place: '' });
    setContact('Heizung (Notdienst)', { name: 'Firma Beispiel' });
    setContact('Hausmeister', { phone: '0123 456' });
    setContact('Hausmeister', { phone: '' });
    const now = emergencyStore.get();
    expect(cardPoints(now).map((p) => p.label)).toEqual(['Wasser-Haupthahn']);
    expect(cardContacts(now).map((c) => c.role)).toEqual(['Heizung (Notdienst)']);
    expect(normalizeEmergency({ points: [{ id: 1 }, { id: 'a', kind: 'quatsch' }, { id: 'b', kind: 'strom', place: 5 }], contacts: 'x' })).toMatchObject({ points: [{ id: 'b', kind: 'strom', place: '' }], contacts: [] });
  });

  it('Seite: Fragen beantworten füllt die Karte; die Karte zeigt nur Eingetragenes, den Notruf immer', () => {
    const a = render(<MemoryRouter><EmergencyPage /></MemoryRouter>);
    const card = a.container.querySelector('[data-em-card]')!;
    expect(card.textContent).toMatch(/Notruf 112/);
    expect(card.querySelector('[data-em-card-empty]')).toBeTruthy();
    expect(a.container.querySelectorAll('[data-em-point]').length).toBe(POINT_KINDS.length);
    for (const i of a.container.querySelectorAll<HTMLInputElement>('[data-em-point] input, [data-em-contact] input')) expect(i.value).toBe('');
    fireEvent.change(a.container.querySelector('[data-em-address]')!, { target: { value: 'Musterstraße 12' } });
    fireEvent.change(a.container.querySelector('[data-em-point="strom"] input')!, { target: { value: 'Zählerschrank Flur EG' } });
    fireEvent.change(a.container.querySelector('[data-em-contact="Elektriker (Notdienst)"] input[type="tel"]')!, { target: { value: '0123 9876' } });
    expect(card.querySelector('[data-em-card-address]')!.textContent).toContain('Musterstraße 12');
    expect(card.querySelector('[data-em-card-point="strom"]')!.textContent).toContain('Zählerschrank Flur EG');
    expect(card.querySelectorAll('[data-em-card-point]').length).toBe(1);
    expect(card.querySelector('[data-em-card-contact]')!.textContent).toContain('0123 9876');
    expect(a.container.querySelector('[data-em-progress]')!.textContent).toMatch(/1 von 8/);
    // eigene Stelle: ohne Bezeichnung eine verständliche Meldung, mit Bezeichnung auf der Karte
    fireEvent.click(a.container.querySelector('[data-em-add]')!);
    expect(a.container.textContent).toMatch(/Bitte eintragen, was es ist/);
    fireEvent.change(a.container.querySelector('[data-em-xlabel]')!, { target: { value: 'Absperrhahn Garten' } });
    fireEvent.change(a.container.querySelector('[data-em-xplace]')!, { target: { value: 'Waschküche' } });
    fireEvent.click(a.container.querySelector('[data-em-add]')!);
    expect(card.textContent).toContain('Absperrhahn Garten');
    expect(card.textContent).toMatch(/ersetzt|selbst eingetragen/);
  });
});
