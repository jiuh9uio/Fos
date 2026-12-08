import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EMPTY_HAZARD, hazardLayout, hazardReady, sizeOf, wrapText, type HazardInput } from '../print/ghs';
import { H_STATEMENTS, HAZARD_SIZES, isPictogramSrc, P_STATEMENTS, PICTOGRAMS, pictogramSrc, pictogramSvg } from '../print/ghsData';
import { outside, textWidthMm } from '../print/model';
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

describe('Gefahrstoff – Etikett aufbauen', () => {
  it('umbrechen: keine Zeile breiter als das Feld, Schrägstrich-Wörter werden geteilt', () => {
    const lines = wrapText('Schutzhandschuhe/Schutzkleidung/Augenschutz/Gesichtsschutz tragen.', 8, 40);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(textWidthMm(l, 8)).toBeLessThanOrEqual(40);
    expect(lines.join('').replace(/\s+/g, '')).toBe('Schutzhandschuhe/Schutzkleidung/Augenschutz/Gesichtsschutztragen.');
    expect(wrapText('a b\nc', 8, 100)).toEqual(['a b', 'c']);
  });
  it('alles liegt auf dem Etikett; Piktogramme in Mindestgröße, wenn Platz ist', () => {
    for (const s of HAZARD_SIZES.filter((x) => x.clp)) {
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
