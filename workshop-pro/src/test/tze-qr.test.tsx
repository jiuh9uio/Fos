import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrintPage from '../modules/PrintPage';
import { CATEGORIES, DESIGNS, LIBRARY, SUBCATS } from '../print/library';
import { printableOnTze, TZE_LIBRARY } from '../print/tze';
import { qrContent, qrProblem } from '../print/qrContent';
import { BUILTIN } from '../print/templates';
import { newTemplate } from '../print/templates';
import { symbolRule } from '../print/symbolRules';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Nur TZe-Band', () => {
  it('Bibliothek: nur Endlosband in TZe-Breite, kein Schlauch, keine Stanzetiketten', () => {
    expect(TZE_LIBRARY.length).toBeGreaterThan(100);
    for (const t of TZE_LIBRARY) { expect(t.doc.continuous, t.id).toBe(true); expect(t.doc.tube, t.id).toBeFalsy(); expect([3.5, 6, 9, 12, 18, 24]).toContain(t.doc.h); }
    expect(TZE_LIBRARY.some((t) => /-(e\d+x\d+|hse\d+)$/.test(t.id))).toBe(false);
  });
  it('Gestaltungen ohne TZe-Format (Gerät ausführlich, Typenschild, Kiste, Versand) sind nicht mehr wählbar', () => {
    const ids = new Set(TZE_LIBRARY.map((t) => t.id));
    for (const d of ['geraet', 'typenschild', 'kiste', 'versand']) expect(LIBRARY.some((t) => t.id.startsWith(`lib-${d}-`)) && [...ids].some((i) => i.startsWith(`lib-${d}-`)), d).toBe(false);
  });
  it('Kacheln „Andere Vorlage“ (eigene/eingebaute Vorlagen im Schnelldruck): nur TZe-Vorlagen; Stanzvorlagen bleiben nur per Adresse erreichbar', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=std-qr']}><PrintPage /></MemoryRouter>);
    fireEvent.click(v.getByText('← Andere Vorlage'));
    const tiles = [...v.container.querySelectorAll('[data-template]')].map((e) => e.getAttribute('data-template')!);
    expect(tiles.length).toBeGreaterThan(3);
    for (const id of tiles) expect(printableOnTze(BUILTIN.find((b) => b.id === id)!.doc), id).toBe(true);
    expect(tiles).not.toContain('std-frei');
    expect(tiles).not.toContain('std-lagerplatz');
  });
  it('Übersicht „Vorlagen“ zeigt nur eigene Vorlagen und die zwei eingebauten ohne Bibliotheks-Entsprechung (std-qr, std-laufnummer) – der Rest ist durch die Bibliothek ersetzt, bleibt aber per Adresse erreichbar', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken']}><PrintPage /></MemoryRouter>);
    const plain = [...v.container.querySelectorAll('[data-lib-plain]')].map((e) => e.getAttribute('data-lib')!);
    expect(plain.sort()).toEqual(['std-laufnummer', 'std-qr']);
    for (const t of BUILTIN) if (!plain.includes(t.id)) expect(t.hidden, t.id).toBe(true);
  });
  it('neue eigene Vorlage startet als Band, nicht als Stanzetikett', () => {
    expect(printableOnTze(newTemplate().doc)).toBe(true);
  });
});

describe('Kategorien', () => {
  it('zwei Kategorien weniger: „Versand & Allgemein“ → „Freitext & QR-Code“, „Sicherheit & Hinweise“ + „Prüfung & Wartung“ → „Warnung, Prüfung & Wartung“', () => {
    expect(CATEGORIES).toHaveLength(9);
    expect(CATEGORIES).toContain('Freitext & QR-Code');
    expect(CATEGORIES).toContain('Warnung, Prüfung & Wartung');
    for (const old of ['Versand & Allgemein', 'Sicherheit & Hinweise', 'Prüfung & Wartung']) expect(CATEGORIES as readonly string[]).not.toContain(old);
    for (const d of DESIGNS) expect(CATEGORIES as readonly string[], d.id).toContain(d.cat);
  });
  it('Freitext-Kategorie behält alle Symbole', () => {
    expect(symbolRule('Freitext & QR-Code').icons).toEqual(['elektro', 'netz']);
  });
  it('Unterkategorien verweisen nur auf vorhandene Gestaltungen', () => {
    for (const subs of Object.values(SUBCATS)) for (const s of subs!) for (const id of s.designs) expect(DESIGNS.some((d) => d.id === id), id).toBe(true);
  });
});

