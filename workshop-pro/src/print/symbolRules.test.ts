import { describe, expect, it } from 'vitest';
import { CATEGORIES, LIBRARY } from './library';
import { symbolRule } from './symbolRules';
import { BUILTIN } from './templates';

describe('Symbole je Etiketten-Kategorie', () => {
  it('Schaltzeichen nur bei Elektro und bei den freien, allgemeinen Etiketten', () => {
    const withIcon = [...CATEGORIES, 'Eigene Vorlagen'].filter((c) => symbolRule(c).icon);
    expect(withIcon).toEqual(['Elektro', 'Versand & Allgemein', 'Eigene Vorlagen']);
  });
  it('Schrauben, Lager, Räume, Sanitär: nur Pfeile und Maße – keine Elektro-Zeichen', () => {
    for (const c of ['Schrauben & Befestigung', 'Lager & Ordnung', 'Räume & Gebäude', 'Sanitär, Heizung & Kühlung']) expect(symbolRule(c)).toEqual({ icon: false, groups: ['pfeile', 'zeichen'] });
  });
  it('Geräte, Prüfung, Sicherheit: Elektro-Zeichen (Spannung, Achtung), aber keine Kürzel wie L1 oder FI', () => {
    for (const c of ['Geräte & Maschinen', 'Prüfung & Wartung', 'Sicherheit & Hinweise']) expect(symbolRule(c)).toEqual({ icon: false, groups: ['elektro', 'pfeile', 'zeichen'] });
  });
  it('jede Vorlage gehört zu einer Kategorie mit Regel', () => {
    const known = new Set<string>(CATEGORIES);
    for (const t of [...LIBRARY, ...BUILTIN]) expect(known.has(t.group), t.id).toBe(true);
  });
});
