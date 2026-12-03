import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { records } from '../print/sources';
import { addAsset, assetStore } from '../store/assets';
import { identOf, parseIdent, resolveScan } from '../store/ident';
import { createProject, projectStore } from '../store/projects';
import { addRoom, roomStore } from '../store/rooms';
import { addArticle, book, stockStore, updateArticle } from '../store/stock';
import { ScanDialog, useScannerWedge } from '../ui/ScanDialog';

beforeEach(() => { localStorage.clear(); stockStore.set(() => ({ articles: [], movements: [], counter: 0 })); assetStore.set((d) => ({ ...d, assets: [] })); roomStore.set(() => []); projectStore.set(() => []); });
afterEach(() => cleanup());

describe('Kennungen', () => {
  it('stabile Kennung, Lagerplatz mit Sonderzeichen, alte Etiketten werden erkannt', () => {
    expect(identOf('art', 'art_x1')).toBe('FOS:art:art_x1');
    expect(parseIdent(' FOS:platz:Regal%20B%20%C2%B7%20Fach%203\r\n')).toEqual({ kind: 'platz', value: 'Regal B · Fach 3', legacy: false });
    expect(parseIdent('inv:W-0001')).toEqual({ kind: 'inv', value: 'W-0001', legacy: true });
    expect(parseIdent('FOS:xyz:1')).toBeNull();
    expect(parseIdent('Hallo')).toBeNull();
  });
  it('Etiketten-Daten tragen die stabile Kennung, auch nach dem Umbenennen gleich', () => {
    const a = addArticle('Holzschrauben 4×40');
    const k1 = records('lager').find((r) => r.id === a.id)!.data.kennung;
    updateArticle(a.id, { name: 'Spax 4×40', number: 'X-9' });
    expect(records('lager').find((r) => r.id === a.id)!.data.kennung).toBe(k1);
    expect(k1).toBe(`FOS:art:${a.id}`);
    const p = createProject('Bad EG');
    expect(records('projekt')[0].data.kennung).toBe(`FOS:proj:${p.id}`);
  });
  it('Scan findet Artikel, Gerät, Raum, Projekt, Lagerplatz – auch alte Codes und reine Artikelnummern', () => {
    const a = addArticle('Dübel 8'); updateArticle(a.id, { location: 'Regal A' });
    const g = addAsset('werkzeug', 'Akkuschrauber');
    const r = addRoom('Werkstatt');
    const p = createProject('Garage');
    expect(resolveScan(identOf('art', a.id))).toMatchObject({ kind: 'art', title: 'Dübel 8', path: `/inventar?reiter=lager&artikel=${a.id}`, qty: 0 });
    expect(resolveScan(`art:${a.number}`)).toMatchObject({ kind: 'art', id: a.id });
    expect(resolveScan(a.number)).toMatchObject({ kind: 'art', id: a.id });
    expect(resolveScan(identOf('inv', g.id))).toMatchObject({ kind: 'inv', path: `/inventar?id=${g.id}` });
    expect(resolveScan(`inv:${g.code}`)).toMatchObject({ kind: 'inv', id: g.id });
    expect(resolveScan(identOf('raum', r.id))).toMatchObject({ kind: 'raum', path: `/raeume?id=${r.id}` });
    expect(resolveScan('raum:Werkstatt')).toMatchObject({ kind: 'raum', id: r.id });
    expect(resolveScan(identOf('proj', p.id))).toMatchObject({ kind: 'proj', path: `/projekte?id=${p.id}` });
    expect(resolveScan(identOf('platz', 'Regal A'))).toMatchObject({ kind: 'platz', sub: '1 Artikel' });
    expect(resolveScan(identOf('art', 'gibtsnicht'))).toHaveProperty('error');
    expect(resolveScan('4006381333931')).toHaveProperty('error');
  });
});

const Where = () => <span data-where>{useLocation().pathname + useLocation().search}</span>;
describe('Scan-Fenster', () => {
  it('Artikel: Bestand, Entnahme und Wareneingang buchen, Fehlbuchung verständlich, Öffnen springt zum Artikel', () => {
    const a = addArticle('Kabelbinder'); book(a.id, 10, 'Start');
    let closed = false;
    const v = render(<MemoryRouter><Routes><Route path="*" element={<><ScanDialog initial={identOf('art', a.id)} onClose={() => { closed = true; }} /><Where /></>} /></Routes></MemoryRouter>);
    expect(v.container.querySelector('[data-scan-qty]')!.textContent).toContain('10');
    fireEvent.change(v.getByLabelText('Menge'), { target: { value: '3' } });
    fireEvent.click(v.container.querySelector('[data-scan-take]')!);
    expect(stockStore.get().articles[0].qty).toBe(7);
    expect(v.container.querySelector('[data-scan-qty]')!.textContent).toContain('7');
    expect(stockStore.get().movements[0].reason).toBe('Entnahme (Scan)');
    fireEvent.click(v.container.querySelector('[data-scan-add]')!);
    expect(stockStore.get().articles[0].qty).toBe(10);
    fireEvent.change(v.getByLabelText('Menge'), { target: { value: '50' } });
    fireEvent.click(v.container.querySelector('[data-scan-take]')!);
    expect(v.container.textContent).toContain('Bestand reicht nicht');
    fireEvent.click(v.container.querySelector('[data-scan-open]')!);
    expect(closed).toBe(true);
    expect(v.container.querySelector('[data-where]')!.textContent).toBe(`/inventar?reiter=lager&artikel=${a.id}`);
  });
  it('Eintippen und Enter; unbekannter Code → Meldung', () => {
    const v = render(<MemoryRouter><ScanDialog onClose={() => {}} /></MemoryRouter>);
    fireEvent.change(v.getByLabelText('Code'), { target: { value: 'FOS:art:nix' } });
    fireEvent.submit(v.getByLabelText('Code').closest('form')!);
    expect(v.container.querySelector('[data-scan-error]')).toBeTruthy();
  });
});

describe('Handscanner (Tastatur)', () => {
  const Wedge = ({ on }: { on: (c: string) => void }) => { useScannerWedge(on); return <input aria-label="Feld" />; };
  const type = (s: string, gap: number, t0 = 1000) => { let t = t0; for (const ch of [...s, 'Enter']) { t += gap; const now = t; Object.defineProperty(performance, 'now', { value: () => now, configurable: true }); act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ch === 'Enter' ? 'Enter' : ch })); }); } };
  it('schnelle Eingabe mit FacilityOS-Code wird erkannt, langsames Tippen und fremde Texte nicht', () => {
    const got: string[] = [];
    render(<Wedge on={(c) => got.push(c)} />);
    type('FOS:art:art_1', 10);
    type('FOS:art:art_2', 200, 5000);
    type('4006381333931', 10, 9000);
    expect(got).toEqual(['FOS:art:art_1']);
  });
});
