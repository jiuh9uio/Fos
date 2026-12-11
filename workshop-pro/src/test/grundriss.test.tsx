import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SketchPage from '../modules/SketchPage';
import { sketchStore, sketchOfRoom } from '../store/sketches';
import { roomStore } from '../store/rooms';
import { roomArea } from '../calc/sketch';

afterEach(() => { cleanup(); localStorage.clear(); sketchStore.set({}); roomStore.set([]); });
const page = () => render(<MemoryRouter initialEntries={['/grundriss?etage=et-4']}><SketchPage /></MemoryRouter>);

describe('Grundriss-Zeichner', () => {
  it('Wand für Wand: Raum mit schräger Wand entsteht, Fläche stimmt', () => {
    const { getByLabelText, getByRole, container } = page();
    fireEvent.click(container.querySelector('[data-method="knick"]')!);
    const len = getByLabelText('Länge der Wand') as HTMLInputElement;
    const add = () => fireEvent.click(getByRole('button', { name: /Wand anfügen/ }));
    fireEvent.change(len, { target: { value: '5000' } }); add();
    fireEvent.change(container.querySelector('select')!.closest('.form-grid')!.querySelector('select')!, { target: { value: 'x' } });
    const knick = () => getByLabelText('Knick in Grad') as HTMLInputElement;
    fireEvent.change(knick(), { target: { value: '90' } }); fireEvent.change(len, { target: { value: '3000' } }); add();
    fireEvent.change(knick(), { target: { value: '90' } }); fireEvent.change(len, { target: { value: '5000' } }); add();
    expect(container.querySelector('[data-closing]')!.textContent).toContain('3,00 m');
    fireEvent.click(getByRole('button', { name: /Raum schließen/ }));
    const r = sketchStore.get()['et-4'].rooms[0];
    expect(r.pts).toHaveLength(4);
    expect(roomArea(r.pts)).toBe(15e6);
  });
  it('Wandtabelle: Länge wird erst beim Verlassen übernommen; Raum anlegen verknüpft ihn', () => {
    sketchStore.set({ 'et-4': { rooms: [{ id: 's1', name: 'Küche', pts: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }], height: 2500 }] } });
    const { getByLabelText, getByRole, container } = page();
    fireEvent.click(container.querySelector('[data-sketch-row="Küche"] button')!);
    const ab = getByLabelText('Länge Wand A–B') as HTMLInputElement;
    fireEvent.change(ab, { target: { value: '4' } });
    expect(sketchStore.get()['et-4'].rooms[0].pts[1].x).toBe(4000);
    fireEvent.change(ab, { target: { value: '4500' } });
    act(() => { fireEvent.blur(ab); });
    const pts = sketchStore.get()['et-4'].rooms[0].pts;
    expect(pts[1].x).toBe(4500); expect(pts[2].x).toBe(4500); expect(pts[3].x).toBe(0);
    fireEvent.click(getByRole('button', { name: /Als Raum „Küche“ auf 4. OG anlegen/ }));
    const h = roomStore.get().find((x) => x.name === 'Küche')!;
    expect(h.area).toBe('4. OG');
    expect(sketchOfRoom(h.id)?.room.id).toBe('s1');
    // Rückgängig holt den vorigen Stand
    fireEvent.click(getByRole('button', { name: 'Rückgängig' }));
    expect(sketchStore.get()['et-4'].rooms[0].roomId).toBeUndefined();
  });
});

describe('Raum → Arbeit → eigenes Projekt mit Grundriss', () => {
  it('Arbeitsliste im Raum führt mit Raum, Art und Grundriss in den Assistenten', async () => {
    const { addRoom } = await import('../store/rooms');
    const { ROOM_WORK_GROUPS, workUrl } = await import('../data/roomWorks');
    const { presetFromParams } = await import('../modules/ProjectsPage');
    const h = addRoom('Wohnung 4.1', '4. OG', 'Wohnung');
    sketchStore.set({ 'et-4': { rooms: [{ id: 's1', name: 'Wohnung 4.1', roomId: h.id, pts: [{ x: 0, y: 0 }, { x: 9000, y: 0 }, { x: 10000, y: 1000 }, { x: 10000, y: 3000 }, { x: 0, y: 3000 }], height: 2600 }] } });
    const boden = ROOM_WORK_GROUPS.flatMap((g) => g.items).find((w) => w.id === 'boden-verlegen')!;
    const url = workUrl(h.id, boden);
    const pre = presetFromParams(new URLSearchParams(url.split('?')[1]))!;
    expect(pre).toMatchObject({ hotelRoomId: h.id, kind: 'raum', works: ['boden'], height: 2600 });
    const { planGeometry } = await import('../calc/floorplan');
    expect(planGeometry(pre.plan!, 0).area).toBeCloseTo(29.5e6, -3);
    // jede Anleitung im Katalog gibt es wirklich
    const { GUIDES } = await import('../data/guides');
    for (const w of ROOM_WORK_GROUPS.flatMap((g) => g.items)) if (w.anleitung) expect(GUIDES.some((g) => g.id === w.anleitung), w.anleitung).toBe(true);
  });
  it('Raumseite zeigt Grundriss, Projekte und die Arbeitsgruppen', async () => {
    const { addRoom } = await import('../store/rooms');
    const RoomsPage = (await import('../modules/RoomsPage')).default;
    const h = addRoom('Zimmer 205', '2. OG');
    const { container, getByRole } = render(<MemoryRouter initialEntries={[`/raeume?id=${h.id}`]}><RoomsPage /></MemoryRouter>);
    expect(container.querySelector('[data-room-plan]')!.textContent).toContain('Noch kein Grundriss');
    fireEvent.click(getByRole('button', { name: /Bad & Sanitär/ }));
    const a = container.querySelector('[data-room-work="silikon"]') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toContain(`raum=${h.id}`);
    expect(a.getAttribute('href')).toContain('anleitung=silikonfuge');
  });
});

