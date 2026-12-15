import { describe, expect, it } from 'vitest';
import { parseDims, recognizeProject } from '../calc/projectIntent';

const top = (t: string) => recognizeProject(t).matches[0]?.opt.id;

describe('Projekt aus freiem Text erkennen', () => {
  it('erkennt typische Vorhaben', () => {
    expect(top('Im Bad das Abwasserrohr verkleiden')).toBe('koffer');
    expect(top('Ich will eine Verkofferung bauen')).toBe('koffer');
    expect(top('Kleiderschrank aus Spanplatte bauen, 80 breit')).toBe('schrank');
    expect(top('Bücherregal für das Wohnzimmer')).toBe('regal');
    expect(top('Wasserhahn in der Küche tropft')).toBe('sanitaer-reparatur');
    expect(top('Neuen Laminat im Schlafzimmer und Wände streichen')).toBe('raum');
    expect(top('Steckdose tauschen')).toBe('schalter');
    expect(top('Holzterrasse mit WPC Dielen')).toBe('terrasse');
    expect(top('Gipskarton zuschneiden')).toBe('gipskarton');
  });
  it('erkennt Arbeiten im Raum', () => {
    const r = recognizeProject('Wohnzimmer: Laminat neu, tapezieren, neue Fußleisten');
    expect(r.works).toEqual(expect.arrayContaining(['boden', 'tapete', 'sockel']));
  });
  it('liest Maße mit Einheiten', () => {
    expect(parseDims('80 x 200 x 60 cm').list).toEqual([800, 2000, 600]);
    expect(parseDims('2,5 m hoch').named.height).toBe(2500);
    expect(parseDims('breite 600 mm').named.width).toBe(600);
    expect(parseDims('mit 4 Böden und zwei Türen').named).toMatchObject({ shelves: 4, doors: 2 });
  });
  it('ordnet Koffermaße als Breite × Tiefe × Länge', () => {
    const r = recognizeProject('Rohr verkleiden 30 x 25 cm, 2,5 m hoch');
    expect(r.dims).toMatchObject({ width: 300, depth: 250, length: 2500 });
  });
  it('findet vorhandene Räume', () => {
    expect(recognizeProject('Steckdose im Gästebad', [{ id: 'r1', name: 'Küche' }, { id: 'r2', name: 'Gästebad' }]).roomId).toBe('r2');
  });
  it('erfindet nichts: ohne Treffer leer, ohne Maße keine Maße', () => {
    const r = recognizeProject('Hallo');
    expect(r.matches).toEqual([]);
    expect(r.dims).toEqual({});
    expect(r.dimText).toBe('');
  });
});
