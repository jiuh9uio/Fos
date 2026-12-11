/**
 * Schlüssel & Ausleihe: Bestand (Schlüssel, Transponder, Werkzeug, Geräte) und Ausgaben an Personen/Firmen.
 * Liegt wie alles andere in localStorage („wp.loans“); Unterschriften werden vorher stark verkleinert.
 */
import { useMemo } from 'react';
import { activeLoans, availability, dayOf, isDay, LOAN_KINDS, overdueLoans, OUTCOME_LABEL, type ActiveLoan, type Loan, type LoanDb, type LoanItem, type LoanKind, type LoanOutcome } from '../calc/loans';
import { uid } from '../core/num';
import { createStore, useStore } from './storage';

export const LOANS_KEY = 'wp.loans';
const EMPTY: LoanDb = { items: [], loans: [] };
/** Obergrenze je Unterschrift (Zeichen der Daten-URL), damit localStorage nicht vollläuft */
export const MAX_SIGNATURE = 60000;

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 1 ? Math.min(999, Math.floor(v)) : 1);

export function normalizeLoans(raw: unknown): LoanDb {
  const r = (raw ?? {}) as Partial<Record<keyof LoanDb, unknown>>;
  const items: LoanItem[] = (Array.isArray(r.items) ? r.items : [])
    .filter((x): x is LoanItem => !!x && typeof (x as LoanItem).id === 'string' && typeof (x as LoanItem).name === 'string')
    .map((x) => ({
      id: x.id, name: x.name, kind: LOAN_KINDS.includes(x.kind) ? x.kind : 'sonstiges', code: str(x.code), copies: count(x.copies), place: str(x.place),
      roomId: str(x.roomId) || undefined, assetId: str(x.assetId) || undefined, note: str(x.note), createdAt: str(x.createdAt) || new Date(0).toISOString(),
    }));
  const ids = new Set(items.map((i) => i.id));
  const loans: Loan[] = (Array.isArray(r.loans) ? r.loans : [])
    .filter((x): x is Loan => !!x && typeof (x as Loan).id === 'string' && typeof (x as Loan).itemId === 'string' && ids.has((x as Loan).itemId))
    .map((x) => ({
      id: x.id, itemId: x.itemId, qty: count(x.qty), to: str(x.to), purpose: str(x.purpose), issuedAt: str(x.issuedAt) || new Date(0).toISOString(), due: isDay(x.due) ? x.due : '',
      signature: typeof x.signature === 'string' && /^data:image\/(png|jpeg);base64,/.test(x.signature) && x.signature.length <= MAX_SIGNATURE ? x.signature : undefined,
      returnedAt: str(x.returnedAt) || undefined, outcome: x.returnedAt ? (x.outcome && x.outcome in OUTCOME_LABEL ? x.outcome : 'ok') : undefined, returnNote: str(x.returnNote) || undefined,
    }));
  return { items, loans };
}

export const loanStore = createStore<LoanDb>(LOANS_KEY, EMPTY, normalizeLoans);
export const useLoanDb = () => useStore(loanStore);

export interface ItemInput { kind: LoanKind; name: string; code?: string; copies?: number; place?: string; roomId?: string; assetId?: string; note?: string }
const clean = (p: ItemInput) => ({
  kind: p.kind, name: p.name.trim(), code: (p.code ?? '').trim(), copies: count(p.copies), place: (p.place ?? '').trim(),
  roomId: p.roomId || undefined, assetId: p.assetId || undefined, note: (p.note ?? '').trim(),
});

export function addItem(p: ItemInput): LoanItem {
  const c = clean(p);
  if (!c.name) throw new Error('Bitte eine Bezeichnung eingeben, z. B. „Zimmer 104“.');
  const item: LoanItem = { id: uid('li'), ...c, createdAt: new Date().toISOString() };
  loanStore.set((db) => ({ ...db, items: [...db.items, item] }));
  return item;
}
export function updateItem(id: string, p: ItemInput) {
  const c = clean(p);
  if (!c.name) throw new Error('Bitte eine Bezeichnung eingeben.');
  const cur = loanStore.get();
  const item = cur.items.find((i) => i.id === id);
  if (item) {
    const a = availability(item, cur.loans);
    const need = a.out + a.lost;
    if (c.copies < need) throw new Error(`Weniger als ${need} Exemplar(e) geht nicht: ${a.out} sind gerade ausgegeben${a.lost ? `, ${a.lost} als verloren gemeldet` : ''}.`);
  }
  loanStore.set((db) => ({ ...db, items: db.items.map((i) => (i.id === id ? { ...i, ...c } : i)) }));
}
/** Entfernt einen Gegenstand samt Verlauf. Nicht möglich, solange etwas davon ausgegeben ist. */
export function removeItem(id: string) {
  if (loanStore.get().loans.some((l) => l.itemId === id && !l.returnedAt)) throw new Error('Erst zurücknehmen – davon ist noch etwas ausgegeben.');
  loanStore.set((db) => ({ items: db.items.filter((i) => i.id !== id), loans: db.loans.filter((l) => l.itemId !== id) }));
}

export interface IssueInput { itemId: string; to: string; purpose?: string; due?: string; qty?: number; signature?: string; at?: string }
export function issueLoan(p: IssueInput): Loan {
  const to = p.to.trim().replace(/\s+/g, ' ');
  if (!to) throw new Error('Bitte eintragen, wer es bekommt.');
  if (!loanStore.get().items.some((i) => i.id === p.itemId)) throw new Error('Bitte zuerst einen Gegenstand wählen.');
  if (p.signature && p.signature.length > MAX_SIGNATURE) throw new Error('Die Unterschrift ist zu groß zum Speichern. Bitte „Neu“ tippen und kleiner unterschreiben.');
  const sig = p.signature || undefined;
  const loan: Loan = { id: uid('ln'), itemId: p.itemId, qty: count(p.qty), to, purpose: (p.purpose ?? '').trim(), issuedAt: p.at ?? new Date().toISOString(), due: isDay(p.due) ? p.due : '', signature: sig };
  loanStore.set((db) => ({ ...db, loans: [...db.loans, loan] }));
  return loan;
}
export function returnLoan(id: string, outcome: LoanOutcome = 'ok', note = '', at = new Date().toISOString()) {
  loanStore.set((db) => ({ ...db, loans: db.loans.map((l) => (l.id === id && !l.returnedAt ? { ...l, returnedAt: at, outcome, returnNote: note.trim() || undefined } : l)) }));
}
/** Verloren gemeldetes Exemplar ist wieder aufgetaucht. */
export function markFound(id: string) {
  loanStore.set((db) => ({ ...db, loans: db.loans.map((l) => (l.id === id && l.outcome === 'verloren' ? { ...l, outcome: 'ok', returnNote: [l.returnNote, 'wiedergefunden'].filter(Boolean).join(' – ') } : l)) }));
}
/** Rücknahme rückgängig machen (falls versehentlich getippt). */
export function undoReturn(id: string) {
  loanStore.set((db) => ({ ...db, loans: db.loans.map((l) => (l.id === id ? { ...l, returnedAt: undefined, outcome: undefined, returnNote: undefined } : l)) }));
}

/** Für die Startseite: überfällige Ausleihen (am längsten überfällig zuerst). */
export function useOverdueLoans(today = dayOf()): ActiveLoan[] {
  const db = useLoanDb();
  return useMemo(() => overdueLoans(db, today), [db, today]);
}
export function useActiveLoans(today = dayOf()): ActiveLoan[] {
  const db = useLoanDb();
  return useMemo(() => activeLoans(db, today), [db, today]);
}
