import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { isPictogramSrc } from '../print/ghsData';
import { outside } from '../print/model';
import { emptyProfile } from '../print/printers';
import { pngSize, prepareSvg, SIGN_KINDS, signDoc, SIGNS, signSrc, wrapPng } from '../print/signs';
import { validateJob } from '../print/validate';
import { PrintSigns } from '../modules/print/PrintSigns';

afterEach(() => cleanup());

describe('Sicherheitszeichen – Daten', () => {
  it('jede Gruppe hat Zeichen; Nummern eindeutig und zur Gruppe passend', () => {
    expect(new Set(SIGNS.map((s) => s.code)).size).toBe(SIGNS.length);
    for (const k of SIGN_KINDS) expect(SIGNS.filter((s) => s.kind === k.id).length, k.id).toBeGreaterThan(3);
    for (const s of SIGNS) {
      expect(s.code).toMatch(/^[WFEPM]\d{3}$/);
      expect(s.kind).toBe(({ W: 'warn', F: 'brand', E: 'rettung', P: 'verbot', M: 'gebot' } as Record<string, string>)[s.code[0]]);
      expect(s.name.length, s.code).toBeGreaterThan(3);
    }
  });
  it('wichtige Zeichen sind dabei', () => {
    for (const c of ['W001', 'W012', 'W023', 'F001', 'E001', 'E002', 'E003', 'E007']) expect(SIGNS.some((s) => s.code === c), c).toBe(true);
  });
  it('Bilddateien sind echte, harmlose SVGs mit viewBox', () => {
    for (const s of SIGNS) {
      expect(s.svg.startsWith('<svg'), s.code).toBe(true);
      expect(s.svg, s.code).toMatch(/viewBox="/);
      expect(s.svg, s.code).not.toMatch(/<script|<foreignObject|<html|javascript:/i);
      // Vektorzeichen enthalten kein eingebettetes Bild; gerasterte Zeichen bestehen aus genau einem PNG-Bild.
      if (s.raster) expect(s.svg, s.code).toMatch(/^<svg data-ghs="1" xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+"><image width="\d+" height="\d+" href="data:image\/png;base64,[A-Za-z0-9+/=]+"\/><\/svg>$/);
      else expect(s.svg, s.code).not.toMatch(/<image/i);
      expect(s.ratio, s.code).toBeGreaterThan(0.5);
      expect(s.ratio, s.code).toBeLessThan(2.5);
      expect(isPictogramSrc(signSrc(s)), s.code).toBe(true);
    }
  });
  it('Verbots- und Gebotszeichen sind dabei', () => {
    for (const c of ['P001', 'P002', 'P003', 'M001', 'M003', 'M004', 'M008', 'M009', 'M014']) expect(SIGNS.some((s) => s.code === c), c).toBe(true);
    expect(SIGN_KINDS.map((k) => k.id)).toEqual(expect.arrayContaining(['verbot', 'gebot']));
  });
  it('pngSize liest Breite und Höhe; wrapPng lehnt alles andere ab', () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    expect(pngSize(png)).toEqual({ w: 1, h: 1 });
    expect(wrapPng(png)!.ratio).toBe(1);
    expect(pngSize('data:image/png;base64,' + btoa('<html>Fehlerseite</html>......'))).toBeNull();
    expect(wrapPng('data:image/svg+xml;base64,AAAA')).toBeNull();
    expect(wrapPng('data:image/png;base64,AAAA" onload="x')).toBeNull();
  });
  it('prepareSvg ergänzt den viewBox aus Breite und Höhe', () => {
    const p = prepareSvg('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="600" height="525"><path d="M0 0"/></svg>');
    expect(p.svg).toContain('viewBox="0 0 600 525"');
    expect(p.ratio).toBeCloseTo(600 / 525, 6);
    expect(prepareSvg('<svg viewBox="0 0 10 20"></svg>').ratio).toBe(0.5);
  });
});

describe('Sicherheitszeichen – Schild', () => {
  it('Zeichen in gewünschter Breite, Text darunter, nichts ragt hinaus', () => {
    const d = signDoc({ code: 'W012', text: 'Warnung vor elektrischer Spannung', width: 100 })!;
    const img = d.elements.find((e) => e.type === 'image') as { w: number; h: number };
    expect(img.w).toBe(100);
    expect(d.elements.filter((e) => e.type === 'text').length).toBeGreaterThan(0);
    expect(outside(d)).toEqual([]);
    const plain = signDoc({ code: 'W012', text: '  ', width: 50 })!;
    expect(plain.elements).toHaveLength(1);
    expect(plain.h).toBeLessThan(d.h);
    expect(signDoc({ code: 'X999', text: '', width: 50 })).toBeNull();
  });
  it('ZPL/TSPL-Direktdruck wird gesperrt (Bild würde fehlen)', () => {
    const d = signDoc({ code: 'F001', text: '', width: 50 })!;
    expect(validateJob([d], emptyProfile({ adapter: 'tspl-tcp', dpi: 203 })).some((i) => i.level === 'fehler')).toBe(true);
  });
});

describe('Sicherheitszeichen – Oberfläche', () => {
  it('Gruppe wählen, Zeichen antippen, Text ist vorbelegt und änderbar', () => {
    const a = render(<MemoryRouter><PrintSigns /></MemoryRouter>);
    expect(a.container.querySelector('[data-sign-empty]')).toBeTruthy();
    expect(a.container.querySelector('[data-sign="W001"]')).toBeTruthy();
    expect(a.container.querySelector('[data-sign="F001"]')).toBeNull();
    fireEvent.click(a.container.querySelector('[data-sign-kind="brand"]')!);
    fireEvent.click(a.container.querySelector('[data-sign="F001"]')!);
    expect((a.container.querySelector('[data-sign-text]') as HTMLInputElement).value).toBe('Feuerlöscher');
    expect(a.container.querySelector('[data-sign-empty]')).toBeNull();
    fireEvent.change(a.container.querySelector('input[type="search"]')!, { target: { value: 'notausgang' } });
    expect(a.container.querySelector('[data-sign="E001"]')).toBeTruthy();
    expect(a.container.textContent).toMatch(/kein Ersatz/);
  });
});
