import { useRef, useState, type PointerEvent } from 'react';
import { Barcode, Minus, QrCode, Trash2, Type } from 'lucide-react';
import { barcodeOk, blockBox, customSlipDoc, moveBlock, newBlock, QR_SIZES, removeSlipTemplate, saveSlipTemplate, TEXT_SIZES, type SlipBlock, type SlipTemplate } from '../../print/slipCustom';
import { Field } from '../../ui/components';
import { LabelPreview } from './LabelPreview';

const ZOOM = 1.5;
/** Eigene Zettel-Vorlage bauen: Bausteine hinzufügen, mit dem Finger verschieben, antippen und Inhalt eintragen. Jede Änderung wird sofort gespeichert. */
export function SlipEditor({ template: t, widthMm, stamp }: { template: SlipTemplate; widthMm: number; stamp?: string }) {
  const [sel, setSel] = useState(t.blocks[0]?.id ?? '');
  const paper = useRef<HTMLDivElement>(null), drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const save = (blocks: SlipBlock[]) => saveSlipTemplate({ ...t, blocks });
  const patch = (id: string, p: Partial<SlipBlock>) => save(t.blocks.map((b) => (b.id === id ? moveBlock({ ...b, ...p } as SlipBlock, (p as { x?: number }).x ?? b.x, (p as { y?: number }).y ?? b.y, widthMm) : b)));
  const add = (type: SlipBlock['type']) => { const b = newBlock(type, t, widthMm); save([...t.blocks, b]); setSel(b.id); };
  const doc = customSlipDoc(t, widthMm, { stamp, minH: 60 });
  const mm = () => (paper.current?.clientWidth || widthMm * ZOOM * 3.78) / widthMm; // Bildschirmpunkte je mm
  const down = (e: PointerEvent<HTMLDivElement>, b: SlipBlock) => {
    const r = paper.current!.getBoundingClientRect(), k = mm();
    drag.current = { id: b.id, dx: (e.clientX - r.left) / k - b.x, dy: (e.clientY - r.top) / k - b.y };
    setSel(b.id); e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    const r = paper.current!.getBoundingClientRect(), k = mm();
    patch(d.id, { x: (e.clientX - r.left) / k - d.dx, y: (e.clientY - r.top) / k - d.dy });
  };
  const cur = t.blocks.find((b) => b.id === sel);
  return (
    <div className="slip-grid" data-slip-editor>
      <div>
        <Field label="Name der Vorlage"><input type="text" aria-label="Name der Vorlage" data-slip-name value={t.name} onChange={(e) => saveSlipTemplate({ ...t, name: e.target.value })} /></Field>
        <h3 className="sub-h">Baustein hinzufügen</h3>
        <div className="variants">
          <button type="button" className="btn" data-slip-add="text" onClick={() => add('text')}><Type size={18} /> Text</button>
          <button type="button" className="btn" data-slip-add="qr" onClick={() => add('qr')}><QrCode size={18} /> QR-Code</button>
          <button type="button" className="btn" data-slip-add="barcode" onClick={() => add('barcode')}><Barcode size={18} /> Strichcode</button>
          <button type="button" className="btn" data-slip-add="line" onClick={() => add('line')}><Minus size={18} /> Linie</button>
        </div>
        <p className="small muted">Bausteine rechts auf dem Zettel mit dem Finger oder der Maus verschieben. Antippen, um den Inhalt zu ändern.</p>
        {cur && (
          <div className="subform" data-slip-block-form={cur.type}>
            {cur.type === 'text' && <>
              <Field label="Text"><textarea aria-label="Text des Bausteins" data-slip-block-text rows={3} value={cur.text} onChange={(e) => patch(cur.id, { text: e.target.value })} /></Field>
              <div className="variants">{TEXT_SIZES.map((s) => <button key={s.pt} type="button" className={`btn small ${cur.size === s.pt ? 'active' : ''}`} aria-pressed={cur.size === s.pt} onClick={() => patch(cur.id, { size: s.pt })}>{s.label}</button>)}
                <button type="button" className={`btn small ${cur.bold ? 'active' : ''}`} aria-pressed={!!cur.bold} onClick={() => patch(cur.id, { bold: !cur.bold })}><strong>fett</strong></button></div>
            </>}
            {cur.type === 'qr' && <>
              <Field label="Was soll im QR-Code stehen?" help="Zum Beispiel eine Internetadresse, eine Telefonnummer oder ein kurzer Text. Wer den Code mit dem Handy scannt, bekommt genau das angezeigt."><textarea aria-label="Inhalt des QR-Codes" data-slip-qr-data rows={2} placeholder="https://www.beispiel.de" value={cur.data} onChange={(e) => patch(cur.id, { data: e.target.value })} /></Field>
              <div className="variants">{QR_SIZES.map((s) => <button key={s.mm} type="button" className={`btn small ${cur.size === s.mm ? 'active' : ''}`} aria-pressed={cur.size === s.mm} onClick={() => patch(cur.id, { size: s.mm })}>{s.label}</button>)}</div>
            </>}
            {cur.type === 'barcode' && <>
              <Field label="Was soll im Strichcode stehen?" help="Zum Beispiel eine Artikel- oder Gerätenummer. Buchstaben ohne Umlaute, Ziffern und einfache Zeichen (Code 128). Kurz halten – lange Inhalte passen nicht auf die Papierbreite."><input type="text" aria-label="Inhalt des Strichcodes" data-slip-bar-data placeholder="WZ-000123" value={cur.data} onChange={(e) => patch(cur.id, { data: e.target.value })} /></Field>
              {cur.data.trim() && !barcodeOk(cur.data) && <p className="small" role="alert">Umlaute und Sonderzeichen gehen im Strichcode nicht – dafür den QR-Code nehmen.</p>}
              <label className="check"><input type="checkbox" checked={cur.text !== false} onChange={(e) => patch(cur.id, { text: e.target.checked })} /> Inhalt als Text unter den Strichen drucken</label>
            </>}
            {cur.type === 'line' && <p className="small">Trennlinie – reicht von ihrer Stelle bis zum rechten Rand.</p>}
            <p className="row-actions"><button type="button" className="btn small" data-slip-block-del onClick={() => { save(t.blocks.filter((b) => b.id !== cur.id)); setSel(''); }}><Trash2 size={15} /> Baustein entfernen</button></p>
          </div>
        )}
        <p className="row-actions"><button type="button" className="btn small" data-slip-template-del onClick={() => { if (confirm(`Vorlage „${t.name}“ löschen?`)) removeSlipTemplate(t.id); }}><Trash2 size={15} /> Diese Vorlage löschen</button></p>
      </div>
      <div className="slip-preview">
        <div className="slip-paper" ref={paper} data-slip-paper onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <LabelPreview doc={doc} zoom={ZOOM} frame={false} tint={false} />
          {t.blocks.map((raw) => {
            const b = moveBlock(raw, raw.x, raw.y, widthMm), box = blockBox(b, widthMm), pct = (v: number, of: number) => `${(v / of) * 100}%`;
            return <div key={b.id} className={`slip-block ${sel === b.id ? 'active' : ''} ${(b.type === 'qr' || b.type === 'barcode') && !b.data.trim() ? 'empty' : ''}`} data-slip-block={b.type} role="button" tabIndex={0} aria-label={b.type === 'text' ? `Text: ${b.text}` : b.type === 'qr' ? 'QR-Code' : b.type === 'barcode' ? 'Strichcode' : 'Linie'}
              style={{ left: pct(b.x, doc.w), top: pct(b.y, doc.h), width: pct(box.w, doc.w), height: pct(box.h, doc.h) }} onPointerDown={(e) => down(e, b)} onClick={() => setSel(b.id)} onKeyDown={(e) => {
                const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
                if (step) { e.preventDefault(); patch(b.id, { x: b.x + step[0], y: b.y + step[1] }); }
              }}>{b.type === 'qr' && !b.data.trim() ? 'QR-Code – Inhalt fehlt' : b.type === 'barcode' && !b.data.trim() ? 'Strichcode – Inhalt fehlt' : null}</div>;
          })}
        </div>
        <p className="small muted">Der Zettel wird so lang, wie die Bausteine reichen.</p>
      </div>
    </div>
  );
}