describe('QR-Inhalte', () => {
  it('Link: ohne Schema wird https:// ergänzt, mit Schema bleibt er', () => {
    expect(qrContent('link', 'beispiel.de/a')).toBe('https://beispiel.de/a');
    expect(qrContent('link', 'http://192.168.1.1')).toBe('http://192.168.1.1');
  });
  it('WLAN: WIFI-Format, Sonderzeichen mit Rückstrich, ohne Passwort offen', () => {
    expect(qrContent('wlan', 'Werkstatt', 'abc')).toBe('WIFI:T:WPA;S:Werkstatt;P:abc;;');
    expect(qrContent('wlan', 'A;B', 'p:w,d')).toBe('WIFI:T:WPA;S:A\\;B;P:p\\:w\\,d;;');
    expect(qrContent('wlan', 'Gast')).toBe('WIFI:T:nopass;S:Gast;;');
  });
  it('Telefon, E-Mail, Text; leer bleibt leer', () => {
    expect(qrContent('tel', '+49 170 123-45 67')).toBe('tel:+491701234567');
    expect(qrContent('mail', 'a@b.de')).toBe('mailto:a@b.de');
    expect(qrContent('text', 'Hallo Welt')).toBe('Hallo Welt');
    expect(qrContent('link', '  ')).toBe('');
  });
  it('offensichtliche Tippfehler werden gemeldet', () => {
    expect(qrProblem('mail', 'abc')).toBeTruthy();
    expect(qrProblem('mail', 'a@b.de')).toBeNull();
    expect(qrProblem('tel', 'abc')).toBeTruthy();
    expect(qrProblem('link', 'a b')).toBeTruthy();
  });
});

describe('Eigene Beschriftung mit QR-Code', () => {
  const open = () => render(<MemoryRouter initialEntries={['/drucken?frei=1']}><PrintPage /></MemoryRouter>);
  it('QR-Modus: Art wählen, Inhalt eintippen, QR-Code und Zeile auf dem Etikett, Feinheit wird angezeigt', () => {
    const v = open();
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    fireEvent.click(q('[data-free-mode="qr"]'));
    fireEvent.click(q('[data-free-band="24"]'));
    fireEvent.click(q('[data-free-qrkind="wlan"]'));
    fireEvent.change(v.getByLabelText('Name des WLAN (Etikett 1)'), { target: { value: 'Werkstatt-Gast' } });
    fireEvent.change(v.getByLabelText('Passwort (leer = offenes WLAN) (Etikett 1)'), { target: { value: 'Sommer-2026' } });
    fireEvent.change(v.getByLabelText('Erste Zeile neben dem Code (Etikett 1)'), { target: { value: 'WLAN Gast' } });
    const list = q('[data-free-list]');
    expect(list.textContent).toContain('1 Etikett');
    expect(q('[data-free-list] svg')).toBeTruthy();
    expect(q('[data-free-density]').textContent).toMatch(/Druckpunkte je Feld/);
    expect(q('[data-free-lines="3"]')).toBeNull(); // QR: höchstens zwei Zeilen
  });
  it('QR gibt es erst ab 12 mm; Schalter zurück auf Text geht', () => {
    const v = open();
    const q = (s: string) => v.container.querySelector(s) as HTMLButtonElement;
    fireEvent.click(q('[data-free-mode="qr"]'));
    expect(q('[data-free-band="6"]').disabled).toBe(true);
    expect(q('[data-free-band="9"]').disabled).toBe(true);
    expect(q('[data-free-band="12"]').disabled).toBe(false);
    fireEvent.click(q('[data-free-mode="text"]'));
    expect(q('[data-free-band="6"]').disabled).toBe(false);
  });
  it('zu viel Inhalt auf 12 mm: Warnung, dass der Code zu fein ist', () => {
    const v = open();
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    fireEvent.click(q('[data-free-mode="qr"]'));
    fireEvent.click(q('[data-free-band="12"]'));
    fireEvent.click(q('[data-free-qrkind="text"]'));
    fireEvent.change(v.getByLabelText('Text im Code (Etikett 1)'), { target: { value: 'Dies ist ein sehr langer Text, der viele Felder im QR-Code braucht und deshalb auf einem schmalen Band zu fein wird. '.repeat(2) } });
    expect(q('[data-free-density]').textContent).toMatch(/Zu fein|Knapp/);
  });
});

