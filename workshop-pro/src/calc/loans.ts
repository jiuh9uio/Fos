/**
 * Schlüssel & Ausleihe: reine Rechenlogik ohne Speicher und ohne Oberfläche.
 * Verfügbare Exemplare, Überfälligkeit, Verlauf je Gegenstand/Person und Namensvorschläge.
 * Datumswerte: Rückgabe geplant als Kalendertag „JJJJ-MM-TT“ (leer = offen), Zeitpunkte als ISO-Zeitstempel.
 */

export type LoanKind = 'schluessel' | 'general' | 'transponder' | 'werkzeug' | 'geraet' | 'sonstiges';
export const LOAN_KINDS: LoanKind[] = ['schluessel', 'general', 'transponder', 'werkzeug', 'geraet', 'sonstiges'];
export const LOAN_KIND_LABEL: Record<LoanKind, string> = {
  schluessel: 'Schlüssel',
  general: 'Generalschlüssel / Schließgruppe',
  transponder: 'Transponder / Karte',
  werkzeug: 'Werkzeug',
  geraet: 'Gerät',
  sonstiges: 'Sonstiges',
};
/** Arten, bei denen ein Verlust die Schließanlage betrifft */
export const LOCK_KINDS: LoanKind[] = ['schluessel', 'general', 'transponder'];

export interface LoanItem {
  id: string;
  kind: LoanKind;
  name: string;
  /** Nummer / Kennzeichnung, z. B. „104-2“ oder Prägung */
  code: string;
  /** Anzahl vorhandener Exemplare (mind. 1) */
  copies: number;
  /** Aufbewahrungsort, z. B. „Schlüsselkasten Haken 14“ */
  place: string;
  roomId?: string;
  assetId?: string;
  note: string;
  createdAt: string;
}

export type LoanOutcome = 'ok' | 'beschaedigt' | 'verloren';
export const OUTCOME_LABEL: Record<LoanOutcome, string> = { ok: 'Zurück', beschaedigt: 'Beschädigt zurück', verloren: 'Verloren gemeldet' };

export interface Loan {
  id: string;
  itemId: string;
  qty: number;
  /** an wen (Person, Firma) */
  to: string;
  purpose: string;
  /** Ausgabezeitpunkt (ISO) */
  issuedAt: string;
  /** Rückgabe geplant (JJJJ-MM-TT), leer = offen */
  due: string;
  /** Quittung per Finger (kleine PNG/JPEG-Daten-URL) – keine rechtsverbindliche Signatur */
  signature?: string;
  returnedAt?: string;
  outcome?: LoanOutcome;
  returnNote?: string;
}

export interface LoanDb { items: LoanItem[]; loans: Loan[] }

const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, '0');
/** Heutiger Kalendertag in Ortszeit. */
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Gültiger Kalendertag „JJJJ-MM-TT“ (Date.parse würde z. B. den 30. Februar still in den März schieben). */
export const isDay = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s;
};
const dayNum = (s: string) => Math.round(Date.parse(`${s}T00:00:00Z`) / DAY);
export function addDaysTo(day: string, n: number): string {
  const t = new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
/** Kalendertage von a bis b (b − a). */
export const daysBetween = (a: string, b: string) => dayNum(b) - dayNum(a);

export type DueChoice = 'heute' | 'morgen' | 'woche' | 'datum' | 'offen';
export const DUE_CHOICES: { id: DueChoice; label: string }[] = [
  { id: 'heute', label: 'Heute' }, { id: 'morgen', label: 'Morgen' }, { id: 'woche', label: 'In 1 Woche' }, { id: 'datum', label: 'Datum wählen' }, { id: 'offen', label: 'Offen' },
];
/** Geplanten Rückgabetag aus der Knopfwahl bestimmen. */
export function dueFromChoice(choice: DueChoice, today: string, date = ''): string {
  switch (choice) {
    case 'heute': return today;
    case 'morgen': return addDaysTo(today, 1);
    case 'woche': return addDaysTo(today, 7);
    case 'datum': return isDay(date) ? date : '';
    default: return '';
  }
}

export const isOut = (l: Loan) => !l.returnedAt;
/** Überfällig: noch draußen und der geplante Rückgabetag liegt vor heute. */
export const isOverdue = (l: Loan, today: string) => isOut(l) && isDay(l.due) && l.due < today;
/** Tage über der geplanten Rückgabe (0, wenn nicht überfällig). */
export const daysOverdue = (l: Loan, today: string) => (isOverdue(l, today) ? daysBetween(l.due, today) : 0);

export type DueState = 'ueberfaellig' | 'heute' | 'bald' | 'offen' | 'spaeter';
export function dueState(l: Loan, today: string): DueState {
  if (!isDay(l.due)) return 'offen';
  if (l.due < today) return 'ueberfaellig';
  if (l.due === today) return 'heute';
  return daysBetween(today, l.due) <= 2 ? 'bald' : 'spaeter';
}

export interface Availability { total: number; out: number; lost: number; free: number }
/** Exemplare: gesamt, unterwegs, verloren gemeldet und frei im Kasten. */
export function availability(item: LoanItem, loans: Loan[]): Availability {
  let out = 0, lost = 0;
  for (const l of loans) {
    if (l.itemId !== item.id) continue;
    if (isOut(l)) out += l.qty;
    else if (l.outcome === 'verloren') lost += l.qty;
  }
  return { total: item.copies, out, lost, free: Math.max(0, item.copies - out - lost) };
}

export interface ActiveLoan { loan: Loan; item: LoanItem; overdue: boolean; days: number }
/** Alles, was gerade draußen ist: Überfällige zuerst (am längsten überfällig oben), dann nach Rückgabetag, offene zuletzt. */
export function activeLoans(db: LoanDb, today: string): ActiveLoan[] {
  const byId = new Map(db.items.map((i) => [i.id, i]));
  return db.loans
    .filter(isOut)
    .flatMap((loan) => {
      const item = byId.get(loan.itemId);
      return item ? [{ loan, item, overdue: isOverdue(loan, today), days: daysOverdue(loan, today) }] : [];
    })
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || (a.loan.due || '9999').localeCompare(b.loan.due || '9999') || a.loan.issuedAt.localeCompare(b.loan.issuedAt));
}
/** Für die Startseite: nur die überfälligen Ausleihen. */
export const overdueLoans = (db: LoanDb, today: string): ActiveLoan[] => activeLoans(db, today).filter((a) => a.overdue);

