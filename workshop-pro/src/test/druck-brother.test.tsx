import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { cropCenter, labelFromStatus, parseQlStatus, QL_LABELS, QL_MODELS, qlFit, qlJob, qlLabel, qlModel, qlPlan, rotate90, sameMedia, toBase64, type Bits } from '../print/brotherQl';
import { emptyProfile, printerStore, profileError } from '../print/printers';
import { execute, jobStore, setBitRaster, type PrintApi, type PrintJob } from '../print/queue';

const M = qlModel('QL-820NWB')!, L62 = qlLabel('62')!, L6229 = qlLabel('62x29')!;
const status = (o: { w: number; type: number; len: number; e1?: number; e2?: number; st?: number; phase?: number }) => { const d = new Uint8Array(32); d.set([0x80, 0x20, 0x42, 0x34]); d[8] = o.e1 ?? 0; d[9] = o.e2 ?? 0; d[10] = o.w; d[11] = o.type; d[17] = o.len; d[18] = o.st ?? 0; d[19] = o.phase ?? 0; return d; };
const latin = (b: Uint8Array) => String.fromCharCode(...b);
const find = (hay: Uint8Array, needle: number[], from = 0) => { for (let i = from; i <= hay.length - needle.length; i++) if (needle.every((v, k) => hay[i + k] === v)) return i; return -1; };
const P = (x = {}) => emptyProfile({ name: 'QL', adapter: 'brother-tcp', host: '192.168.178.50', model: 'QL-820NWB', qlLabel: '62x29', dpi: 300, ...x });
const job = (docs = [{ w: 62, h: 29, elements: [] }], copies = 1): PrintJob => ({ id: 'j', title: 't', profileId: 'x', printerName: 'x', docs, copies, status: 'laeuft', message: '', notes: [], created: '', finished: '' });
beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); jobStore.set(() => []); setBitRaster(async (_d, w, h) => new Uint8Array(w * h)); });
afterEach(() => { cleanup(); setBitRaster(null); (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = undefined; });

describe('Brother QL – Rasterdaten', () => {
  it('Tabellen sind in sich stimmig: Druckbereich passt in die Rolle und auf den Druckkopf', () => {
    for (const l of QL_LABELS) {
      expect(l.pw, l.id).toBeLessThanOrEqual(l.tw);
      expect(Math.abs(l.tw - (l.w * 300) / 25.4), l.id).toBeLessThan(12); // Punkte gesamt ≈ Breite in mm bei 300 dpi
      for (const m of QL_MODELS) if (!l.wide || m.bytesPerRow === 162) expect(l.pw + l.right + m.extraRight, `${l.id}/${m.id}`).toBeLessThanOrEqual(m.bytesPerRow * 8);
    }
  });

  it('Drehen und Ausschneiden', () => {
    const b: Bits = { w: 3, h: 2, px: Uint8Array.from([1, 0, 0, 0, 0, 1]) };
    const r = rotate90(b);
    expect([r.w, r.h, ...r.px]).toEqual([2, 3, 0, 1, 0, 0, 1, 0]);
    expect([...cropCenter({ w: 4, h: 4, px: Uint8Array.from([0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0]) }, 2, 2).px]).toEqual([1, 1, 1, 1]);
  });

  it('Plan: 62 × 29 passt direkt, 90 × 29 wird auf die 29er Rolle gedreht, Unpassendes wird abgelehnt', () => {
    expect(qlPlan({ w: 62, h: 29 }, L6229, M)).toMatchObject({ drawW: 732, drawH: 341, rotate: false, cropW: 696, cropH: 271 });
    expect(qlPlan({ w: 90, h: 29 }, qlLabel('29x90')!, M)).toMatchObject({ drawW: 1061, drawH: 342, rotate: true, cropW: 306, cropH: 991 });
    const endless = qlPlan({ w: 62, h: 40 }, L62, M);
    expect(endless).toMatchObject({ drawW: 732, drawH: 472, cropW: 696, cropH: 402 }); // 40 mm = 472 Punkte, je 35 Punkte Vorschub oben/unten
    expect(qlPlan({ w: 50, h: 25 }, L6229, M)).toHaveProperty('error');
    expect(qlPlan({ w: 62, h: 50 }, L6229, M)).toHaveProperty('error');
    expect(qlPlan({ w: 62, h: 10 }, L62, M)).toHaveProperty('error'); // kürzer als 150 Punkte
  });

  it('Datenstrom QL-820NWB, 62 × 29 gestanzt: Kopf, Druckinformation, Schnitt, Rand, Zeilen, Abschluss', () => {
    const px = new Uint8Array(696 * 271); px[0] = 1; px[695] = 1; // erste Zeile: Punkt ganz links und ganz rechts
    const d = qlJob([{ w: 696, h: 271, px }], L6229, M);
    expect([...d.subarray(0, 4)]).toEqual([0x1b, 0x69, 0x61, 0x01]);
    expect(d.subarray(4, 404).every((v) => v === 0)).toBe(true); // 400 Nullbytes bei der 800er Reihe
    expect([...d.subarray(404, 410)]).toEqual([0x1b, 0x40, 0x1b, 0x69, 0x61, 0x01]);
    // ESC i z: Flags CE, gestanzt (0B), 62 mm, 29 mm, 271 Zeilen, erste Seite
    expect([...d.subarray(410, 423)]).toEqual([0x1b, 0x69, 0x7a, 0xce, 0x0b, 62, 29, 271 & 0xff, 271 >> 8, 0, 0, 0, 0]);
    expect([...d.subarray(423, 438)]).toEqual([0x1b, 0x69, 0x4d, 0x40, 0x1b, 0x69, 0x41, 0x01, 0x1b, 0x69, 0x4b, 0x08, 0x1b, 0x69, 0x64]);
    expect([...d.subarray(438, 440)]).toEqual([0, 0]); // gestanzt: kein Vorschub-Rand
    // Zeilen: 67 00 5A + 90 Bytes
    expect(d.length).toBe(440 + 271 * 93 + 1);
    expect([...d.subarray(440, 443)]).toEqual([0x67, 0x00, 90]);
    const row = d.subarray(443, 533);
    // gespiegelt, 12 Punkte Abstand: Bild-x 0 → Pin 707, Bild-x 695 → Pin 12
    expect(row[707 >> 3]).toBe(0x80 >> (707 & 7)); expect(row[12 >> 3]).toBe(0x80 >> (12 & 7));
    expect(row.reduce((n, v) => n + (v ? 1 : 0), 0)).toBe(2);
    expect(d[d.length - 1]).toBe(0x1a);
  });

  it('Endlosrolle: Art 0A, Länge 0, Rand 35 Punkte; ältere Modelle ohne Moduswechsel mit 200 Nullbytes; Kopien als weitere Seiten', () => {
    const page: Bits = { w: 696, h: 402, px: new Uint8Array(696 * 402) };
    const d = qlJob([page], L62, qlModel('QL-570')!, { copies: 2 });
    expect(d.subarray(0, 200).every((v) => v === 0)).toBe(true);
    expect([...d.subarray(200, 202)]).toEqual([0x1b, 0x40]);
    expect([...d.subarray(202, 215)]).toEqual([0x1b, 0x69, 0x7a, 0xce, 0x0a, 62, 0, 402 & 0xff, 402 >> 8, 0, 0, 0, 0]);
    expect(find(d, [0x1b, 0x69, 0x64, 35, 0])).toBeGreaterThan(0);
    const second = find(d, [0x1b, 0x69, 0x7a], 215);
    expect(d[second + 11]).toBe(1); // zweite Seite ist als Folgeseite markiert
    expect([...d].filter((v, i) => v === 0x1a && (i === d.length - 1 || d[i + 1] === 0x1b)).length).toBeGreaterThanOrEqual(2);
  });

  it('breite Modelle: 162 Bytes je Zeile, zusätzlicher Randabstand; Schwarz/Rot-Rolle sendet zwei Ebenen', () => {
    const wide = qlJob([{ w: 1164, h: 526, px: new Uint8Array(1164 * 526) }], qlLabel('102x51')!, qlModel('QL-1100')!);
    expect(find(wide, [0x67, 0x00, 162])).toBeGreaterThan(0);
    const red = qlJob([{ w: 696, h: 402, px: new Uint8Array(696 * 402) }], L62, M, { redTape: true });
    expect(find(red, [0x1b, 0x69, 0x4b, 0x09])).toBeGreaterThan(0);
    const a = find(red, [0x77, 0x01, 90]);
    expect(a).toBeGreaterThan(0); expect([...red.subarray(a + 93, a + 96)]).toEqual([0x77, 0x02, 90]);
    expect(() => qlJob([{ w: 100, h: 10, px: new Uint8Array(1000) }], L62, M)).toThrow();
  });

  it('Status lesen: Rolle, Fehler, Druckabschluss; passende Rolle finden', () => {
    const [s] = parseQlStatus(Uint8Array.from([0, 0, ...status({ w: 62, type: 0x0b, len: 29 })]));
    expect(s).toMatchObject({ mediaW: 62, mediaLen: 29, media: 'gestanzt', errors: [], type: 0 });
    expect(labelFromStatus(s, M)?.id).toBe('62x29'); expect(sameMedia(s, L6229)).toBe(true); expect(sameMedia(s, L62)).toBe(false);
    expect(labelFromStatus(parseQlStatus(status({ w: 29, type: 0x0a, len: 0 }))[0], M)?.id).toBe('29');
    expect(parseQlStatus(status({ w: 62, type: 0x0a, len: 0, e1: 0x01, e2: 0x10, st: 2 }))[0].errors).toEqual(['Keine Rolle eingelegt', 'Deckel offen']);
    expect(parseQlStatus(Uint8Array.from([...status({ w: 62, type: 0x0a, len: 0, st: 6, phase: 1 }), ...status({ w: 62, type: 0x0a, len: 0, st: 1 })])).map((x) => x.type)).toEqual([6, 1]);
    expect(parseQlStatus(Uint8Array.from([1, 2, 3]))).toEqual([]);
  });
});

describe('Brother QL – Auftrag', () => {
  const ok = latin(status({ w: 62, type: 0x0b, len: 29 }));
  it('Netzwerk: Rolle wird vorab geprüft, dann genau einmal gesendet; Abschlussmeldung = bestätigt', async () => {
    const ask = vi.fn(async () => ({ state: 'gesendet', reply: ok }));
    const rawTcp = vi.fn(async () => ({ state: 'gesendet', reply: latin(status({ w: 62, type: 0x0b, len: 29, st: 1 })) }));
    const r = await execute(job(), P(), { ask, rawTcp } as unknown as PrintApi);
    expect(r.status).toBe('bestaetigt');
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ what: 'brother-status', host: '192.168.178.50' }));
    expect(rawTcp).toHaveBeenCalledTimes(1);
    const a = (rawTcp.mock.calls[0] as unknown as [{ data: string; b64: boolean; listenMs: number }])[0];
    expect(a.b64).toBe(true); expect(a.listenMs).toBeGreaterThan(0);
    expect(a.data).toBe(toBase64(qlJob([qlFit({ w: 732, h: 341, px: new Uint8Array(732 * 341) }, { rotate: false, cropW: 696, cropH: 271 })], L6229, M)));
  });
  it('falsche Rolle, keine Rolle oder Störung: es wird nichts gesendet', async () => {
    const rawTcp = vi.fn();
    for (const [reply, text] of [[latin(status({ w: 29, type: 0x0a, len: 0 })), 'andere Rolle'], [latin(status({ w: 0, type: 0, len: 0 })), 'keine Rolle'], [latin(status({ w: 62, type: 0x0b, len: 29, e2: 0x10 })), 'Deckel offen']] as const) {
      const r = await execute(job(), P(), { ask: async () => ({ state: 'gesendet', reply }), rawTcp } as unknown as PrintApi);
      expect(r.status, text).toBe('fehler'); expect(r.message).toContain(text); expect(r.message).toContain('nichts gesendet');
    }
    const off = await execute(job(), P(), { ask: async () => ({ state: 'nicht-verbunden', error: 'Der Drucker antwortet nicht.' }), rawTcp } as unknown as PrintApi);
    expect(off.status).toBe('fehler');
    const wrong = await execute(job([{ w: 100, h: 50, elements: [] }]), P(), { ask: async () => ({ state: 'gesendet', reply: ok }), rawTcp } as unknown as PrintApi);
    expect(wrong.status).toBe('fehler'); expect(wrong.message).toContain('passt nicht');
    expect(rawTcp).not.toHaveBeenCalled();
  });
  it('Fehlermeldung nach dem Senden = gestört; ohne Rückmeldung = übergeben; USB-Weg sendet Rohdaten an Windows', async () => {
    const ask = async () => ({ state: 'gesendet', reply: ok });
    const bad = await execute(job(), P(), { ask, rawTcp: async () => ({ state: 'gesendet', reply: latin(status({ w: 62, type: 0x0b, len: 29, st: 2, e1: 0x04 })) }) } as unknown as PrintApi);
    expect(bad.status).toBe('gestoert'); expect(bad.message).toContain('Schneidemesser');
    const quiet = await execute(job(), P(), { ask, rawTcp: async () => ({ state: 'gesendet', reply: '' }) } as unknown as PrintApi);
    expect(quiet.status).toBe('uebergeben');
    const rawWin = vi.fn(async () => ({ state: 'uebergeben' }));
    const usb = await execute(job(), P({ adapter: 'brother-win', deviceName: 'Brother QL-800', host: '' }), { rawWin } as unknown as PrintApi);
    expect(usb.status).toBe('uebergeben'); expect(rawWin).toHaveBeenCalledWith(expect.objectContaining({ deviceName: 'Brother QL-800', b64: true }));
  });
  it('Profil braucht Modell und Rolle', () => {
    expect(profileError(P({ model: '' }))).toContain('Brother-Modell');
    expect(profileError(P())).toBeNull();
  });
  it('Oberfläche: Rolle vom Drucker lesen trägt Rolle und Maße ein', async () => {
    (window as unknown as { workshopDesktop?: unknown }).workshopDesktop = { print: { ask: async () => ({ state: 'gesendet', reply: latin(status({ w: 29, type: 0x0b, len: 90 })) }) }, listPrinters: async () => [] };
    const { container } = render(<MemoryRouter initialEntries={['/drucken?reiter=drucker']}><PrintPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-new-printer]')!);
    fireEvent.change(screen.getByLabelText('Name des Druckers'), { target: { value: 'QL Büro' } });
    fireEvent.change(screen.getByLabelText('Ansteuerung'), { target: { value: 'brother-tcp' } });
    fireEvent.change(screen.getByLabelText('Netzwerkadresse'), { target: { value: '192.168.178.50' } });
    fireEvent.change(screen.getByLabelText('Brother-Modell'), { target: { value: 'QL-820NWB' } });
    fireEvent.click(container.querySelector('[data-read-roll]')!);
    await waitFor(() => expect(container.querySelector('[data-roll-msg]')?.textContent).toContain('Erkannt: 29 × 90 mm'));
    fireEvent.click(container.querySelector('[data-save-printer]')!);
    expect(printerStore.get().profiles[0]).toMatchObject({ adapter: 'brother-tcp', model: 'QL-820NWB', qlLabel: '29x90', dpi: 300, media: expect.objectContaining({ w: 29, h: 90, continuous: false }) });
  });
});
