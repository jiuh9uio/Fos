import { describe, expect, it, beforeEach } from 'vitest';
import { CATALOG, DEPTS, UNITS, searchCatalog } from '../data/bauCatalog';
import { ROWS as EXTRA_A } from '../data/catalog/extraA';
import { ROWS as EXTRA_B } from '../data/catalog/extraB';
import { ROWS as EXTRA_C } from '../data/catalog/extraC';
import { addShop, allShops, removeShop, SHOP_PRESETS, shopsStore } from '../store/shops';
import { imageSearchUrl } from '../store/productImages';
import { screwShopName } from '../modules/ShopLists';
import { SCREW_PRESETS } from '../print/screwPresets';

describe('Einkaufs-Katalog: Beschreibungen und neue Artikel', () => {
  it('jeder allgemeine Artikel hat eine eigene Beschreibung', () => {
    const ohne = CATALOG.filter((i) => !i.brand && !i.desc).map((i) => i.name);
    expect(ohne).toEqual([]);
  });
  it('Markenprodukte nennen die Marke und beschreiben die Gruppe', () => {
    const brands = CATALOG.filter((i) => i.brand);
    expect(brands.length).toBeGreaterThan(100);
    for (const i of brands) expect(i.desc?.startsWith(`Markenprodukt von ${i.brand}.`)).toBe(true);
    expect(brands.filter((i) => i.desc === `Markenprodukt von ${i.brand}.`).map((i) => `${i.dept}|${i.sub}`)).toEqual([]);
  });
  it('Beschreibungen sind kurz, einzeilig und ohne Normnummern oder Preise', () => {
    for (const i of CATALOG.filter((x) => !x.brand)) {
      expect(i.desc!.length, i.name).toBeLessThanOrEqual(130);
      expect(i.desc, i.name).not.toMatch(/\n|€|\bDIN\b|\bISO\b|\bEN \d/);
    }
  });
  it('die zusätzlichen Artikel sind alle im Katalog, eindeutig und mit bekannter Abteilung und Einheit', () => {
    const rows = [...EXTRA_A, ...EXTRA_B, ...EXTRA_C].flatMap(([dept, , text]) => text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ({ dept, name: l.split('|')[0].trim(), unit: l.split('|')[1]?.trim() })));
    expect(rows.length).toBeGreaterThan(250);
    for (const r of rows) {
      expect(DEPTS as readonly string[], r.name).toContain(r.dept);
      expect(UNITS as readonly string[], r.name).toContain(r.unit);
      expect(CATALOG.filter((i) => i.name === r.name).length, r.name).toBe(1);
    }
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
  });
  it('die Suche findet neue Artikel samt Beschreibung', () => {
    const hit = searchCatalog('Toilettenpapier', 3)[0];
    expect(hit?.name).toBe('Toilettenpapier');
    expect(hit?.desc).toBeTruthy();
  });
});

describe('Läden', () => {
  beforeEach(() => shopsStore.set([]));
  it('Vorschläge enthalten Würth, Leitermann, FEGA & Schmitt und Internet', () => {
    const n = SHOP_PRESETS.map((p) => p.name);
    for (const x of ['Würth', 'Leitermann', 'FEGA & Schmitt', 'Internet', 'OBI']) expect(n).toContain(x);
  });
  it('eigener Laden: anlegen, keine Dubletten, löschen', () => {
    expect(addShop('  Baustoff   Meier ')).toBe('Baustoff Meier');
    expect(addShop('baustoff meier')).toBe('Baustoff Meier');
    expect(addShop('würth')).toBe('Würth');
    expect(addShop('   ')).toBe('');
    expect(shopsStore.get()).toEqual(['Baustoff Meier']);
    expect(allShops(shopsStore.get()).at(-1)).toBe('Baustoff Meier');
    removeShop('Baustoff Meier');
    expect(shopsStore.get()).toEqual([]);
  });
});

