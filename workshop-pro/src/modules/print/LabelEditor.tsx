import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, ArrowDown, ArrowUp, ClipboardPaste, Copy, Layers, Minus, Plus, Redo2, RotateCw, Save, Trash2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { uid } from '../../core/num';
import { exampleData } from '../../print/examples';
import { boxOf, outside, resolve, type FontId, type LabelEl, type LabelTemplate, type Rot, type SourceId } from '../../print/model';
import { usePrinters } from '../../print/printers';
import { ptTape } from '../../print/ptouch';
import { records, SOURCE_FIELDS, SOURCE_LABEL } from '../../print/sources';
import { allTemplates, duplicateTemplate, newTemplate, removeTemplate, saveTemplate, useOwnTemplates } from '../../print/templates';
import { Card, Field, Notice, NumInput } from '../../ui/components';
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
const FIELD_LABEL = (f: string) => f.charAt(0).toUpperCase() + f.slice(1);
const label = (e: LabelEl) => (e.type === 'text' ? `Text „${e.text.slice(0, 24)}“` : e.type === 'qr' || e.type === 'datamatrix' || e.type === 'barcode' ? `${TYPE_LABEL[e.type]} ${e.data.slice(0, 18)}` : TYPE_LABEL[e.type]);
/** Zwischenablage für Elemente – bleibt beim Wechsel der Vorlage erhalten */
let clipboard: LabelEl[] = [];
const cloneEl = (e: LabelEl, dx = 0, dy = 0): LabelEl => ({ ...e, ...(e.type === 'table' ? { rows: e.rows.map((r) => [...r]) } : {}), id: uid('el'), x: ROUND(e.x + dx), y: ROUND(e.y + dy) }) as LabelEl;

