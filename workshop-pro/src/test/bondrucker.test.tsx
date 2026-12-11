import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BON_BAND, BON_WIDTHS, bonCenter, bonJob, bonMedia, bonRaster, bonWidth } from '../print/escpos';
import { fitFor } from '../print/compat';
import { emptyProfile, printerStore, profileError } from '../print/printers';
import { bonData, execute, setBitRaster, type PrintApi, type PrintJob } from '../print/queue';
import { slipDoc, SLIPS, wrapText } from '../print/slips';
import { textWidthMm } from '../print/model';
import SlipPage from '../modules/SlipPage';

const bon = (x = {}) => emptyProfile({ id: 'bon1', name: 'Bondrucker', adapter: 'escpos-win', deviceName: 'EPSON TM-T20III Receipt', ...bonMedia(BON_WIDTHS[0]), ...x });
beforeEach(() => { localStorage.clear(); printerStore.set({ profiles: [], defaults: {} }); setBitRaster(async (_d, w, h) => { const px = new Uint8Array(w * h); px[0] = 1; return px; }); });
afterEach(() => { cleanup(); setBitRaster(null); });

describe('ESC/POS-Druckdaten', () => {
  it('Rasterbild: Kopf 1D 76 30 00, Bytes je Zeile und Zeilenzahl, höchstwertiges Bit links', () => {
    const d = bonRaster({ w: 10, h: 2, px: Uint8Array.from([1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]) });
    expect([...d]).toEqual([0x1d, 0x76, 0x30, 0, 2, 0, 2, 0, 0x80, 0x40, 0x01, 0x00]);
  });
  it('lange Bilder werden in Blöcke geteilt', () => {
    const h = BON_BAND + 5, d = bonRaster({ w: 8, h, px: new Uint8Array(8 * h) });
    expect(d.length).toBe(2 * 8 + h);
    expect([...d.subarray(BON_BAND + 8, BON_BAND + 16)]).toEqual([0x1d, 0x76, 0x30, 0, 1, 0, 5, 0]);
  });
  it('Auftrag beginnt mit ESC @ und endet mit Teilschnitt – oder mit Leerzeilen ohne Messer', () => {
    const img = { w: 8, h: 1, px: new Uint8Array(8) };
    const a = bonJob([img], { cut: true }), b = bonJob([img], { cut: false });
    expect([...a.subarray(0, 2)]).toEqual([0x1b, 0x40]);
    expect([...a.subarray(-4)]).toEqual([0x1d, 0x56, 66, 0]);
    expect([...b.subarray(-4)]).toEqual([0x0a, 0x0a, 0x0a, 0x0a]);
  });
  it('schmale Bilder kommen mittig, zu breite werden abgelehnt', () => {
    const c = bonCenter({ w: 2, h: 1, px: Uint8Array.from([1, 1]) }, 6);
    expect('error' in c ? [] : [...c.px]).toEqual([0, 0, 1, 1, 0, 0]);
    expect('error' in bonCenter({ w: 8, h: 1, px: new Uint8Array(8) }, 6)).toBe(true);
  });
  it('Druckbreite aus dem Profil: 576 Punkte bei 80 mm und 203 dpi', async () => {
    expect(bonWidth(bon())?.dots).toBe(576);
    const r = await bonData([slipDoc('notiz', { titel: 'Test', text: 'Hallo' }, 72)], bon(), 2);
    if ('error' in r) throw new Error(r.error);
    expect(r.pages).toBe(2);
    expect([...r.data.subarray(2, 6)]).toEqual([0x1d, 0x76, 0x30, 0]);
    expect(r.data[6] + r.data[7] * 256).toBe(72); // 576 Punkte = 72 Bytes je Zeile
  });
  it('zu breiter Zettel: Absage statt Beschnitt; Profil ohne Papier ist unvollständig', async () => {
    const r = await bonData([{ w: 100, h: 20, continuous: true, elements: [] }], bon(), 1);
    expect('error' in r).toBe(true);
    expect(fitFor({ w: 100, h: 20, continuous: true, elements: [] }, bon()).fit).toBe('nein');
    expect(fitFor(slipDoc('notiz', { text: 'a' }, 72), bon()).fit).toBe('passt');
    expect(profileError(bon({ dpi: 300 }))).toMatch(/Papierbreite/);
  });
  it('senden: Rohdaten an Windows, ehrlich ohne Rückmeldung; Fehler vom Spooler wird nicht als Erfolg gemeldet', async () => {
    const sent: { deviceName: string; data: string; b64?: boolean }[] = [];
    const api = { rawWin: async (o: { deviceName: string; data: string; b64?: boolean }) => { sent.push(o); return { state: 'uebergeben' }; } } as unknown as PrintApi;
    const job = { id: 'j', title: 't', profileId: 'bon1', printerName: '', docs: [slipDoc('notiz', { text: 'a' }, 72)], copies: 1, status: 'laeuft', message: '', notes: [], created: '', finished: '' } as PrintJob;
    const ok = await execute(job, bon(), api);
    expect(ok.status).toBe('uebergeben');
    expect(ok.message).toMatch(/nicht zurück/);
    expect(sent[0].b64).toBe(true);
    expect(atob(sent[0].data).charCodeAt(0)).toBe(0x1b);
    const bad = await execute(job, bon(), { rawWin: async () => ({ state: 'fehler', error: 'Drucker nicht gefunden.' }) } as unknown as PrintApi);
    expect(bad.status).toBe('fehler');
  });
});

