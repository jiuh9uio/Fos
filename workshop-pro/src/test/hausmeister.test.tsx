import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DEFECTS, guideForDefect } from '../data/defects';
import { GUIDES } from '../data/guides';
import RundgangPage from '../modules/RundgangPage';
import { addRoom, addRoomRange, addRoomTask, floorRank, openDefects, roomStore, roundOrder } from '../store/rooms';

afterEach(() => { cleanup(); localStorage.clear(); roomStore.set([]); });

describe('Hausmeister: Mängel und Rundgang', () => {
  it('jede Mängel-Vorlage mit Anleitung zeigt auf eine vorhandene Anleitung; freie Texte finden die passende', () => {
    for (const d of DEFECTS) if (d.guide) expect(GUIDES.some((g) => g.id === d.guide), d.id).toBe(true);
    expect(guideForDefect('Heizkörper im Bad gluckert')).toBe('heizkoerper-entlueften');
    expect(guideForDefect('Silikon in der Dusche schwarz')).toBe('silikonfuge');
    expect(guideForDefect('Minibar leer')).toBeUndefined();
  });

  it('Reihenfolge nach Bereich und Nummer, dringende Mängel zuerst', () => {
    addRoomRange('Zimmer', 8, 11, '1. OG');
    addRoom('Frühstücksraum', 'EG', 'Gastraum / Restaurant');
    expect(roundOrder(roomStore.get()).map((r) => r.name)).toEqual(['Frühstücksraum', 'Zimmer 8', 'Zimmer 9', 'Zimmer 10', 'Zimmer 11']);
    expect(roundOrder(roomStore.get(), '1. OG')).toHaveLength(4);
    expect(['DG', '2. OG', 'Keller', 'EG', '1.OG'].sort((x, y) => floorRank(x) - floorRank(y))).toEqual(['Keller', 'EG', '1.OG', '2. OG', 'DG']);
    const [a, b] = roomStore.get();
    addRoomTask(a.id, 'Leuchtmittel defekt');
    addRoomTask(b.id, 'Wasserhahn tropft', 'dringend');
    expect(openDefects(roomStore.get()).map((d) => d.task.title)).toEqual(['Wasserhahn tropft', 'Leuchtmittel defekt']);
  });

  it('Rundgang: „Alles in Ordnung“ geht weiter, Mangel per Schnellwahl, Ende mit Zusammenfassung', () => {
    addRoomRange('Zimmer', 101, 102, '1. OG');
    const { container, getByRole, getByText } = render(<MemoryRouter><RundgangPage /></MemoryRouter>);
    fireEvent.click(getByRole('button', { name: /Rundgang starten/ }));
    expect(container.querySelector('[data-round-room="Zimmer 101"]')).not.toBeNull();
    fireEvent.click(getByRole('button', { name: /Alles in Ordnung/ }));
    expect(container.querySelector('[data-round-room="Zimmer 102"]')).not.toBeNull();
    fireEvent.click(getByRole('button', { name: /Mangel melden/ }));
    fireEvent.click(getByRole('button', { name: 'Dringend' }));
    fireEvent.click(container.querySelector('[data-defect="hahn"]')!);
    const r102 = roomStore.get().find((r) => r.name === 'Zimmer 102')!;
    expect(r102.tasks[0]).toMatchObject({ title: 'Wasserhahn tropft', priority: 'dringend', done: false });
    expect(r102.status).toBe('mangel');
    expect(getByRole('link', { name: /Anleitung/ }).getAttribute('href')).toBe('/anleitungen?id=waschtischarmatur');
    fireEvent.click(getByRole('button', { name: /Weiter zum nächsten Raum/ }));
    expect(getByText('Rundgang fertig')).toBeTruthy();
    expect(roomStore.get().every((r) => !!r.lastCheck)).toBe(true);
    expect(roomStore.get().find((r) => r.name === 'Zimmer 101')!.status).toBe('ok');
  });
});