describe('Bild und Schraube', () => {
  it('Bildersuche öffnet nur eine Suchadresse mit dem Artikelnamen', () => {
    expect(imageSearchUrl('Dübel 8 mm')).toBe('https://www.google.com/search?tbm=isch&q=D%C3%BCbel%208%20mm');
  });
  it('Schrauben-Auswahl ergibt einen lesbaren Namen', () => {
    const p = SCREW_PRESETS.find((x) => x.id === 'spanplatte')!;
    const name = screwShopName({ preset: p, sel: [{ d: 4, l: 40 }], head: 'Senkkopf', drive: { id: 'TX', n: 20 } });
    expect(name).toContain(p.name);
    expect(name).toContain('Senkkopf');
    expect(name).toMatch(/4.*40/);
    expect(name).toMatch(/20$/);
    expect(screwShopName({ preset: p, sel: [], head: '' })).toBe(p.name);
  });
});

import { commonsCredit, commonsSearchUrl, parseCommons } from '../data/commonsImages';
import { productCreditStore, productImageStore, removeProductImage, setOwnProductImage, setProductImageFrom } from '../store/productImages';

describe('Bildersuche Wikimedia Commons', () => {
  it('Suchadresse nutzt die dokumentierten Parameter', () => {
    const u = new URL(commonsSearchUrl(' Dübel '));
    expect(u.origin + u.pathname).toBe('https://commons.wikimedia.org/w/api.php');
    expect(u.searchParams.get('origin')).toBe('*');
    expect(u.searchParams.get('generator')).toBe('search');
    expect(u.searchParams.get('gsrsearch')).toBe('filetype:bitmap Dübel');
    expect(u.searchParams.get('gsrnamespace')).toBe('6');
    expect(u.searchParams.get('prop')).toBe('imageinfo');
  });
  it('liest Treffer in Suchreihenfolge und verwirft fremde Adressen', () => {
    const json = { query: { pages: {
      2: { title: 'File:Wall_plug.jpg', index: 2, imageinfo: [{ thumburl: 'https://upload.wikimedia.org/a/320px-b.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:b.jpg', mime: 'image/jpeg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' }, Artist: { value: '<a href="x">Erika &amp; Max</a>' } } }] },
      1: { title: 'File:Erster.png', index: 1, imageinfo: [{ thumburl: 'https://upload.wikimedia.org/a/320px-a.png', descriptionurl: 'https://commons.wikimedia.org/wiki/File:a.png', mime: 'image/png', extmetadata: {} }] },
      3: { title: 'File:Fremd.jpg', index: 3, imageinfo: [{ thumburl: 'https://example.org/x.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:x.jpg', mime: 'image/jpeg' }] },
      4: { title: 'File:Film.ogv', index: 4, imageinfo: [{ thumburl: 'https://upload.wikimedia.org/a/f.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:f.ogv', mime: 'video/ogg' }] },
    } } };
    const hits = parseCommons(json);
    expect(hits.map((h) => h.title)).toEqual(['Erster', 'Wall plug']);
    expect(hits[1].artist).toBe('Erika & Max');
    expect(commonsCredit(hits[1])).toBe('Bild: Erika & Max · CC BY-SA 4.0 · Wikimedia Commons');
    expect(commonsCredit(hits[0])).toBe('Bild: unbekannt · Wikimedia Commons');
    expect(parseCommons(null)).toEqual([]);
    expect(parseCommons({ batchcomplete: '' })).toEqual([]);
  });
  it('Quelle wird mit dem Bild gespeichert und mit ihm entfernt; eigenes Foto hat keine Quelle', () => {
    productImageStore.set({}); productCreditStore.set({});
    setProductImageFrom('duebel', 'data:image/jpeg;base64,AA', { text: 'Bild: X · Wikimedia Commons', page: 'https://commons.wikimedia.org/wiki/File:x.jpg' });
    expect(productCreditStore.get().duebel?.text).toContain('Wikimedia Commons');
    setOwnProductImage('duebel', 'data:image/jpeg;base64,BB');
    expect(productImageStore.get().duebel).toBe('data:image/jpeg;base64,BB');
    expect(productCreditStore.get().duebel).toBeUndefined();
    setProductImageFrom('duebel', 'data:image/jpeg;base64,AA', { text: 't', page: 'https://commons.wikimedia.org/wiki/File:x.jpg' });
    removeProductImage('duebel');
    expect(productImageStore.get().duebel).toBeUndefined();
    expect(productCreditStore.get().duebel).toBeUndefined();
  });
});
