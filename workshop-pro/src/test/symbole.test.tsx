// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { insertSymbol, SYMBOL_GROUPS } from '../print/symbols';
import { SymbolInput } from '../ui/SymbolInput';
import PrintPage from '../modules/PrintPage';

afterEach(() => { cleanup(); localStorage.clear(); });

describe('Symbole in Etikettentexten', () => {
  it('einfügen an der Schreibmarke; Kürzel mit Abstand zum Nachbartext', () => {
    expect(insertSymbol('UV 1', '⏚', 2, 2)).toEqual({ value: 'UV⏚ 1', caret: 3 });
    expect(insertSymbol('Herd', '400 V', 4, 4, true)).toEqual({ value: 'Herd 400 V', caret: 10 });
    expect(insertSymbol('abc', 'X', 1, 2)).toEqual({ value: 'aXc', caret: 2 });
    expect(insertSymbol('', 'PE', 0, 0, true).value).toBe('PE');
  });
  it('keine doppelten Zeichen; Blitz und Achtung in einfarbiger Textform', () => {
    const all = SYMBOL_GROUPS.flatMap((g) => g.items.map((s) => s.ch));
    expect(new Set(all).size).toBe(all.length);
    expect(all).toContain('⚡︎');
    expect(all).toContain('⚠︎');
  });
  it('Feld mit Knopf: Auswahl öffnen, Zeichen landet im Text', () => {
    function Box() { const [v, setV] = useState('Küche'); return <SymbolInput ariaLabel="Text" value={v} onChange={setV} />; }
    const v = render(<Box />);
    expect(v.container.querySelector('[data-sym-palette]')).toBeNull();
    fireEvent.click(v.container.querySelector('[data-sym-toggle]')!);
    fireEvent.click(v.container.querySelector('[data-sym="L1"]')!);
    fireEvent.click(v.getByLabelText('Erde einfügen'));
    expect((v.getByLabelText('Text') as HTMLInputElement).value).toBe('Küche L1⏚');
  });
  it('Schnelldruck einer freien Vorlage: Symbol erscheint in der Vorschau', () => {
    const v = render(<MemoryRouter initialEntries={['/drucken?vorlage=lib-verteiler-band24']}><PrintPage /></MemoryRouter>);
    fireEvent.click(v.container.querySelector('[data-sym-toggle]')!);
    fireEvent.click(v.container.querySelector('[data-sym="⏚"]')!);
    expect(v.container.querySelector('[data-label-preview]')!.innerHTML).toContain('⏚');
  });
});