/** Etiketten-Editor: verschieben, Größe ziehen, ausrichten, Ebenen, Rückgängig, Kopieren – Maße in mm, Vorschau mit Beispieldaten. */
export function LabelEditor() {
  const own = useOwnTemplates(), templates = allTemplates(own), printers = usePrinters();
  const [t, setTRaw] = useState<LabelTemplate>(() => own[0] ?? templates[0]);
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
  return (
    <>
      <Card title="Vorlage">
        <div className="form-grid">
          <Field label="Vorlage"><select aria-label="Vorlage wählen" value={t.id} onChange={(e) => pick(e.target.value)}>{!templates.some((x) => x.id === t.id) && <option value={t.id}>{t.name} (neu)</option>}{[...new Set(templates.map((x) => x.group))].map((g) => <optgroup key={g} label={g}>{templates.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}</select></Field>
          {editable && <>
            <Field label="Name"><input type="text" aria-label="Name der Vorlage" value={t.name} onChange={(e) => change({ ...t, name: e.target.value }, true)} /></Field>
            <Field label="Daten kommen aus"><select aria-label="Datenquelle" value={t.source} onChange={(e) => change({ ...t, source: e.target.value as SourceId })}>{(Object.keys(SOURCE_LABEL) as SourceId[]).map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}</select></Field>
            {printers.profiles.length > 0 && <Field label="Größe vom Drucker übernehmen" help="Setzt Breite, Höhe und Material wie im Drucker eingelegt"><select aria-label="Größe vom Drucker" value="" onChange={(e) => fromPrinter(e.target.value)}><option value="">– Drucker wählen –</option>{printers.profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
            {num('Breite', doc.w, (v) => setDoc({ w: v }))}
            {num(doc.continuous ? 'Abschnittlänge' : 'Höhe', doc.h, (v) => setDoc({ h: v }))}
            <Field label="Material"><select aria-label="Etikettenart" value={doc.tube ? 'schlauch' : doc.continuous ? 'endlos' : 'gestanzt'} onChange={(e) => setDoc({ continuous: e.target.value !== 'gestanzt', tube: e.target.value === 'schlauch' })}><option value="gestanzt">Gestanztes Etikett</option><option value="endlos">Endlosband</option><option value="schlauch">Schrumpfschlauch (Brother HSe)</option></select></Field>
          </>}
        </div>
        <p className="row-actions">
          <button type="button" className="btn small" data-new-template onClick={() => { if (dirty && !confirm('Änderungen verwerfen?')) return; reset(newTemplate(), true); }}><Plus size={15} /> Neue Vorlage</button>
          <button type="button" className="btn small" data-copy-template onClick={ownCopy}><Copy size={15} /> {editable ? 'Duplizieren' : 'Eigene Kopie bearbeiten'}</button>
          {editable && <button type="button" className="btn small primary" data-save-template disabled={!dirty || !t.name.trim() || !(doc.w >= 5 && doc.h >= 5)} onClick={save}><Save size={15} /> Speichern</button>}
          {editable && own.some((x) => x.id === t.id) && <button type="button" className="btn small" onClick={() => { if (confirm(`Vorlage „${t.name}“ löschen?`)) { removeTemplate(t.id); reset(templates.find((x) => x.id !== t.id) ?? newTemplate(), false); } }}><Trash2 size={15} /> Löschen</button>}
        </p>
        {!editable && <Notice>Eingebaute Vorlagen bleiben unverändert. Mit „Eigene Kopie bearbeiten“ entsteht eine Kopie, die frei verändert werden kann.</Notice>}
        {t.source === 'pruefung' && <Notice kind="warn">Diese Vorlage druckt nur für Geräte mit dokumentierter Prüfung. Prüfdatum und Ergebnis kommen aus dem Eintrag – sie lassen sich hier nicht frei eintippen.</Notice>}
      </Card>
      <Card title="Etikett gestalten" actions={<span className="row-actions"><label className="check"><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Einrasten</label><select aria-label="Raster" value={grid} onChange={(e) => setGrid(Number(e.target.value))}>{[0.5, 1, 2, 5].map((g) => <option key={g} value={g}>Raster {String(g).replace('.', ',')} mm</option>)}</select><label className="check"><input type="checkbox" checked={real} onChange={(e) => setReal(e.target.checked)} /> Originalgröße</label><label className="check"><input type="checkbox" checked={withData} onChange={(e) => setWithData(e.target.checked)} /> Beispiel zeigen</label></span>}>
        {editable && (
          <div className="row-actions editor-add" data-editor-add>
            <button type="button" className="btn small" onClick={() => add({ ...base(), type: 'text', text: 'Text', size: 10 })}>Text</button>
            <select aria-label="Datenfeld einfügen" value="" onChange={(e) => { if (e.target.value) add({ ...base(), type: 'text', text: `{{${e.target.value}}}`, size: 10 }); }}><option value="">+ Datenfeld …</option>{fields.map((f) => <option key={f} value={f}>{FIELD_LABEL(f)}</option>)}<option value="datum">Heutiges Datum</option><option value="nr:4">Laufende Nummer (0001 …)</option></select>
            <button type="button" className="btn small" onClick={() => add({ ...base(), type: 'qr', data: fields.includes('kennung') ? '{{kennung}}' : `{{${fields[0]}}}`, size: Math.min(20, doc.h - 4) })}>QR-Code</button>
            <button type="button" className="btn small" onClick={() => add({ ...base(), type: 'datamatrix', data: `{{${fields[0]}}}`, size: Math.min(14, doc.h - 4) })}>DataMatrix</button>
            <button type="button" className="btn small" onClick={() => add({ ...base(), type: 'barcode', data: `{{${fields[0]}}}`, w: Math.min(40, doc.w - 4), h: 10, text: true })}>Strichcode</button>
            <button type="button" className="btn small" onClick={() => add({ ...base(), type: 'line', w: doc.w - 4, thickness: 0.3 })}>Linie</button>
            <button type="button" className="btn small" onClick={() => add({ ...base(), x: 1, y: 1, type: 'rect', w: doc.w - 2, h: doc.h - 2, thickness: 0.3 })}>Rahmen</button>
            <button type="button" className="btn small" data-add-ellipse onClick={() => { const s = Math.max(3, Math.min(10, doc.h - 4)); add({ ...base(), type: 'ellipse', w: s, h: s, thickness: 0.3 }); }}>Kreis</button>
            <button type="button" className="btn small" onClick={() => add({ ...base(), type: 'table', w: Math.min(40, doc.w - 4), rowH: 4, size: 7, rows: [['', ''], ['', '']] })}>Tabelle</button>
            <label className="btn small">Bild / Logo<input type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 400_000) { alert('Das Bild ist größer als 400 kB. Bitte verkleinern – Etiketten brauchen nur wenige Bildpunkte.'); return; } const r = new FileReader(); r.onload = () => add({ ...base(), type: 'image', src: String(r.result), w: 12, h: 12 }); r.readAsDataURL(f); }} /></label>
            <select aria-label="Symbol einfügen" value="" onChange={(e) => { const s = SYMBOLS.find((x) => x.id === e.target.value); if (s) add({ ...base(), type: 'image', src: s.src, w: 8, h: 8 }); }}><option value="">+ Symbol …</option>{SYMBOLS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          </div>
        )}
        <div className="row-actions editor-tools" data-editor-tools>
          <button type="button" className="btn small icon" aria-label="Rückgängig (Strg+Z)" title="Rückgängig (Strg+Z)" data-undo disabled={!hist.current.past.length} onClick={undo}><Undo2 size={16} /></button>
          <button type="button" className="btn small icon" aria-label="Wiederholen (Strg+Y)" title="Wiederholen (Strg+Y)" data-redo disabled={!hist.current.future.length} onClick={redo}><Redo2 size={16} /></button>
          <span className="tool-sep" />
          <button type="button" className="btn small icon" aria-label="Kopieren (Strg+C)" title="Kopieren (Strg+C)" data-copy disabled={!chosen.length} onClick={copy}><Copy size={16} /></button>
          <button type="button" className="btn small icon" aria-label="Einfügen (Strg+V)" title="Einfügen (Strg+V)" data-paste disabled={!editable || !clipboard.length} onClick={paste}><ClipboardPaste size={16} /></button>
          <button type="button" className="btn small icon" aria-label="Auswahl löschen (Entf)" title="Löschen (Entf)" disabled={!editable || !chosen.length} onClick={remove}><Trash2 size={16} /></button>
          <span className="tool-sep" />
          {([['l', AlignStartVertical, 'links'], ['c', AlignCenterVertical, 'mittig (waagrecht)'], ['r', AlignEndVertical, 'rechts'], ['t', AlignStartHorizontal, 'oben'], ['m', AlignCenterHorizontal, 'mittig (senkrecht)'], ['b', AlignEndHorizontal, 'unten']] as const).map(([h, Icon, txt]) => <button key={h} type="button" className="btn small icon" aria-label={`Ausrichten ${txt}`} title={`Ausrichten ${txt}${chosen.length > 1 ? ' (aneinander)' : ' (am Etikett)'}`} data-align={h} disabled={!editable || !chosen.length} onClick={() => align(h)}><Icon size={16} /></button>)}
          <span className="tool-sep" />
          <button type="button" className="btn small icon" aria-label="Verkleinern" disabled={real} onClick={() => setZoomMul((z) => Math.max(0.25, z / 1.25))}><ZoomOut size={16} /></button>
          <span className="small muted" data-zoom>{Math.round(zoom * 100)} %</span>
          <button type="button" className="btn small icon" aria-label="Vergrößern" disabled={real} onClick={() => setZoomMul((z) => Math.min(4, z * 1.25))}><ZoomIn size={16} /></button>
          {chosen.length > 1 && <span className="small">{chosen.length} gewählt</span>}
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
        <p className="small muted">{real ? `Originalgröße: ${doc.w} × ${doc.h} mm (stimmt, wenn der Bildschirm mit 100 % skaliert).` : `Vergrößert dargestellt. Etikett: ${doc.w} × ${doc.h} mm.`} Antippen wählt, ziehen verschiebt, der Punkt unten rechts ändert die Größe. Mehrere wählen: mit Umschalt oder Strg antippen. Tastatur: Pfeile rücken, Strg+Z/Y, Strg+C/V, Entf.</p>
        {over.length > 0 && <Notice kind="warn">{over.length} Element(e) ragen über den Etikettenrand (rot markiert).</Notice>}
      </Card>
      <Card title={`Ebenen (${doc.elements.length})`} actions={<Layers size={16} />}>
        <ul className="plain-list layer-list" data-layers>{[...doc.elements].reverse().map((e, i, all) => (
          <li key={e.id} className={sel.includes(e.id) ? 'sel' : ''}>
            <button type="button" className="linklike grow" data-layer={e.id} onClick={(ev) => setSel(ev.shiftKey || ev.ctrlKey ? (sel.includes(e.id) ? sel.filter((x) => x !== e.id) : [...sel, e.id]) : [e.id])}>{label(e)}</button>
            {editable && <span className="row-actions"><button type="button" className="btn small icon" aria-label={`${label(e)} nach vorn`} disabled={i === 0} onClick={() => layer(e.id, 1)}><ArrowUp size={14} /></button><button type="button" className="btn small icon" aria-label={`${label(e)} nach hinten`} disabled={i === all.length - 1} onClick={() => layer(e.id, -1)}><ArrowDown size={14} /></button></span>}
          </li>))}</ul>
        {doc.elements.length === 0 && <p className="muted small">Noch keine Elemente – oben „Text“, „QR-Code“ usw. antippen.</p>}
        <p className="small muted">Oben in der Liste liegt vorn auf dem Etikett.</p>
      </Card>
      {cur && (
        <Card title={`${TYPE_LABEL[cur.type]} – Eigenschaften`} actions={editable && <span className="row-actions">
          <button type="button" className="btn small icon" aria-label="Um 90° drehen" title="Um 90° drehen" onClick={() => setEl(cur.id, { rot: (((cur.rot ?? 0) + 90) % 360) as Rot })}><RotateCw size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Nach vorn" title="Nach vorn" onClick={() => setDoc({ elements: [...doc.elements.filter((e) => e.id !== cur.id), cur] })}><ArrowUp size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Nach hinten" title="Nach hinten" onClick={() => setDoc({ elements: [cur, ...doc.elements.filter((e) => e.id !== cur.id)] })}><ArrowDown size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Element duplizieren" title="Duplizieren (Strg+D)" onClick={duplicate}><Copy size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Element löschen" title="Löschen" data-del-el onClick={remove}><Trash2 size={15} /></button>
        </span>}>
          <fieldset disabled={!editable} className="plain-fieldset"><div className="form-grid">
            {num('Abstand von links', cur.x, (v) => setEl(cur.id, { x: v }))}
            {num('Abstand von oben', cur.y, (v) => setEl(cur.id, { y: v }))}
            <Field label="Drehung"><select aria-label="Drehung" value={cur.rot ?? 0} onChange={(e) => setEl(cur.id, { rot: Number(e.target.value) as Rot })}>{[0, 90, 180, 270].map((r) => <option key={r} value={r}>{r}°</option>)}</select></Field>
            {cur.type === 'text' && <>
              <Field label="Text" help="Was in geschweiften Klammern steht, z. B. {{name}}, wird beim Druck durch die echten Daten ersetzt."><input type="text" aria-label="Textinhalt" value={cur.text} onChange={(e) => setEl(cur.id, { text: e.target.value })} /></Field>
              {num('Schriftgröße', cur.size, (v) => setEl(cur.id, { size: v }), 'pt')}
              <Field label="Schriftart"><select aria-label="Schriftart" value={cur.font ?? 'sans'} onChange={(e) => setEl(cur.id, { font: e.target.value as FontId })}>{(Object.keys(FONT_LABEL) as FontId[]).map((f) => <option key={f} value={f}>{FONT_LABEL[f]}</option>)}</select></Field>
              <Field label="Feste Breite" help="Leer = so breit wie der Text. Mit Breite wird zu langer Text gestaucht."><NumInput ariaLabel="Feste Breite" unit="mm" allowEmpty value={cur.w ?? NaN} onChange={(v) => setEl(cur.id, { w: Number.isFinite(v) && v > 0 ? v : undefined })} /></Field>
              <Field label="Ausrichtung"><select aria-label="Ausrichtung" value={cur.align ?? 'left'} onChange={(e) => setEl(cur.id, { align: e.target.value as 'left' | 'center' | 'right' })}><option value="left">links</option><option value="center">mittig (braucht feste Breite)</option><option value="right">rechts (braucht feste Breite)</option></select></Field>
              <Field label="Schrift"><label className="check"><input type="checkbox" checked={!!cur.bold} onChange={(e) => setEl(cur.id, { bold: e.target.checked })} /> fett</label></Field>
            </>}
            {(cur.type === 'qr' || cur.type === 'datamatrix') && <><Field label="Inhalt"><input type="text" aria-label="Code-Inhalt" value={cur.data} onChange={(e) => setEl(cur.id, { data: e.target.value })} /></Field>{num('Kantenlänge', cur.size, (v) => setEl(cur.id, { size: v }))}</>}
            {cur.type === 'barcode' && <><Field label="Inhalt (Code 128)"><input type="text" aria-label="Code-Inhalt" value={cur.data} onChange={(e) => setEl(cur.id, { data: e.target.value })} /></Field>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}<Field label="Klartext"><label className="check"><input type="checkbox" checked={!!cur.text} onChange={(e) => setEl(cur.id, { text: e.target.checked })} /> Text unter dem Code</label></Field></>}
            {cur.type === 'line' && <>{num('Länge', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Stärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}</>}
            {cur.type === 'rect' && <>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}{num('Strichstärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}</>}
            {cur.type === 'ellipse' && <>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}{num('Strichstärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}<Field label="Füllung"><label className="check"><input type="checkbox" checked={!!cur.fill} onChange={(e) => setEl(cur.id, { fill: e.target.checked })} /> ausgefüllt</label></Field><Field label="Form"><button type="button" className="btn small" onClick={() => setEl(cur.id, { h: cur.w })}>Kreis (Höhe = Breite)</button></Field></>}
            {cur.type === 'image' && <>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}</>}
            {cur.type === 'table' && <>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Zeilenhöhe', cur.rowH, (v) => setEl(cur.id, { rowH: v }))}{num('Schriftgröße', cur.size, (v) => setEl(cur.id, { size: v }), 'pt')}</>}
          </div>
          {cur.type === 'table' && (
            <div className="editor-table">
              {cur.rows.map((row, r) => <div key={r} className="row-actions">{row.map((c, ci) => <input key={ci} type="text" aria-label={`Zeile ${r + 1}, Spalte ${ci + 1}`} value={c} onChange={(e) => setEl(cur.id, { rows: cur.rows.map((x, xi) => (xi === r ? x.map((y, yi) => (yi === ci ? e.target.value : y)) : x)) })} />)}</div>)}
              <p className="row-actions"><button type="button" className="btn small" onClick={() => setEl(cur.id, { rows: [...cur.rows, cur.rows[0].map(() => '')] })}><Plus size={14} /> Zeile</button><button type="button" className="btn small" disabled={cur.rows.length < 2} onClick={() => setEl(cur.id, { rows: cur.rows.slice(0, -1) })}><Minus size={14} /> Zeile</button><button type="button" className="btn small" disabled={cur.rows[0].length >= 6} onClick={() => setEl(cur.id, { rows: cur.rows.map((x) => [...x, '']) })}><Plus size={14} /> Spalte</button><button type="button" className="btn small" disabled={cur.rows[0].length < 2} onClick={() => setEl(cur.id, { rows: cur.rows.map((x) => x.slice(0, -1)) })}><Minus size={14} /> Spalte</button></p>
            </div>
          )}</fieldset>
          {cur.type === 'image' && <p className="small muted">Bilder druckt nur der Windows-Treiber und die PDF-Ausgabe. Direkt angesteuerte Zebra- und TSC-Drucker lassen Bilder aus – das steht dann beim Auftrag.</p>}
        </Card>
      )}
    </>
  );
}