/** Namen vergleichbar machen (Groß/Klein, doppelte Leerzeichen). */
export const personKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('de');

const newestFirst = (a: Loan, b: Loan) => b.issuedAt.localeCompare(a.issuedAt);
export const historyForItem = (loans: Loan[], itemId: string): Loan[] => loans.filter((l) => l.itemId === itemId).sort(newestFirst);
export const historyForPerson = (loans: Loan[], name: string): Loan[] => {
  const k = personKey(name);
  return k ? loans.filter((l) => personKey(l.to) === k).sort(newestFirst) : [];
};

export interface Person { name: string; count: number; out: number; last: string }
/** Alle Personen/Firmen aus dem Verlauf, mit Anzahl Ausleihen; Schreibweise der letzten Ausleihe. */
export function people(loans: Loan[]): Person[] {
  const map = new Map<string, Person>();
  for (const l of [...loans].sort(newestFirst)) {
    const k = personKey(l.to);
    if (!k) continue;
    const p = map.get(k) ?? { name: l.to.trim().replace(/\s+/g, ' '), count: 0, out: 0, last: l.issuedAt };
    p.count += 1;
    if (isOut(l)) p.out += 1;
    map.set(k, p);
  }
  return [...map.values()].sort((a, b) => b.last.localeCompare(a.last));
}

/**
 * Schnellwahl-Namen: wer oft und kürzlich etwas bekommen hat, steht vorn.
 * Jede Ausleihe zählt mit einem Gewicht, das mit dem Alter sinkt (Halbwertszeit ca. 2 Wochen).
 */
export function nameSuggestions(loans: Loan[], now = new Date(), limit = 8): string[] {
  const t = now.getTime();
  const score = new Map<string, { name: string; s: number; last: string }>();
  for (const l of [...loans].sort(newestFirst)) {
    const k = personKey(l.to);
    if (!k) continue;
    const age = Math.max(0, (t - Date.parse(l.issuedAt)) / DAY);
    const w = Number.isFinite(age) ? Math.pow(0.5, age / 14) : 0.1;
    const e = score.get(k) ?? { name: l.to.trim().replace(/\s+/g, ' '), s: 0, last: l.issuedAt };
    e.s += w;
    score.set(k, e);
  }
  return [...score.values()].sort((a, b) => b.s - a.s || b.last.localeCompare(a.last)).slice(0, limit).map((e) => e.name);
}

const fold = (s: string) => s.toLocaleLowerCase('de').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
/** Gegenstände suchen (Bezeichnung, Nummer, Ort, Art, Zusatztext z. B. Raumname). Alle Wörter müssen passen. */
export function searchItems(items: LoanItem[], query: string, extra: (i: LoanItem) => string = () => ''): LoanItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const c = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  const sorted = [...items].sort((a, b) => c.compare(a.name, b.name) || c.compare(a.code, b.code));
  if (!words.length) return sorted;
  return sorted.filter((i) => {
    const hay = fold(`${i.name} ${i.code} ${i.place} ${LOAN_KIND_LABEL[i.kind]} ${i.note} ${extra(i)}`);
    return words.every((w) => hay.includes(w));
  });
}
