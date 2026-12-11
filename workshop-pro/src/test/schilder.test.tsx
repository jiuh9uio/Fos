import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { isPictogramSrc } from '../print/ghsData';
import { outside } from '../print/model';
import { emptyProfile } from '../print/printers';
import { inkLighter, pngSize, prepareSvg, SIGN_KINDS, signDoc, SIGNS, signSrc, signTapeDoc, wrapPng } from '../print/signs';
import { labelSvg } from '../print/renderSvg';
import { ptTape, safeMm } from '../print/ptouch';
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

describe('Sicherheitszeichen – Schriftband', () => {
  it('Zeichen links in Bandhöhe, Text rechts, alles im gesicherten Druckbereich', () => {
    for (const mm of [24, 18, 12]) for (const lines of [1, 2, 3]) {
      const d = signTapeDoc({ code: 'W012', text: 'Elektrische Spannung', tapeMm: mm, lines })!;
      expect(d).toMatchObject({ h: mm, continuous: true });
      expect(outside(d)).toEqual([]);
      const m = (mm - safeMm(ptTape(mm)!)) / 2;
      const img = d.elements[0] as { x: number; w: number; h: number; y: number };
      const txt = d.elements.filter((e) => e.type === 'text') as { x: number; y: number; size: number }[];
      expect(txt.length).toBeGreaterThan(0); expect(txt.length).toBeLessThanOrEqual(lines);
      expect(img.y).toBeGreaterThanOrEqual(m); expect(img.y + img.h).toBeLessThanOrEqual(mm - m + 1e-6);
      for (const t of txt) { expect(t.x).toBeGreaterThan(img.x + img.w); expect(t.y).toBeGreaterThanOrEqual(m - 1e-6); expect(t.y + t.size * 0.3528 * 1.2).toBeLessThanOrEqual(mm - m + 1e-6); }
      expect(validateJob([d], emptyProfile({ adapter: 'ptouch-win', deviceName: 'PT', model: 'PT-E560BT', ptTape: mm, device: 'pt-e560bt' })).filter((i) => i.level === 'fehler')).toEqual([]);
    }
    const one = signTapeDoc({ code: 'E003', text: 'Erste Hilfe', tapeMm: 24, lines: 1 })!, two = signTapeDoc({ code: 'E003', text: 'Erste Hilfe', tapeMm: 24, lines: 2 })!;
    expect(two.w).toBeLessThan(one.w);
    expect(signTapeDoc({ code: 'E003', text: ' ', tapeMm: 24, lines: 1 })!.elements).toHaveLength(1);
    expect(signTapeDoc({ code: 'X999', text: '', tapeMm: 24, lines: 1 })).toBeNull();
  });
  it('helle Schrift auf dunklem Band: Zeichen wird umgekehrt', () => {
    expect(inkLighter('gelb', 'schwarz')).toBe(true);
    expect(inkLighter('weiss', 'gruen')).toBe(true);
    expect(inkLighter('schwarz', 'gelb')).toBe(false);
    expect(inkLighter('gruen', 'weiss')).toBe(false);
    const inv = labelSvg(signTapeDoc({ code: 'W012', text: 'x', tapeMm: 24, lines: 1, invert: true })!), norm = labelSvg(signTapeDoc({ code: 'W012', text: 'x', tapeMm: 24, lines: 1 })!);
    expect(inv).toContain('filter id="wp-invert"'); expect(inv).toContain('filter="url(#wp-invert)"');
    expect(norm).not.toContain('wp-invert');
  });
  it('Oberfläche: Band wählen zeigt Länge, Hinweis und Farbwahl; gleiche Farben werden gemeldet', () => {
    const { container } = render(<MemoryRouter><PrintSigns /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-sign="W012"]')!);
    fireEvent.click(container.querySelector('[data-sign-tape]')!);
    expect(container.querySelector('[data-sign-tape-len]')!.textContent).toMatch(/cm/);
    expect(container.querySelector('[data-sign-tape-note]')!.textContent).toContain('kein Sicherheitsschild');
    // Warnzeichen: das Programm schlägt von selbst das gelbe Band vor
    expect(container.querySelector('[data-sign-stage]')!.getAttribute('data-sign-stage')).toBe('schwarz-auf-gelb');
    const btn = (sel: string, label: string) => [...container.querySelectorAll(`${sel} button`)].find((b) => b.textContent!.includes(label))!;
    fireEvent.click(btn('[data-sign-tapecol]', 'Schwarz'));
    expect(container.querySelector('[data-sign-samecol]')).not.toBeNull();
    fireEvent.click(btn('[data-sign-ink]', 'Gelb'));
    expect(container.querySelector('[data-sign-samecol]')).toBeNull();
    expect(container.querySelector('[data-sign-invert]')).not.toBeNull();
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

import { autoSignLines, SIGN_TAPE_AUTO_MAX, SIGN_TAPES, signText } from '../print/signs';
import { cassetteCombos, signCassette } from '../print/cassette';
describe('Sicherheitszeichen – passender Text, Kassette und Schriftgröße von selbst', () => {
  it('jedes Zeichen hat einen kurzen eigenen Text', () => {
    for (const s of SIGNS) {
      const t = signText(s.code);
      expect(t.length, s.code).toBeGreaterThan(2);
      expect(t.length, `${s.code} ${t}`).toBeLessThanOrEqual(40);
      expect(t, s.code).not.toMatch(/\|/);
    }
    expect(signText('M003')).toBe('Gehörschutz tragen');
    expect(signText('W012')).toBe('Vorsicht, Strom!');
    expect(signText('P002')).toBe('Rauchen verboten');
  });
  it('Kassette passend zur Zeichenart – nur, wenn sie in der Materialliste steht', () => {
    for (const mm of SIGN_TAPES) for (const k of SIGN_KINDS) {
      const c = signCassette(k.id, mm);
      if (c) expect(cassetteCombos(mm).some((x) => x.tape === c.tape && x.ink === c.ink && x.code === c.code), `${k.id} ${mm}`).toBe(true);
    }
    const g = signCassette('gebot', 24);
    expect(g?.tape).toBe('blau');
    for (const mm of SIGN_TAPES) { expect(signCassette('gebot', mm)?.tape, `gebot ${mm}`).toBe('blau'); expect(signCassette('warn', mm)?.tape).toBe('gelb'); expect(signCassette('rettung', mm)?.tape).toBe('gruen'); expect(signCassette('verbot', mm)?.tape).toBe('rot'); }
    expect(signCassette('gebot', 999)).toBeUndefined();
  });
  it('automatische Schriftgröße: so groß wie möglich, Band bleibt handlich; schmaleres Band passt sich an', () => {
    for (const s of SIGNS) for (const mm of SIGN_TAPES) {
      const n = autoSignLines(s.code, signText(s.code), mm);
      expect([1, 2, 3]).toContain(n);
      const d = signTapeDoc({ code: s.code, text: signText(s.code), tapeMm: mm, lines: n })!;
      if (n > 1) expect(signTapeDoc({ code: s.code, text: signText(s.code), tapeMm: mm, lines: n - 1 })!.w, `${s.code} ${mm}`).toBeGreaterThan(SIGN_TAPE_AUTO_MAX);
      if (n < 3) expect(d.w, `${s.code} ${mm}`).toBeLessThanOrEqual(SIGN_TAPE_AUTO_MAX);
      expect(outside(d), `${s.code} ${mm}`).toEqual([]);
    }
    expect(autoSignLines('M003', '', 24)).toBe(1);
  });
  it('Oberfläche: Gehörschutz antippen → Text steht da, Band wird blau vorgeschlagen, Breite ändern passt alles an', () => {
    const a = render(<MemoryRouter><PrintSigns /></MemoryRouter>);
    fireEvent.click(a.container.querySelector('[data-sign-kind="gebot"]')!);
    fireEvent.click(a.container.querySelector('[data-sign="M003"]')!);
    const input = () => a.container.querySelector('[data-sign-text]') as HTMLInputElement;
    expect(input().value).toBe('Gehörschutz tragen');
    fireEvent.click(a.container.querySelector('[data-sign-text-name]')!);
    expect(input().value).toBe('Gehörschutz benutzen');
    fireEvent.click(a.container.querySelector('[data-sign-text-short]')!);
    fireEvent.click(a.container.querySelector('[data-sign-tape]')!);
    const want = signCassette('gebot', 24);
    const stage = () => a.container.querySelector('[data-sign-stage]')!.getAttribute('data-sign-stage');
    if (want) { expect(stage()).toBe(`${want.ink}-auf-${want.tape}`); expect(a.container.querySelector('[data-sign-wish]')!.textContent).toContain(want.code); }
    expect(a.container.querySelector('[data-sign-lines-opt="0"]')!.getAttribute('aria-pressed')).toBe('true');
    const len24 = a.container.querySelector('[data-sign-tape-len]')!.textContent;
    fireEvent.click([...a.container.querySelectorAll('[data-sign-tape-width] button')].find((b) => b.textContent === '12 mm')!);
    expect(a.container.querySelector('[data-sign-tape-len]')!.textContent).not.toBe(len24);
    const w12 = signCassette('gebot', 12);
    if (w12) expect(stage()).toBe(`${w12.ink}-auf-${w12.tape}`);
    // anderes Zeichen: Farbe wechselt mit
    fireEvent.click(a.container.querySelector('[data-sign-kind="warn"]')!);
    fireEvent.click(a.container.querySelector('[data-sign="W012"]')!);
    expect(input().value).toBe('Vorsicht, Strom!');
    const y = signCassette('warn', 12);
    if (y) expect(stage()).toBe(`${y.ink}-auf-${y.tape}`);
  });
});