describe('Zettel', () => {
  it('Text wird auf die Breite umbrochen, überlange Wörter geteilt', () => {
    const lines = wrapText('Das ist ein ziemlich langer Satz für einen schmalen Zettel Donaudampfschifffahrtsgesellschaftskapitänsmütze', 40, 12);
    expect(lines.length).toBeGreaterThan(2);
    for (const l of lines) expect(textWidthMm(l, 12)).toBeLessThanOrEqual(40);
    expect(lines.join('').replace(/ /g, '')).toContain('Donaudampfschifffahrtsgesellschaftskapitänsmütze'.slice(0, 8));
  });
  it('jeder Zettel bleibt in der Breite, die Länge wächst mit dem Inhalt, leere Felder erfinden nichts', () => {
    for (const s of SLIPS) for (const w of BON_WIDTHS) {
      const d = slipDoc(s.id, Object.fromEntries(s.fields.map((f) => [f.id, f.example])), w.mm, { stamp: '09.12.2026, 10:00 Uhr' });
      expect(d.w).toBe(w.mm); expect(d.continuous).toBe(true);
      for (const e of d.elements) { expect(e.x).toBeGreaterThanOrEqual(0); expect(e.x + ('w' in e && e.w ? e.w : 0)).toBeLessThanOrEqual(w.mm + 0.01); expect(e.y).toBeLessThan(d.h); }
    }
    const short = slipDoc('einkauf', { titel: 'Einkaufen', text: 'Dübel' }, 72), long = slipDoc('einkauf', { titel: 'Einkaufen', text: 'Dübel\nSchrauben\nSilikon\nLeim' }, 72);
    expect(long.h).toBeGreaterThan(short.h);
    expect(long.elements.filter((e) => e.type === 'rect').length).toBe(4);
    expect(slipDoc('notiz', {}, 72).elements.length).toBe(0);
  });
});

