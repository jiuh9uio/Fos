import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, RotateCw, Save, Trash2 } from 'lucide-react';
import { uid } from '../../core/num';
import { boxOf, outside, resolve, type LabelEl, type LabelTemplate, type Rot, type SourceId } from '../../print/model';
import { exampleData } from '../../print/examples';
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
const TYPE_LABEL: Record<LabelEl['type'], string> = { text: 'Text', qr: 'QR-Code', datamatrix: 'DataMatrix', barcode: 'Strichcode', line: 'Linie', rect: 'Rahmen', image: 'Bild', table: 'Tabelle' };
const FIELD_LABEL = (f: string) => f.charAt(0).toUpperCase() + f.slice(1);

/** Etiketten-Editor: Elemente mit Finger oder Maus verschieben, am Raster einrasten, Maße in mm, Vorschau mit echten Daten. */
export function LabelEditor() {
  const own = useOwnTemplates(), templates = allTemplates(own);
  const [t, setT] = useState<LabelTemplate>(() => own[0] ?? templates[0]);
  const [sel, setSel] = useState(''), [grid, setGrid] = useState(1), [snap, setSnap] = useState(true), [real, setReal] = useState(false), [dirty, setDirty] = useState(false), [withData, setWithData] = useState(true);
  const stage = useRef<HTMLDivElement>(null), [stageW, setStageW] = useState(640);
  useEffect(() => { const m = () => setStageW(stage.current?.clientWidth || 640); m(); window.addEventListener('resize', m); return () => window.removeEventListener('resize', m); }, []);
  const doc = t.doc, pxPerMm = 96 / 25.4;
  const zoom = real ? 1 : Math.max(1, Math.min(6, (stageW - 24) / (doc.w * pxPerMm), 340 / (doc.h * pxPerMm)));
  const k = zoom * pxPerMm; // Bildschirmpunkte je mm
  const cur = doc.elements.find((e) => e.id === sel);
  const over = outside(doc);
  const setDoc = (d: Partial<LabelTemplate['doc']>) => { setT({ ...t, doc: { ...doc, ...d } }); setDirty(true); };
  const setEl = (id: string, p: Partial<LabelEl>) => setDoc({ elements: doc.elements.map((e) => (e.id === id ? ({ ...e, ...p } as LabelEl) : e)) });
  const add = (e: LabelEl) => { setDoc({ elements: [...doc.elements, e] }); setSel(e.id); };
  const pick = (id: string) => { if (dirty && !confirm('Änderungen an dieser Vorlage verwerfen?')) return; const n = templates.find((x) => x.id === id); if (n) { setT(n); setSel(''); setDirty(false); } };
  const editable = !t.builtin;
  const save = () => { saveTemplate(t); setDirty(false); };
  const ownCopy = () => { const c = duplicateTemplate(t); setT(c); setSel(''); setDirty(false); };
  const sample = records(t.source)[0]?.data ?? exampleData(t);
  const shown = withData ? resolve(doc, sample, 0, 1) : doc;

  // Ziehen: Zeigerweg in mm umrechnen, optional am Raster einrasten, im Etikett halten
  const drag = useRef<{ id: string; px: number; py: number; x: number; y: number } | null>(null);
  const down = (e: RPointerEvent<HTMLDivElement>, el: LabelEl) => { setSel(el.id); if (!editable) return; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); drag.current = { id: el.id, px: e.clientX, py: e.clientY, x: el.x, y: el.y }; };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    const g = snap && grid > 0 ? grid : 0.1, q = (v: number) => ROUND(Math.round(v / g) * g);
    setEl(d.id, { x: q(d.x + (e.clientX - d.px) / k), y: q(d.y + (e.clientY - d.py) / k) });
  };
  const up = () => { drag.current = null; };
  const nudge = (dx: number, dy: number) => { if (cur && editable) setEl(cur.id, { x: ROUND(cur.x + dx), y: ROUND(cur.y + dy) }); };

  const base = () => ({ id: uid('el'), x: 2, y: 2 });
  const fields = SOURCE_FIELDS[t.source];
  const num = (label: string, value: number, on: (v: number) => void, unit = 'mm') => <Field label={label}><NumInput ariaLabel={label} unit={unit} value={value} onChange={(v) => { if (Number.isFinite(v)) on(v); }} /></Field>;
  return (
    <>
      <Card title="Vorlage">
        <div className="form-grid">
          <Field label="Vorlage"><select aria-label="Vorlage wählen" value={t.id} onChange={(e) => pick(e.target.value)}>{!templates.some((x) => x.id === t.id) && <option value={t.id}>{t.name} (neu)</option>}{[...new Set(templates.map((x) => x.group))].map((g) => <optgroup key={g} label={g}>{templates.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}</select></Field>
          {editable && <>
            <Field label="Name"><input type="text" aria-label="Name der Vorlage" value={t.name} onChange={(e) => { setT({ ...t, name: e.target.value }); setDirty(true); }} /></Field>
            <Field label="Daten kommen aus"><select aria-label="Datenquelle" value={t.source} onChange={(e) => { setT({ ...t, source: e.target.value as SourceId }); setDirty(true); }}>{(Object.keys(SOURCE_LABEL) as SourceId[]).map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}</select></Field>
            {num('Breite', doc.w, (v) => setDoc({ w: v }))}
            {num(doc.continuous ? 'Abschnittlänge' : 'Höhe', doc.h, (v) => setDoc({ h: v }))}
            <Field label="Material"><select aria-label="Etikettenart" value={doc.tube ? 'schlauch' : doc.continuous ? 'endlos' : 'gestanzt'} onChange={(e) => setDoc({ continuous: e.target.value !== 'gestanzt', tube: e.target.value === 'schlauch' })}><option value="gestanzt">Gestanztes Etikett</option><option value="endlos">Endlosband</option><option value="schlauch">Schrumpfschlauch (Brother HSe)</option></select></Field>
          </>}
        </div>
        <p className="row-actions">
          <button type="button" className="btn small" data-new-template onClick={() => { if (dirty && !confirm('Änderungen verwerfen?')) return; setT(newTemplate()); setSel(''); setDirty(true); }}><Plus size={15} /> Neue Vorlage</button>
          <button type="button" className="btn small" data-copy-template onClick={ownCopy}><Copy size={15} /> {editable ? 'Duplizieren' : 'Eigene Kopie bearbeiten'}</button>
          {editable && <button type="button" className="btn small primary" data-save-template disabled={!dirty || !t.name.trim() || !(doc.w >= 5 && doc.h >= 5)} onClick={save}><Save size={15} /> Speichern</button>}
          {editable && own.some((x) => x.id === t.id) && <button type="button" className="btn small" onClick={() => { if (confirm(`Vorlage „${t.name}“ löschen?`)) { removeTemplate(t.id); setT(templates.find((x) => x.id !== t.id) ?? newTemplate()); setSel(''); setDirty(false); } }}><Trash2 size={15} /> Löschen</button>}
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
            <button type="button" className="btn small" onClick={() => add({ ...base(), type: 'table', w: Math.min(40, doc.w - 4), rowH: 4, size: 7, rows: [['', ''], ['', '']] })}>Tabelle</button>
            <label className="btn small">Bild / Logo<input type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 400_000) { alert('Das Bild ist größer als 400 kB. Bitte verkleinern – Etiketten brauchen nur wenige Bildpunkte.'); return; } const r = new FileReader(); r.onload = () => add({ ...base(), type: 'image', src: String(r.result), w: 12, h: 12 }); r.readAsDataURL(f); }} /></label>
            <select aria-label="Symbol einfügen" value="" onChange={(e) => { const s = SYMBOLS.find((x) => x.id === e.target.value); if (s) add({ ...base(), type: 'image', src: s.src, w: 8, h: 8 }); }}><option value="">+ Symbol …</option>{SYMBOLS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          </div>
        )}
        <div className="editor-stage" ref={stage}>
          <div className="editor-canvas" data-editor-canvas style={{ width: doc.w * k, height: doc.h * k, backgroundSize: `${grid * k}px ${grid * k}px` }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerDown={(e) => { if (e.target === e.currentTarget) setSel(''); }}>
            <LabelPreview doc={shown} zoom={zoom} frame={false} />
            {doc.elements.map((e) => { const b = boxOf(e); return <div key={e.id} role="button" tabIndex={0} aria-label={`${TYPE_LABEL[e.type]} auswählen`} data-el-box={e.id} className={`el-box ${e.id === sel ? 'sel' : ''} ${over.includes(e.id) ? 'out' : ''}`} style={{ left: e.x * k, top: e.y * k, width: Math.max(b.w * k, 14), height: Math.max(b.h * k, 14) }} onPointerDown={(ev) => down(ev, e)} onKeyDown={(ev) => { const s = ev.shiftKey ? 5 * grid : grid; if (ev.key === 'ArrowLeft') nudge(-s, 0); else if (ev.key === 'ArrowRight') nudge(s, 0); else if (ev.key === 'ArrowUp') nudge(0, -s); else if (ev.key === 'ArrowDown') nudge(0, s); else if (ev.key === 'Enter' || ev.key === ' ') setSel(e.id); else return; ev.preventDefault(); }} />; })}
          </div>
        </div>
        <p className="small muted">{real ? `Originalgröße: ${doc.w} × ${doc.h} mm (stimmt, wenn der Bildschirm mit 100 % skaliert).` : `Vergrößert dargestellt (${String(Math.round(zoom * 10) / 10).replace('.', ',')}-fach). Etikett: ${doc.w} × ${doc.h} mm.`} Elemente antippen und ziehen; mit den Pfeiltasten feinrücken.</p>
        {over.length > 0 && <Notice kind="warn">{over.length} Element(e) ragen über den Etikettenrand (rot markiert).</Notice>}
      </Card>
      {cur && (
        <Card title={`${TYPE_LABEL[cur.type]} – Eigenschaften`} actions={editable && <span className="row-actions">
          <button type="button" className="btn small icon" aria-label="Um 90° drehen" title="Um 90° drehen" onClick={() => setEl(cur.id, { rot: (((cur.rot ?? 0) + 90) % 360) as Rot })}><RotateCw size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Nach vorn" title="Nach vorn" onClick={() => setDoc({ elements: [...doc.elements.filter((e) => e.id !== cur.id), cur] })}><ArrowUp size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Nach hinten" title="Nach hinten" onClick={() => setDoc({ elements: [cur, ...doc.elements.filter((e) => e.id !== cur.id)] })}><ArrowDown size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Element duplizieren" title="Duplizieren" onClick={() => add({ ...cur, ...(cur.type === 'table' ? { rows: cur.rows.map((r) => [...r]) } : {}), id: uid('el'), x: ROUND(cur.x + 2), y: ROUND(cur.y + 2) } as LabelEl)}><Copy size={15} /></button>
          <button type="button" className="btn small icon" aria-label="Element löschen" title="Löschen" data-del-el onClick={() => { setDoc({ elements: doc.elements.filter((e) => e.id !== cur.id) }); setSel(''); }}><Trash2 size={15} /></button>
        </span>}>
          <fieldset disabled={!editable} className="plain-fieldset"><div className="form-grid">
            {num('Abstand von links', cur.x, (v) => setEl(cur.id, { x: v }))}
            {num('Abstand von oben', cur.y, (v) => setEl(cur.id, { y: v }))}
            <Field label="Drehung"><select aria-label="Drehung" value={cur.rot ?? 0} onChange={(e) => setEl(cur.id, { rot: Number(e.target.value) as Rot })}>{[0, 90, 180, 270].map((r) => <option key={r} value={r}>{r}°</option>)}</select></Field>
            {cur.type === 'text' && <>
              <Field label="Text" help="Was in geschweiften Klammern steht, z. B. {{name}}, wird beim Druck durch die echten Daten ersetzt."><input type="text" aria-label="Textinhalt" value={cur.text} onChange={(e) => setEl(cur.id, { text: e.target.value })} /></Field>
              {num('Schriftgröße', cur.size, (v) => setEl(cur.id, { size: v }), 'pt')}
              <Field label="Feste Breite" help="Leer = so breit wie der Text. Mit Breite wird zu langer Text gestaucht."><NumInput ariaLabel="Feste Breite" unit="mm" allowEmpty value={cur.w ?? NaN} onChange={(v) => setEl(cur.id, { w: Number.isFinite(v) && v > 0 ? v : undefined })} /></Field>
              <Field label="Ausrichtung"><select aria-label="Ausrichtung" value={cur.align ?? 'left'} onChange={(e) => setEl(cur.id, { align: e.target.value as 'left' | 'center' | 'right' })}><option value="left">links</option><option value="center">mittig (braucht feste Breite)</option><option value="right">rechts (braucht feste Breite)</option></select></Field>
              <Field label="Schrift"><label className="check"><input type="checkbox" checked={!!cur.bold} onChange={(e) => setEl(cur.id, { bold: e.target.checked })} /> fett</label></Field>
            </>}
            {(cur.type === 'qr' || cur.type === 'datamatrix') && <><Field label="Inhalt"><input type="text" aria-label="Code-Inhalt" value={cur.data} onChange={(e) => setEl(cur.id, { data: e.target.value })} /></Field>{num('Kantenlänge', cur.size, (v) => setEl(cur.id, { size: v }))}</>}
            {cur.type === 'barcode' && <><Field label="Inhalt (Code 128)"><input type="text" aria-label="Code-Inhalt" value={cur.data} onChange={(e) => setEl(cur.id, { data: e.target.value })} /></Field>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}<Field label="Klartext"><label className="check"><input type="checkbox" checked={!!cur.text} onChange={(e) => setEl(cur.id, { text: e.target.checked })} /> Text unter dem Code</label></Field></>}
            {cur.type === 'line' && <>{num('Länge', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Stärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}</>}
            {cur.type === 'rect' && <>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}{num('Strichstärke', cur.thickness, (v) => setEl(cur.id, { thickness: v }))}</>}
            {cur.type === 'image' && <>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Höhe', cur.h, (v) => setEl(cur.id, { h: v }))}</>}
            {cur.type === 'table' && <>{num('Breite', cur.w, (v) => setEl(cur.id, { w: v }))}{num('Zeilenhöhe', cur.rowH, (v) => setEl(cur.id, { rowH: v }))}{num('Schriftgröße', cur.size, (v) => setEl(cur.id, { size: v }), 'pt')}</>}
          </div>
          {cur.type === 'table' && (
            <div className="editor-table">
              {cur.rows.map((row, r) => <div key={r} className="row-actions">{row.map((c, ci) => <input key={ci} type="text" aria-label={`Zeile ${r + 1}, Spalte ${ci + 1}`} value={c} onChange={(e) => setEl(cur.id, { rows: cur.rows.map((x, xi) => (xi === r ? x.map((y, yi) => (yi === ci ? e.target.value : y)) : x)) })} />)}</div>)}
              <p className="row-actions"><button type="button" className="btn small" onClick={() => setEl(cur.id, { rows: [...cur.rows, cur.rows[0].map(() => '')] })}>+ Zeile</button><button type="button" className="btn small" disabled={cur.rows.length < 2} onClick={() => setEl(cur.id, { rows: cur.rows.slice(0, -1) })}>− Zeile</button><button type="button" className="btn small" disabled={cur.rows[0].length >= 6} onClick={() => setEl(cur.id, { rows: cur.rows.map((x) => [...x, '']) })}>+ Spalte</button><button type="button" className="btn small" disabled={cur.rows[0].length < 2} onClick={() => setEl(cur.id, { rows: cur.rows.map((x) => x.slice(0, -1)) })}>− Spalte</button></p>
            </div>
          )}</fieldset>
          {cur.type === 'image' && <p className="small muted">Bilder druckt nur der Windows-Treiber und die PDF-Ausgabe. Direkt angesteuerte Zebra- und TSC-Drucker lassen Bilder aus – das steht dann beim Auftrag.</p>}
        </Card>
      )}
    </>
  );
}
