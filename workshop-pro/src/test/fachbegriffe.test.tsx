import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { termFor, GLOSSARY } from '../data/glossary';
import { Field, Stat } from '../ui/components';

const t = (l: string) => termFor(l)?.term;

describe('Fachbegriffe erkennen', () => {
  it('findet den passenden Begriff', () => {
    expect(t('Eigener Kernlochbohrer (optional)')).toBe('Kernloch');
    expect(t('Nutzbare Gewindetiefe')).toBe('Nutzbare Gewindetiefe');
    expect(t('Gewindetiefe Bolzen h3')).toBe('Gewindetiefe');
    expect(t('Betriebsstrom Ib')).toBe('Betriebsstrom');
    expect(t('Leistungsfaktor cos φ')).toMatch(/cos φ/);
    expect(t('Schleifenimpedanz Zs')).toBe('Schleifenimpedanz');
    expect(t('Steigung P')).toBe('Steigung');
  });
  it('setzt kein Fragezeichen, wo das Wort etwas anderes meint', () => {
    expect(t('Hersteller')).toBeUndefined();
    expect(t('Länge')).toBeUndefined();
    expect(t('PE-Folie')).toBeUndefined();
    expect(t('PE-X / PE – ca. 0,18')).toBeUndefined();
    expect(t('Rohrreibungszahl λ')).toBeUndefined();
    expect(t('Klemmen & Crimpen')).toBeUndefined();
    expect(t('Feder – Kraft, Arbeit, Schaltungen')).toBeUndefined();
    expect(t('Schnittbreite am Parallelanschlag')).toBeUndefined();
    expect(t('Belastbarkeit des Widerstands mindestens')).toBeUndefined();
    expect(t('Beton netto')).toBeUndefined();
    expect(t('Steigung / Gefälle')).toBe('Gefälle');
    expect(t('Treppe: Steigungen und Schrittmaß')).toBe('Steigung (Treppe)');
    expect(t('Zuschlag Fugenmörtel')).toBe('Zuschlag (Material)');
  });
  it('jede Erklärung ist ein ganzer Satz ohne Platzhalter', () => {
    for (const g of GLOSSARY) {
      expect(g.text.length, g.term).toBeGreaterThan(20);
      expect(g.text, g.term).not.toMatch(/\{\{|TODO/);
    }
  });
});

describe('Fragezeichen an Feldern und Ergebnissen', () => {
  it('öffnet die Erklärung per Klick und schließt mit Escape', () => {
    render(<div><Field label="Steigung P"><input /></Field><Stat label="Hersteller" value="x" /></div>);
    const q = screen.getAllByRole('button', { name: /Was bedeutet/ });
    expect(q).toHaveLength(1);
    expect(document.querySelector('[data-term-pop]')).toBeNull();
    fireEvent.click(q[0]);
    const pop = document.querySelector('[data-term-pop]');
    expect(pop?.textContent).toMatch(/ganzen Umdrehung/);
    expect(q[0].getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.querySelector('[data-term-pop]')).toBeNull();
  });
  it('die Beschriftung gehört weiter zum Eingabefeld', () => {
    render(<Field label="Schutzklasse"><select data-sel><option>I</option></select></Field>);
    expect(screen.getByLabelText('Schutzklasse')).toBe(document.querySelector('[data-sel]'));
    const q = screen.getByRole('button', { name: /Schutzklasse/ });
    fireEvent.keyDown(q, { key: 'Enter' });
    expect(document.querySelector('[data-term-pop]')?.textContent).toMatch(/doppelt isoliert/);
  });
  it('Klick aufs Fragezeichen verändert das Eingabefeld nicht', () => {
    render(<Field label="Verlegeart"><input type="checkbox" data-cb /></Field>);
    const cb = document.querySelector('[data-cb]') as HTMLInputElement;
    fireEvent.click(screen.getByRole('button', { name: /Verlegeart/ }));
    expect(cb.checked).toBe(false);
  });
});
