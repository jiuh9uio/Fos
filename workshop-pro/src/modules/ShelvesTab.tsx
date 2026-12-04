import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Plus, Tag, Trash2, Warehouse } from 'lucide-react';
import { binLabels, binName, binShortContents, clampInt, contentLines, MAX_COLS, MAX_ROWS, resizeBins, type Bin, type Depot, type Shelf } from '../calc/shelves';
import { fmt } from '../core/num';
import { quickLabelPath } from '../print/quickLabel';
import { addDepot, addShelf, removeDepot, removeShelf, renameDepot, renameShelf, resizeShelf, updateBin, useShelves } from '../store/shelves';
import { useStock } from '../store/stock';
import { Card, Field, Notice, NumInput } from '../ui/components';

/** „4 Fächer: 1–4“ bzw. „3 Ebenen × 4 = 12 Fächer: A1 … C4“ */
export function sizeText(rows: number, cols: number): string {
  const l = binLabels(rows, cols), r = clampInt(rows, 1, MAX_ROWS);
  return `${r > 1 ? `${r} Ebenen × ${clampInt(cols, 1, MAX_COLS)} = ` : ''}${l.length} ${l.length === 1 ? 'Fach' : 'Fächer'}: ${l.length > 1 ? `${l[0]} … ${l[l.length - 1]}` : l[0]}`;
}

function SizeFields({ rows, cols, setRows, setCols }: { rows: number; cols: number; setRows: (n: number) => void; setCols: (n: number) => void }) {
  return (
    <>
      <Field label="Ebenen (Böden)" help={`1 = alle Fächer in einer Reihe (höchstens ${MAX_ROWS})`}><NumInput value={rows} ariaLabel="Ebenen" onChange={setRows} /></Field>
      <Field label={rows > 1 ? 'Fächer je Ebene' : 'Wie viele Fächer?'}><NumInput value={cols} ariaLabel="Fächer" onChange={setCols} /></Field>
    </>
  );
}

/** Ein Fach bearbeiten: was hineingehört, Hinweis, Artikel aus dem Lager, Etikett */
function BinEditor({ depot, shelf, bin, onClose }: { depot: Depot; shelf: Shelf; bin: Bin; onClose: () => void }) {
  const navigate = useNavigate();
  const { articles } = useStock();
  const here = articles.filter((a) => a.binId === bin.id);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); }, [bin.id]);
  return (
    <div ref={box} className="subform bin-editor" data-bin-editor={bin.id}>
      <div className="lib-edit-head"><h3>{shelf.name} · {binName(bin)}</h3><button type="button" className="btn small ghost" onClick={onClose}>Fertig</button></div>
      <Field label="Was gehört hinein?" help="Eine Sache pro Zeile, z. B. „Spax 4 × 40“. Das steht auf dem Etikett und im QR-Code.">
        <textarea rows={4} value={bin.contents} aria-label={`Inhalt ${binName(bin)}`} placeholder={'Spax 4 × 40\nSpax 5 × 60\nUnterlegscheiben M6'} onChange={(e) => updateBin(bin.id, { contents: e.target.value })} />
      </Field>
      <Field label="Hinweis (nur in FacilityOS)"><input type="text" value={bin.note} placeholder="z. B. Nachschub im Keller" onChange={(e) => updateBin(bin.id, { note: e.target.value })} /></Field>
      {here.length > 0 && <div data-bin-articles><p className="small"><strong>Artikel aus dem Lager in diesem Fach:</strong></p><ul className="small">{here.map((a) => <li key={a.id}>{a.name} – {fmt(a.qty, 2)} {a.unit}{a.minQty > 0 && a.qty < a.minQty ? ' (unter Mindestbestand)' : ''}</li>)}</ul></div>}
      {here.length === 0 && <p className="small muted">Lagerartikel lassen sich im Reiter „Bestand“ beim Artikel unter „Fach im Regal“ diesem Fach zuordnen – dann steht hier auch der Bestand.</p>}
      <p className="row-actions"><button type="button" className="btn primary" data-bin-print onClick={() => navigate(quickLabelPath('fach', [`fach:${bin.id}`]))}><Tag size={16} /> Etikett drucken</button></p>
      <p className="small muted">{depot.name} › {shelf.name} › {binName(bin)}</p>
    </div>
  );
}

