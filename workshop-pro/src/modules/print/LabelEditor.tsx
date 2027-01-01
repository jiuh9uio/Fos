import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, ArrowDown, ArrowUp, Barcode, Braces, Check, Circle, ClipboardPaste, Copy, Grid3x3, Image as ImageIcon, Layers, LayoutTemplate, Minus, Plus, QrCode, Redo2, RotateCw, Save, Shapes, Square, Table, Trash2, Type, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { uid } from '../../core/num';
import { exampleData } from '../../print/examples';
import { boxOf, outside, resolve, type FontId, type LabelEl, type LabelTemplate, type Rot, type SourceId } from '../../print/model';
import { usePrinters } from '../../print/printers';
import { ptTape } from '../../print/ptouch';
import { records, SOURCE_FIELDS, SOURCE_LABEL } from '../../print/sources';
import { allTemplates, duplicateTemplate, newTemplate, removeTemplate, saveTemplate, useOwnTemplates } from '../../print/templates';
import { Field, Notice, NumInput } from '../../ui/components';
import { fieldName, fromFriendly, toFriendly } from '../../print/fieldNames';
import { LabelPreview } from './LabelPreview';

const svgUri = (inner: string) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`)}`;
/** Einfache, selbst gezeichnete Symbole. Keine normgerechten Sicherheitszeichen. */
export const SYMBOLS: { id: string; label: string; src: string }[] = [
  { id: 'achtung', label: 'Achtung', src: svgUri('<path d="M12 3 22 21H2Z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.6" fill="#000"/>') },
  { id: 'blitz', label: 'Blitz', src: svgUri('<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>') },
  { id: 'pfeil', label: 'Pfeil', src: svgUri('<path d="M3 12h17M14 6l6 6-6 6"/>') },
  { id: 'erde', label: 'Erdung', src: svgUri('<path d="M12 3v9M5 12h14M8 16h8M10.5 20h3"/>') },
  { id: 'haken', label: 'Haken', src: svgUri('<path d="M4 13l5 5L20 6"/>') },
  { id: 'kreuz', label: 'Kreuz', src: svgUri('<path d="M5 5l14 14M19 5 5 19"/>') },
];
const ROUND = (v: number) => Math.round(v * 100) / 100;
const TYPE_LABEL: Record<LabelEl['type'], string> = { text: 'Text', qr: 'QR-Code', datamatrix: 'DataMatrix', barcode: 'Strichcode', line: 'Linie', rect: 'Rahmen', ellipse: 'Kreis/Ellipse', image: 'Bild', table: 'Tabelle' };
const FONT_LABEL: Record<FontId, string> = { sans: 'Standard (Arial)', serif: 'Mit Serifen (Times)', mono: 'Schreibmaschine (Courier)' };
const label = (e: LabelEl) => (e.type === 'text' ? `Text „${toFriendly(e.text).slice(0, 28)}“` : e.type === 'qr' || e.type === 'datamatrix' || e.type === 'barcode' ? `${TYPE_LABEL[e.type]} ${toFriendly(e.data).slice(0, 22)}` : TYPE_LABEL[e.type]);
const TYPE_ICON: Record<LabelEl['type'], typeof Type> = { text: Type, qr: QrCode, datamatrix: Grid3x3, barcode: Barcode, line: Minus, rect: Square, ellipse: Circle, image: ImageIcon, table: Table };
const PX_MM = 96 / 25.4;
/** Zoom, damit ein Etikett in einen Kasten passt (Vorschaubild in der Liste) */
const fitZoom = (w: number, h: number, bw: number, bh: number) => Math.min(bw / (w * PX_MM), bh / (h * PX_MM));
/** Zwischenablage für Elemente – bleibt beim Wechsel der Vorlage erhalten */
let clipboard: LabelEl[] = [];
const cloneEl = (e: LabelEl, dx = 0, dy = 0): LabelEl => ({ ...e, ...(e.type === 'table' ? { rows: e.rows.map((r) => [...r]) } : {}), id: uid('el'), x: ROUND(e.x + dx), y: ROUND(e.y + dy) }) as LabelEl;

