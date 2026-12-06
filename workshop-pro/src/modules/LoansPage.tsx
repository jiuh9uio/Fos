import { BookOpen as TiBookOpen, History as TiHistory, LogOut as TiLogOut, Package as TiPackage, Users as TiUsers } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, Check, History, IdCard, Key, KeyRound, Minus, Package, Pencil, Plug, Plus, Printer, Search, Trash2, Undo2, Wrench, type LucideIcon } from 'lucide-react';
import {
  activeLoans, availability, dayOf, DUE_CHOICES, dueFromChoice, dueState, historyForItem, historyForPerson, LOAN_KIND_LABEL, LOAN_KINDS, LOCK_KINDS, nameSuggestions, OUTCOME_LABEL, people, personKey, searchItems,
  type ActiveLoan, type DueChoice, type Loan, type LoanDb, type LoanItem, type LoanKind, type LoanOutcome,
} from '../calc/loans';
import { useAssetDb } from '../store/assets';
import { addItem, issueLoan, markFound, removeItem, returnLoan, undoReturn, updateItem, useLoanDb, type ItemInput } from '../store/loans';
import { useRooms } from '../store/rooms';
import { Card, Field, Notice, PageHeader, Stat, Tabs } from '../ui/components';
import { reward } from '../ui/reward';
import { SignaturePad } from './LoanSignature';
import './loans.css';

export const LOANS_MODULE = 'ausleihe';
type View = 'jetzt' | 'ausgeben' | 'bestand' | 'verlauf' | 'buch';
const VIEWS: View[] = ['jetzt', 'ausgeben', 'bestand', 'verlauf', 'buch'];

export const KIND_ICON: Record<LoanKind, LucideIcon> = { schluessel: Key, general: KeyRound, transponder: IdCard, werkzeug: Wrench, geraet: Plug, sonstiges: Package };
const PURPOSES = ['Reparatur', 'Wartung', 'Reinigung', 'Zimmer öffnen', 'Lieferung', 'Veranstaltung'];

const fmtDay = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'offen');
const fmtTime = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const label = (i: LoanItem) => `${i.name}${i.code ? ` (Nr. ${i.code})` : ''}`;
const kindIcon = (k: LoanKind, size = 20) => { const I = KIND_ICON[k]; return <I size={size} aria-hidden />; };