describe('Bereich „Zettel drucken“', () => {
  const page = () => render(<MemoryRouter initialEntries={['/zettel']}><SlipPage /></MemoryRouter>);
  it('ohne Bondrucker: Einrichtung in drei Angaben, speichert ein Epson-Profil', () => {
    const { container } = page();
    expect(container.querySelector('[data-bon-setup]')).not.toBeNull();
    fireEvent.click(container.querySelector('[data-bon-way="escpos-tcp"]')!);
    fireEvent.click(container.querySelector('[data-bon-save]')!);
    expect(printerStore.get().profiles.length).toBe(0); // Adresse fehlt noch
    fireEvent.change(screen.getByLabelText('IP-Adresse des Druckers'), { target: { value: '192.168.178.40' } });
    fireEvent.click(container.querySelector('[data-bon-paper="58-203"]')!);
    fireEvent.click(container.querySelector('[data-bon-save]')!);
    const p = printerStore.get().profiles[0];
    expect(p.adapter).toBe('escpos-tcp'); expect(p.host).toBe('192.168.178.40'); expect(bonWidth(p)?.dots).toBe(420);
    expect(container.querySelector('[data-bon-setup]')).toBeNull();
  });
  it('mit Bondrucker: Zettel wählen, ausfüllen, Knopf wird frei; P-touch wird für Zettel nicht angeboten', () => {
    printerStore.set({ profiles: [bon(), emptyProfile({ id: 'pt', name: 'P-touch', adapter: 'ptouch-win', deviceName: 'Brother PT-E560BT', model: 'PT-E560BT', ptTape: 12, dpi: 180, media: { w: 60, h: 12, continuous: true, gap: 0, material: '', ribbon: '' } })], defaults: { etikett: 'pt' } });
    const { container } = page();
    expect(container.querySelectorAll('[data-slip]').length).toBe(7);
    const go = container.querySelector('[data-print-go]') as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    fireEvent.click(container.querySelector('[data-slip="hinweis"]')!);
    fireEvent.click(container.querySelector('[data-slip-preset]')!);
    expect((container.querySelector('[data-slip-field="titel"]') as HTMLInputElement).value).toBe('Defekt');
    expect((container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(false);
    const options = [...(screen.getByLabelText('Drucker') as HTMLSelectElement).options].map((o) => o.textContent);
    expect(options.length).toBe(1); expect(options[0]).toMatch(/Bondrucker/);
  });
});

import { REVIEW_QR, slipLinkOk as linkOk, slipDef as defOf, slipDoc as docOf } from '../print/slips';
describe('Zettel Bewertung', () => {
  const base = { haus: 'Hotel Schützenhaus', frage: 'Hat es Ihnen bei uns gefallen?', text: 'Dann freuen wir uns über Ihre Bewertung bei Google.', dank: 'Vielen Dank!' };
  it('Vorschlagstexte nennen das Haus; der Link hat kein Beispiel', () => {
    const d = defOf('bewertung');
    expect(d.fields.find((f) => f.id === 'haus')?.example).toBe('Hotel Schützenhaus');
    expect(d.fields.find((f) => f.link)?.example).toBe('');
    expect(d.noStamp).toBe(true);
  });
  it('ohne gültigen Link gibt es keinen QR-Code – es wird keiner erfunden', () => {
    for (const link of ['', 'google.de/bewertung', 'http://unsicher.de/x', 'https://mit leer.de', 'https://ohnepunkt']) {
      expect(linkOk(link), link).toBe(false);
      expect(docOf('bewertung', { ...base, link }, 72).elements.some((e) => e.type === 'qr')).toBe(false);
    }
  });
  it('mit Link: QR-Code mit genau diesem Inhalt, mittig, mit Ruhezone, alles auf dem Papier', () => {
    const link = 'https://g.page/r/Beispiel/review';
    for (const w of [72, 52.5]) {
      const doc = docOf('bewertung', { ...base, link }, w);
      const qr = doc.elements.filter((e) => e.type === 'qr');
      expect(qr).toHaveLength(1);
      const q = qr[0] as { x: number; y: number; data: string; size: number };
      expect(q.data).toBe(link);
      expect(q.size).toBe(Math.min(REVIEW_QR, w - 4 - 10));
      expect(q.x).toBeCloseTo((w - q.size) / 2, 5);
      expect(q.x).toBeGreaterThanOrEqual(5);
      for (const e of doc.elements) if (e.type === 'text') { expect(e.y + 1 < q.y - 4 || e.y >= q.y + q.size + 4.9, e.text).toBe(true); expect(e.x + (e.w ?? 0)).toBeLessThanOrEqual(w + 0.01); }
      expect(doc.elements.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text).join(' ')).toContain('Hotel Schützenhaus');
      expect(doc.h).toBeGreaterThan(q.y + q.size);
    }
  });
});

import { FOLD_GAP, FOLD_LINES, foldY } from '../print/slips';
import { boxOf as box } from '../print/model';
describe('Tüten-Zettel zum Falten', () => {
  const link = 'https://g.page/r/Beispiel/review';
  const base = { haus: 'Hotel Schützenhaus', frage: 'Hat es Ihnen bei uns gefallen?', text: 'Dann freuen wir uns über Ihre Bewertung bei Google.', dank: 'Vielen Dank!', link };
  it('Falz genau in der Mitte; oben die Bewertung kopfüber, unten Tisch und Inhalt aufrecht', () => {
    for (const w of [72, 52.5]) {
      const doc = docOf('umschlag', { ...base, tisch: '12', inhalt: '2 × Schnitzel\n1 × Salat' }, w);
      const f = foldY(doc);
      const foldLine = doc.elements.find((e) => e.type === 'line' && e.x === 0 && e.w === w);
      expect(foldLine?.y).toBeCloseTo(f, 5);
      const above = doc.elements.filter((e) => e !== foldLine && e.y < f), below = doc.elements.filter((e) => e.y > f);
      expect(above.length).toBeGreaterThan(3);
      for (const e of above) { expect(e.rot, JSON.stringify(e)).toBe(180); expect(e.y + box(e).h).toBeLessThanOrEqual(f - FOLD_GAP + 0.01); expect(e.y).toBeGreaterThanOrEqual(0); expect(e.x).toBeGreaterThanOrEqual(-0.01); expect(e.x + box(e).w).toBeLessThanOrEqual(w + 0.01); }
      for (const e of below) { expect(e.rot ?? 0).toBe(0); expect(e.y + box(e).h).toBeLessThanOrEqual(doc.h + 0.01); }
      expect(above.filter((e) => e.type === 'qr')).toHaveLength(1);
      expect(below.some((e) => e.type === 'qr')).toBe(false);
      const txt = (l: typeof doc.elements) => l.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text).join(' | ');
      expect(txt(below)).toContain('Tisch 12');
      expect(txt(below)).toContain('2 × Schnitzel');
      expect(txt(below)).toContain('hier falten');
      expect(txt(above)).toContain('Vielen Dank!');
      // Texte, die mehr als den Tackerrand von der Falz entfernt beginnen (außer dem Falz-Hinweis)
      for (const e of below) if (e.type === 'text' && !e.text.startsWith('hier falten')) expect(e.y).toBeGreaterThanOrEqual(f + FOLD_GAP);
    }
  });
  it('ohne Tisch und Inhalt: Feld und leere Linien zum Reinschreiben', () => {
    const doc = docOf('umschlag', base, 72), f = foldY(doc);
    const below = doc.elements.filter((e) => e.y > f);
    expect(below.some((e) => e.type === 'text' && e.text === 'Tisch:')).toBe(true);
    expect(below.filter((e) => e.type === 'line').length).toBeGreaterThanOrEqual(FOLD_LINES + 2);
    expect(Number.isInteger(doc.h)).toBe(true);
  });
  it('teilt sich den Link mit dem Bewertungs-Zettel', () => {
    expect(defOf('umschlag').share).toBe('bewertung');
    expect(docOf('umschlag', { ...base, link: '' }, 72).elements.some((e) => e.type === 'qr')).toBe(false);
  });
});

