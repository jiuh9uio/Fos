import { useMemo, useState } from 'react';
import { Copy, Plus, QrCode, Trash2, Type } from 'lucide-react';
import { fitResolve } from '../../print/autoLength';
import { loadedCassette } from '../../print/cassette';
import { exampleData, withExamples } from '../../print/examples';
import { libraryTemplate } from '../../print/library';
import type { Data, LabelDoc } from '../../print/model';
import { usePrinters } from '../../print/printers';
import { QR_KINDS, qrContent, qrProblem, type QrKind } from '../../print/qrContent';
import { codeModules } from '../../print/renderSvg';
import { symbolRule } from '../../print/symbolRules';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { IconPicker } from '../../ui/IconPicker';
import { SymbolInput } from '../../ui/SymbolInput';
import { LabelPreview } from './LabelPreview';
import { LayoutControls } from './LayoutControls';
import { PrinterPanel } from './PrinterPanel';

const BANDS = [6, 9, 12, 18, 24] as const;
type Lines = 1 | 2 | 3;
type Mode = 'text' | 'qr';
/** Vorlage der Bibliothek: Text 1–3 Zeilen (ab 6 / 12 / 18 mm) bzw. QR-Code mit 1–2 Zeilen (ab 12 mm) */
export const freeTemplateId = (lines: Lines, mm: number, mode: Mode = 'text') => (mode === 'qr' ? `lib-qr-frei-band${mm}` : `lib-frei${lines}-band${mm}`);
export const freeAvailable = (lines: Lines, mm: number, mode: Mode = 'text') => (mode === 'qr' && lines > 2 ? false : !!libraryTemplate(freeTemplateId(lines, mm, mode)));
const MAX_LABELS = 200;
interface Item { id: number; text: string; zeile2: string; zeile3: string; qa: string; qb: string; n: number }
const blank = (id: number): Item => ({ id, text: '', zeile2: '', zeile3: '', qa: '', qb: '', n: 1 });
const FIELDS: { key: 'text' | 'zeile2' | 'zeile3'; label: string; ph: string }[] = [
  { key: 'text', label: 'Erste Zeile', ph: 'z. B. Werkzeugschrank' },
  { key: 'zeile2', label: 'Zweite Zeile', ph: 'z. B. Akkus und Ladegeräte' },
  { key: 'zeile3', label: 'Dritte Zeile', ph: 'z. B. Fach unten' },
];
const QR_LINES: { key: 'zeile2' | 'zeile3'; label: string; ph: string }[] = [
  { key: 'zeile2', label: 'Erste Zeile neben dem Code', ph: 'z. B. Anleitung' },
  { key: 'zeile3', label: 'Zweite Zeile neben dem Code', ph: 'z. B. Drucker Werkstatt' },
];
const de = (n: number, d = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: d });

/** Wie fein ist der feinste QR-Code? Druckpunkte je Modul; Richtwerte wie in der Druckprüfung (unter 2 nicht verlässlich, unter 3 knapp). */
function qrDensity(docs: LabelDoc[], dpi: number): { dots: number; modules: number; size: number } | null {
  let worst: { dots: number; modules: number; size: number } | null = null;
  for (const d of docs) for (const e of d.elements) {
    if (e.type !== 'qr') continue;
    const n = codeModules('qrcode', e.data);
    if (!n) continue;
    const dots = ((e.size / n) * dpi) / 25.4;
    if (!worst || dots < worst.dots) worst = { dots, modules: n, size: e.size };
  }
  return worst;
}

/**
 * Eigene Beschriftung: Text (1–3 Zeilen) oder QR-Code mit Text, mit Sonderzeichen, mehrere Etiketten in einem Druckauftrag.
 * Jedes Etikett wird nur so lang, wie sein Inhalt es braucht. Nur TZe-Band.
 */
