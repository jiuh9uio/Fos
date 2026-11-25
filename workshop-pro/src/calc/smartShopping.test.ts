import { describe, expect, it } from 'vitest';
import type { ShopItem } from './shopping';
import { departmentOf, normalizeName, parseQuick, rowKey, smartPlan, smartText, storeSearchUrl, type SmartInput } from './smartShopping';

const it1 = (name: string, qty: number, unit = 'Stück', group = 'x', price?: number): ShopItem => ({ key: name, group, name, qty, unit, detail: '', price });
const base: SmartInput = { lists: [], manual: [], stock: [], useStock: true, reorder: true, prices: {} };

describe('Smarter Einkauf', () => {
  it('gleiche Artikel aus verschiedenen Vorhaben und Gruppen werden addiert – Schreibweise egal', () => {
    const plan = smartPlan({ ...base, lists: [
      { title: 'Wand 1', items: [it1('Schnellbauschrauben 3,5 × 25 mm', 242, 'Stück', 'Befestigung'), it1('Gipskartonplatte 12,5 mm', 6, 'Platten', 'Platten')] },
      { title: 'Decke 1', items: [it1('Schnellbauschrauben 3.5 x 25 mm', 300, 'Stk', 'Schrauben'), it1('Gipskartonplatte 12,5 mm', 9, 'Platten', 'Platten')] },
    ] });
    expect(plan.rows).toHaveLength(2);
    const s = plan.rows.find((r) => r.name.startsWith('Schnellbau'))!;
    expect(s.need).toBe(542);
    expect(s.sources).toEqual([{ title: 'Wand 1', qty: 242 }, { title: 'Decke 1', qty: 300 }]);
    expect(plan.merged).toBe(2);
    expect(plan.rows.find((r) => r.name.startsWith('Gips'))!.buy).toBe(15);
  });

  it('unterschiedliche Einheit oder Größe bleibt getrennt', () => {
    const plan = smartPlan({ ...base, lists: [{ title: 'A', items: [it1('Schraube 4 x 40', 10), it1('Schraube 4 x 50', 10), it1('Schraube 4 x 40', 1, 'Pakete')] }] });
    expect(plan.rows).toHaveLength(3);
    expect(rowKey('Schraube 4 × 40 mm', 'Stk.')).toBe(rowKey('schraube 4x40 mm', 'Stück'));
    expect(normalizeName('Dübel  8×40')).toBe('dübel 8x40');
  });

  it('Lager: nur der Bestand über dem Mindestbestand wird abgezogen; Fehlmengen kommen dazu', () => {
    const plan = smartPlan({ ...base,
      lists: [{ title: 'Schrank', items: [it1('Spanplattenschraube 4 x 40', 100), it1('Holzleim', 2, 'Flaschen')] }],
      stock: [{ name: 'Spanplattenschraube 4x40', unit: 'Stück', qty: 80, minQty: 20, price: 0.05 }, { name: 'Malerkrepp', unit: 'Rollen', qty: 1, minQty: 4, price: null }],
    });
    const s = plan.rows.find((r) => r.name.startsWith('Spanplatten'))!;
    expect(s.fromStock).toBe(60);
    expect(s.buy).toBe(40);
    expect(s.sum).toBeCloseTo(2, 6);
    expect(plan.savedByStock).toBeCloseTo(3, 6);
    const k = plan.rows.find((r) => r.name === 'Malerkrepp')!;
    expect(k.buy).toBe(3);
    expect(k.sources[0].title).toBe('Lager: Mindestbestand');
    const ohne = smartPlan({ ...base, useStock: false, reorder: false, lists: [{ title: 'Schrank', items: [it1('Spanplattenschraube 4 x 40', 100)] }], stock: [{ name: 'Spanplattenschraube 4x40', unit: 'Stück', qty: 80, minQty: 20, price: 0.05 }] });
    expect(ohne.rows[0].buy).toBe(100);
    expect(ohne.rows).toHaveLength(1);
  });

  it('Preise: Listenpreis vor gemerktem Preis; Summe und fehlende Preise', () => {
    const plan = smartPlan({ ...base, lists: [{ title: 'A', items: [it1('Silikon weiß', 2, 'Kartuschen', 'x', 6.5), it1('Acryl', 1, 'Kartuschen'), it1('Pinsel', 3)] }], prices: { [rowKey('Acryl', 'Kartuschen')]: 3 } });
    expect(plan.total).toBeCloseTo(16, 6);
    expect(plan.missingPrices).toBe(1);
  });

  it('Abteilungen: Reihenfolge wie im Markt, Schraube vor Platte, Kleber nicht bei Fliesen-Zubehör verloren', () => {
    expect(departmentOf('Spanplattenschraube 4 x 40')).toBe('Schrauben, Dübel & Beschläge');
    expect(departmentOf('Gipskartonplatte 12,5 mm')).toBe('Platten & Holz');
    expect(departmentOf('CW-Profil 75')).toBe('Profile & Metall');
    expect(departmentOf('Fugenspachtel')).toBe('Farbe, Putz & Spachtel');
    expect(departmentOf('Mineralwolle')).toBe('Dämmung & Dichtung');
    expect(departmentOf('Geschenkgutschein')).toBe('Sonstiges');
    const plan = smartPlan({ ...base, lists: [{ title: 'A', items: [it1('Fugenspachtel', 1, 'Säcke'), it1('Gipskartonplatte', 2, 'Platten'), it1('Dübel 8', 10)] }] });
    expect(plan.depts).toEqual(['Platten & Holz', 'Schrauben, Dübel & Beschläge', 'Farbe, Putz & Spachtel']);
    expect(smartText(plan)).toContain('☐ 2 Platten – Gipskartonplatte');
  });

  it('Schnelleingabe versteht Menge, Einheit und Name', () => {
    expect(parseQuick('3x Silikon weiß')).toEqual({ qty: 3, unit: 'Stück', name: 'Silikon weiß' });
    expect(parseQuick('2 Rollen Malerkrepp')).toEqual({ qty: 2, unit: 'Rollen', name: 'Malerkrepp' });
    expect(parseQuick('5 m Kabelkanal')).toEqual({ qty: 5, unit: 'm', name: 'Kabelkanal' });
    expect(parseQuick('2,5 kg Fugenmörtel grau')).toEqual({ qty: 2.5, unit: 'kg', name: 'Fugenmörtel grau' });
    expect(parseQuick('Pinsel')).toEqual({ qty: 1, unit: 'Stück', name: 'Pinsel' });
    expect(parseQuick('   ')).toBeNull();
  });

  it('Marktsuche: Websuche auf der Seite des Markts', () => {
    expect(storeSearchUrl('Dübel 8 mm', 'obi')).toBe('https://www.google.com/search?q=site%3Aobi.de%20D%C3%BCbel%208%20mm');
    expect(storeSearchUrl('Dübel', 'alle')).toContain('Baumarkt');
  });
});

describe('Lager mit doppelten Artikeln', () => {
  it('zählt den Bestand gleichnamiger Lagerartikel zusammen', async () => {
    const { smartPlan } = await import('./smartShopping');
    const plan = smartPlan({ lists: [{ title: 'Bad', items: [{ name: 'Silikon weiß', unit: 'Stück', qty: 5 }] }], manual: [], stock: [{ name: 'Silikon weiß', unit: 'Stück', qty: 2, minQty: 0, price: null }, { name: 'Silikon weiß', unit: 'Stück', qty: 2, minQty: 0, price: null }], useStock: true, reorder: false, prices: {} } as never);
    const row = plan.rows.find((r: { name: string }) => r.name === 'Silikon weiß')!;
    expect(row.fromStock).toBe(4);
    expect(row.buy).toBe(1);
  });
});
