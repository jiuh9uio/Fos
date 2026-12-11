import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ElektroPage from '../modules/ElektroPage';
import { parseIp } from '../modules/ElektroLookup';
import { distributionStore } from '../store/distribution';
import { records } from '../print/sources';
import { search } from '../modules/searchIndex';

beforeEach(() => { localStorage.clear(); distributionStore.set(() => ({ boards: [] })); });
afterEach(cleanup);
const show = (reiter: string) => render(<MemoryRouter initialEntries={[`/elektro?reiter=${reiter}`]}><ElektroPage /></MemoryRouter>);

describe('Elektro: Verteiler planen', () => {
  it('Verteiler anlegen, Stromkreise erfassen, automatisch verteilen, festschreiben, als Etiketten-Quelle nutzen', () => {
    const { container } = show('verteiler');
    fireEvent.click(container.querySelector('[data-add-board]')!);
    const add = () => fireEvent.click(container.querySelector('[data-add-circuit]')!);
    add(); add();
    const rows = () => [...container.querySelectorAll('[data-board-table] tbody tr[data-circuit]')] as HTMLElement[];
    expect(rows()).toHaveLength(3);
    const setRow = (k: number, name: string, w: string) => { fireEvent.change(within(rows()[k]).getByLabelText('Versorgt'), { target: { value: name } }); fireEvent.change(within(rows()[k]).getByLabelText('Leistung'), { target: { value: w } }); };
    setRow(0, 'Küche', '3000'); setRow(1, 'Bad', '2000'); setRow(2, 'Flur Licht', '500');
    const bars = container.querySelector('[data-phase-bars]')!.textContent!;
    expect(bars).toContain('L1'); expect(bars).toContain('13 A'); // 3000 W / 230 V
    expect(within(rows()[2]).getByLabelText('Außenleiter').textContent).toContain('auto → L3');
    fireEvent.click(container.querySelector('[data-fix-phases]')!);
    expect(distributionStore.get().boards[0].circuits.map((c) => c.phase)).toEqual(['L1', 'L2', 'L3']);
    expect(container.querySelector('[data-rcd-groups]')!.textContent).toContain('ohne RCD');
    const rec = records('stromkreis');
    expect(rec.map((r) => r.data.name)).toEqual(['F1 Küche', 'F2 Bad', 'F3 Flur Licht']);
    expect(rec[0].data).toMatchObject({ schutz: 'B16 A', querschnitt: '1,5 mm²', anlage: 'Hauptverteiler' });
  });
  it('Betriebsstrom über dem Nennstrom wird gemeldet', () => {
    const { container } = show('verteiler');
    fireEvent.click(container.querySelector('[data-add-board]')!);
    fireEvent.change(screen.getByLabelText('Leistung'), { target: { value: '4000' } });
    expect(container.textContent).toContain('über dem Nennstrom der Schutzeinrichtung (B16)');
  });
});

describe('Elektro: Nachschlagen', () => {
  it('IP-Code zerlegen', () => {
    expect(parseIp('IP44')).toEqual({ first: '4', second: '4' });
    expect(parseIp('ipx4')).toEqual({ first: 'X', second: '4' });
    expect(parseIp('IP 6 7')).toEqual({ first: '6', second: '7' });
    expect(parseIp('IP69K')).toEqual({ first: '6', second: '9' });
    expect(parseIp('IP74')).toBeNull(); expect(parseIp('44')).toBeNull();
  });
  it('Anzeige: IP65 = staubdicht und Strahlwasser; Badbereiche sichtbar', () => {
    const { container } = show('nachschlagen');
    fireEvent.change(screen.getByLabelText('Schutzart'), { target: { value: 'IP65' } });
    const r = container.querySelector('[data-ip-result]')!.textContent!;
    expect(r).toContain('staubdicht'); expect(r).toContain('Strahlwasser');
    expect(container.querySelector('[data-bath-zones]')!.textContent).toContain('2,25 m');
  });
  it('Suche findet die neuen Bereiche und Rechner', () => {
    expect(search('Lastverteilung')[0].path).toBe('/elektro?reiter=verteiler');
    expect(search('IP44')[0].path).toBe('/elektro?reiter=nachschlagen');
    expect(search('LED Vorwiderstand').some((e) => e.path.includes('rechner=led-vorwiderstand'))).toBe(true);
  });
});

import { DEVICES, NETS, RCD_TYPES } from '../modules/ElektroLookup';
import { search as searchAll } from '../modules/searchIndex';
describe('Nachschlagen: Netzsysteme und Schutzeinrichtungen', () => {
  it('alle fünf Netzsysteme, Schutzeinrichtungen und RCD-Typen; über die Suche auffindbar', () => {
    expect(NETS.map((n) => n.k)).toEqual(['TN-C', 'TN-S', 'TN-C-S', 'TT', 'IT']);
    expect(DEVICES.map((d) => d.short.split(',')[0].split(' ')[0])).toEqual(['LS', 'RCD', 'RCBO', 'AFDD', 'SPD']);
    expect(RCD_TYPES.map((t) => t.k)).toEqual(['Typ AC', 'Typ A', 'Typ F', 'Typ B']);
    expect(searchAll('TN-C-S').some((r) => r.title === 'Netzsysteme und Schutzeinrichtungen')).toBe(true);
    expect(searchAll('Brandschutzschalter').some((r) => r.path === '/elektro?reiter=nachschlagen')).toBe(true);
  });
});
