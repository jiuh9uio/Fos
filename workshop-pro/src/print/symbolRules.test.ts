import { describe, expect, it } from 'vitest';
import { ICONS, iconOf, iconSvg, withIcon } from './icons';
import { exampleData } from './examples';
import { CATEGORIES, DESIGNS, LIBRARY, SUBCATS, designOf } from './library';
import { resolve } from './model';
import { effectiveIcon, symbolRule } from './symbolRules';
import { SYMBOL_GROUPS } from './symbols';
import { BUILTIN } from './templates';

describe('Symbole je Etiketten-Kategorie', () => {
  it('gezeichnete Symbole: Schaltzeichen nur bei Elektro, Netzwerk-Symbole nur bei Netzwerk & IT, beides bei den freien Etiketten', () => {
    const by = Object.fromEntries([...CATEGORIES, 'Eigene Vorlagen'].map((c) => [c, symbolRule(c).icons.join('+')]));
    expect(by).toMatchObject({ Elektro: 'elektro', 'Netzwerk & IT': 'netz', 'Versand & Allgemein': 'elektro+netz', 'Eigene Vorlagen': 'elektro+netz', 'Schrauben & Befestigung': '', 'Lager & Ordnung': '', 'Geräte & Maschinen': '' });
    for (const c of CATEGORIES) expect(symbolRule(c).icon).toBe(symbolRule(c).icons.length > 0);
  });
  it('Schrauben, Lager, Räume, Sanitär: nur Pfeile und Maße – keine Elektro- oder Netzwerk-Zeichen', () => {
    for (const c of ['Schrauben & Befestigung', 'Lager & Ordnung', 'Räume & Gebäude', 'Sanitär, Heizung & Kühlung']) expect(symbolRule(c).groups).toEqual(['pfeile', 'zeichen']);
  });
  it('Geräte, Prüfung, Sicherheit: Elektro-Zeichen (Spannung, Achtung), aber keine Kürzel; Netzwerk: Netzwerk-Kürzel statt L1/FI', () => {
    for (const c of ['Geräte & Maschinen', 'Prüfung & Wartung', 'Sicherheit & Hinweise']) expect(symbolRule(c).groups).toEqual(['elektro', 'pfeile', 'zeichen']);
    expect(symbolRule('Netzwerk & IT').groups).toEqual(['netz', 'pfeile', 'zeichen']);
    expect(symbolRule('Elektro').groups).not.toContain('netz');
    expect(SYMBOL_GROUPS.find((g) => g.id === 'netz')!.items.map((i) => i.ch)).toEqual(expect.arrayContaining(['LAN', 'WLAN', 'VLAN', 'PoE']));
  });
  it('jede Vorlage gehört zu einer Kategorie mit Regel', () => {
    const known = new Set<string>(CATEGORIES);
    for (const t of [...LIBRARY, ...BUILTIN]) expect(known.has(t.group), t.id).toBe(true);
  });
  it('vorgewähltes Symbol: gilt, bis etwas anderes oder „ohne“ gewählt ist', () => {
    expect(effectiveIcon(undefined, 'server')).toBe('server');
    expect(effectiveIcon('switch', 'server')).toBe('switch');
    expect(effectiveIcon('ohne', 'server')).toBe('');
    expect(effectiveIcon(undefined, undefined)).toBe('');
  });
});

describe('Netzwerk & IT', () => {
  const net = DESIGNS.filter((d) => d.cat === 'Netzwerk & IT');
  it('Netzwerk-Symbole: eindeutig, gültiges SVG ohne Fremdinhalte', () => {
    const ids = ICONS.filter((i) => i.group === 'netz').map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(['router', 'switch', 'server', 'wlan', 'patchfeld', 'netzdose', 'firewall', 'nas', 'usv', 'schrank']));
    expect(new Set(ICONS.map((i) => i.id)).size).toBe(ICONS.length);
    for (const i of ICONS) { expect(iconSvg(i).split('<svg').length, i.id).toBe(2); expect(iconSvg(i)).not.toMatch(/href|script|<image/); }
  });
  it('Vorlagen: Server, Switch, Router … mit fertiger Überschrift, Beispiel in jedem Feld und vorhandenem Symbol', () => {
    expect(net.map((d) => d.id)).toEqual(expect.arrayContaining(['net-server', 'net-switch', 'net-router', 'net-ap', 'net-firewall', 'net-nas', 'net-usv', 'net-schrank', 'netzwerk', 'net-port', 'net-patchkabel', 'net-vlan', 'net-wlan-qr']));
    expect(net.find((d) => d.id === 'net-server')).toMatchObject({ head: 'SERVER', icon: 'server' });
    for (const d of net) {
      if (d.icon) expect(iconOf(d.icon)?.group, d.id).toBe('netz');
      for (const h of Object.values(d.hints ?? {})) expect(h, d.id).toMatch(/z\. B\. /);
      expect(d.twin && d.icon, d.id).toBeFalsy();
    }
    // jede Vorlage steht in genau einer Unterkategorie
    const listed = SUBCATS['Netzwerk & IT']!.flatMap((s) => s.designs);
    expect([...listed].sort()).toEqual(net.map((d) => d.id).sort());
    expect(SUBCATS.Elektro!.flatMap((s) => s.designs)).not.toContain('netzwerk');
  });
  it('Beispiel-Vorschau ohne offene Platzhalter; Symbol passt auf jedes Format', () => {
    for (const t of LIBRARY.filter((x) => x.group === 'Netzwerk & IT')) {
      const d = designOf(t.id)!.design, doc = resolve(d.icon ? withIcon(t.doc, d.icon) : t.doc, exampleData(t));
      expect(JSON.stringify(doc), t.id).not.toContain('{{');
      for (const e of doc.elements) if (e.type === 'image') { expect(e.x, t.id).toBeGreaterThanOrEqual(0); expect(e.y + e.h, t.id).toBeLessThanOrEqual(doc.h + 0.01); }
    }
  });
  it('WLAN-QR: Inhalt im WIFI-Format aus Name und Passwort', () => {
    const t = LIBRARY.find((x) => x.id === 'lib-net-wlan-qr-e62x29')!;
    const qr = resolve(t.doc, { text: 'Werkstatt-Gast', zeile2: 'geheim123' }).elements.find((e) => e.type === 'qr') as { data: string };
    expect(qr.data).toBe('WIFI:T:WPA;S:Werkstatt-Gast;P:geheim123;;');
  });
});