describe('Automatische Länge bei QR-Etiketten', () => {
  it('Text neben dem Code bleibt erhalten und nichts wird gestaucht', async () => {
    const { fitResolve } = await import('../print/autoLength');
    const { libraryTemplate, squeezeOf } = await import('../print/library');
    for (const mm of [12, 18, 24]) {
      const t = libraryTemplate(`lib-qr-frei-band${mm}`)!;
      const d = fitResolve(t, { text: 'https://beispiel.de/anleitung', zeile2: 'Anleitung Drucker', zeile3: 'Werkstatt' }, true);
      const txt = d.elements.filter((e) => e.type === 'text' && e.text.trim());
      expect(txt.length, `${mm} mm`).toBe(2);
      expect(squeezeOf(d)).toBe(1);
      for (const e of txt) expect(e.type === 'text' && e.w, `${mm} mm`).toBeGreaterThan(5);
      const qr = d.elements.find((e) => e.type === 'qr')!;
      expect(qr.type === 'qr' && qr.size).toBeGreaterThan(9);
      for (const e of d.elements) if (e.type === 'text' && e.w) expect(e.x + e.w, `${mm} mm`).toBeLessThanOrEqual(d.w + 0.01);
    }
  });
  it('nur Code, keine Zeile: Etikett ist kaum länger als der Code', async () => {
    const { fitResolve } = await import('../print/autoLength');
    const { libraryTemplate } = await import('../print/library');
    const d = fitResolve(libraryTemplate('lib-qr-frei-band12')!, { text: 'https://beispiel.de', zeile2: '', zeile3: '' }, true);
    expect(d.w).toBeLessThan(40);
    expect(d.elements.some((e) => e.type === 'qr')).toBe(true);
  });
});

