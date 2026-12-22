import { useMemo, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { fitResolve } from '../../print/autoLength';
import { loadedCassette } from '../../print/cassette';
import { exampleData, withExamples } from '../../print/examples';
import { libraryTemplate } from '../../print/library';
import type { Data } from '../../print/model';
import { usePrinters } from '../../print/printers';
import { symbolRule } from '../../print/symbolRules';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { IconPicker } from '../../ui/IconPicker';
import { SymbolInput } from '../../ui/SymbolInput';
import { LabelPreview } from './LabelPreview';
import { PrinterPanel } from './PrinterPanel';

const BANDS = [6, 9, 12, 18, 24] as const;
type Lines = 1 | 2 | 3;
/** Gibt es dafür eine Vorlage in der Bibliothek? (1 Zeile ab 6 mm, 2 Zeilen ab 12 mm, 3 Zeilen ab 18 mm) */
export const freeTemplateId = (lines: Lines, mm: number) => `lib-frei${lines}-band${mm}`;
export const freeAvailable = (lines: Lines, mm: number) => !!libraryTemplate(freeTemplateId(lines, mm));
const MAX_LABELS = 200;
interface Item { id: number; text: string; zeile2: string; zeile3: string; n: number }
const FIELDS: { key: 'text' | 'zeile2' | 'zeile3'; label: string; ph: string }[] = [
  { key: 'text', label: 'Erste Zeile', ph: 'z. B. Werkzeugschrank' },
  { key: 'zeile2', label: 'Zweite Zeile', ph: 'z. B. Akkus und Ladegeräte' },
  { key: 'zeile3', label: 'Dritte Zeile', ph: 'z. B. Fach unten' },
];

/**
 * Freies Etikett: einfach beschriften, ein-, zwei- oder dreizeilig, mit Sonderzeichen, mehrere Etiketten in einem Druckauftrag.
 * Jedes Etikett wird nur so lang, wie sein Text es braucht.
 */
export function PrintFree({ initialPrinter }: { initialPrinter?: string }) {
  const cas = loadedCassette(usePrinters());
  const [mm, setMm] = useState<number>(cas && BANDS.includes(cas.mm as 6) ? cas.mm : 12);
  const [lines, setLines] = useState<Lines>(1);
  const [icon, setIcon] = useState('');
  const [items, setItems] = useState<Item[]>([{ id: 1, text: '', zeile2: '', zeile3: '', n: 1 }]);
  const [next, setNext] = useState(2);
  const rule = symbolRule('Versand & Allgemein');
  const pick = (l: Lines, w: number) => { // Breite oder Zeilenzahl ändern: nur Paare, die es gibt
    if (freeAvailable(l, w)) { setLines(l); setMm(w); return true; }
    return false;
  };
  const t = useMemo(() => libraryTemplate(freeTemplateId(lines, mm)), [lines, mm]);
  const used = FIELDS.slice(0, lines).map((f) => f.key);
  const filled = items.filter((i) => used.some((k) => i[k].trim()));
  const docs = useMemo(() => {
    if (!t) return [];
    return filled.flatMap((i) => { const d = fitResolve(t, { text: i.text, zeile2: i.zeile2, zeile3: i.zeile3 } as Data, true, { icon, iconOk: rule.icon }); return Array.from({ length: Math.max(1, Math.min(MAX_LABELS, Math.round(i.n) || 1)) }, () => d); }).slice(0, MAX_LABELS);
  }, [t, filled.map((i) => `${i.text}|${i.zeile2}|${i.zeile3}|${i.n}`).join('§'), icon]); // eslint-disable-line react-hooks/exhaustive-deps
  const example = t ? fitResolve(t, withExamples({}, exampleData(t)), true, { icon, iconOk: rule.icon }) : undefined;
  const set = (id: number, patch: Partial<Item>) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const add = (from?: Item) => { setItems((l) => [...l, { id: next, text: from?.text ?? '', zeile2: from?.zeile2 ?? '', zeile3: from?.zeile3 ?? '', n: 1 }]); setNext((n) => n + 1); };
  const lineHint = (l: Lines) => (freeAvailable(l, mm) ? '' : `Das gibt es erst ab ${BANDS.find((b) => freeAvailable(l, b))} mm Band`);
  return (
    <Card title="Eigene Beschriftung">
      <p className="muted">Text eintippen – das Etikett wird nur so lang, wie es sein muss. Für mehrere Etiketten einfach „Weiteres Etikett“ antippen; alle kommen in einem Druckauftrag.</p>
      <div data-free-setup>
        <p className="small"><strong>1. Wie breit ist das Band im Drucker?</strong></p>
        <div className="row-actions" role="group" aria-label="Bandbreite">
          {BANDS.map((b) => <button key={b} type="button" className={`btn ${mm === b ? 'active' : ''}`} aria-pressed={mm === b} data-free-band={b} onClick={() => { if (!pick(lines, b)) { const l = ([1, 2, 3] as Lines[]).filter((x) => freeAvailable(x, b)).pop(); if (l) pick(l, b); } }}>{b} mm</button>)}
        </div>
        {cas && <p className="small muted">Im Drucker eingelegt: {cas.mm} mm.</p>}
        <p className="small"><strong>2. Wie viele Zeilen?</strong></p>
        <div className="row-actions" role="group" aria-label="Zeilen">
          {([1, 2, 3] as Lines[]).map((l) => <button key={l} type="button" className={`btn ${lines === l ? 'active' : ''}`} aria-pressed={lines === l} disabled={!freeAvailable(l, mm)} title={lineHint(l)} data-free-lines={l} onClick={() => pick(l, mm)}>{l === 1 ? 'Einzeilig' : l === 2 ? 'Zweizeilig' : 'Dreizeilig'}</button>)}
        </div>
        {lines < 3 && !freeAvailable(3, mm) && <p className="small muted">Drei Zeilen brauchen mindestens 18 mm Band, zwei Zeilen mindestens 12 mm.</p>}
      </div>
      <p className="small"><strong>3. Was soll draufstehen?</strong></p>
      <ul className="plain-list" data-free-items>
        {items.map((it, idx) => (
          <li key={it.id} className="card-lite" data-free-item>
            <div className="form-grid">
              {FIELDS.slice(0, lines).map((f) => <Field key={f.key} label={items.length > 1 ? `Etikett ${idx + 1} – ${f.label}` : f.label}><SymbolInput groups={rule.groups} ariaLabel={`${f.label} (Etikett ${idx + 1})`} placeholder={f.ph} value={it[f.key]} onChange={(v) => set(it.id, { [f.key]: v })} /></Field>)}
              <Field label="Wie oft?"><NumInput ariaLabel={`Anzahl (Etikett ${idx + 1})`} value={it.n} onChange={(v) => set(it.id, { n: v })} /></Field>
            </div>
            <p className="row-actions">
              <button type="button" className="btn small" data-free-copy onClick={() => add(it)}><Copy size={14} /> Als Vorlage für das nächste</button>
              {items.length > 1 && <button type="button" className="btn small ghost" data-free-remove aria-label={`Etikett ${idx + 1} entfernen`} onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))}><Trash2 size={14} /> Entfernen</button>}
            </p>
          </li>
        ))}
      </ul>
      <p className="row-actions"><button type="button" className="btn" data-free-add onClick={() => add()}><Plus size={16} /> Weiteres Etikett</button></p>
      {rule.icon && <IconPicker groups={rule.icons} value={icon} onChange={setIcon} />}
      {!t && <Notice kind="warn">Für diese Bandbreite gibt es keine Vorlage.</Notice>}
      {t && (
        <div className="print-side">
          {docs.length === 0 && example && <><div className="label-stage"><LabelPreview doc={example} zoom={Math.min(3, 70 / example.w)} /></div><p className="lib-example" data-free-example>Beispiel – gedruckt wird nur, was du einträgst.</p></>}
          {docs.length > 0 && <div data-free-list><p><strong>{docs.length} {docs.length === 1 ? 'Etikett' : 'Etiketten'}</strong>{docs.length > 1 ? ' – alle in einem Druckauftrag, jedes so lang wie nötig:' : ':'}</p>
            <ul className="lib-batch-list">{docs.slice(0, 40).map((d, i) => <li key={i} data-free-doc={d.w}><LabelPreview doc={d} zoom={Math.min(2.2, 150 / Math.max(d.w, 1))} /><span className="small muted">{d.w} mm</span></li>)}</ul>
            {docs.length > 40 && <p className="small muted">… und {docs.length - 40} weitere.</p>}</div>}
          <PrinterPanel docs={docs} title={docs.length > 1 ? `${docs.length} Etiketten` : 'Eigene Beschriftung'} initialPrinter={initialPrinter} goLabel={docs.length > 1 ? `Alle ${docs.length} Etiketten drucken` : undefined} waitText={docs.length === 0 ? 'Erst oben eintragen, was draufstehen soll.' : undefined} />
        </div>
      )}
    </Card>
  );
}