export function PrintFree({ initialPrinter }: { initialPrinter?: string }) {
  const cas = loadedCassette(usePrinters());
  const [mode, setMode] = useState<Mode>('text');
  const [mm, setMm] = useState<number>(cas && BANDS.includes(cas.mm as 6) ? cas.mm : 12);
  const [lines, setLines] = useState<Lines>(1);
  const [kind, setKind] = useState<QrKind>('link');
  const [icon, setIcon] = useState('');
  const [autoLen, setAutoLen] = useState(true), [len, setLen] = useState(40), [side, setSide] = useState<'links' | 'rechts'>('links');
  const [items, setItems] = useState<Item[]>([blank(1)]);
  const [next, setNext] = useState(2);
  const rule = symbolRule('Freitext & QR-Code');
  const maxLines: Lines = mode === 'qr' ? 2 : 3;
  const avail = (l: Lines, w: number, m: Mode = mode) => freeAvailable(l, w, m);
  const lineCount = Math.min(lines, maxLines) as Lines;
  const switchMode = (m: Mode) => {
    const l = (Math.min(lines, m === 'qr' ? 2 : 3) as Lines);
    const w = [mm, 12, 18, 24, 9, 6].find((x) => avail(l, x, m) || avail(1, x, m));
    if (w === undefined) return;
    setMode(m); setMm(w); setLines(avail(l, w, m) ? l : 1);
  };
  const pick = (l: Lines, w: number) => { if (avail(l, w)) { setLines(l); setMm(w); return true; } return false; };
  const t = useMemo(() => libraryTemplate(freeTemplateId(lineCount, mm, mode)), [lineCount, mm, mode]);
  const qrKind = QR_KINDS.find((k) => k.id === kind)!;
  const dataOf = (i: Item): Data => (mode === 'qr'
    ? { text: qrContent(kind, i.qa, i.qb), zeile2: i.zeile2, zeile3: lineCount === 2 ? i.zeile3 : '' }
    : { text: i.text, zeile2: i.zeile2, zeile3: i.zeile3 });
  const fitOpts = { icon: mode === 'text' ? icon : '', iconOk: rule.icon, side, ...(autoLen ? {} : { fixedLen: len }) };
  const filled = items.filter((i) => (mode === 'qr' ? !!qrContent(kind, i.qa, i.qb) : FIELDS.slice(0, lineCount).some((f) => i[f.key].trim())));
  const docs = useMemo(() => {
    if (!t) return [];
    return filled.flatMap((i) => { const d = fitResolve(t, dataOf(i), true, fitOpts); return Array.from({ length: Math.max(1, Math.min(MAX_LABELS, Math.round(i.n) || 1)) }, () => d); }).slice(0, MAX_LABELS);
  }, [t, mode, kind, lineCount, filled.map((i) => `${i.text}|${i.zeile2}|${i.zeile3}|${i.qa}|${i.qb}|${i.n}`).join('§'), icon, autoLen, len, side]); // eslint-disable-line react-hooks/exhaustive-deps
  const example = t ? fitResolve(t, mode === 'qr' ? { text: 'https://beispiel.de/anleitung', zeile2: 'Anleitung', zeile3: 'Drucker' } : withExamples({}, exampleData(t)), true, fitOpts) : undefined;
  const dens = mode === 'qr' ? qrDensity(docs.length ? docs : example ? [example] : [], cas?.printer.dpi ?? 180) : null;
  const set = (id: number, patch: Partial<Item>) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const add = (from?: Item) => { setItems((l) => [...l, { ...blank(next), ...(from ? { text: from.text, zeile2: from.zeile2, zeile3: from.zeile3, qa: from.qa, qb: from.qb } : {}) }]); setNext((n) => n + 1); };
  const lineHint = (l: Lines) => (avail(l, mm) ? '' : `Das gibt es erst ab ${BANDS.find((b) => avail(l, b))} mm Band`);
  return (
    <Card title="Eigene Beschriftung">
      <p className="muted">Tippe ein, was draufstehen soll – das Etikett wird nur so lang, wie es sein muss. Mehrere Etiketten kommen in einem Druckauftrag.</p>

      <section className="free-step" data-free-setup>
        <h3 className="free-h"><span className="free-nr">1</span> Was für ein Etikett?</h3>
        <div className="free-modes" role="group" aria-label="Art des Etiketts">
          <button type="button" className={`free-mode ${mode === 'text' ? 'on' : ''}`} aria-pressed={mode === 'text'} data-free-mode="text" onClick={() => switchMode('text')}><Type size={22} aria-hidden /><strong>Nur Text</strong><span className="small muted">1, 2 oder 3 Zeilen</span></button>
          <button type="button" className={`free-mode ${mode === 'qr' ? 'on' : ''}`} aria-pressed={mode === 'qr'} data-free-mode="qr" onClick={() => switchMode('qr')}><QrCode size={22} aria-hidden /><strong>Mit QR-Code</strong><span className="small muted">Link, WLAN, Telefon, E-Mail …</span></button>
        </div>
      </section>

      <section className="free-step">
        <h3 className="free-h"><span className="free-nr">2</span> Band und Zeilen</h3>
        <p className="small muted">Wie breit ist das Band im Drucker?</p>
        <div className="row-actions" role="group" aria-label="Bandbreite">
          {BANDS.map((b) => <button key={b} type="button" className={`btn ${mm === b ? 'active' : ''}`} aria-pressed={mm === b} disabled={!avail(1, b)} data-free-band={b} onClick={() => { if (!pick(lineCount, b)) { const l = ([1, 2, 3] as Lines[]).filter((x) => avail(x, b)).pop(); if (l) pick(l, b); } }}>{b} mm</button>)}
        </div>
        {cas && <p className="small muted">Im Drucker eingelegt: {cas.mm} mm.</p>}
        <p className="small muted">{mode === 'qr' ? 'Wie viele Zeilen neben dem Code?' : 'Wie viele Zeilen?'}</p>
        <div className="row-actions" role="group" aria-label="Zeilen">
          {([1, 2, 3] as Lines[]).filter((l) => l <= maxLines).map((l) => <button key={l} type="button" className={`btn ${lineCount === l ? 'active' : ''}`} aria-pressed={lineCount === l} disabled={!avail(l, mm)} title={lineHint(l)} data-free-lines={l} onClick={() => pick(l, mm)}>{l === 1 ? 'Eine Zeile' : l === 2 ? 'Zwei Zeilen' : 'Drei Zeilen'}</button>)}
        </div>
        {mode === 'text' && lineCount < 3 && !avail(3, mm) && <p className="small muted">Drei Zeilen brauchen mindestens 18 mm Band, zwei Zeilen mindestens 12 mm.</p>}
        {mode === 'qr' && <p className="small muted">QR-Codes gibt es ab 12 mm Band – auf schmalerem Band wäre der Code zu klein zum Scannen.</p>}
        {mode === 'qr' && (
          <>
            <p className="small muted" style={{ marginTop: '0.6rem' }}>Was soll der Code beim Scannen tun?</p>
            <div className="row-actions" role="group" aria-label="Inhalt des QR-Codes">
              {QR_KINDS.map((k) => <button key={k.id} type="button" className={`btn ${kind === k.id ? 'active' : ''}`} aria-pressed={kind === k.id} data-free-qrkind={k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
            </div>
          </>
        )}
      </section>

      <section className="free-step">
        <h3 className="free-h"><span className="free-nr">3</span> Was soll draufstehen?</h3>
        <ul className="plain-list" data-free-items>
          {items.map((it, idx) => {
            const sfx = items.length > 1 ? `Etikett ${idx + 1} – ` : '';
            const problem = mode === 'qr' ? qrProblem(kind, it.qa) : null;
            return (
              <li key={it.id} className="card-lite" data-free-item>
                <div className="form-grid">
                  {mode === 'qr' ? (
                    <>
                      <Field label={`${sfx}${qrKind.a}`}><input type="text" aria-label={`${qrKind.a} (Etikett ${idx + 1})`} placeholder={qrKind.exA} value={it.qa} onChange={(e) => set(it.id, { qa: e.target.value })} data-free-qr-a /></Field>
                      {qrKind.b && <Field label={`${sfx}${qrKind.b}`}><input type="text" aria-label={`${qrKind.b} (Etikett ${idx + 1})`} placeholder={qrKind.exB} value={it.qb} onChange={(e) => set(it.id, { qb: e.target.value })} /></Field>}
                      {QR_LINES.slice(0, lineCount).map((f) => <Field key={f.key} label={`${sfx}${f.label}`}><SymbolInput groups={rule.groups} ariaLabel={`${f.label} (Etikett ${idx + 1})`} placeholder={f.ph} value={it[f.key]} onChange={(v) => set(it.id, { [f.key]: v })} /></Field>)}
                    </>
                  ) : FIELDS.slice(0, lineCount).map((f) => <Field key={f.key} label={`${sfx}${f.label}`}><SymbolInput groups={rule.groups} ariaLabel={`${f.label} (Etikett ${idx + 1})`} placeholder={f.ph} value={it[f.key]} onChange={(v) => set(it.id, { [f.key]: v })} /></Field>)}
                  <Field label="Wie oft?"><NumInput ariaLabel={`Anzahl (Etikett ${idx + 1})`} value={it.n} onChange={(v) => set(it.id, { n: v })} /></Field>
                </div>
                {problem && <p className="small warn-text" data-free-qr-problem>{problem}</p>}
                <p className="row-actions">
                  <button type="button" className="btn small" data-free-copy onClick={() => add(it)}><Copy size={14} /> Als Vorlage für das nächste</button>
                  {items.length > 1 && <button type="button" className="btn small ghost" data-free-remove aria-label={`Etikett ${idx + 1} entfernen`} onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))}><Trash2 size={14} /> Entfernen</button>}
                </p>
              </li>
            );
          })}
        </ul>
        <p className="row-actions"><button type="button" className="btn" data-free-add onClick={() => add()}><Plus size={16} /> Weiteres Etikett</button></p>
        {mode === 'text' && rule.icon && <IconPicker groups={rule.icons} value={icon} onChange={setIcon} />}
      </section>

      <section className="free-step">
        <h3 className="free-h"><span className="free-nr">4</span> Länge und Anordnung</h3>
        <LayoutControls auto={autoLen} onAuto={setAutoLen} len={len} onLen={setLen} side={side} onSide={setSide} sideWhat={mode === 'qr' ? 'QR-Code' : icon && icon !== 'ohne' ? 'Symbol' : null} />
      </section>

      {!t && <Notice kind="warn">Für diese Bandbreite gibt es keine Vorlage.</Notice>}
      {t && (
        <section className="free-step print-side">
          <h3 className="free-h"><span className="free-nr">5</span> Ansehen und drucken</h3>
          {docs.length === 0 && example && <><div className="label-stage"><LabelPreview doc={example} zoom={Math.min(3, 70 / example.w)} /></div><p className="lib-example" data-free-example>Beispiel – gedruckt wird nur, was du einträgst.</p></>}
          {docs.length > 0 && <div data-free-list><p><strong>{docs.length} {docs.length === 1 ? 'Etikett' : 'Etiketten'}</strong>{docs.length > 1 ? ' – alle in einem Druckauftrag, jedes so lang wie nötig:' : ':'}</p>
            <ul className="lib-batch-list">{docs.slice(0, 40).map((d, i) => <li key={i} data-free-doc={d.w}><LabelPreview doc={d} zoom={Math.min(2.2, 150 / Math.max(d.w, 1))} /><span className="small muted">{d.w} mm</span></li>)}</ul>
            {docs.length > 40 && <p className="small muted">… und {docs.length - 40} weitere.</p>}</div>}
          {dens && (
            <p className={`small ${dens.dots < 2 ? 'warn-text' : 'muted'}`} data-free-density>
              QR-Code: {dens.modules} × {dens.modules} Felder auf {de(dens.size)} mm, rund {de(dens.dots)} Druckpunkte je Feld.{' '}
              {dens.dots < 2 ? 'Zu fein – so wird er nicht verlässlich lesbar. Kürzeren Inhalt wählen oder breiteres Band nehmen.' : dens.dots < 3 ? 'Knapp: als Richtwert gelten mindestens 3 Punkte. Bitte vor dem Aufkleben mit dem Handy ausprobieren.' : 'Das ist ein üblicher Richtwert. Ob dein Handy den Code lesen kann, zeigt nur ein echter Test.'}
            </p>
          )}
          <PrinterPanel docs={docs} title={docs.length > 1 ? `${docs.length} Etiketten` : 'Eigene Beschriftung'} initialPrinter={initialPrinter} goLabel={docs.length > 1 ? `Alle ${docs.length} Etiketten drucken` : undefined} waitText={docs.length === 0 ? (mode === 'qr' ? 'Erst oben eintragen, was der QR-Code enthalten soll.' : 'Erst oben eintragen, was draufstehen soll.') : undefined} />
        </section>
      )}
    </Card>
  );
}
