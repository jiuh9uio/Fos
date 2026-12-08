import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EMPTY_HAZARD, hazardLayout, hazardReady, sizeOf, tapePtOf, wrapText, type HazardInput } from '../print/ghs';
import { COMMON_PRECAUTIONS, hazardSuggestions, PICTO_HAZARDS, H_STATEMENTS, HAZARD_SIZES, isPictogramSrc, P_STATEMENTS, PICTOGRAMS, pictogramSrc, pictogramSvg } from '../print/ghsData';
import { outside, textWidthMm } from '../print/model';
import { ptTape, safeMm } from '../print/ptouch';
import { emptyProfile } from '../print/printers';
import { validateJob } from '../print/validate';
import { hazardStore, normalizeHazard, saveHazard } from '../store/hazardLabels';
import { PrintHazard } from '../modules/print/PrintHazard';

const full: HazardInput = { ...EMPTY_HAZARD, name: 'Sanitärreiniger', pictograms: ['acid', 'exclam'], signal: 'Gefahr', hazards: ['Verursacht schwere Verätzungen der Haut und schwere Augenschäden.'], precautions: ['Darf nicht in die Hände von Kindern gelangen.', 'Schutzhandschuhe/Schutzkleidung/Augenschutz/Gesichtsschutz tragen.'], extra: ['Abgefüllt am 07.12.2026'] };
beforeEach(() => hazardStore.set(() => []));
afterEach(() => cleanup());

