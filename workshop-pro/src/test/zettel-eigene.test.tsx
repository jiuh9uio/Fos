import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BON_WIDTHS, bonMedia } from '../print/escpos';
import { emptyProfile, printerStore } from '../print/printers';
import { blockBox, customSlipDoc, moveBlock, newBlock, newSlipTemplate, slipTemplateProblem, slipTemplateStore, type SlipBlock } from '../print/slipCustom';
import SlipPage from '../modules/SlipPage';
import { ditherBits, thresholdBits } from '../print/slipImage';

beforeEach(() => { localStorage.clear(); slipTemplateStore.set([]); printerStore.set({ profiles: [emptyProfile({ id: 'bon1', name: 'Bondrucker', adapter: 'escpos-tcp', host: '192.168.178.40', ...bonMedia(BON_WIDTHS[0]) })], defaults: {} }); });
afterEach(cleanup);

describe('Eigene Zettel-Vorlagen', () => {
  it('Bausteine bleiben beim Verschieben auf dem Papier', () => {
    const qr: SlipBlock = { id: 'q', type: 'qr', x: 2, y: 3, data: 'a', size: 30 };
    expect(moveBlock(qr, 500, -20, 72)).toMatchObject({ x: 40, y: 1 });
    expect(moveBlock(qr, -5, 10.3, 72)).toMatchObject({ x: 2, y: 10.5 });
    expect(blockBox({ ...qr, size: 45 }, 52.5).w).toBeLessThanOrEqual(48.5);
  });
  it('neuer Baustein kommt unter den letzten, mit Abstand zum QR-Code', () => {
    const t = newSlipTemplate(1), qr = newBlock('qr', t, 72);
    const t2 = { ...t, blocks: [...t.blocks, qr] }, text = newBlock('text', t2, 72);
    expect(qr.y).toBeGreaterThan(t.blocks[0].y + blockBox(t.blocks[0], 72).h + 4);
    expect(text.y).toBeGreaterThanOrEqual(qr.y + 30 + 5);
  });
  it('Druckbild: QR-Code mit genau dem eingetragenen Inhalt; leerer QR-Code sperrt den Druck', () => {
    const t = newSlipTemplate(1), qr = newBlock('qr', t, 72);
    const empty = { ...t, blocks: [...t.blocks, qr] };
    expect(slipTemplateProblem(empty)).toMatch(/QR-Code/);
    expect(customSlipDoc(empty, 72).elements.some((e) => e.type === 'qr')).toBe(false);
    const full = { ...t, blocks: [...t.blocks, { ...qr, data: ' tel:+4912345 ' } as SlipBlock] }, doc = customSlipDoc(full, 72, { stamp: 'heute' });
    expect(slipTemplateProblem(full)).toBe('');
    expect(doc.elements.find((e) => e.type === 'qr')).toMatchObject({ data: 'tel:+4912345', size: 30 });
    expect(doc.h).toBeGreaterThan(qr.y + 30);
    for (const e of doc.elements) expect(e.x).toBeGreaterThanOrEqual(2);
  });
  it('Strichcode: Code 128 mit dem eingetragenen Inhalt; leer oder mit Umlauten gesperrt; passt auf beide Papierbreiten', () => {
    const t = newSlipTemplate(1), bar = newBlock('barcode', t, 72);
    const withData = (data: string) => ({ ...t, blocks: [...t.blocks, { ...bar, data } as SlipBlock] });
    expect(slipTemplateProblem(withData(''))).toMatch(/Strichcode/);
    expect(slipTemplateProblem(withData('Dübel'))).toMatch(/Umlaute/);
    expect(customSlipDoc(withData('Dübel'), 72).elements.some((e) => e.type === 'barcode')).toBe(false);
    expect(slipTemplateProblem(withData('WZ-000123'))).toBe('');
    for (const w of [72, 52.5]) {
      const e = customSlipDoc(withData('WZ-000123'), w).elements.find((x) => x.type === 'barcode')!;
      expect(e).toMatchObject({ data: 'WZ-000123', text: true });
      expect(e.x + (e as { w: number }).w).toBeLessThanOrEqual(w - 5.5 + 0.01);
    }
  });
  it('Bild, Kästchen, Datum, Rahmen: richtig im Druckbild, Rahmen liegt hinten, Bild ohne Datei sperrt den Druck', () => {
    let t = newSlipTemplate(1);
    for (const k of ['image', 'check', 'date', 'box'] as const) t = { ...t, blocks: [...t.blocks, newBlock(k, t, 72)] };
    expect(slipTemplateProblem(t)).toMatch(/Bild/);
    t = { ...t, blocks: t.blocks.map((b) => (b.type === 'image' ? { ...b, src: 'data:image/png;base64,AAAA', orig: 'x', ratio: 0.5, w: 68 } : b)) };
    expect(slipTemplateProblem(t)).toBe('');
    const doc = customSlipDoc(t, 52.5, { now: new Date(2026, 11, 10, 9, 5) });
    expect(doc.elements[0].type).toBe('rect'); // Rahmen zuerst
    const img = doc.elements.find((e) => e.type === 'image') as { w: number; h: number; x: number };
    expect(img.w).toBeCloseTo(48.5); expect(img.h).toBeCloseTo(24.25); expect(img.x + img.w).toBeLessThanOrEqual(50.51);
    expect(doc.elements.some((e) => e.type === 'text' && e.text === '10.12.2026, 09:05 Uhr')).toBe(true);
    expect(doc.elements.some((e) => e.type === 'text' && e.text === 'Erledigt')).toBe(true);
    expect(doc.elements.filter((e) => e.type === 'rect').length).toBe(2); // Rahmen + Kästchen
  });
  it('Foto-Raster: mittleres Grau ergibt etwa zur Hälfte schwarze Punkte, Schwarz und Weiß bleiben rein', () => {
    const w = 40, h = 40, fill = (v: number) => new Array(w * h).fill(v), share = (b: Uint8Array) => b.reduce((a, x) => a + x, 0) / b.length;
    expect(share(ditherBits(fill(0), w, h))).toBe(1);
    expect(share(ditherBits(fill(255), w, h))).toBe(0);
    expect(share(ditherBits(fill(128), w, h))).toBeGreaterThan(0.4);
    expect(share(ditherBits(fill(128), w, h))).toBeLessThan(0.6);
    expect(share(ditherBits(fill(64), w, h))).toBeGreaterThan(0.68);
    expect(share(thresholdBits(fill(128), w, h))).toBe(1); // dunkler als die Druckschwelle 150
    expect(share(thresholdBits(fill(200), w, h))).toBe(0);
  });
  it('Oberfläche: Vorlage bauen, QR-Inhalt eintragen, bleibt gespeichert und ist druckbar', () => {
    const { container } = render(<MemoryRouter initialEntries={['/zettel']}><SlipPage /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-slip-own-new]')!);
    expect(container.querySelector('[data-slip-editor]')).not.toBeNull();
    fireEvent.change(container.querySelector('[data-slip-name]')!, { target: { value: 'Gäste-WLAN' } });
    fireEvent.click(container.querySelector('[data-slip-add="qr"]')!);
    expect((container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelector('[data-print-wait]')!.textContent).toMatch(/QR-Code/);
    fireEvent.change(screen.getByLabelText('Inhalt des QR-Codes'), { target: { value: 'https://www.beispiel.de' } });
    expect((container.querySelector('[data-print-go]') as HTMLButtonElement).disabled).toBe(false);
    const saved = slipTemplateStore.get()[0];
    expect(saved.name).toBe('Gäste-WLAN');
    expect(saved.blocks.find((b) => b.type === 'qr')).toMatchObject({ data: 'https://www.beispiel.de' });
    // mit den Pfeiltasten verschieben
    const block = container.querySelector('[data-slip-block="qr"]')!, y0 = saved.blocks.find((b) => b.type === 'qr')!.y;
    fireEvent.keyDown(block, { key: 'ArrowDown' });
    expect(slipTemplateStore.get()[0].blocks.find((b) => b.type === 'qr')!.y).toBe(y0 + 1);
    // Baustein entfernen, fertige Zettel bleiben wählbar
    fireEvent.click(container.querySelector('[data-slip-block-del]')!);
    expect(slipTemplateStore.get()[0].blocks.some((b) => b.type === 'qr')).toBe(false);
    fireEvent.click(container.querySelector('[data-slip="notiz"]')!);
    expect(container.querySelector('[data-slip-editor]')).toBeNull();
    expect(container.querySelectorAll('[data-slip-own-item]').length).toBe(1);
  });
  it('Einrichtung: Netzwerk mit IP-Adresse ist die Vorgabe', () => {
    printerStore.set({ profiles: [], defaults: {} });
    const { container } = render(<MemoryRouter initialEntries={['/zettel']}><SlipPage /></MemoryRouter>);
    expect(container.querySelector('[data-bon-way]')!.getAttribute('data-bon-way')).toBe('escpos-tcp');
    fireEvent.change(screen.getByLabelText('IP-Adresse des Druckers'), { target: { value: '192.168.1.50' } });
    fireEvent.click(container.querySelector('[data-bon-save]')!);
    expect(printerStore.get().profiles[0]).toMatchObject({ adapter: 'escpos-tcp', host: '192.168.1.50', port: 9100 });
  });
});