function DueBadge({ loan, today }: { loan: Loan; today: string }) {
  const s = dueState(loan, today);
  if (s === 'ueberfaellig') {
    const d = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${loan.due}T00:00:00Z`)) / 86400000);
    return <span className="badge bad">überfällig seit {d === 1 ? '1 Tag' : `${d} Tagen`}</span>;
  }
  if (s === 'heute') return <span className="badge warn">heute zurück</span>;
  if (s === 'bald') return <span className="badge">bald zurück</span>;
  if (s === 'offen') return <span className="badge">Rückgabe offen</span>;
  return null;
}

/** Schlüssel & Ausleihe: Bestand, Ausgabe mit Quittung, Rücknahme, Verlauf und Schlüsselbuch zum Drucken. */
export default function LoansPage() {
  const db = useLoanDb();
  const today = dayOf();
  const active = useMemo(() => activeLoans(db, today), [db, today]);
  const overdue = active.filter((a) => a.overdue);
  const [params, setParams] = useSearchParams();
  const pv = params.get('ansicht') as View | null;
  const [view, setViewState] = useState<View>(pv && VIEWS.includes(pv) ? pv : db.items.length === 0 ? 'bestand' : active.length ? 'jetzt' : 'ausgeben');
  const [historyFor, setHistoryFor] = useState<{ item?: string; person?: string }>({});
  const setView = (v: View) => { setViewState(v); if (params.get('ansicht')) { const p = new URLSearchParams(params); p.delete('ansicht'); setParams(p, { replace: true }); } };

  return (
    <div className="loans">
      <PageHeader moduleId={LOANS_MODULE} title="Schlüssel & Ausleihe" subtitle="Wer hat welchen Schlüssel, welches Werkzeug, welches Gerät – und bis wann?">
        <button className="btn" onClick={() => setView('buch')}><Printer size={16} /> Schlüsselbuch</button>
      </PageHeader>
      <div className="stats no-print">
        <Stat primary label="Gerade ausgegeben" value={active.reduce((s, a) => s + a.loan.qty, 0)} sub={active.length ? `${active.length} Ausgabe(n)` : 'alles da'} />
        <Stat label="Überfällig" value={overdue.length} sub={overdue.length ? <span className="loan-bad">bitte nachfragen</span> : 'nichts überfällig'} />
        <Stat label="Im Bestand" value={db.items.length} sub={`${db.items.reduce((s, i) => s + i.copies, 0)} Exemplare`} />
      </div>
      <Tabs<View> menu="Was möchtest du machen?" tone="betrieb" value={view} onChange={setView} tabs={[
        { id: 'jetzt', hint: 'Wer hat gerade was?', icon: TiUsers, label: `Ausgegeben (${active.length})` },
        { id: 'ausgeben', hint: 'Schlüssel oder Werkzeug herausgeben', icon: TiLogOut, label: 'Ausgeben' },
        { id: 'bestand', hint: 'Alles, was verliehen werden kann', icon: TiPackage, label: 'Bestand' },
        { id: 'verlauf', hint: 'Wer hatte was und wann?', icon: TiHistory, label: 'Verlauf' },
        { id: 'buch', hint: 'Liste zum Ausdrucken', icon: TiBookOpen, label: 'Schlüsselbuch' },
      ]} />
      {view === 'jetzt' && <ActiveView active={active} today={today} onIssue={() => setView('ausgeben')} onHistory={(item) => { setHistoryFor({ item }); setView('verlauf'); }} />}
      {view === 'ausgeben' && <IssueView db={db} today={today} onDone={() => setView('jetzt')} onStock={() => setView('bestand')} />}
      {view === 'bestand' && <StockView db={db} onHistory={(item) => { setHistoryFor({ item }); setView('verlauf'); }} />}
      {view === 'verlauf' && <HistoryView db={db} today={today} initial={historyFor} />}
      {view === 'buch' && <BookView db={db} active={active} today={today} />}
    </div>
  );
}

/* ---------- Gerade ausgegeben ---------- */

function ActiveView({ active, today, onIssue, onHistory }: { active: ActiveLoan[]; today: string; onIssue: () => void; onHistory: (itemId: string) => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const [kind, setKind] = useState<Exclude<LoanOutcome, 'ok'>>('beschaedigt');
  const [note, setNote] = useState('');
  const [last, setLast] = useState<{ id: string; text: string; lost?: LoanItem } | null>(null);

  const takeBack = (a: ActiveLoan, outcome: LoanOutcome = 'ok', text = '') => {
    returnLoan(a.loan.id, outcome, text);
    setProblem(null); setNote('');
    setLast({ id: a.loan.id, text: `${label(a.item)} ${outcome === 'verloren' ? 'als verloren gemeldet' : outcome === 'beschaedigt' ? 'beschädigt zurückgenommen' : `von ${a.loan.to} zurück`}`, lost: outcome === 'verloren' ? a.item : undefined });
    const rest = active.filter((x) => x.loan.id !== a.loan.id).length;
    if (outcome === 'verloren') reward('tick');
    else reward(rest === 0 ? 'big' : 'done', rest === 0 ? 'Alles wieder da!' : `${a.item.name}: zurück`);
  };

  return (
    <>
      {last && (
        <Notice kind={last.lost ? 'warn' : 'ok'}>
          <div className="loan-undo"><span>{last.text}.</span><button className="btn small" onClick={() => { undoReturn(last.id); setLast(null); }}><Undo2 size={14} /> Rückgängig</button></div>
          {last.lost && (LOCK_KINDS.includes(last.lost.kind)
            ? <p className="small">Tipp: Prüfen, ob der Schließzylinder getauscht {last.lost.kind === 'transponder' ? 'bzw. die Karte im Schließsystem gesperrt ' : ''}werden sollte{last.lost.kind === 'general' ? ' – bei einem Generalschlüssel möglichst bald, weil er mehrere Türen öffnet' : ''}. Taucht er wieder auf: im Verlauf „Wiedergefunden“ antippen.</p>
            : <p className="small">Das Exemplar zählt nicht mehr als verfügbar. Taucht es wieder auf: im Verlauf „Wiedergefunden“ antippen.</p>)}
        </Notice>
      )}
      {active.length === 0 ? (
        <Card>
          <p className="loan-empty"><Check size={22} aria-hidden /> Alles ist da – nichts ausgegeben.</p>
          <button className="btn primary big-btn" onClick={onIssue}><ArrowLeftRight size={22} /> Etwas ausgeben</button>
        </Card>
      ) : (
        <Card title="Gerade ausgegeben" actions={<button className="btn small" onClick={onIssue}><Plus size={14} /> Ausgeben</button>}>
          <ul className="loan-list">
            {active.map((a) => (
              <li key={a.loan.id} className={`loan-row ${a.overdue ? 'overdue' : ''}`} data-loan={a.item.name}>
                <span className="loan-ico">{kindIcon(a.item.kind, 22)}</span>
                <div className="loan-main">
                  <strong>{a.item.name}{a.loan.qty > 1 ? ` × ${a.loan.qty}` : ''}</strong>{a.item.code && <span className="muted small"> Nr. {a.item.code}</span>} <DueBadge loan={a.loan} today={today} />
                  <span>an <b>{a.loan.to}</b>{a.loan.purpose ? ` · ${a.loan.purpose}` : ''}</span>
                  <span className="muted small">seit {fmtTime(a.loan.issuedAt)} · Rückgabe geplant: {fmtDay(a.loan.due)}{a.loan.signature ? ' · quittiert' : ''}</span>
                </div>
                <div className="loan-actions">
                  <button className="btn primary big-btn" onClick={() => takeBack(a)} aria-label={`${a.item.name} von ${a.loan.to} zurücknehmen`}><Check size={22} /> Zurück</button>
                  <button className={`btn ${problem === a.loan.id ? 'active' : ''}`} onClick={() => { setProblem((p) => (p === a.loan.id ? null : a.loan.id)); setKind('beschaedigt'); setNote(''); }}><AlertTriangle size={16} /> Problem</button>
                  <button className="btn ghost small" onClick={() => onHistory(a.item.id)}><History size={14} /> Verlauf</button>
                </div>
                {problem === a.loan.id && (
                  <div className="loan-problem">
                    <div className="choice-row" role="group" aria-label="Was ist passiert?">
                      <button type="button" className={`choice-btn ${kind === 'beschaedigt' ? 'on' : ''}`} aria-pressed={kind === 'beschaedigt'} onClick={() => setKind('beschaedigt')}>Beschädigt zurück</button>
                      <button type="button" className={`choice-btn urgent ${kind === 'verloren' ? 'on' : ''}`} aria-pressed={kind === 'verloren'} onClick={() => setKind('verloren')}>Verloren gemeldet</button>
                    </div>
                    <input type="text" value={note} placeholder={kind === 'verloren' ? 'Was ist bekannt? z. B. „seit Dienstag weg“' : 'Was ist kaputt? z. B. „Bart verbogen“'} aria-label="Notiz zum Problem" onChange={(e) => setNote(e.target.value)} />
                    {kind === 'verloren' && LOCK_KINDS.includes(a.item.kind) && <p className="muted small">Hinweis: Bei verlorenen Schlüsseln oder Karten prüfen, ob der Schließzylinder getauscht oder die Karte gesperrt werden sollte.</p>}
                    <button className="btn primary" onClick={() => takeBack(a, kind, note)}>{kind === 'verloren' ? 'Verlust eintragen' : 'Beschädigt zurücknehmen'}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

/* ---------- Ausgeben ---------- */

function IssueView({ db, today, onDone, onStock }: { db: LoanDb; today: string; onDone: () => void; onStock: () => void }) {
  const rooms = useRooms();
  const roomName = (i: LoanItem) => rooms.find((r) => r.id === i.roomId)?.name ?? '';
  const [q, setQ] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const [to, setTo] = useState('');
  const [purpose, setPurpose] = useState('');
  const [choice, setChoice] = useState<DueChoice>('heute');
  const [date, setDate] = useState('');
  const [qty, setQty] = useState(1);
  const [signing, setSigning] = useState(false);
  const [signature, setSignature] = useState<string | undefined>();
  const [error, setError] = useState('');
  const found = searchItems(db.items, q, roomName);
  const names = useMemo(() => nameSuggestions(db.loans), [db.loans]);
  const item = db.items.find((i) => i.id === itemId);
  const free = item ? availability(item, db.loans).free : 0;

  if (db.items.length === 0) {
    return <Card><p>Noch nichts im Bestand. Zuerst Schlüssel, Karten oder Werkzeug anlegen – dann hier mit wenigen Tipps ausgeben.</p><button className="btn primary big-btn" onClick={onStock}><Plus size={22} /> Bestand anlegen</button></Card>;
  }

  const submit = () => {
    try {
      if (!item) throw new Error('Bitte zuerst antippen, was ausgegeben wird.');
      if (free < 1) throw new Error('Davon ist gerade nichts im Kasten.');
      if (choice === 'datum' && !date) throw new Error('Bitte ein Rückgabedatum wählen – oder „Offen“.');
      issueLoan({ itemId: item.id, to, purpose, due: dueFromChoice(choice, today, date), qty: Math.min(qty, free), signature });
      reward('done', `${item.name} an ${to.trim()} ausgegeben`);
      onDone();
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <>
      <Card title="1. Was wird ausgegeben?">
        <label className="search"><Search size={18} aria-hidden /><input type="search" value={q} placeholder="Suchen, z. B. 104, Generalschlüssel, Leiter …" aria-label="Gegenstand suchen" onChange={(e) => setQ(e.target.value)} /></label>
        {found.length === 0 && <p className="muted">Nichts gefunden.</p>}
        <div className="loan-tiles">
          {found.map((i) => {
            const av = availability(i, db.loans);
            return (
              <button key={i.id} type="button" className={`loan-tile ${itemId === i.id ? 'on' : ''}`} aria-pressed={itemId === i.id} disabled={av.free < 1} data-item={i.name}
                onClick={() => { setItemId(i.id); setQty(1); setError(''); reward('tick'); }}>
                <span className="loan-ico">{kindIcon(i.kind)}</span>
                <strong>{i.name}</strong>
                <span className="muted small">{[i.code && `Nr. ${i.code}`, i.place].filter(Boolean).join(' · ') || LOAN_KIND_LABEL[i.kind]}</span>
                <span className={`small ${av.free ? 'loan-ok' : 'loan-bad'}`}>{av.free ? `${av.free} von ${av.total} da` : 'alle unterwegs'}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {item && (
        <>
          <Card title="2. An wen?">
            <input type="text" className="loan-big-input" value={to} placeholder="Name oder Firma, z. B. Elektro Huber, Herr Meier" aria-label="An wen" onChange={(e) => { setTo(e.target.value); setError(''); }} />
            {names.length > 0 && (
              <div className="choice-row loan-names" role="group" aria-label="Zuletzt verwendet">
                {names.map((n) => <button key={n} type="button" className={`choice-btn ${personKey(n) === personKey(to) ? 'on' : ''}`} aria-pressed={personKey(n) === personKey(to)} onClick={() => { setTo(n); setError(''); }}>{n}</button>)}
              </div>
            )}
            <Field label="Wofür? (optional)">
              <input type="text" value={purpose} placeholder="z. B. Heizkörper tauschen in 104" onChange={(e) => setPurpose(e.target.value)} />
            </Field>
            <div className="choice-row" role="group" aria-label="Zweck schnell wählen">
              {PURPOSES.map((p) => <button key={p} type="button" className={`choice-btn small-choice ${purpose === p ? 'on' : ''}`} aria-pressed={purpose === p} onClick={() => setPurpose(purpose === p ? '' : p)}>{p}</button>)}
            </div>
            {free > 1 && (
              <div className="field">
                <span className="field-label">Wie viele? ({free} da)</span>
                <div className="loan-stepper">
                  <button type="button" className="btn" onClick={() => setQty((n) => Math.max(1, n - 1))} disabled={qty <= 1} aria-label="Eins weniger"><Minus size={18} /></button>
                  <b aria-live="polite">{qty}</b>
                  <button type="button" className="btn" onClick={() => setQty((n) => Math.min(free, n + 1))} disabled={qty >= free} aria-label="Eins mehr"><Plus size={18} /></button>
                </div>
              </div>
            )}
          </Card>

          <Card title="3. Wann kommt es zurück?">
            <div className="choice-row" role="group" aria-label="Rückgabe geplant">
              {DUE_CHOICES.map((c) => <button key={c.id} type="button" className={`choice-btn ${choice === c.id ? 'on' : ''}`} aria-pressed={choice === c.id} onClick={() => { setChoice(c.id); setError(''); }}>{c.label}</button>)}
            </div>
            {choice === 'datum' && <Field label="Rückgabe am"><input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} /></Field>}
            {choice !== 'datum' && <p className="muted small">{choice === 'offen' ? 'Ohne Termin – erscheint nie als überfällig.' : `Rückgabe geplant: ${fmtDay(dueFromChoice(choice, today))}`}</p>}
          </Card>

          <Card title="4. Quittung (optional)">
            {!signing ? (
              <button type="button" className="btn" onClick={() => setSigning(true)}><Pencil size={16} /> Unterschreiben lassen</button>
            ) : (
              <>
                <SignaturePad onChange={setSignature} />
                <button type="button" className="btn ghost small" onClick={() => { setSigning(false); setSignature(undefined); }}>Ohne Unterschrift</button>
              </>
            )}
          </Card>

          {error && <Notice kind="error">{error}</Notice>}
          <button className="btn primary big-btn loan-submit" onClick={submit} disabled={!to.trim()}>
            <ArrowLeftRight size={22} /> {qty > 1 ? `${qty} × ` : ''}{item.name} ausgeben{to.trim() ? ` an ${to.trim()}` : ''}
          </button>
        </>
      )}
    </>
  );
}

/* ---------- Bestand ---------- */

const BLANK: ItemInput = { kind: 'schluessel', name: '', code: '', copies: 1, place: '', roomId: '', assetId: '', note: '' };

function StockView({ db, onHistory }: { db: LoanDb; onHistory: (itemId: string) => void }) {
  const rooms = useRooms();
  const assets = useAssetDb().assets;
  const [form, setForm] = useState<ItemInput>(BLANK);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(db.items.length === 0);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const set = (p: Partial<ItemInput>) => { setForm((f) => ({ ...f, ...p })); setError(''); };
  const roomName = (i: LoanItem) => rooms.find((r) => r.id === i.roomId)?.name ?? '';
  const assetName = (i: LoanItem) => { const a = assets.find((x) => x.id === i.assetId); return a ? `${a.code} ${a.name}` : ''; };
  const list = searchItems(db.items, q, (i) => `${roomName(i)} ${assetName(i)}`);
  const c = new Intl.Collator('de', { numeric: true });
  const sortedRooms = [...rooms].sort((a, b) => c.compare(a.name, b.name));
  const lockish = LOCK_KINDS.includes(form.kind);
  const toolish = form.kind === 'werkzeug' || form.kind === 'geraet';

  const save = () => {
    try {
      if (editing) { updateItem(editing, form); reward('done', 'Geändert'); }
      else { const it = addItem(form); reward('done', `${it.name} im Bestand`); }
      setForm({ ...BLANK, kind: form.kind, place: editing ? '' : form.place }); setEditing(null); setOpen(false);
    } catch (e) { setError((e as Error).message); }
  };
  const edit = (i: LoanItem) => { setForm({ kind: i.kind, name: i.name, code: i.code, copies: i.copies, place: i.place, roomId: i.roomId ?? '', assetId: i.assetId ?? '', note: i.note }); setEditing(i.id); setOpen(true); setError(''); window.scrollTo?.({ top: 0 }); };
  const remove = (i: LoanItem) => {
    try {
      if (!window.confirm(`„${i.name}“ mit ganzem Verlauf löschen?`)) return;
      removeItem(i.id);
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <>
      {!open ? (
        <button className="btn primary big-btn loan-submit" onClick={() => { setForm(BLANK); setEditing(null); setOpen(true); }}><Plus size={22} /> Neuer Gegenstand</button>
      ) : (
        <Card title={editing ? 'Gegenstand ändern' : 'Neuer Gegenstand'}>
          <div className="field">
            <span className="field-label">Was ist es?</span>
            <div className="loan-kinds" role="group" aria-label="Art">
              {LOAN_KINDS.map((k) => <button key={k} type="button" className={`choice-btn loan-kind ${form.kind === k ? 'on' : ''}`} aria-pressed={form.kind === k} onClick={() => set({ kind: k })}>{kindIcon(k, 24)}<span>{LOAN_KIND_LABEL[k]}</span></button>)}
            </div>
          </div>
          <div className="form-grid">
            <Field label="Bezeichnung"><input type="text" value={form.name} placeholder={lockish ? 'z. B. Zimmer 104, Heizungsraum' : 'z. B. Bohrhammer, Stehleiter'} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Nummer / Kennzeichnung"><input type="text" value={form.code} placeholder="z. B. 104-A, Prägung, Inventarnr." onChange={(e) => set({ code: e.target.value })} /></Field>
            <Field label="Aufbewahrungsort"><input type="text" value={form.place} placeholder="z. B. Schlüsselkasten Haken 14" onChange={(e) => set({ place: e.target.value })} /></Field>
            <div className="field">
              <span className="field-label">Anzahl Exemplare</span>
              <div className="loan-stepper">
                <button type="button" className="btn" onClick={() => set({ copies: Math.max(1, (form.copies ?? 1) - 1) })} disabled={(form.copies ?? 1) <= 1} aria-label="Ein Exemplar weniger"><Minus size={18} /></button>
                <b aria-label="Anzahl Exemplare">{form.copies ?? 1}</b>
                <button type="button" className="btn" onClick={() => set({ copies: Math.min(999, (form.copies ?? 1) + 1) })} aria-label="Ein Exemplar mehr"><Plus size={18} /></button>
              </div>
            </div>
            {(lockish || form.kind === 'sonstiges') && rooms.length > 0 && (
              <Field label="Gehört zu Raum (optional)">
                <select value={form.roomId} onChange={(e) => { const r = rooms.find((x) => x.id === e.target.value); set({ roomId: e.target.value, ...(r && !form.name.trim() ? { name: r.name } : {}) }); }}>
                  <option value="">– kein Raum –</option>
                  {sortedRooms.map((r) => <option key={r.id} value={r.id}>{r.name}{r.area ? ` (${r.area})` : ''}</option>)}
                </select>
              </Field>
            )}
            {(toolish || form.kind === 'sonstiges') && assets.length > 0 && (
              <Field label="Gerät aus dem Inventar (optional)">
                <select value={form.assetId} onChange={(e) => { const a = assets.find((x) => x.id === e.target.value); set({ assetId: e.target.value, ...(a && !form.name.trim() ? { name: a.name, code: form.code || a.code } : {}) }); }}>
                  <option value="">– nicht verknüpft –</option>
                  {assets.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
                </select>
              </Field>
            )}
          </div>
          <Field label="Notiz (optional)"><input type="text" value={form.note} placeholder="z. B. schließt auch Balkontür" onChange={(e) => set({ note: e.target.value })} /></Field>
          {error && <Notice kind="error">{error}</Notice>}
          <div className="variants">
            <button className="btn primary big-btn" onClick={save} disabled={!form.name.trim()}><Check size={22} /> {editing ? 'Änderung speichern' : 'In den Bestand'}</button>
            <button className="btn ghost" onClick={() => { setOpen(false); setEditing(null); setError(''); }}>Abbrechen</button>
          </div>
        </Card>
      )}

      {!open && error && <Notice kind="error">{error}</Notice>}
      {db.items.length > 0 && (
        <Card title={`Bestand (${db.items.length})`}>
          <label className="search"><Search size={18} aria-hidden /><input type="search" value={q} placeholder="Bestand durchsuchen" aria-label="Bestand durchsuchen" onChange={(e) => setQ(e.target.value)} /></label>
          <ul className="loan-list">
            {list.map((i) => {
              const av = availability(i, db.loans);
              const extra = [roomName(i) && `Raum ${roomName(i)}`, assetName(i) && `Inventar ${assetName(i)}`].filter(Boolean).join(' · ');
              return (
                <li key={i.id} className="loan-row" data-stock={i.name}>
                  <span className="loan-ico">{kindIcon(i.kind, 22)}</span>
                  <div className="loan-main">
                    <strong>{i.name}</strong>{i.code && <span className="muted small"> Nr. {i.code}</span>}
                    <span className="muted small">{LOAN_KIND_LABEL[i.kind]}{i.place ? ` · ${i.place}` : ''}{extra ? ` · ${extra}` : ''}</span>
                    {i.note && <span className="small">{i.note}</span>}
                  </div>
                  <div className="loan-count" aria-label={`${av.free} von ${av.total} verfügbar`}>
                    <b className={av.free ? 'loan-ok' : 'loan-bad'}>{av.free}/{av.total}</b>
                    <span className="muted small">{av.out ? `${av.out} unterwegs` : 'alle da'}{av.lost ? ` · ${av.lost} verloren` : ''}</span>
                  </div>
                  <div className="loan-actions">
                    <button className="btn small" onClick={() => onHistory(i.id)}><History size={14} /> Verlauf</button>
                    <button className="btn small" onClick={() => edit(i)}><Pencil size={14} /> Ändern</button>
                    <button className="btn small danger" onClick={() => remove(i)} aria-label={`${i.name} löschen`}><Trash2 size={14} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
          {list.length === 0 && <p className="muted">Nichts gefunden.</p>}
        </Card>
      )}
    </>
  );
}

/* ---------- Verlauf ---------- */

function HistoryView({ db, today, initial }: { db: LoanDb; today: string; initial: { item?: string; person?: string } }) {
  const [mode, setMode] = useState<'item' | 'person'>(initial.person ? 'person' : 'item');
  const [item, setItem] = useState<string | undefined>(initial.item);
  const [person, setPerson] = useState<string | undefined>(initial.person);
  const [q, setQ] = useState('');
  const persons = useMemo(() => people(db.loans), [db.loans]);
  const fq = personKey(q);
  const items = searchItems(db.items.filter((i) => db.loans.some((l) => l.itemId === i.id)), q);
  const ps = persons.filter((p) => !fq || personKey(p.name).includes(fq));
  const byId = new Map(db.items.map((i) => [i.id, i]));
  const rows = mode === 'item' ? (item ? historyForItem(db.loans, item) : []) : person ? historyForPerson(db.loans, person) : [];

  if (db.loans.length === 0) return <Card><p className="muted">Noch keine Ausgaben – der Verlauf füllt sich mit jeder Ausgabe und Rücknahme.</p></Card>;

  return (
    <>
      <Card>
        <div className="choice-row" role="group" aria-label="Verlauf anzeigen">
          <button type="button" className={`choice-btn ${mode === 'item' ? 'on' : ''}`} aria-pressed={mode === 'item'} onClick={() => setMode('item')}><Key size={16} aria-hidden /> Je Gegenstand</button>
          <button type="button" className={`choice-btn ${mode === 'person' ? 'on' : ''}`} aria-pressed={mode === 'person'} onClick={() => setMode('person')}>Je Person / Firma</button>
        </div>
        <label className="search loan-gap"><Search size={18} aria-hidden /><input type="search" value={q} placeholder={mode === 'item' ? 'Gegenstand suchen' : 'Name suchen'} aria-label="Im Verlauf suchen" onChange={(e) => setQ(e.target.value)} /></label>
        <div className="choice-row">
          {mode === 'item'
            ? items.map((i) => <button key={i.id} type="button" className={`choice-btn small-choice ${item === i.id ? 'on' : ''}`} aria-pressed={item === i.id} onClick={() => setItem(i.id)}>{label(i)}</button>)
            : ps.map((p) => <button key={p.name} type="button" className={`choice-btn small-choice ${person && personKey(person) === personKey(p.name) ? 'on' : ''}`} aria-pressed={!!person && personKey(person) === personKey(p.name)} onClick={() => setPerson(p.name)}>{p.name} <span className="muted">({p.count}{p.out ? `, ${p.out} offen` : ''})</span></button>)}
        </div>
      </Card>
      {rows.length > 0 && (
        <Card title={mode === 'item' ? `Verlauf: ${item ? label(byId.get(item)!) : ''}` : `Verlauf: ${person}`}>
          <div className="loan-table-wrap">
            <table className="list loan-table">
              <thead><tr><th>Ausgegeben</th><th>{mode === 'item' ? 'An wen' : 'Was'}</th><th>Zweck</th><th>Geplant</th><th>Zurück</th><th>Quittung</th></tr></thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className={l.outcome === 'verloren' || (!l.returnedAt && dueState(l, today) === 'ueberfaellig') ? 'row-bad' : ''}>
                    <td>{fmtTime(l.issuedAt)}</td>
                    <td>{mode === 'item' ? l.to : label(byId.get(l.itemId)!)}{l.qty > 1 ? ` × ${l.qty}` : ''}</td>
                    <td>{l.purpose || '–'}</td>
                    <td>{fmtDay(l.due)}</td>
                    <td>
                      {l.returnedAt ? <>{fmtTime(l.returnedAt)}{l.outcome && l.outcome !== 'ok' && <span className={`badge ${l.outcome === 'verloren' ? 'bad' : 'warn'}`}>{OUTCOME_LABEL[l.outcome]}</span>}</> : <DueBadge loan={l} today={today} />}
                      {!l.returnedAt && dueState(l, today) !== 'ueberfaellig' && <span className="badge">noch draußen</span>}
                      {l.returnNote && <div className="muted small">{l.returnNote}</div>}
                      {l.outcome === 'verloren' && <button className="btn small" onClick={() => { markFound(l.id); reward('done', 'Wiedergefunden!'); }}>Wiedergefunden</button>}
                    </td>
                    <td>{l.signature ? <img className="loan-sig-img" src={l.signature} alt={`Unterschrift ${l.to}`} /> : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

/* ---------- Schlüsselbuch / Ausgabeliste (Druck) ---------- */

function BookView({ db, active, today }: { db: LoanDb; active: ActiveLoan[]; today: string }) {
  const [withStock, setWithStock] = useState(true);
  const c = new Intl.Collator('de', { numeric: true });
  const items = [...db.items].sort((a, b) => c.compare(a.name, b.name));
  return (
    <div className="loan-book">
      <Card className="no-print">
        <p>Liste zum Ausdrucken oder als PDF speichern: was gerade ausgegeben ist – und auf Wunsch der ganze Bestand mit Aufbewahrungsort.</p>
        <div className="choice-row" role="group" aria-label="Was drucken?">
          <button type="button" className={`choice-btn ${!withStock ? 'on' : ''}`} aria-pressed={!withStock} onClick={() => setWithStock(false)}>Nur Ausgegebenes</button>
          <button type="button" className={`choice-btn ${withStock ? 'on' : ''}`} aria-pressed={withStock} onClick={() => setWithStock(true)}>Mit Bestand</button>
        </div>
        <button className="btn primary big-btn loan-gap" onClick={() => window.print()}><Printer size={22} /> Drucken</button>
      </Card>
      <h2 className="loan-book-title">Schlüsselbuch – Ausgabeliste <span className="muted">Stand {fmtDay(today)}</span></h2>
      <h3 className="sub-h">Zurzeit ausgegeben ({active.length})</h3>
      {active.length === 0 ? <p>Nichts ausgegeben.</p> : (
        <div className="loan-table-wrap">
          <table className="list loan-table">
            <thead><tr><th>Gegenstand</th><th>Nr.</th><th>An wen</th><th>Zweck</th><th>Seit</th><th>Rückgabe geplant</th><th>Quittung</th></tr></thead>
            <tbody>
              {active.map((a) => (
                <tr key={a.loan.id} className={a.overdue ? 'row-bad' : ''}>
                  <td>{a.item.name}{a.loan.qty > 1 ? ` × ${a.loan.qty}` : ''}</td>
                  <td>{a.item.code || '–'}</td>
                  <td>{a.loan.to}</td>
                  <td>{a.loan.purpose || '–'}</td>
                  <td>{fmtTime(a.loan.issuedAt)}</td>
                  <td>{fmtDay(a.loan.due)}{a.overdue && <strong className="loan-bad"> – überfällig</strong>}</td>
                  <td>{a.loan.signature ? <img className="loan-sig-img" src={a.loan.signature} alt={`Unterschrift ${a.loan.to}`} /> : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {withStock && items.length > 0 && (
        <>
          <h3 className="sub-h">Bestand ({items.length})</h3>
          <div className="loan-table-wrap">
            <table className="list loan-table">
              <thead><tr><th>Gegenstand</th><th>Art</th><th>Nr.</th><th>Aufbewahrung</th><th>Exemplare</th><th>Da</th><th>Unterwegs</th></tr></thead>
              <tbody>
                {items.map((i) => {
                  const av = availability(i, db.loans);
                  return <tr key={i.id}><td>{i.name}</td><td>{LOAN_KIND_LABEL[i.kind]}</td><td>{i.code || '–'}</td><td>{i.place || '–'}</td><td>{av.total}{av.lost ? ` (${av.lost} verloren)` : ''}</td><td>{av.free}</td><td>{av.out}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="muted small">Unterschriften sind Quittungen für den Hausgebrauch, keine rechtsverbindlichen elektronischen Signaturen.</p>
    </div>
  );
}