describe('Zettelbreite folgt dem gewählten Drucker', () => {
  it('zweiter Bondrucker mit 58-mm-Papier gewählt → Zettel wird 52,5 mm breit', async () => {
    const { slipWidthFor } = await import('../modules/print/PrintSlips');
    expect(slipWidthFor(bon())).toBe(72);
    expect(slipWidthFor(bon(bonMedia(BON_WIDTHS[1])))).toBe(52.5);
    expect(slipWidthFor(emptyProfile({ adapter: 'pdf' }))).toBeUndefined();
    expect(slipWidthFor(null)).toBeUndefined();
    printerStore.set({ profiles: [bon(), bon({ id: 'bon2', name: 'Kleiner Bon', ...bonMedia(BON_WIDTHS[1]) })], defaults: {} });
    render(<MemoryRouter initialEntries={['/zettel']}><SlipPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/^Notiz|Text/, { selector: 'textarea' }), { target: { value: 'Hallo' } });
    expect(document.querySelector('[data-slip-preview]')!.textContent).toMatch(/72 mm breit/);
    fireEvent.change(screen.getByLabelText('Drucker'), { target: { value: 'bon2' } });
    expect(document.querySelector('[data-slip-preview]')!.textContent).toMatch(/52,5 mm breit/);
  });
});

describe('Druckpunkt-Vorschau', () => {
  it('gleiche Punktgröße wie der Bon-Druckweg; ZPL bekommt keine Punktvorschau', async () => {
    const { printBits, hasDotPreview } = await import('../print/queue');
    const r = await printBits(slipDoc('notiz', { text: 'a' }, 72), bon());
    if (!r || 'error' in r) throw new Error('keine Vorschau');
    expect(r.w).toBeLessThanOrEqual(576);
    expect(r.w).toBe(Math.min(Math.round(72 * 203 / 25.4), 576));
    expect(await printBits(slipDoc('notiz', { text: 'a' }, 72), emptyProfile({ adapter: 'zpl-tcp', dpi: 203 }))).toBeNull();
    expect(hasDotPreview('zpl-tcp')).toBe(false);
    expect(hasDotPreview('windows')).toBe(false);
    expect(hasDotPreview('escpos-tcp')).toBe(true);
    expect(hasDotPreview('ptouch-serial')).toBe(true);
  });
  it('Knopf auf der Zettelseite zeigt Punktzahl', async () => {
    printerStore.set({ profiles: [bon()], defaults: {} });
    render(<MemoryRouter initialEntries={['/zettel']}><SlipPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/^Notiz|Text/, { selector: 'textarea' }), { target: { value: 'Hallo' } });
    fireEvent.click(document.querySelector('[data-dot-toggle]')!);
    expect(await screen.findByText(/Druckpunkte, nur Schwarz und Weiß/)).toBeTruthy();
  });
});