describe('Boden im Raum-Projekt', () => {
  it('mit Grundriss aus dem Projekt: nur der Planer, keine Einzelraum-Reiter', async () => {
    const { createGuidedProject } = await import('../store/projects');
    const FloorPage = (await import('../modules/FloorPage')).default;
    const { settingsStore } = await import('../store/settings');
    createGuidedProject('Zimmer 101: Boden', { kind: 'raum', works: ['boden'] }, { room: { plan: { rooms: [{ id: 'r', name: 'Z', x: 0, y: 0, w: 4000, h: 3000 }], cutouts: [] }, height: 2500, openings: [] } });
    const { container, queryByRole } = render(<MemoryRouter><FloorPage /></MemoryRouter>);
    expect(queryByRole('tab', { name: /Einzelraum/ })).toBeNull();
    expect(container.textContent).toContain('Der Grundriss kommt aus dem Projekt');
    act(() => { settingsStore.set((x) => ({ ...x, activeProjectId: null })); });
    expect(queryByRole('tab', { name: /Einzelraum: Fliesen/ })).toBeTruthy();
  });
});

describe('Laser-Aufmaß im Grundriss', () => {
  it('Messung ins Längenfeld fügt sofort eine Wand an', async () => {
    const { applyMeasurement } = await import('../ui/laser');
    const { getByLabelText, getByRole, container } = render(<MemoryRouter initialEntries={['/grundriss?etage=et-2']}><SketchPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-method="knick"]')!);
    fireEvent.click(getByLabelText(/Laser-Aufmaß/));
    const len = getByLabelText('Länge der Wand') as HTMLInputElement;
    act(() => { len.focus(); });
    act(() => { applyMeasurement(4200); });
    act(() => { len.focus(); });
    act(() => { applyMeasurement(3100); });
    expect(container.querySelector('[data-closing]')).toBeTruthy();
    expect(getByRole('button', { name: /Letzte Ecke zurück/ })).toBeTruthy();
    expect(container.textContent).toContain('3 Ecken');
  });
});

describe('Grundriss: genau vermessen ist geführt', () => {
  it('ohne Extra-Knopf: die Form-Auswahl des geführten Aufmaßes ist gleich da, Ergebnis landet auf der Etage', () => {
    const { container, getByRole } = page();
    expect(container.querySelector('[data-guided-survey="form"]')).toBeTruthy();
    fireEvent.click(container.querySelector('[data-shape="rechteck"]')!);
    const go = (v: string) => { fireEvent.change(container.querySelector('.gs-ask input')!, { target: { value: v } }); fireEvent.click(getByRole('button', { name: /Nächstes Maß|Fertig|Überspringen/ })); };
    for (const v of ['4000', '3000', '4000', '3000', '5000', '', '2600']) go(v);
    fireEvent.click(container.querySelector('[data-survey-done]')!);
    const r = sketchStore.get()['et-4'].rooms[0];
    expect(Math.round(roomArea(r.pts) / 1e4) / 100).toBe(12);
    expect(container.querySelector('[data-guided-survey="form"]')).toBeTruthy(); // bereit für den nächsten Raum
  });
});

describe('Grundriss: ein Raum nur einmal verknüpfen', () => {
  it('ein schon verknüpfter Raum ist in der Auswahl eines anderen gezeichneten Raums gesperrt', async () => {
    const { addRoom } = await import('../store/rooms');
    const h = addRoom('Bad', '4. OG');
    const sq = [{ x: 0, y: 0 }, { x: 2000, y: 0 }, { x: 2000, y: 2000 }, { x: 0, y: 2000 }];
    sketchStore.set({ 'et-4': { rooms: [{ id: 's1', name: 'Bad', roomId: h.id, pts: sq, height: 2500 }, { id: 's2', name: 'Flur', pts: sq.map((p) => ({ x: p.x + 3000, y: p.y })), height: 2500 }] } });
    const { container } = page();
    fireEvent.click(container.querySelector('[data-sketch-row="Flur"] button')!);
    const o = container.querySelector(`option[value="${h.id}"]`) as HTMLOptionElement;
    expect(o.disabled).toBe(true);
    expect(o.textContent).toContain('schon im Grundriss');
    fireEvent.click(container.querySelector('[data-sketch-row="Bad"] button')!);
    expect((container.querySelector(`option[value="${h.id}"]`) as HTMLOptionElement).disabled).toBe(false);
  });
});

describe('Grundriss: L-Form', () => {
  it('Fläche = Rechteck minus Ecke; zu große Ecke wird abgelehnt; Knopf legt den Raum an', async () => {
    const { lRoom } = await import('../calc/sketch');
    expect(roomArea(lRoom(0, 0, 4000, 3000, 1500, 1200)!)).toBe(4000 * 3000 - 1500 * 1200);
    expect(lRoom(0, 0, 4000, 3000, 4000, 1000)).toBeNull();
    const { container } = page();
    fireEvent.click(container.querySelector('[data-method="rechteck"]')!);
    fireEvent.click(container.querySelector('[data-sketch-lform-add]')!);
    const r = sketchStore.get()['et-4'].rooms[0];
    expect(r.pts).toHaveLength(6);
    expect(roomArea(r.pts)).toBe(4000 * 3000 - 1500 * 1200);
  });
});
