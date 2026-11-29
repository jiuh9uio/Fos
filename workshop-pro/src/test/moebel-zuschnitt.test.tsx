import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CabinetPage, { startCabinet } from '../modules/CabinetPage';
import { readDraft } from '../store/projects';

afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });

describe('Möbelstück → Zuschnitt rechnet mit', () => {
  it('nach dem Anlegen gekoppelt: Breite ändern ändert die Teile im Plattenzuschnitt', () => {
    vi.useFakeTimers();
    startCabinet({ width: 800, height: 2000, depth: 580, thickness: 19, shelves: 4, doors: 2 });
    const lengthOf = (re: RegExp) => readDraft<{ parts: { name: string; length: number; width: number }[] }>('zuschnitt-platte', { parts: [] }).parts.find((p) => re.test(p.name));
    const before = lengthOf(/Fachboden/)!;
    const { getByLabelText, container } = render(<MemoryRouter><CabinetPage /></MemoryRouter>);
    expect(container.querySelector('[data-cut-sync]')).not.toBeNull();
    fireEvent.change(getByLabelText('Gesamtbreite B'), { target: { value: '1000' } });
    act(() => { vi.advanceTimersByTime(400); });
    const after = lengthOf(/Fachboden/)!;
    expect(Math.max(after.length, after.width) - Math.max(before.length, before.width)).toBe(200);
  });
});