/** Etiketten-Editor: verschieben, Größe ziehen, ausrichten, Ebenen, Rückgängig, Kopieren – Maße in mm, Vorschau mit Beispieldaten. */
export function LabelEditor({ openId }: { openId?: string } = {}) {
  const own = useOwnTemplates(), templates = allTemplates(own), printers = usePrinters();
  const [t, setTRaw] = useState<LabelTemplate>(() => (openId && own.find((x) => x.id === openId)) || own[0] || newTemplate());
  /** ohne eigene Vorlage zuerst die Startseite (leer anfangen oder von fertiger Vorlage ausgehen) */
  const [started, setStarted] = useState(own.length > 0);
  /** von außen verlinkt (z. B. aus der Vorlagen-Übersicht „Bearbeiten“) – einmal öffnen, spätere eigene Auswahl nicht überschreiben */
  const openedRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!openId || openedRef.current === openId) return;
    openedRef.current = openId;
    const found = own.find((x) => x.id === openId);
    if (found) { reset(found, false); setStarted(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, own]);
  const builtins = templates.filter((x) => x.builtin);
  const [baseId, setBaseId] = useState(builtins[0]?.id ?? '');
  const [sel, setSel] = useState<string[]>([]), [grid, setGrid] = useState(1), [snap, setSnap] = useState(true), [real, setReal] = useState(false), [dirty, setDirty] = useState(false), [withData, setWithData] = useState(true), [zoomMul, setZoomMul] = useState(1);
  const hist = useRef<{ past: LabelTemplate[]; future: LabelTemplate[] }>({ past: [], future: [] }), [, setTick] = useState(0);
  const stage = useRef<HTMLDivElement>(null), [stageW, setStageW] = useState(640);
  useEffect(() => { const m = () => setStageW(stage.current?.clientWidth || 640); m(); window.addEventListener('resize', m); return () => window.removeEventListener('resize', m); }, []);
  const doc = t.doc, pxPerMm = 96 / 25.4;
  const zoom = real ? 1 : Math.max(0.5, Math.min(12, Math.max(1, Math.min(6, (stageW - 24) / (doc.w * pxPerMm), 340 / (doc.h * pxPerMm))) * zoomMul));
  const k = zoom * pxPerMm; // Bildschirmpunkte je mm
  const cur = sel.length === 1 ? doc.elements.find((e) => e.id === sel[0]) : undefined;
  const chosen = doc.elements.filter((e) => sel.includes(e.id));
  const over = outside(doc);
  const editable = !t.builtin;

  /** Jede Änderung geht über die Verlaufsliste (Rückgängig/Wiederholen); merge = Teil derselben Bewegung */
  const change = (next: LabelTemplate, merge = false) => {
    if (!merge) { hist.current.past = [...hist.current.past.slice(-99), t]; hist.current.future = []; }
    setTRaw(next); setDirty(true); setTick((n) => n + 1);
  };
  const reset = (n: LabelTemplate, isDirty: boolean) => { hist.current = { past: [], future: [] }; setTRaw(n); setSel([]); setDirty(isDirty); };
  const undo = () => { const h = hist.current; if (!h.past.length) return; h.future = [t, ...h.future]; setTRaw(h.past[h.past.length - 1]); h.past = h.past.slice(0, -1); setDirty(true); setTick((n) => n + 1); };
  const redo = () => { const h = hist.current; if (!h.future.length) return; h.past = [...h.past, t]; setTRaw(h.future[0]); h.future = h.future.slice(1); setDirty(true); setTick((n) => n + 1); };
  const setDoc = (d: Partial<LabelTemplate['doc']>, merge = false) => change({ ...t, doc: { ...doc, ...d } }, merge);
  const setEl = (id: string, p: Partial<LabelEl>, merge = false) => setDoc({ elements: doc.elements.map((e) => (e.id === id ? ({ ...e, ...p } as LabelEl) : e)) }, merge);
  const add = (e: LabelEl) => { setDoc({ elements: [...doc.elements, e] }); setSel([e.id]); };
  const pick = (id: string) => { if (dirty && !confirm('Änderungen an dieser Vorlage verwerfen?')) return; const n = templates.find((x) => x.id === id); if (n) reset(n, false); };
  const save = () => { saveTemplate(t); setDirty(false); };
  const ownCopy = () => { const c = duplicateTemplate(t); reset(c, false); };
  const fromBase = () => { const b = templates.find((x) => x.id === baseId); if (!b) return; if (dirty && !confirm('Änderungen an dieser Vorlage verwerfen?')) return; reset(duplicateTemplate(b), false); setStarted(true); };
  const startEmpty = () => { if (dirty && !confirm('Änderungen verwerfen?')) return; reset(newTemplate(), true); setStarted(true); };
  const sample = records(t.source)[0]?.data ?? exampleData(t);
  const shown = withData ? resolve(doc, sample, 0, 1) : doc;

  const remove = () => { if (!editable || !sel.length) return; setDoc({ elements: doc.elements.filter((e) => !sel.includes(e.id)) }); setSel([]); };
  const copy = () => { if (chosen.length) clipboard = chosen.map((e) => ({ ...e })); setTick((n) => n + 1); };
  const paste = () => { if (!editable || !clipboard.length) return; const n = clipboard.map((e) => cloneEl(e, 2, 2)); setDoc({ elements: [...doc.elements, ...n] }); setSel(n.map((e) => e.id)); clipboard = n.map((e) => ({ ...e })); };
  const duplicate = () => { if (!editable || !chosen.length) return; const n = chosen.map((e) => cloneEl(e, 2, 2)); setDoc({ elements: [...doc.elements, ...n] }); setSel(n.map((e) => e.id)); };
  const nudge = (dx: number, dy: number) => { if (!editable || !chosen.length) return; setDoc({ elements: doc.elements.map((e) => (sel.includes(e.id) ? ({ ...e, x: ROUND(e.x + dx), y: ROUND(e.y + dy) } as LabelEl) : e)) }); };
  /** Ausrichten: ein Element am Etikett, mehrere aneinander */
  const align = (how: 'l' | 'c' | 'r' | 't' | 'm' | 'b') => {
    if (!editable || !chosen.length) return;
    const bs = chosen.map((e) => ({ e, b: boxOf(e) }));
    const fr = chosen.length === 1 ? { x0: 0, y0: 0, x1: doc.w, y1: doc.h } : { x0: Math.min(...bs.map((x) => x.e.x)), y0: Math.min(...bs.map((x) => x.e.y)), x1: Math.max(...bs.map((x) => x.e.x + x.b.w)), y1: Math.max(...bs.map((x) => x.e.y + x.b.h)) };
    const pos = (b: { w: number; h: number }): { x?: number; y?: number } => ({ l: { x: fr.x0 }, c: { x: (fr.x0 + fr.x1 - b.w) / 2 }, r: { x: fr.x1 - b.w }, t: { y: fr.y0 }, m: { y: (fr.y0 + fr.y1 - b.h) / 2 }, b: { y: fr.y1 - b.h } })[how];
    setDoc({ elements: doc.elements.map((e) => { const x = bs.find((y) => y.e.id === e.id); if (!x) return e; const p = pos(x.b); return { ...e, ...(p.x !== undefined ? { x: ROUND(p.x) } : {}), ...(p.y !== undefined ? { y: ROUND(p.y) } : {}) } as LabelEl; }) });
  };
  const layer = (id: string, dir: 1 | -1) => { const i = doc.elements.findIndex((e) => e.id === id), j = i + dir; if (i < 0 || j < 0 || j >= doc.elements.length) return; const els = [...doc.elements]; [els[i], els[j]] = [els[j], els[i]]; setDoc({ elements: els }); };

  // Tastatur: Entf, Strg+Z/Y/C/V/D, Pfeile (nur wenn kein Eingabefeld den Fokus hat)
  const keys = useRef<(ev: KeyboardEvent) => void>(() => {});
  keys.current = (ev: KeyboardEvent) => {
    const tg = ev.target as HTMLElement | null;
    if (tg && (tg.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tg.tagName))) return;
    const c = ev.ctrlKey || ev.metaKey, s = ev.shiftKey ? 5 * (grid || 1) : grid || 1, key = ev.key.toLowerCase();
    if (c && key === 'z' && !ev.shiftKey) undo(); else if (c && (key === 'y' || (key === 'z' && ev.shiftKey))) redo();
    else if (c && key === 'c') copy(); else if (c && key === 'v') paste(); else if (c && key === 'd') duplicate();
    else if (!sel.length) return;
    else if (ev.key === 'Delete' || ev.key === 'Backspace') remove();
    else if (ev.key === 'ArrowLeft') nudge(-s, 0); else if (ev.key === 'ArrowRight') nudge(s, 0); else if (ev.key === 'ArrowUp') nudge(0, -s); else if (ev.key === 'ArrowDown') nudge(0, s);
    else return;
    ev.preventDefault();
  };
  const onKey = useCallback((e: KeyboardEvent) => keys.current(e), []);
  useEffect(() => { window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [onKey]);

  // Ziehen (alle gewählten) und Größe ziehen (Anfasser unten rechts) – Zeigerweg in mm, optional am Raster
  const drag = useRef<{ mode: 'move' | 'size'; px: number; py: number; start: Record<string, LabelEl> } | null>(null);
  const q = (v: number) => { const g = snap && grid > 0 ? grid : 0.1; return ROUND(Math.round(v / g) * g); };
  const remember = () => { hist.current.past = [...hist.current.past.slice(-99), t]; hist.current.future = []; };
  const down = (e: RPointerEvent<HTMLDivElement>, el: LabelEl) => {
    e.stopPropagation();
    const multi = e.shiftKey || e.ctrlKey || e.metaKey;
    const next = multi ? (sel.includes(el.id) ? sel.filter((x) => x !== el.id) : [...sel, el.id]) : sel.includes(el.id) ? sel : [el.id];
    setSel(next);
    if (!editable || multi) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { mode: 'move', px: e.clientX, py: e.clientY, start: Object.fromEntries(doc.elements.filter((x) => next.includes(x.id)).map((x) => [x.id, x])) };
    remember();
  };
  const sizeDown = (e: RPointerEvent<HTMLDivElement>, el: LabelEl) => {
    e.stopPropagation(); if (!editable) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { mode: 'size', px: e.clientX, py: e.clientY, start: { [el.id]: el } };
    remember();
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    const dx = (e.clientX - d.px) / k, dy = (e.clientY - d.py) / k;
    if (d.mode === 'move') { setDoc({ elements: doc.elements.map((x) => (d.start[x.id] ? ({ ...x, x: q(d.start[x.id].x + dx), y: q(d.start[x.id].y + dy) } as LabelEl) : x)) }, true); return; }
    const s = Object.values(d.start)[0], b = boxOf(s);
    const p: Partial<LabelEl> = s.type === 'text' ? { size: Math.max(3, ROUND(s.size * Math.max(0.2, (b.h + dy) / b.h))) }
      : s.type === 'qr' || s.type === 'datamatrix' ? { size: Math.max(3, q(s.size + Math.max(dx, dy))) }
        : s.type === 'line' || s.type === 'table' ? { w: Math.max(1, q(s.w + dx)) }
          : { w: Math.max(1, q((s as { w: number }).w + dx)), h: Math.max(1, q((s as { h: number }).h + dy)) };
    setEl(s.id, p, true);
  };
  const up = () => { drag.current = null; };


  const base = () => ({ id: uid('el'), x: 2, y: 2 });
  const fields = SOURCE_FIELDS[t.source];
  const num = (lbl: string, value: number, on: (v: number) => void, unit = 'mm') => <Field label={lbl}><NumInput ariaLabel={lbl} unit={unit} value={value} onChange={(v) => { if (Number.isFinite(v)) on(v); }} /></Field>;
  /** Etikettengröße vom eingerichteten Drucker und seinem eingelegten Material übernehmen */
  const fromPrinter = (id: string) => {
    const p = printers.profiles.find((x) => x.id === id); if (!p) return;
    if (p.adapter.startsWith('ptouch')) { const tp = ptTape(p.ptTape); if (tp) setDoc({ h: tp.mm, w: doc.continuous ? doc.w : 60, continuous: true, tube: tp.kind === 'hse' }); return; }
    setDoc({ w: p.media.w, h: p.media.continuous ? (doc.continuous ? doc.h : p.media.h || 50) : p.media.h, continuous: p.media.continuous, tube: false });
  };
  const fieldOptions = [...fields.map((f) => ({ v: f, l: fieldName(f) })), { v: 'datum', l: fieldName('datum') }, { v: 'nr:4', l: fieldName('nr:4') }];
  const builtinSelect = (
    <select aria-label="Fertige Vorlage als Grundlage" value={baseId} onChange={(e) => setBaseId(e.target.value)}>
      {[...new Set(builtins.map((x) => x.group))].map((g) => <optgroup key={g} label={g}>{builtins.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name} – {x.doc.w} × {x.doc.h} mm</option>)}</optgroup>)}
    </select>
  );

  // ── Startseite: noch keine eigene Vorlage ──
  if (!started) return (
    <div className="led-start" data-editor-start>
      <div className="led-start-head"><LayoutTemplate size={28} aria-hidden /><div><h2>Eigene Etiketten-Vorlagen</h2><p className="muted">Gestalte ein Etikett so, wie du es brauchst – mit Text, Datenfeldern, QR-Code, Linien und Rahmen. Gespeicherte Vorlagen erscheinen beim Drucken.</p></div></div>
      <div className="led-start-choices">
        <button type="button" className="led-choice" data-new-template onClick={startEmpty}><Plus size={26} aria-hidden /><strong>Leeres Etikett</strong><span className="small muted">Mit einer weißen Fläche anfangen</span></button>
        <div className="led-choice as-form"><Copy size={26} aria-hidden /><strong>Von fertiger Vorlage ausgehen</strong><span className="small muted">Eine eingebaute Vorlage kopieren und anpassen</span>{builtinSelect}<button type="button" className="btn primary" data-copy-template disabled={!baseId} onClick={fromBase}>Kopie anlegen</button></div>
      </div>
    </div>
  );

  const ownListed = own.some((x) => x.id === t.id) ? own : [t, ...own];
  const insert: { id: string; Icon: typeof Type; txt: string; on: () => void; data?: string }[] = [
    { id: 'text', Icon: Type, txt: 'Text', on: () => add({ ...base(), type: 'text', text: 'Text', size: 10 }) },
    { id: 'qr', Icon: QrCode, txt: 'QR-Code', on: () => add({ ...base(), type: 'qr', data: fields.includes('kennung') ? '{{kennung}}' : `{{${fields[0]}}}`, size: Math.min(20, doc.h - 4) }) },
    { id: 'barcode', Icon: Barcode, txt: 'Strichcode', on: () => add({ ...base(), type: 'barcode', data: `{{${fields[0]}}}`, w: Math.min(40, doc.w - 4), h: 10, text: true }) },
    { id: 'datamatrix', Icon: Grid3x3, txt: 'DataMatrix', on: () => add({ ...base(), type: 'datamatrix', data: `{{${fields[0]}}}`, size: Math.min(14, doc.h - 4) }) },
    { id: 'line', Icon: Minus, txt: 'Linie', on: () => add({ ...base(), type: 'line', w: doc.w - 4, thickness: 0.3 }) },
    { id: 'rect', Icon: Square, txt: 'Rahmen', on: () => add({ ...base(), x: 1, y: 1, type: 'rect', w: doc.w - 2, h: doc.h - 2, thickness: 0.3 }) },
    { id: 'ellipse', Icon: Circle, txt: 'Kreis', data: 'ellipse', on: () => { const sz = Math.max(3, Math.min(10, doc.h - 4)); add({ ...base(), type: 'ellipse', w: sz, h: sz, thickness: 0.3 }); } },
    { id: 'table', Icon: Table, txt: 'Tabelle', on: () => add({ ...base(), type: 'table', w: Math.min(40, doc.w - 4), rowH: 4, size: 7, rows: [['', ''], ['', '']] }) },
  ];
  const codeField = (c: { data: string }) => /^\{\{([^}]+)\}\}$/.exec(c.data)?.[1] ?? '';
  return (
    <div className="led" data-label-editor>
      {/* ── links: eigene Vorlagen ── */}
      <aside className="led-side" aria-label="Meine Vorlagen">
        <div className="led-side-head"><h3>Meine Vorlagen</h3><button type="button" className="btn small" data-new-template onClick={startEmpty}><Plus size={15} /> Neu</button></div>
        <ul className="led-tpls">
          {ownListed.map((x) => { const cur_ = x.id === t.id ? t : x; return (
            <li key={x.id}><button type="button" className={`led-tpl ${x.id === t.id ? 'on' : ''}`} aria-current={x.id === t.id} data-tpl={x.id} onClick={() => x.id !== t.id && pick(x.id)}>
              <span className="led-thumb"><LabelPreview doc={resolve(cur_.doc, exampleData(cur_), 0, 1)} zoom={fitZoom(cur_.doc.w, cur_.doc.h, 92, 46)} frame={false} /></span>
              <span className="led-tpl-txt"><strong>{cur_.name || 'Ohne Namen'}</strong><span className="small muted">{cur_.doc.w} × {cur_.doc.h} mm{x.id === t.id && dirty ? ' · nicht gespeichert' : ''}</span></span>
            </button></li>); })}
        </ul>
        <div className="led-from"><span className="small strong">Fertige Vorlage als Grundlage</span>{builtinSelect}<button type="button" className="btn small" data-copy-template disabled={!baseId} onClick={fromBase}><Copy size={14} /> Kopie anlegen</button></div>
      </aside>

      {/* ── Mitte: Arbeitsfläche ── */}
      <section className="led-main">
        <div className="led-head">
          <input className="led-name" type="text" aria-label="Name der Vorlage" placeholder="Name der Vorlage" value={t.name} disabled={!editable} onChange={(e) => change({ ...t, name: e.target.value }, true)} />
          <span className={`led-state ${dirty ? 'dirty' : ''}`} data-editor-state>{dirty ? 'Nicht gespeichert' : <><Check size={14} /> Gespeichert</>}</span>
          {editable && <button type="button" className="btn primary" data-save-template disabled={!dirty || !t.name.trim() || !(doc.w >= 5 && doc.h >= 5)} onClick={save}><Save size={16} /> Speichern</button>}
          <button type="button" className="btn icon" aria-label="Vorlage duplizieren" title="Vorlage duplizieren" onClick={ownCopy}><Copy size={16} /></button>
          {own.some((x) => x.id === t.id) && <button type="button" className="btn icon" aria-label="Vorlage löschen" title="Vorlage löschen" onClick={() => { if (confirm(`Vorlage „${t.name}“ löschen?`)) { removeTemplate(t.id); const rest = own.filter((x) => x.id !== t.id); if (rest[0]) reset(rest[0], false); else { reset(newTemplate(), false); setStarted(false); } } }}><Trash2 size={16} /></button>}
        </div>

        {editable && (
          <div className="led-insert" role="toolbar" aria-label="Einfügen" data-editor-add>
            {insert.map(({ id, Icon, txt, on, data }) => <button key={id} type="button" className="led-ins" {...(data ? { 'data-add-ellipse': true } : {})} onClick={on}><Icon size={18} aria-hidden /><span>{txt}</span></button>)}
            <label className="led-ins"><ImageIcon size={18} aria-hidden /><span>Bild</span><input type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 400_000) { alert('Das Bild ist größer als 400 kB. Bitte verkleinern – Etiketten brauchen nur wenige Bildpunkte.'); return; } const r = new FileReader(); r.onload = () => add({ ...base(), type: 'image', src: String(r.result), w: 12, h: 12 }); r.readAsDataURL(f); }} /></label>
            <span className="led-ins-sep" />
            <label className="led-ins-select"><Braces size={16} aria-hidden /><select aria-label="Datenfeld einfügen" value="" onChange={(e) => { if (e.target.value) add({ ...base(), type: 'text', text: `{{${e.target.value}}}`, size: 10 }); }}><option value="">Datenfeld …</option>{fieldOptions.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}</select></label>
            <label className="led-ins-select"><Shapes size={16} aria-hidden /><select aria-label="Symbol einfügen" value="" onChange={(e) => { const sy = SYMBOLS.find((x) => x.id === e.target.value); if (sy) add({ ...base(), type: 'image', src: sy.src, w: 8, h: 8 }); }}><option value="">Symbol …</option>{SYMBOLS.map((sy) => <option key={sy.id} value={sy.id}>{sy.label}</option>)}</select></label>
          </div>
        )}

        <div className="led-tools" role="toolbar" aria-label="Bearbeiten" data-editor-tools>
          <span className="led-group">
            <button type="button" className="btn small icon" aria-label="Rückgängig (Strg+Z)" title="Rückgängig (Strg+Z)" data-undo disabled={!hist.current.past.length} onClick={undo}><Undo2 size={16} /></button>
            <button type="button" className="btn small icon" aria-label="Wiederholen (Strg+Y)" title="Wiederholen (Strg+Y)" data-redo disabled={!hist.current.future.length} onClick={redo}><Redo2 size={16} /></button>
          </span>
          <span className="led-group">
            <button type="button" className="btn small icon" aria-label="Kopieren (Strg+C)" title="Kopieren (Strg+C)" data-copy disabled={!chosen.length} onClick={copy}><Copy size={16} /></button>
            <button type="button" className="btn small icon" aria-label="Einfügen (Strg+V)" title="Einfügen (Strg+V)" data-paste disabled={!editable || !clipboard.length} onClick={paste}><ClipboardPaste size={16} /></button>
            <button type="button" className="btn small icon" aria-label="Auswahl löschen (Entf)" title="Löschen (Entf)" disabled={!editable || !chosen.length} onClick={remove}><Trash2 size={16} /></button>
          </span>
          <span className="led-group">
            {([['l', AlignStartVertical, 'links'], ['c', AlignCenterVertical, 'mittig (waagrecht)'], ['r', AlignEndVertical, 'rechts'], ['t', AlignStartHorizontal, 'oben'], ['m', AlignCenterHorizontal, 'mittig (senkrecht)'], ['b', AlignEndHorizontal, 'unten']] as const).map(([h, Icon, txt]) => <button key={h} type="button" className="btn small icon" aria-label={`Ausrichten ${txt}`} title={`Ausrichten ${txt}${chosen.length > 1 ? ' (aneinander)' : ' (am Etikett)'}`} data-align={h} disabled={!editable || !chosen.length} onClick={() => align(h)}><Icon size={16} /></button>)}
          </span>
          <span className="led-group led-zoom">
            <button type="button" className="btn small icon" aria-label="Verkleinern" disabled={real} onClick={() => setZoomMul((z) => Math.max(0.25, z / 1.25))}><ZoomOut size={16} /></button>
            <span className="small" data-zoom>{Math.round(zoom * 100)} %</span>
            <button type="button" className="btn small icon" aria-label="Vergrößern" disabled={real} onClick={() => setZoomMul((z) => Math.min(4, z * 1.25))}><ZoomIn size={16} /></button>
          </span>
          {chosen.length > 1 && <span className="small led-count">{chosen.length} gewählt</span>}
        </div>

        <div className="editor-stage" ref={stage}>
          <div className="editor-canvas" data-editor-canvas style={{ width: doc.w * k, height: doc.h * k, backgroundSize: `${grid * k}px ${grid * k}px` }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerDown={(e) => { if (e.target === e.currentTarget) setSel([]); }}>
            <LabelPreview doc={shown} zoom={zoom} frame={false} />
            {doc.elements.map((e) => { const b = boxOf(e), on = sel.includes(e.id); return (
              <div key={e.id} role="button" tabIndex={0} aria-label={`${TYPE_LABEL[e.type]} auswählen`} aria-pressed={on} data-el-box={e.id} className={`el-box ${on ? 'sel' : ''} ${over.includes(e.id) ? 'out' : ''}`} style={{ left: e.x * k, top: e.y * k, width: Math.max(b.w * k, 14), height: Math.max(b.h * k, 14) }} onPointerDown={(ev) => down(ev, e)} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { setSel([e.id]); ev.preventDefault(); } }}>
                {on && sel.length === 1 && editable && <div className="el-handle" role="button" aria-label="Größe ziehen" data-el-handle onPointerDown={(ev) => sizeDown(ev, e)} />}
              </div>); })}
          </div>
        </div>
        <div className="led-view">
          <span className="led-dim">{doc.w} × {doc.h} mm{doc.tube ? ' · Schrumpfschlauch' : doc.continuous ? ' · Endlosband' : ''}{real ? ' · Originalgröße' : ''}</span>
          <label className="check"><input type="checkbox" checked={withData} onChange={(e) => setWithData(e.target.checked)} /> Beispieldaten</label>
          <label className="check"><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Einrasten</label>
          <select aria-label="Raster" value={grid} onChange={(e) => setGrid(Number(e.target.value))}>{[0.5, 1, 2, 5].map((g) => <option key={g} value={g}>Raster {String(g).replace('.', ',')} mm</option>)}</select>
          <label className="check"><input type="checkbox" checked={real} onChange={(e) => setReal(e.target.checked)} /> Originalgröße</label>
        </div>
        <p className="small muted led-hint">Antippen wählt, ziehen verschiebt, der blaue Punkt ändert die Größe. Mehrere: mit Umschalt oder Strg antippen. Tastatur: Pfeile, Strg+Z/Y, Strg+C/V, Entf.</p>
        {over.length > 0 && <Notice kind="warn">{over.length} Element(e) ragen über den Etikettenrand (rot markiert).</Notice>}
        {t.source === 'pruefung' && <Notice kind="warn">Diese Vorlage druckt nur für Geräte mit dokumentierter Prüfung. Prüfdatum und Ergebnis kommen aus dem Eintrag – sie lassen sich hier nicht frei eintippen.</Notice>}
      </section>

      {/* ── rechts: Eigenschaften und Ebenen ── */}
      <aside className="led-props">
        {cur ? (
          <div className="led-panel" data-props>
            <div className="led-panel-head">
              <h3>{TYPE_LABEL[cur.type]}</h3>
              {editable && <span className="row-actions">
                <button type="button" className="btn small icon" aria-label="Um 90° drehen" title="Um 90° drehen" onClick={() => setEl(cur.id, { rot: (((cur.rot ?? 0) + 90) % 360) as Rot })}><RotateCw size={15} /></button>
                <button type="button" className="btn small icon" aria-label="Element duplizieren" title="Duplizieren (Strg+D)" onClick={duplicate}><Copy size={15} /></button>
                <button type="button" className="btn small icon" aria-label="Element löschen" title="Löschen" data-del-el onClick={remove}><Trash2 size={15} /></button>
              </span>}
            </div>
            <fieldset disabled={!editable} className="plain-fieldset">
              {cur.type === 'text' && <div className="led-sec">
                <Field label="Text" help="Datenfelder stehen in eckigen Klammern, z. B. [Name] – beim Druck kommt der echte Wert hinein."><input type="text" aria-label="Textinhalt" value={toFriendly(cur.text)} onChange={(e) => setEl(cur.id, { text: fromFriendly(e.target.value) })} /></Field>
                <select aria-label="Feld in den Text einsetzen" value="" onChange={(e) => { if (e.target.value) setEl(cur.id, { text: `${cur.text}${cur.text && !cur.text.endsWith(' ') ? ' ' : ''}{{${e.target.value}}}` }); }}><option value="">+ Datenfeld anhängen …</option>{fieldOptions.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}</select>
                <div className="led-row">
                  {num('Schriftgröße', cur.size, (v) => setEl(cur.id, { size: v }), 'pt')}
                  <Field label="Schrift"><label className="check"><input type="checkbox" checked={!!cur.bold} onChange={(e) => setEl(cur.id, { bold: e.target.checked })} /> fett</label></Field>
                </div>
                <Field label="Schriftart"><select aria-label="Schriftart" value={cur.font ?? 'sans'} onChange={(e) => setEl(cur.id, { font: e.target.value as FontId })}>{(Object.keys(FONT_LABEL) as FontId[]).map((f) => <option key={f} value={f}>{FONT_LABEL[f]}</option>)}</select></Field>
                <div className="led-row">
                  <Field label="Feste Breite"><NumInput ariaLabel="Feste Breite" unit="mm" allowEmpty value={cur.w ?? NaN} onChange={(v) => setEl(cur.id, { w: Number.isFinite(v) && v > 0 ? v : undefined })} /></Field>
                  <Field label="Ausrichtung"><select aria-label="Ausrichtung" value={cur.align ?? 'left'} onChange={(e) => setEl(cur.id, { align: e.target.value as 'left' | 'center' | 'right' })}><option value="left">links</option><option value="center" disabled={!cur.w}>mittig</option><option value="right" disabled={!cur.w}>rechts</option></select></Field>
                </div>
                <p className="small muted led-note">Feste Breite leer = so breit wie der Text. Mittig und rechts gehen nur mit fester Breite; zu langer Text wird gestaucht.</p>
              </div>}
              {(cur.type === 'qr' || cur.type === 'datamatrix' || cur.type === 'barcode') && <div className="led-sec">
                <Field label="Inhalt"><select aria-label="Inhalt aus Datenfeld" value={codeField(cur)} onChange={(e) => setEl(cur.id, { data: e.target.value ? `{{${e.target.value}}}` : toFriendly(cur.data) === cur.data ? cur.data : '' })}>{fieldOptions.filter((f) => f.v !== 'datum').map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}<option value="">Eigener Inhalt …</option></select></Field>
                {!codeField(cur) && <Field label={cur.type === 'barcode' ? 'Eigener Inhalt (Code 128)' : 'Eigener Inhalt'}><input type="text" aria-label="Code-Inhalt" value={toFriendly(cur.data)} placeholder="z. B. https://beispiel.de" onChange={(e) => setEl(cur.id, { data: fromFriendly(e.target.value) })} /></Field>}
                {cur.type === 'barcode' ? <><div className="led-row">{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}</div><label className="check"><input type="checkbox" checked={!!cur.text} onChange={(e) => setEl(cur.id, { text: e.target.checked })} /> Klartext unter dem Code</label></> : num('Kantenlänge', cur.size, (v) => setEl(cur.id, { size: v }))}
              </div>}
              {cur.type === 'line' && <div className="led-row">{num('Länge', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Stärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}</div>}
              {cur.type === 'rect' && <><div className="led-row">{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}</div>{num('Strichstärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}</>}
              {cur.type === 'ellipse' && <><div className="led-row">{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}</div><div className="led-row">{num('Strichstärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}<Field label="Füllung"><label className="check"><input type="checkbox" checked={!!cur.fill} onChange={(e) => setEl(cur.id, { fill: e.target.checked })} /> ausgefüllt</label></Field></div><button type="button" className="btn small" onClick={() => setEl(cur.id, { h: cur.w })}>Kreis (Höhe = Breite)</button></>}
              {cur.type === 'image' && <div className="led-row">{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}</div>}
              {cur.type === 'table' && <>
                <div className="led-row">{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Zeilenhöhe', cur.rowH, (v) => setEl(cur.id, { rowH: v }))}</div>
                {num('Schriftgröße', cur.size, (v) => setEl(cur.id, { size: v }), 'pt')}
                <div className="editor-table">
                  {cur.rows.map((row, r) => <div key={r} className="editor-table-row">{row.map((c, ci) => <input key={ci} type="text" aria-label={`Zeile ${r + 1}, Spalte ${ci + 1}`} value={toFriendly(c)} onChange={(e) => setEl(cur.id, { rows: cur.rows.map((x, xi) => (xi === r ? x.map((y, yi) => (yi === ci ? fromFriendly(e.target.value) : y)) : x)) })} />)}</div>)}
                  <p className="row-actions"><button type="button" className="btn small" onClick={() => setEl(cur.id, { rows: [...cur.rows, cur.rows[0].map(() => '')] })}><Plus size={14} /> Zeile</button><button type="button" className="btn small" disabled={cur.rows.length < 2} onClick={() => setEl(cur.id, { rows: cur.rows.slice(0, -1) })}><Minus size={14} /> Zeile</button><button type="button" className="btn small" disabled={cur.rows[0].length >= 6} onClick={() => setEl(cur.id, { rows: cur.rows.map((x) => [...x, '']) })}><Plus size={14} /> Spalte</button><button type="button" className="btn small" disabled={cur.rows[0].length < 2} onClick={() => setEl(cur.id, { rows: cur.rows.map((x) => x.slice(0, -1)) })}><Minus size={14} /> Spalte</button></p>
                </div>
              </>}
              <h4 className="led-sub">Position</h4>
              <div className="led-row">
                {num('Abstand von links', cur.x, (v) => setEl(cur.id, { x: v }))}
                {num('Abstand von oben', cur.y, (v) => setEl(cur.id, { y: v }))}
              </div>
              <Field label="Drehung"><select aria-label="Drehung" value={cur.rot ?? 0} onChange={(e) => setEl(cur.id, { rot: Number(e.target.value) as Rot })}>{[0, 90, 180, 270].map((r) => <option key={r} value={r}>{r}°</option>)}</select></Field>
            </fieldset>
            {cur.type === 'image' && <p className="small muted">Bilder druckt nur der Windows-Treiber und die PDF-Ausgabe. Direkt angesteuerte Zebra- und TSC-Drucker lassen Bilder aus – das steht dann beim Auftrag.</p>}
            <button type="button" className="btn small ghost" onClick={() => setSel([])}>← Etikett-Einstellungen</button>
          </div>
        ) : (
          <div className="led-panel" data-label-settings>
            <div className="led-panel-head"><h3>{chosen.length > 1 ? `${chosen.length} Elemente gewählt` : 'Etikett'}</h3></div>
            {chosen.length > 1 ? <p className="small muted">Mit den Ausrichten-Knöpfen oben bündig stellen, mit den Pfeiltasten gemeinsam verschieben.</p> : <>
              <Field label="Daten kommen aus"><select aria-label="Datenquelle" value={t.source} disabled={!editable} onChange={(e) => change({ ...t, source: e.target.value as SourceId })}>{(Object.keys(SOURCE_LABEL) as SourceId[]).map((sx) => <option key={sx} value={sx}>{SOURCE_LABEL[sx]}</option>)}</select></Field>
              <h4 className="led-sub">Größe</h4>
              {printers.profiles.length > 0 && <Field label="Vom Drucker übernehmen" help="Breite, Höhe und Material wie im Drucker eingelegt"><select aria-label="Größe vom Drucker" value="" onChange={(e) => fromPrinter(e.target.value)}><option value="">Drucker wählen …</option>{printers.profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
              <div className="led-row">
                {num('Breite', doc.w, (v) => setDoc({ w: v }))}
                {num(doc.continuous ? 'Abschnittlänge' : 'Höhe', doc.h, (v) => setDoc({ h: v }))}
              </div>
              <Field label="Material"><select aria-label="Etikettenart" value={doc.tube ? 'schlauch' : doc.continuous ? 'endlos' : 'gestanzt'} onChange={(e) => setDoc({ continuous: e.target.value !== 'gestanzt', tube: e.target.value === 'schlauch' })}><option value="gestanzt">Gestanztes Etikett</option><option value="endlos">Endlosband</option><option value="schlauch">Schrumpfschlauch (Brother HSe)</option></select></Field>
            </>}
          </div>
        )}
        <div className="led-panel">
          <div className="led-panel-head"><h3><Layers size={16} aria-hidden /> Ebenen ({doc.elements.length})</h3></div>
          <ul className="led-layers" data-layers>{[...doc.elements].reverse().map((e, i, all) => { const Icon = TYPE_ICON[e.type]; return (
            <li key={e.id} className={sel.includes(e.id) ? 'sel' : ''}>
              <button type="button" className="led-layer" data-layer={e.id} onClick={(ev) => setSel(ev.shiftKey || ev.ctrlKey ? (sel.includes(e.id) ? sel.filter((x) => x !== e.id) : [...sel, e.id]) : [e.id])}><Icon size={15} aria-hidden /><span>{label(e)}</span></button>
              {editable && <span className="led-layer-act"><button type="button" className="btn small icon ghost" aria-label={`${label(e)} nach vorn`} disabled={i === 0} onClick={() => layer(e.id, 1)}><ArrowUp size={14} /></button><button type="button" className="btn small icon ghost" aria-label={`${label(e)} nach hinten`} disabled={i === all.length - 1} onClick={() => layer(e.id, -1)}><ArrowDown size={14} /></button></span>}
            </li>); })}</ul>
          {doc.elements.length === 0 ? <p className="muted small">Noch leer – oben „Text“, „QR-Code“ usw. antippen.</p> : <p className="small muted">Oben in der Liste liegt vorn auf dem Etikett.</p>}
        </div>
      </aside>
    </div>
  );
}
