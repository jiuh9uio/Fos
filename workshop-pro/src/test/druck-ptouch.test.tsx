import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { emptyProfile, printerStore, profileError } from '../print/printers';
import { parsePtStatus, ptJob, ptLines, ptPlan, ptRotate, ptStatusRequest, ptTape, safeMm, tapesFor } from '../print/ptouch';
import { execute, jobStore, setBitRaster, setSerialExchange, type PrintApi, type PrintJob } from '../print/queue';
import { BUILTIN } from '../print/templates';
import { outside } from '../print/model';

const T12 = ptTape(12)!, T24 = ptTape(24)!;
const status = (w: number, e1 = 0, e2 = 0, media = 1) => { const d = new Uint8Array(32); d.set([0x80, 0x20, 0x42, 0x30]); d[8] = e1; d[9] = e2; d[10] = w; d[11] = media; return d; };
const P = (x = {}) => emptyProfile({ name: 'P-touch', adapter: 'ptouch-win', deviceName: 'Brother PT-E560BT', model: 'PT-E560BT', ptTape: 12, dpi: 180, ...x });
const job = (docs = [{ w: 60, h: 12, elements: [] }], copies = 1): PrintJob => ({ id: 'j', title: 't', profileId: 'x', printerName: 'x', docs, copies, status: 'laeuft', message: '', notes: [], created: '', finished: '' });
beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); setBitRaster(async (_d, w, h) => new Uint8Array(w * h)); });
afterEach(() => { cleanup(); setBitRaster(null); setSerialExchange(null); (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = undefined; });

describe('Brother P-touch PT-E560BT – Rasterdaten', () => {
  it('Bänder: druckbare Breite und gemeldete Breite (3,5 mm meldet 4)', () => {
    expect([ptTape(3.5)!.px, ptTape(3.5)!.statusWidth, T12.px, T24.px]).toEqual([24, 4, 76, 128]);
  });
  it('Plan: Vorlage 60 × 12 passt aufs 12-mm-Band; 12 × 60 wird gedreht; Falsches wird abgelehnt', () => {
    expect(ptPlan({ w: 60, h: 12 }, T12)).toEqual({ drawW: 425, drawH: 85, rotate: false, lengthMm: 60 });
    expect(ptPlan({ w: 12, h: 60 }, T12)).toMatchObject({ rotate: true, lengthMm: 60 });
    expect(ptPlan({ w: 62, h: 29 }, T12)).toHaveProperty('error');
    expect(ptPlan({ w: 3, h: 12 }, T12)).toHaveProperty('error');
  });
  it('Zeilen: 24-mm-Band füllt alle 128 Punkte, oberste Bildzeile = erstes Bit; 12-mm-Band mittig', () => {
    const img = { w: 2, h: 170, px: new Uint8Array(2 * 170) };
    img.px[21 * 2 + 0] = 1; // y0 = (170-128)/2 = 21 → erster Punkt
    img.px[(21 + 127) * 2 + 1] = 1; // letzter Punkt
    const l = ptLines(img, T24);
    expect(l).toHaveLength(2); expect(l[0].length).toBe(16);
    expect(l[0][0]).toBe(0x80); expect([...l[0]].slice(1).every((b) => b === 0)).toBe(true);
    expect(l[1][15]).toBe(0x01);
    const im12 = { w: 1, h: 85, px: new Uint8Array(85) };
    im12.px[4] = 1; // y0 = floor((85-76)/2) = 4 → Punkt 64 - 38 = 26
    expect(ptLines(im12, T12)[0][26 >> 3]).toBe(0x80 >> (26 & 7));
    const r = ptRotate({ w: 3, h: 2, px: Uint8Array.from([1, 0, 0, 0, 0, 0]) });
    expect([r.w, r.h, r.px[1]]).toEqual([2, 3, 1]);
  });
  it('Datenstrom: Kopf, Rastermodus, Druckinformation, BT-Sonderbefehl, Zeilen, Ausgabe', () => {
    const line = new Uint8Array(16); line[0] = 0xff;
    const d = ptJob([[line, line, line]], T12);
    expect(d.subarray(0, 100).every((b) => b === 0)).toBe(true);
    expect([...d.subarray(100, 102)]).toEqual([0x1b, 0x40]);
    expect([...d.subarray(102, 106)]).toEqual([0x1b, 0x69, 0x61, 0x01]);
    expect([...d.subarray(106, 119)]).toEqual([0x1b, 0x69, 0x7a, 0x00, 0x00, 12, 0x00, 3, 0, 0, 0, 0x02, 0x00]);
    expect([...d.subarray(119, 126)]).toEqual([0x1b, 0x69, 0x64, 0x01, 0x00, 0x4d, 0x00]);
    expect([...d.subarray(126, 129)]).toEqual([0x47, 16, 0]);
    expect(d[129]).toBe(0xff);
    expect(d.length).toBe(126 + 3 * 19 + 1); expect(d[d.length - 1]).toBe(0x1a);
    const two = ptJob([[line], [line]], ptTape(3.5)!);
    expect(two[106 + 5]).toBe(4); // 3,5 mm wird als 4 übermittelt
    expect([...two].filter((b, i) => b === 0x1a && i > 100).length).toBe(2);
    expect([...ptStatusRequest().slice(-5)]).toEqual([0x1b, 0x40, 0x1b, 0x69, 0x53]);
  });
  it('Status lesen: Bandbreite und Störungen', () => {
    expect(parsePtStatus(Uint8Array.from([7, ...status(12)]))).toMatchObject({ width: 12, tape: T12, errors: [] });
    expect(parsePtStatus(status(24, 0x01, 0x01))!.errors).toEqual(['Kein Band eingelegt', 'Deckel offen']);
    expect(parsePtStatus(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
  it('Vorlagen für das P-touch-Band liegen im bedruckbaren Streifen', () => {
    for (const id of ['std-pt24', 'std-pt12', 'std-pt9-stromkreis']) {
      const t = BUILTIN.find((x) => x.id === id)!;
      expect(outside(t.doc), id).toEqual([]);
      const tape = ptTape(t.doc.h)!, m = (t.doc.h - (tape.px * 25.4) / 180) / 2;
      for (const e of t.doc.elements) if (e.type === 'text') { expect(e.y, id).toBeGreaterThanOrEqual(m - 0.05); expect(e.y + e.size * 0.3528 * 1.2, id).toBeLessThanOrEqual(t.doc.h - m + 0.05); }
    }
  });
});

describe('Brother P-touch – Auftrag', () => {
  it('USB über Windows: Rohdaten genau einmal, Kopien als weitere Etiketten', async () => {
    const rawWin = vi.fn(async () => ({ state: 'uebergeben' }));
    const r = await execute(job(undefined, 2), P(), { rawWin } as unknown as PrintApi);
    expect(r.status).toBe('uebergeben'); expect(rawWin).toHaveBeenCalledTimes(1);
    const a = (rawWin.mock.calls[0] as unknown as [{ data: string; b64: boolean; deviceName: string }])[0];
    expect(a).toMatchObject({ b64: true, deviceName: 'Brother PT-E560BT' });
    const bytes = Uint8Array.from(atob(a.data), (c) => c.charCodeAt(0));
    expect([...bytes].filter((b) => b === 0x1a).length).toBeGreaterThanOrEqual(2);
    expect(bytes.length).toBe(102 + 2 * (4 + 13 + 7 + 425 * 19 + 1));
  });
  it('Bluetooth: erst Band prüfen, dann senden; falsches Band, Störung oder kein Band → nichts gesendet', async () => {
    const sent: Uint8Array[] = [];
    const ex = (st: Uint8Array) => vi.fn(async (_p: string, _b: number, data: Uint8Array, readLen?: number) => { if (readLen) return { state: 'gesendet', bytes: st }; sent.push(data); return { state: 'gesendet' }; });
    setSerialExchange(ex(status(12)));
    const ok = await execute(job(), P({ adapter: 'ptouch-serial', serial: 'COM7', deviceName: '' }), {} as PrintApi);
    expect(ok.status).toBe('uebergeben'); expect(sent).toHaveLength(1);
    for (const [st, text] of [[status(24), '24 mm'], [status(12, 0, 0x01), 'Deckel offen'], [status(0), 'kein Band']] as const) {
      sent.length = 0; setSerialExchange(ex(st));
      const r = await execute(job(), P({ adapter: 'ptouch-serial', serial: 'COM7', deviceName: '' }), {} as PrintApi);
      expect(r.status, text).toBe('fehler'); expect(r.message).toContain(text); expect(sent).toHaveLength(0);
    }
    const wrong = await execute(job([{ w: 62, h: 29, elements: [] }]), P(), { rawWin: vi.fn() } as unknown as PrintApi);
    expect(wrong.status).toBe('fehler'); expect(wrong.message).toContain('passt nicht');
  });
  it('Profil braucht die Bandbreite', () => {
    expect(profileError(P({ ptTape: 13 }))).toContain('Bandbreite');
    expect(profileError(P())).toBeNull();
  });
  it('Oberfläche: Windows-Drucker „PT-E560BT“ bietet „Direkt (P-touch)“; Band wählen und speichern', async () => {
    (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { print: {}, listPrinters: async () => [{ name: 'Brother PT-E560BT', displayName: 'Brother PT-E560BT', driver: 'Brother PT-E560BT', vendor: 'Brother', adapter: 'windows' }] };
    const v = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    await waitFor(() => expect(v.container.querySelector('[data-win-ptouch]')).toBeTruthy());
    fireEvent.click(v.container.querySelector('[data-win-ptouch]')!);
    fireEvent.change(v.getByLabelText('Eingelegtes Band'), { target: { value: '24' } });
    fireEvent.click(v.container.querySelector('[data-save-printer]')!);
    expect(printerStore.get().profiles[0]).toMatchObject({ adapter: 'ptouch-win', model: 'PT-E560BT', ptTape: 24, dpi: 180, media: expect.objectContaining({ h: 24, continuous: true }) });
  });
});

describe('Brother P-touch – Schrumpfschlauch HSe 2:1', () => {
  const H58 = ptTape(5.8)!, H236 = ptTape(23.6)!;
  it('Druckbereich laut Brother-Referenz (PT-E550W-Reihe), gemeldete Breite, Höchstlänge', () => {
    expect([5.8, 8.8, 11.7, 17.7, 23.6].map((mm) => [ptTape(mm)!.kind, ptTape(mm)!.px, ptTape(mm)!.statusWidth])).toEqual([['hse', 28, 6], ['hse', 48, 9], ['hse', 66, 12], ['hse', 106, 18], ['hse', 128, 24]]);
    expect([3.5, 6, 9, 12, 18, 24].map((mm) => ptTape(mm)!.areaPx)).toEqual([24, 32, 50, 70, 112, 128]);
    expect(safeMm(T12)).toBeCloseTo(9.88, 2);
    expect([H58.maxLen, ptTape(8.8)!.maxLen, ptTape(11.7)!.maxLen]).toEqual([500, 500, 1000]);
  });
  it('Plan: Schlauch-Vorlage nur auf Schlauch, Band-Vorlage nur auf Band; 5,8 mm höchstens 500 mm', () => {
    expect(ptPlan({ w: 40, h: 5.8, tube: true }, H58)).toMatchObject({ rotate: false, lengthMm: 40 });
    expect(ptPlan({ w: 40, h: 24 }, H236)).toHaveProperty('error');
    expect(ptPlan({ w: 40, h: 23.6, tube: true }, T24)).toHaveProperty('error');
    expect((ptPlan({ w: 501, h: 5.8, tube: true }, H58) as { error: string }).error).toContain('500 mm');
  });
  it('Status: Medienart 11h = Schlauch 2:1, 17h (3:1) wird nicht zugeordnet', () => {
    expect(parsePtStatus(status(6, 0, 0, 0x11))!.tape).toBe(H58);
    expect(parsePtStatus(status(6))!.tape).toBe(ptTape(6));
    expect(parsePtStatus(status(9, 0, 0, 0x17))!.tape).toBeUndefined();
  });
  it('Geräte: PT-E560BT Band bis 24 mm und Schlauch; PT-E310BT Band bis 18 mm, kein Schlauch', () => {
    expect(tapesFor('PT-E560BT')).toHaveLength(11);
    expect(tapesFor('PT-E310BT').map((t) => t.mm)).toEqual([3.5, 6, 9, 12, 18]);
    expect(profileError(P({ model: 'PT-E310BT', ptTape: 24 }))).toContain('nicht freigegeben');
    expect(profileError(P({ model: 'PT-E560BT', ptTape: 5.8 }))).toBeNull();
  });
  it('Bluetooth: Schlauch im Profil, Band im Gerät (gleiche Breite) → nichts gesendet; passender Schlauch → gesendet', async () => {
    const sent: Uint8Array[] = [];
    const ex = (st: Uint8Array) => vi.fn(async (_p: string, _b: number, data: Uint8Array, readLen?: number) => { if (readLen) return { state: 'gesendet', bytes: st }; sent.push(data); return { state: 'gesendet' }; });
    const prof = P({ adapter: 'ptouch-serial', serial: 'COM7', deviceName: '', ptTape: 5.8 });
    const tubeJob = job([{ w: 40, h: 5.8, tube: true, elements: [] } as never]);
    setSerialExchange(ex(status(6)));
    const bad = await execute(tubeJob, prof, {} as PrintApi);
    expect(bad.status).toBe('fehler'); expect(bad.message).toContain('Band 6 mm'); expect(sent).toHaveLength(0);
    setSerialExchange(ex(status(6, 0, 0, 0x11)));
    const ok = await execute(tubeJob, prof, {} as PrintApi);
    expect(ok.status).toBe('uebergeben'); expect(sent).toHaveLength(1);
    expect(sent[0][106 + 5]).toBe(6); // gemeldete Breite 6 für 5,8-mm-Schlauch
  });
});