function ShelfCard({ depot, shelf, openBin, setOpenBin }: { depot: Depot; shelf: Shelf; openBin: string; setOpenBin: (id: string) => void }) {
  const navigate = useNavigate();
  const { articles } = useStock();
  const [edit, setEdit] = useState(false), [rows, setRows] = useState(shelf.rows), [cols, setCols] = useState(shelf.cols);
  const open = shelf.bins.find((b) => b.id === openBin);
  const filled = shelf.bins.filter((b) => contentLines(b).length).length;
  const applySize = () => {
    const { lost } = resizeBins(shelf.bins, rows, cols, () => '');
    if (lost.length && !confirm(`Dabei fallen ${lost.length === 1 ? 'das Fach' : 'die Fächer'} ${lost.map((b) => b.label).join(', ')} mit eingetragenem Inhalt weg. Trotzdem ändern?`)) return;
    resizeShelf(shelf.id, rows, cols); setEdit(false);
  };
  return (
    <div className="shelf" data-shelf={shelf.id}>
      <div className="shelf-head">
        <h3>{shelf.name || 'Regal'}</h3>
        <span className="small muted">{sizeText(shelf.rows, shelf.cols)} · {filled} mit Inhalt</span>
        <span className="shelf-actions">
          <button type="button" className="btn small" data-shelf-print onClick={() => navigate(quickLabelPath('fach', shelf.bins.map((b) => `fach:${b.id}`)))}><Tag size={14} /> Alle Etiketten</button>
          <button type="button" className="btn small ghost" aria-expanded={edit} onClick={() => { setRows(shelf.rows); setCols(shelf.cols); setEdit((e) => !e); }}><Pencil size={14} /> Regal ändern</button>
        </span>
      </div>
      {edit && <div className="subform">
        <div className="form-grid">
          <Field label="Name des Regals"><input type="text" value={shelf.name} onChange={(e) => renameShelf(shelf.id, e.target.value)} /></Field>
          <SizeFields rows={rows} cols={cols} setRows={setRows} setCols={setCols} />
        </div>
        <p className="small muted">Neu: {sizeText(rows, cols)}. Fächer mit gleicher Bezeichnung behalten ihren Inhalt.</p>
        <p className="row-actions"><button type="button" className="btn primary" onClick={applySize}>Größe übernehmen</button><button type="button" className="btn small danger" onClick={() => { if (confirm(`Regal „${shelf.name}“ mit allen Fächern löschen? Gedruckte Etiketten finden das Fach danach nicht mehr.`)) removeShelf(shelf.id); }}><Trash2 size={14} /> Regal löschen</button></p>
      </div>}
      <div className="bins" style={{ gridTemplateColumns: `repeat(${Math.min(shelf.cols, 8)}, minmax(0, 1fr))` }} data-bins>
        {shelf.bins.map((b) => {
          const short = binShortContents(b, 28), n = articles.filter((a) => a.binId === b.id).length;
          return <button key={b.id} type="button" className={`bin${b.id === openBin ? ' on' : ''}${short ? '' : ' empty'}`} aria-pressed={b.id === openBin} data-bin={b.label} onClick={() => setOpenBin(b.id === openBin ? '' : b.id)}>
            <strong>{b.label}</strong><span>{short || 'leer – antippen'}</span>{n > 0 && <small>{n} Artikel</small>}
          </button>;
        })}
      </div>
      {open && <BinEditor depot={depot} shelf={shelf} bin={open} onClose={() => setOpenBin('')} />}
    </div>
  );
}

function NewShelf({ depotId }: { depotId: string }) {
  const [name, setName] = useState(''), [rows, setRows] = useState(1), [cols, setCols] = useState(6);
  return (
    <form className="subform" data-new-shelf onSubmit={(e) => { e.preventDefault(); addShelf(depotId, name, rows, cols); setName(''); }}>
      <h3 className="sub-h">Regal einrichten</h3>
      <div className="form-grid">
        <Field label="Name des Regals"><input type="text" value={name} aria-label="Name des Regals" placeholder="z. B. Regal Schrauben" onChange={(e) => setName(e.target.value)} /></Field>
        <SizeFields rows={rows} cols={cols} setRows={setRows} setCols={setCols} />
      </div>
      <p className="small muted">Ergibt {sizeText(rows, cols)}{rows > 1 ? ' (A = oberste Ebene, von links gezählt)' : ' (von links gezählt)'}.</p>
      <button type="submit" className="btn primary"><Plus size={16} /> Regal anlegen</button>
    </form>
  );
}

/** Reiter „Regale & Fächer“: Lager → Regale → Fächer mit Inhalt und Etikett */
export default function ShelvesTab({ focusBin = '' }: { focusBin?: string }) {
  const { depots } = useShelves();
  const [name, setName] = useState(''), [openBin, setOpenBin] = useState(focusBin);
  useEffect(() => { if (focusBin) setOpenBin(focusBin); }, [focusBin]);
  return (
    <>
      {depots.length === 0 && <Notice>So geht es: 1. Lager anlegen (z. B. „Werkstatt“). 2. Regal einrichten: Name und Anzahl der Fächer. 3. Fach antippen und eintragen, was hineingehört. 4. Etiketten drucken – der QR-Code zeigt Ort und Inhalt.</Notice>}
      {depots.map((d) => (
        <Card key={d.id} title={d.name || 'Lager'} actions={<Warehouse size={20} aria-hidden />}>
          <div data-depot={d.id}>
            {d.shelves.map((s) => <ShelfCard key={s.id} depot={d} shelf={s} openBin={openBin} setOpenBin={setOpenBin} />)}
            {d.shelves.length === 0 && <p className="muted">Noch kein Regal in diesem Lager.</p>}
            <NewShelf depotId={d.id} />
            <details className="advanced"><summary>Lager umbenennen oder löschen</summary>
              <div className="form-grid"><Field label="Name des Lagers"><input type="text" value={d.name} onChange={(e) => renameDepot(d.id, e.target.value)} /></Field></div>
              <button type="button" className="btn small danger" onClick={() => { if (confirm(`Lager „${d.name}“ mit allen Regalen und Fächern löschen?`)) removeDepot(d.id); }}><Trash2 size={14} /> Lager löschen</button>
            </details>
          </div>
        </Card>
      ))}
      <Card>
        <form className="savebar" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { addDepot(name); setName(''); } }}>
          <input type="text" value={name} placeholder="Neues Lager – Name, z. B. Werkstatt, Keller, Container" aria-label="Name des neuen Lagers" onChange={(e) => setName(e.target.value)} />
          <button className="btn primary" type="submit" data-add-depot><Plus size={16} /> Lager</button>
        </form>
        <p className="muted small">Der QR-Code auf dem Fach-Etikett enthält Ort und Inhalt als lesbaren Text – jede Handy-Kamera zeigt ihn an, auch ohne FacilityOS (Stand beim Drucken). „Scannen“ in FacilityOS zeigt den aktuellen Inhalt und den Bestand der Artikel im Fach. Nach Änderungen am Inhalt das Etikett neu drucken.</p>
      </Card>
    </>
  );
}