describe('Länge fest, Seite von Symbol und QR-Code', () => {
  it('QR-Code rechts: Code steht rechts, Text links davon; links: umgekehrt', async () => {
    const { fitResolve } = await import('../print/autoLength');
    const { libraryTemplate } = await import('../print/library');
    const t = libraryTemplate('lib-qr-frei-band18')!, data = { text: 'https://beispiel.de', zeile2: 'Anleitung', zeile3: '' };
    const l = fitResolve(t, data, true, { side: 'links' }), r = fitResolve(t, data, true, { side: 'rechts' });
    const qx = (d: typeof l) => { const e = d.elements.find((x) => x.type === 'qr')!; return e.x + (e.type === 'qr' ? e.size : 0) / 2; };
    const tx = (d: typeof l) => d.elements.find((x) => x.type === 'text' && x.text === 'Anleitung')!.x;
    expect(qx(l)).toBeLessThan(l.w / 2); expect(qx(r)).toBeGreaterThan(r.w / 2);
    expect(tx(l)).toBeGreaterThan(qx(l)); expect(tx(r)).toBeLessThan(qx(r));
    expect(r.w).toBe(l.w);
    // alles bleibt auf dem Etikett
    for (const e of r.elements) if (e.type === 'text' && e.w) { expect(e.x).toBeGreaterThanOrEqual(0); expect(e.x + e.w).toBeLessThanOrEqual(r.w + 0.01); }
  });
  it('Symbol rechts', async () => {
    const { fitResolve } = await import('../print/autoLength');
    const { libraryTemplate } = await import('../print/library');
    const t = libraryTemplate('lib-frei1-band12')!;
    const l = fitResolve(t, { text: 'Steckdosen' }, true, { icon: 'steckdose', side: 'links' }), r = fitResolve(t, { text: 'Steckdosen' }, true, { icon: 'steckdose', side: 'rechts' });
    const ix = (d: typeof l) => d.elements.find((e) => e.type === 'image')!.x;
    expect(ix(l)).toBeLessThan(l.w / 2); expect(ix(r)).toBeGreaterThan(r.w / 2);
  });
  it('feste Länge: genau diese Länge, zu langer Text wird kleiner statt gequetscht', async () => {
    const { fitResolve } = await import('../print/autoLength');
    const { libraryTemplate, squeezeOf } = await import('../print/library');
    const t = libraryTemplate('lib-frei1-band12')!;
    const long = 'Werkzeugschrank mit Akkus und Ladegeräten';
    const auto = fitResolve(t, { text: long }, true), fix = fitResolve(t, { text: long }, false, { fixedLen: 40 });
    expect(fix.w).toBe(40);
    expect(auto.w).toBeGreaterThan(40);
    const size = (d: typeof fix) => (d.elements.find((e) => e.type === 'text')! as { size: number }).size;
    expect(size(fix)).toBeLessThan(size(auto));
    expect(squeezeOf(fix)).toBeLessThanOrEqual(1.001);
    const short = fitResolve(t, { text: 'A' }, false, { fixedLen: 60 });
    expect(short.w).toBe(60);
  });
  it('feste Länge mit Symbol bleibt insgesamt so lang wie gewählt', async () => {
    const { fitResolve } = await import('../print/autoLength');
    const { libraryTemplate } = await import('../print/library');
    const d = fitResolve(libraryTemplate('lib-frei1-band12')!, { text: 'Steckdosen Küche' }, false, { fixedLen: 50, icon: 'steckdose' });
    expect(Math.abs(d.w - 50)).toBeLessThan(1);
  });
  it('Oberfläche: Länge fest, Seite des QR-Codes wählbar', () => {
    localStorage.clear();
    const v = render(<MemoryRouter initialEntries={['/drucken?frei=1']}><PrintPage /></MemoryRouter>);
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    fireEvent.click(q('[data-free-mode="qr"]'));
    fireEvent.click(q('[data-free-qrkind="text"]'));
    fireEvent.change(v.getByLabelText('Text im Code (Etikett 1)'), { target: { value: 'Hallo' } });
    fireEvent.change(v.getByLabelText('Erste Zeile neben dem Code (Etikett 1)'), { target: { value: 'Test' } });
    const w0 = Number(q('[data-free-doc]').getAttribute('data-free-doc'));
    fireEvent.click(q('[data-auto-len]'));
    fireEvent.change(v.getByLabelText('Feste Länge'), { target: { value: '70' } });
    expect(Number(q('[data-free-doc]').getAttribute('data-free-doc'))).toBe(70);
    expect(w0).not.toBe(70);
    expect(q('[data-layout-side]').textContent).toContain('QR-Code');
    const svgX = () => (q('[data-free-doc] svg rect, [data-free-doc] svg image, [data-free-doc] svg path') as unknown as SVGElement).getAttribute('x');
    void svgX;
    fireEvent.click(q('[data-side="rechts"]'));
    expect(q('[data-side="rechts"]').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Vorlagen und Fertige Etiketten an einem Ort', () => {
  const page = (url: string) => render(<MemoryRouter initialEntries={[url]}><PrintPage /></MemoryRouter>);
  it('neue Band-Vorlagen: TZe-tauglich, Inhalt im bedruckbaren Streifen', async () => {
    const { PT_TAPES, safeMm } = await import('../print/ptouch');
    for (const id of ['lagerplatz18', 'raum18', 'ersatzteil12', 'inventar18', 'pruefung12']) {
      const t = BUILTIN.find((x) => x.id === `std-${id}`)!;
      expect(t, id).toBeTruthy(); expect(printableOnTze(t.doc), id).toBe(true);
      const tape = PT_TAPES.find((x) => x.kind === 'tze' && x.mm === t.doc.h)!;
      const lim = safeMm(tape), off = (t.doc.h - lim) / 2;
      for (const e of t.doc.elements) {
        const h = e.type === 'text' ? e.size * 0.3528 * 1.0 : e.type === 'qr' ? e.size : 0;
        expect(e.y + h, `${id} ${e.type}`).toBeLessThanOrEqual(off + lim + 0.6);
      }
    }
  });
  it('„Fertige Etiketten“ ist kein eigener Reiter mehr und keine eigene Ansicht – „Etikett drucken“ zeigt beides zusammen, mit Bild', () => {
    const v = page('/drucken');
    expect([...v.container.querySelectorAll('[role="tab"]')].some((e) => e.textContent!.includes('Fertige Etiketten'))).toBe(false);
    expect(v.container.querySelector('[data-print-view]')).toBeNull();
    expect(v.container.querySelector('[data-view="fertige"]')).toBeNull();
    expect(v.container.querySelector('[data-lib]')).toBeTruthy();
    expect(v.container.querySelector('.lib-preview svg, .lib-preview img')).toBeTruthy();
  });
  it('alte Adresse reiter=bibliothek zeigt dieselbe, nun einzige Übersicht', () => {
    const a = page('/drucken'), b = page('/drucken?reiter=bibliothek');
    expect(a.container.querySelectorAll('[data-lib]').length).toBe(b.container.querySelectorAll('[data-lib]').length);
  });
  it('eine eigene Vorlage erscheint mit echter Vorschau in derselben Übersicht und lässt sich direkt bearbeiten', async () => {
    const { templateStore } = await import('../print/templates');
    templateStore.set(() => [{ id: 'eigene-test-1', name: 'Eigene Testvorlage', group: 'Eigene Vorlagen', source: 'frei' as const, doc: { w: 50, h: 12, continuous: true, elements: [{ id: 'e1', type: 'text' as const, x: 1, y: 1, size: 10, text: '{{text}}', w: 48 }] } }]);
    const v = page('/drucken');
    const card = v.container.querySelector('[data-lib="eigene-test-1"]')!;
    expect(card).toBeTruthy();
    expect(card.querySelector('.lib-preview svg')).toBeTruthy();
    expect(card.querySelector('a[href*="reiter=editor"][href*="eigene-test-1"]')).toBeTruthy();
    templateStore.set(() => []);
  });
});