describe('Gefahrstoff – Daten', () => {
  it('neun Piktogramme GHS01–GHS09, jedes mit eigener Bilddatei', () => {
    expect(PICTOGRAMS.map((p) => p.code)).toEqual(['GHS01', 'GHS02', 'GHS03', 'GHS04', 'GHS05', 'GHS06', 'GHS07', 'GHS08', 'GHS09']);
    expect(new Set(PICTOGRAMS.map((p) => p.id)).size).toBe(9);
    for (const p of PICTOGRAMS) { expect(p.svg).toContain('<svg'); expect(p.svg).not.toMatch(/<script|<foreignObject|href="http/i); expect(p.name && p.plain).toBeTruthy(); }
    expect(new Set(PICTOGRAMS.map((p) => p.svg)).size).toBe(9);
  });
  it('Raute rot, auf Wunsch schwarz; als Piktogramm erkennbar', () => {
    for (const p of PICTOGRAMS) {
      expect(pictogramSvg(p), p.id).toMatch(/fill="(red|#f00)"|fill:#ff0000/i);
      expect(pictogramSvg(p, true), p.id).not.toMatch(/fill="(red|#f00)"|fill:#ff0000/i);
      expect(pictogramSvg(p).startsWith('<svg data-ghs="1"'), p.id).toBe(true);
    }
    expect(isPictogramSrc(pictogramSrc(PICTOGRAMS[4]))).toBe(true);
    expect(isPictogramSrc('data:image/png;base64,AAAA')).toBe(false);
  });
  it('Satzlisten: eindeutige Nummern im richtigen Format, kein leerer Text', () => {
    for (const [all, re] of [[H_STATEMENTS, /^(H[2-4]\d\d[A-Za-z]{0,2}|EUH\d{3}[A-Z]?)$/], [P_STATEMENTS, /^P[1-5]\d\d(\+P[1-5]\d\d)*$/]] as const) {
      expect(new Set(all.map((s) => s.code)).size).toBe(all.length);
      for (const s of all) { expect(s.code, s.code).toMatch(re); expect(s.text.length, s.code).toBeGreaterThan(5); }
    }
    expect(H_STATEMENTS.find((s) => s.code === 'H314')?.text).toBe('Verursacht schwere Verätzungen der Haut und schwere Augenschäden.');
  });
});

describe('Gefahrstoff – Vorschläge', () => {
  it('jedes Piktogramm hat Vorschläge, alle Nummern gibt es in der Liste', () => {
    for (const p of PICTOGRAMS) {
      expect(PICTO_HAZARDS[p.id]?.length, p.id).toBeGreaterThan(0);
      for (const c of PICTO_HAZARDS[p.id]) expect(H_STATEMENTS.some((s) => s.code === c), c).toBe(true);
    }
    expect(COMMON_PRECAUTIONS.length).toBe(7);
  });
  it('Vorschläge folgen den gewählten Zeichen, ohne Doppelte', () => {
    expect(hazardSuggestions([])).toEqual([]);
    expect(hazardSuggestions(['acid']).map((s) => s.code)).toEqual(['H290', 'H314', 'H318']);
    const both = hazardSuggestions(['acid', 'acid', 'pollu']).map((s) => s.code);
    expect(both).toEqual(['H290', 'H314', 'H318', 'H400', 'H410', 'H411']);
  });
  it('Oberfläche: Zeichen antippen → Vorschlag antippen → Satz steht im Etikett, Vorschlag verschwindet', () => {
    const a = render(<MemoryRouter><PrintHazard /></MemoryRouter>);
    expect(a.container.querySelector('[data-ghs-suggest]')).toBeNull();
    fireEvent.click(a.container.querySelector('[data-ghs-pic="acid"]')!);
    expect(a.container.querySelectorAll('[data-ghs-suggest="h"] [data-ghs-suggestion]')).toHaveLength(3);
    fireEvent.click(a.container.querySelector('[data-ghs-suggestion="H314"]')!);
    expect((a.container.querySelector('[data-ghs-statements="h"] textarea') as HTMLTextAreaElement).value).toMatch(/Verätzungen/);
    expect(a.container.querySelector('[data-ghs-suggest="h"] [data-ghs-suggestion="H314"]')).toBeNull();
    fireEvent.click(a.container.querySelector('[data-ghs-suggestion="P102"]')!);
    expect((a.container.querySelector('[data-ghs-statements="p"] textarea') as HTMLTextAreaElement).value).toMatch(/Kindern/);
  });
});

describe('Gefahrstoff – Etikett aufbauen', () => {
  it('umbrechen: keine Zeile breiter als das Feld, Schrägstrich-Wörter werden geteilt', () => {
    const lines = wrapText('Schutzhandschuhe/Schutzkleidung/Augenschutz/Gesichtsschutz tragen.', 8, 40);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(textWidthMm(l, 8)).toBeLessThanOrEqual(40);
    expect(lines.join('').replace(/\s+/g, '')).toBe('Schutzhandschuhe/Schutzkleidung/Augenschutz/Gesichtsschutztragen.');
    expect(wrapText('a b\nc', 8, 100)).toEqual(['a b', 'c']);
  });
  it('alles liegt auf dem Etikett; Piktogramme in Mindestgröße, wenn Platz ist', () => {
    for (const s of HAZARD_SIZES.filter((x) => x.clp && !x.tape)) {
      const lay = hazardLayout({ ...full, sizeId: s.id });
      expect(lay.overflow, s.id).toBe(false);
      expect(outside(lay.doc), s.id).toEqual([]);
      expect(lay.doc.elements.filter((e) => e.type === 'image')).toHaveLength(2);
      expect(lay.pictoSide, s.id).toBe(s.picto);
      expect(lay.pictoSmall).toBe(false);
    }
  });
  it('nichts fällt weg: jeder Satz steht vollständig im Etikett', () => {
    const lay = hazardLayout(full);
    const text = lay.doc.elements.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text).join(' ').replace(/\s+/g, '');
    for (const t of [full.name, 'Gefahr', ...full.hazards, ...full.precautions, ...full.extra]) expect(text).toContain(t.replace(/\s+/g, ''));
  });
  it('meldet ehrlich, wenn es nicht passt', () => {
    const lay = hazardLayout({ ...full, sizeId: 'eigen', w: 30, h: 20, hazards: Array(8).fill(full.hazards[0]) });
    expect(lay.overflow).toBe(true);
  });
  it('eigenes Maß wird begrenzt; ohne Namen kein Druck', () => {
    expect(sizeOf({ sizeId: 'eigen', w: 5, h: 9999 })).toMatchObject({ w: 20, h: 400 });
    expect(sizeOf({ sizeId: 'gibtsnicht' }).id).toBe('bis3');
    expect(hazardReady({ ...full, name: ' ' })).toBe(false);
    expect(hazardReady({ ...EMPTY_HAZARD, name: 'X' })).toBe(false);
    expect(hazardReady(full)).toBe(true);
  });
  it('ZPL/TSPL-Direktdruck wird gesperrt, weil die Zeichen fehlen würden', () => {
    const doc = hazardLayout(full).doc;
    const zpl = validateJob([doc], emptyProfile({ adapter: 'zpl-tcp', dpi: 203 }));
    expect(zpl.some((i) => i.level === 'fehler' && /Gefahrenzeichen würden fehlen/.test(i.text))).toBe(true);
    expect(validateJob([doc], emptyProfile({ adapter: 'pdf' })).some((i) => /Gefahrenzeichen/.test(i.text))).toBe(false);
  });
});

describe('Gefahrstoff – Speicher und Oberfläche', () => {
  it('speichert, ersetzt gleichen Namen, räumt Unbekanntes weg', () => {
    saveHazard(full); saveHazard({ ...full, name: 'sanitärreiniger ', signal: 'Achtung' });
    expect(hazardStore.get()).toHaveLength(1);
    expect(hazardStore.get()[0].signal).toBe('Achtung');
    expect(normalizeHazard({ name: 5, pictograms: ['acid', 'acid', 'quatsch'], signal: 'Vorsicht', sizeId: 'x' })).toMatchObject({ name: '', pictograms: ['acid'], signal: '', sizeId: 'bis3' });
  });
  it('führt durch: Beispiel zuerst, dann eigene Angaben, Satz per Nummer', () => {
    const a = render(<MemoryRouter><PrintHazard /></MemoryRouter>);
    expect(a.container.textContent).toMatch(/Bitte abschreiben, nicht raten/);
    expect(a.container.querySelector('[data-ghs-example]')).toBeTruthy();
    expect(a.container.querySelectorAll('[data-ghs-pic]')).toHaveLength(9);
    fireEvent.change(a.container.querySelector('[data-ghs-name]')!, { target: { value: 'Entkalker' } });
    fireEvent.click(a.container.querySelector('[data-ghs-pic="exclam"]')!);
    expect(a.container.querySelector('[data-ghs-example]')).toBeNull();
    const search = a.container.querySelector('[data-ghs-statements="h"] input')!;
    fireEvent.change(search, { target: { value: 'h319' } });
    fireEvent.click(a.container.querySelector('[data-ghs-hit="H319"]')!);
    expect((a.container.querySelector('[data-ghs-statements="h"] textarea') as HTMLTextAreaElement).value).toBe('Verursacht schwere Augenreizung.');
    fireEvent.click(a.container.querySelector('[data-ghs-save]')!);
    expect(hazardStore.get().map((h) => h.name)).toEqual(['Entkalker']);
    expect(a.container.querySelector('[data-ghs-saved]')?.textContent).toMatch(/Entkalker/);
    expect(a.container.textContent).toMatch(/Wikimedia Commons/);
  });
});

describe('Gefahrstoff – Schriftband (Endlosband)', () => {
  const PT = (mm: number) => emptyProfile({ adapter: 'ptouch-win', deviceName: 'PT', model: 'PT-E560BT', ptTape: mm, device: 'pt-e560bt' });
  const texts = (i: HazardInput) => hazardLayout(i).doc.elements.filter((e) => e.type === 'text') as { text: string; size: number; y: number; x: number }[];
  it('großes Wort: Signalwort und Kurzwort füllen das Band, bleiben im Druckbereich; ohne Kurzwort wie bisher', () => {
    for (const mm of [24, 18, 12]) {
      const lay = hazardLayout({ ...full, sizeId: `band${mm}`, headline: '  Ätzend ' });
      const big = (lay.doc.elements.filter((e) => e.id.startsWith('h')) as unknown as { text: string; size: number; y: number; x: number }[]);
      expect(big.map((b) => b.text)).toEqual([full.signal, 'Ätzend']);
      expect(big[0].size).toBeGreaterThan(8);
      expect(big[0].size).toBe(big[1].size);
      // Signalwort steht nicht noch einmal klein im Text
      expect(texts({ ...full, sizeId: `band${mm}`, headline: 'Ätzend' }).filter((t) => t.text === full.signal)).toHaveLength(1);
      const m = (mm - safeMm(ptTape(mm)!)) / 2;
      for (const b of big) { expect(b.y).toBeGreaterThanOrEqual(m - 1e-6); expect(b.y + b.size * 0.3528 * 1.22).toBeLessThanOrEqual(mm - m + 1e-6); }
      expect(outside(lay.doc)).toEqual([]);
      expect(validateJob([lay.doc], PT(mm)).filter((x) => x.level === 'fehler')).toEqual([]);
      // die große Zeile steht rechts vom Zeichen und links vom Kleingedruckten
      const img = lay.doc.elements.filter((e) => e.type === 'image').pop() as { x: number; w: number };
      const small = texts({ ...full, sizeId: `band${mm}`, headline: 'Ätzend' }).filter((t) => t.size < 8);
      expect(big[0].x).toBeGreaterThan(img.x + img.w);
      expect(Math.min(...small.map((t) => t.x))).toBeGreaterThan(big[0].x);
    }
    expect(hazardLayout({ ...full, sizeId: 'band24' }).doc.elements.some((e) => e.id.startsWith('h'))).toBe(false);
    expect(hazardLayout({ ...full, sizeId: 'band24', headline: '   ' }).doc).toEqual(hazardLayout({ ...full, sizeId: 'band24' }).doc);
    // ohne Signalwort nur das Kurzwort – größer, weil nur eine Zeile
    const one = hazardLayout({ ...full, signal: '', sizeId: 'band24', headline: 'Ätzend' }).doc.elements.filter((e) => e.id.startsWith('h')) as unknown as { size: number }[];
    expect(one).toHaveLength(1);
    // auf dem Etikett (kein Band) hat das Kurzwort keine Wirkung
    expect(hazardLayout({ ...full, headline: 'Ätzend' }).doc).toEqual(hazardLayout(full).doc);
  });
  it('Speichern: Kurzwort gekürzt, Bandfarbe nur Gelb oder Weiß', () => {
    expect(normalizeHazard({ headline: ' Ätzend ', tapeColor: 'gelb' })).toMatchObject({ headline: 'Ätzend', tapeColor: 'gelb' });
    expect(normalizeHazard({ headline: 'x'.repeat(80) }).headline).toHaveLength(30);
    const n = normalizeHazard({ headline: 5, tapeColor: 'rot' });
    expect(n.headline).toBeUndefined(); expect(n.tapeColor).toBeUndefined();
  });
  it('Band in Bandbreite, Länge nach Inhalt, alles im gesicherten Druckbereich', () => {
    for (const mm of [24, 18, 12]) {
      const lay = hazardLayout({ ...full, sizeId: `band${mm}` });
      expect(lay.doc).toMatchObject({ h: mm, continuous: true });
      expect(lay.overflow).toBe(false);
      expect(outside(lay.doc), String(mm)).toEqual([]);
      const m = (mm - safeMm(ptTape(mm)!)) / 2;
      for (const e of lay.doc.elements) { const h = e.type === 'image' ? e.h : (e as { size: number }).size * 0.3528 * 1.22; expect(e.y, `${mm}`).toBeGreaterThanOrEqual(m); expect(e.y + h, `${mm}`).toBeLessThanOrEqual(mm - m + 1e-6); }
      const r = validateJob([lay.doc], PT(mm));
      expect(r.filter((x) => x.level === 'fehler'), String(mm)).toEqual([]);
      expect(r.filter((x) => /Randbereich|Druckkopf/.test(x.text))).toEqual([]);
    }
  });
  it('nichts fällt weg, Zeichen einfarbig, Schrift winzig als Vorgabe', () => {
    const i = { ...full, sizeId: 'band24' }, lay = hazardLayout(i);
    const text = texts(i).map((e) => e.text).join(' ').replace(/\s+/g, '');
    for (const t of [full.name, 'Gefahr', ...full.hazards, ...full.precautions, ...full.extra]) expect(text).toContain(t.replace(/\s+/g, ''));
    const imgs = lay.doc.elements.filter((e) => e.type === 'image') as { src: string }[];
    expect(imgs).toHaveLength(2);
    for (const im of imgs) expect(decodeURIComponent(im.src)).not.toMatch(/fill="red"|#f00|#ff0000/i);
    expect(lay.bodyPt).toBe(4);
    expect(tapePtOf({ tapePt: 99 })).toBe(4);
    expect(lay.pictoSmall).toBe(true);
  });
  it('kleinere Schrift und breiteres Band machen das Etikett kürzer; viel Text läuft in Spalten', () => {
    const many = { ...full, hazards: Array(6).fill(full.hazards[0]), precautions: Array(6).fill(full.precautions[1]) };
    const len = (sizeId: string, tapePt: number) => hazardLayout({ ...many, sizeId, tapePt }).doc.w;
    expect(len('band24', 4)).toBeLessThan(len('band24', 6));
    expect(len('band24', 4)).toBeLessThan(len('band12', 4));
    const xs = new Set(texts({ ...many, sizeId: 'band12', tapePt: 4 }).map((e) => e.x));
    expect(xs.size).toBeGreaterThan(1);
    expect(hazardLayout({ ...many, sizeId: 'band12', tapePt: 4 }).overflow).toBe(false);
  });
  it('Oberfläche: Schriftband wählen, Breite und Schrift, Länge wird genannt', () => {
    const { container } = render(<MemoryRouter><PrintHazard /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-ghs-tape]')!);
    expect(container.querySelector('[data-ghs-size]')).toBeNull();
    expect(container.querySelectorAll('[data-ghs-tape-width] button')).toHaveLength(3);
    expect(container.querySelector('[data-ghs-tape-len]')!.textContent).toMatch(/cm Länge \(24 mm breit, Schrift 4 pt\)/);
    expect(container.querySelector('[data-ghs-tape-note]')!.textContent).toMatch(/Behelf[\s\S]*nicht erprobt/);
    fireEvent.click(container.querySelectorAll('[data-ghs-tape-pt] button')[1]);
    expect(container.querySelector('[data-ghs-tape-len]')!.textContent).toMatch(/Schrift 5 pt/);
    expect(container.querySelector('[data-ghs-tape-note]')!.textContent).not.toMatch(/nicht erprobt/);
    expect(normalizeHazard({ name: 'X', sizeId: 'band18', tapePt: 5 })).toMatchObject({ sizeId: 'band18', tapePt: 5 });
    expect(normalizeHazard({ name: 'X', tapePt: 3 }).tapePt).toBeUndefined();
  });
});
