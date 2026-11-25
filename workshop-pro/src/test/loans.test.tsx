import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  activeLoans, addDaysTo, dayOf, availability, dueFromChoice, historyForItem, historyForPerson, isOverdue, nameSuggestions, overdueLoans, people, searchItems,
  type Loan, type LoanDb, type LoanItem,
} from '../calc/loans';
import LoansPage from '../modules/LoansPage';
import { addItem, issueLoan, loanStore, normalizeLoans, returnLoan, markFound } from '../store/loans';

afterEach(() => { cleanup(); localStorage.clear(); loanStore.set({ items: [], loans: [] }); });

const item = (p: Partial<LoanItem> & { id: string }): LoanItem => ({ kind: 'schluessel', name: p.id, code: '', copies: 1, place: '', note: '', createdAt: '2026-01-01T00:00:00Z', ...p });
const loan = (p: Partial<Loan> & { id: string; itemId: string }): Loan => ({ qty: 1, to: 'Elektro Huber', purpose: '', issuedAt: '2026-11-20T08:00:00Z', due: '', ...p });

describe('Ausleihe: Logik', () => {
  it('Rückgabetag aus den Knöpfen, auch über Monatsgrenzen', () => {
    expect(dueFromChoice('heute', '2026-11-30')).toBe('2026-11-30');
    expect(dueFromChoice('morgen', '2026-11-30')).toBe('2026-12-01');
    expect(dueFromChoice('woche', '2026-12-28')).toBe('2027-01-04');
    expect(dueFromChoice('datum', '2026-11-30', '2026-12-24')).toBe('2026-12-24');
    expect(dueFromChoice('datum', '2026-11-30', 'quatsch')).toBe('');
    expect(dueFromChoice('offen', '2026-11-30')).toBe('');
    expect(addDaysTo('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('verfügbare Exemplare: unterwegs und verloren zählen nicht mit', () => {
    const k = item({ id: 'k104', copies: 3 });
    const loans = [loan({ id: 'a', itemId: 'k104', qty: 2 }), loan({ id: 'b', itemId: 'k104', returnedAt: '2026-11-21T10:00:00Z', outcome: 'ok' }), loan({ id: 'c', itemId: 'k104', returnedAt: '2026-11-21T10:00:00Z', outcome: 'verloren' }), loan({ id: 'd', itemId: 'x' })];
    expect(availability(k, loans)).toEqual({ total: 3, out: 2, lost: 1, free: 0 });
    expect(availability(k, loans.slice(1))).toEqual({ total: 3, out: 0, lost: 1, free: 2 });
  });

  it('überfällig erst nach dem geplanten Tag, Überfällige oben, offene nie überfällig', () => {
    const db: LoanDb = {
      items: [item({ id: 'k1' }), item({ id: 'k2' }), item({ id: 'k3' }), item({ id: 'k4' })],
      loans: [
        loan({ id: 'heute', itemId: 'k1', due: '2026-11-25' }),
        loan({ id: 'alt', itemId: 'k2', due: '2026-11-20' }),
        loan({ id: 'offen', itemId: 'k3', due: '' }),
        loan({ id: 'gestern', itemId: 'k4', due: '2026-11-24' }),
        loan({ id: 'zurueck', itemId: 'k4', due: '2026-11-01', returnedAt: '2026-11-02T10:00:00Z', outcome: 'ok' }),
      ],
    };
    expect(isOverdue(db.loans[0], '2026-11-25')).toBe(false);
    expect(isOverdue(db.loans[0], '2026-11-26')).toBe(true);
    expect(activeLoans(db, '2026-11-25').map((a) => a.loan.id)).toEqual(['alt', 'gestern', 'heute', 'offen']);
    const od = overdueLoans(db, '2026-11-25');
    expect(od.map((a) => [a.loan.id, a.days])).toEqual([['alt', 5], ['gestern', 1]]);
  });

  it('Verlauf je Gegenstand und je Person (Schreibweise egal), neueste zuerst', () => {
    const loans = [
      loan({ id: '1', itemId: 'k1', to: 'Elektro Huber', issuedAt: '2026-11-01T08:00:00Z' }),
      loan({ id: '2', itemId: 'k2', to: 'elektro  huber ', issuedAt: '2026-11-10T08:00:00Z' }),
      loan({ id: '3', itemId: 'k1', to: 'Frau Klein', issuedAt: '2026-11-05T08:00:00Z' }),
    ];
    expect(historyForItem(loans, 'k1').map((l) => l.id)).toEqual(['3', '1']);
    expect(historyForPerson(loans, 'ELEKTRO HUBER').map((l) => l.id)).toEqual(['2', '1']);
    expect(people(loans).map((p) => [p.name, p.count])).toEqual([['elektro huber', 2], ['Frau Klein', 1]]);
  });

  it('Namensvorschläge nach Häufigkeit und Aktualität', () => {
    const now = new Date('2026-11-25T12:00:00Z');
    const loans = [
      // früher oft, aber lange her
      ...[1, 2, 3].map((i) => loan({ id: `alt${i}`, itemId: 'k', to: 'Maler Schmidt', issuedAt: '2026-06-0' + i + 'T08:00:00Z' })),
      // zweimal in dieser Woche
      loan({ id: 'n1', itemId: 'k', to: 'Elektro Huber', issuedAt: '2026-11-23T08:00:00Z' }),
      loan({ id: 'n2', itemId: 'k', to: 'Elektro Huber', issuedAt: '2026-11-24T08:00:00Z' }),
      // einmal gestern
      loan({ id: 'n3', itemId: 'k', to: 'Frau Klein', issuedAt: '2026-11-24T09:00:00Z' }),
      loan({ id: 'leer', itemId: 'k', to: '  ' }),
    ];
    expect(nameSuggestions(loans, now)).toEqual(['Elektro Huber', 'Frau Klein', 'Maler Schmidt']);
    expect(nameSuggestions(loans, now, 1)).toEqual(['Elektro Huber']);
  });

  it('Suche über Bezeichnung, Nummer, Ort, Art und Zusatz (z. B. Raumname)', () => {
    const items = [item({ id: 'a', name: 'Zimmer 104', code: '104-A', place: 'Kasten Haken 4' }), item({ id: 'b', name: 'Heizungsraum', kind: 'general' }), item({ id: 'c', name: 'Bohrhammer', kind: 'werkzeug' })];
    expect(searchItems(items, '104').map((i) => i.id)).toEqual(['a']);
    expect(searchItems(items, 'haken').map((i) => i.id)).toEqual(['a']);
    expect(searchItems(items, 'generalschlussel').map((i) => i.id)).toEqual(['b']);
    expect(searchItems(items, 'keller', (i) => (i.id === 'b' ? 'Keller' : '')).map((i) => i.id)).toEqual(['b']);
    expect(searchItems(items, '').map((i) => i.id)).toEqual(['c', 'b', 'a']);
  });

  it('defekte gespeicherte Daten werden bereinigt', () => {
    const db = normalizeLoans({
      items: [{ id: 'k', name: 'Zimmer 1', kind: 'quatsch', copies: -3 }, { name: 'ohne id' }, null],
      loans: [{ id: 'l', itemId: 'k', to: 'X', qty: 'viele', due: '32.13.2026', signature: 'javascript:alert(1)' }, { id: 'waise', itemId: 'gibtsnicht', to: 'Y' }, { id: 'r', itemId: 'k', to: 'Z', returnedAt: '2026-11-01T00:00:00Z', outcome: 'egal' }],
    });
    expect(db.items).toHaveLength(1);
    expect(db.items[0]).toMatchObject({ kind: 'sonstiges', copies: 1, code: '', place: '' });
    expect(db.loans.map((l) => l.id)).toEqual(['l', 'r']);
    expect(db.loans[0]).toMatchObject({ qty: 1, due: '', signature: undefined, purpose: '' });
    expect(db.loans[1].outcome).toBe('ok');
    expect(normalizeLoans('kaputt')).toEqual({ items: [], loans: [] });
  });

  it('Store: ausgeben, verloren melden, wiedergefunden', () => {
    const k = addItem({ kind: 'schluessel', name: ' Zimmer 104 ', copies: 2 });
    expect(k.name).toBe('Zimmer 104');
    expect(() => addItem({ kind: 'schluessel', name: '  ' })).toThrow();
    expect(() => issueLoan({ itemId: k.id, to: ' ' })).toThrow();
    const l = issueLoan({ itemId: k.id, to: 'Frau  Klein', due: '2026-11-30' });
    expect(l.to).toBe('Frau Klein');
    returnLoan(l.id, 'verloren', 'im Park verloren');
    expect(availability(loanStore.get().items[0], loanStore.get().loans)).toMatchObject({ free: 1, lost: 1 });
    markFound(l.id);
    expect(availability(loanStore.get().items[0], loanStore.get().loans)).toMatchObject({ free: 2, lost: 0 });
    expect(JSON.parse(localStorage.getItem('wp.loans')!).loans[0].returnNote).toContain('wiedergefunden');
  });
});

describe('Ausleihe: Oberfläche', () => {
  it('Schlüssel anlegen, ausgeben, überfällig rot oben, mit einem Tipp zurücknehmen', () => {
    const { container, getByRole, getByPlaceholderText, getByText } = render(<MemoryRouter><LoansPage /></MemoryRouter>);
    // leerer Bestand: Formular ist direkt offen
    fireEvent.click(getByRole('button', { name: 'Schlüssel' }));
    fireEvent.change(getByPlaceholderText(/Zimmer 104, Heizungsraum/), { target: { value: 'Zimmer 104' } });
    fireEvent.change(getByPlaceholderText(/Schlüsselkasten/), { target: { value: 'Kasten Haken 4' } });
    fireEvent.click(getByRole('button', { name: 'Ein Exemplar mehr' }));
    fireEvent.click(getByRole('button', { name: 'Ein Exemplar mehr' }));
    fireEvent.click(getByRole('button', { name: /In den Bestand/ }));
    expect(loanStore.get().items[0]).toMatchObject({ name: 'Zimmer 104', copies: 3, place: 'Kasten Haken 4', kind: 'schluessel' });
    expect(within(container.querySelector('[data-stock="Zimmer 104"]') as HTMLElement).getByText('3/3')).toBeTruthy();

    // ausgeben
    fireEvent.click(getByRole('tab', { name: 'Ausgeben' }));
    fireEvent.click(container.querySelector('[data-item="Zimmer 104"]')!);
    fireEvent.change(getByRole('textbox', { name: 'An wen' }), { target: { value: 'Elektro Huber' } });
    fireEvent.click(getByRole('button', { name: 'Reparatur' }));
    fireEvent.click(getByRole('button', { name: 'Morgen' }));
    fireEvent.click(getByRole('button', { name: /Zimmer 104 ausgeben an Elektro Huber/ }));
    const issued = loanStore.get().loans[0];
    expect(issued).toMatchObject({ to: 'Elektro Huber', purpose: 'Reparatur', qty: 1, signature: undefined });
    expect(issued.due).toBe(dueFromChoice('morgen', dayOf()));
    expect(container.querySelector('[data-loan="Zimmer 104"]')).not.toBeNull();
    expect(container.querySelector('.loan-row.overdue')).toBeNull();

    // ein zweiter, älterer Ausgabe-Eintrag wird überfällig und rutscht nach oben
    act(() => { issueLoan({ itemId: issued.itemId, to: 'Maler Schmidt', due: '2020-01-01', at: '2019-12-30T08:00:00Z' }); });
    const rows = container.querySelectorAll('.loan-row');
    expect(rows).toHaveLength(2);
    expect(rows[0].classList.contains('overdue')).toBe(true);
    expect(rows[0].textContent).toContain('Maler Schmidt');
    expect(rows[0].textContent).toMatch(/überfällig seit \d+ Tagen/);
    expect(getByRole('tab', { name: 'Ausgegeben (2)' })).toBeTruthy();

    // zurücknehmen mit einem Tipp
    fireEvent.click(getByRole('button', { name: 'Zimmer 104 von Maler Schmidt zurücknehmen' }));
    expect(loanStore.get().loans.find((l) => l.to === 'Maler Schmidt')).toMatchObject({ outcome: 'ok' });
    expect(container.querySelector('.loan-row.overdue')).toBeNull();
    expect(getByText(/von Maler Schmidt zurück/)).toBeTruthy();

    // Verlust melden zeigt den Hinweis zum Schließzylinder
    fireEvent.click(getByRole('button', { name: /Problem/ }));
    fireEvent.click(getByRole('button', { name: 'Verloren gemeldet' }));
    fireEvent.click(getByRole('button', { name: 'Verlust eintragen' }));
    expect(loanStore.get().loans.find((l) => l.to === 'Elektro Huber')!.outcome).toBe('verloren');
    expect(getByText(/Schließzylinder getauscht/)).toBeTruthy();
    expect(getByText(/Alles ist da/)).toBeTruthy();

    // Namensvorschlag beim nächsten Ausgeben
    fireEvent.click(getByRole('tab', { name: 'Ausgeben' }));
    fireEvent.click(container.querySelector('[data-item="Zimmer 104"]')!);
    expect(getByRole('button', { name: 'Elektro Huber' })).toBeTruthy();
    expect(within(container.querySelector('[data-item="Zimmer 104"]') as HTMLElement).getByText('2 von 3 da')).toBeTruthy();
  });
});
