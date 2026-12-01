import { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, Printer, X } from 'lucide-react';
import { printerFor, usePrinters, type DocKind } from '../print/printers';

interface Res { state: string; error?: string; path?: string }
interface PageApi { page?: (o: object) => Promise<Res>; pagePdf?: (o: object) => Promise<Res> }
/** Seitendruck des Windows-Programms (bewusst ohne die Etiketten-Auftragsverwaltung, damit deren Code nicht in jede Seite geladen wird). */
export const pageApi = (): PageApi | undefined => (window as unknown as { workshopDesktop?: { print?: PageApi } }).workshopDesktop?.print;

type Paper = 'A4' | 'A3' | 'A5' | 'Letter';
type Margins = 'normal' | 'schmal' | 'keine';
const KEY = 'wp.printdialog';
interface Prefs { paper: Paper; landscape: boolean; margins: Margins; scale: number; kind: DocKind }
const load = (): Prefs => { try { return { paper: 'A4', landscape: false, margins: 'normal', scale: 100, kind: 'dokument', ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Prefs>) }; } catch { return { paper: 'A4', landscape: false, margins: 'normal', scale: 100, kind: 'dokument' }; } };

/** Zentraler Druckdialog für Seiten, Dokumente und Pläne: Drucker, Papier, Ausrichtung, Ränder, Größe – oder PDF. Nur im Windows-Programm. */
export function PrintDialog({ title, onClose }: { title: string; onClose: () => void }) {
  const db = usePrinters(), api = pageApi();
  const [o, setO] = useState<Prefs>(load), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const pagePrinters = db.profiles.filter((p) => p.adapter === 'windows');
  const [pid, setPid] = useState(() => { const d = printerFor(o.kind, db); return d && d.adapter === 'windows' ? d.id : ''; });
  const up = (x: Partial<Prefs>) => { const n = { ...o, ...x }; setO(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* egal */ } if (x.kind) { const d = printerFor(x.kind, db); setPid(d && d.adapter === 'windows' ? d.id : ''); } };
  const run = async (pdf: boolean) => {
    if (!api?.page || !api.pagePdf) return;
    setBusy(true); setMsg(null);
    const common = { paper: o.paper, landscape: o.landscape, margins: o.margins, scale: o.scale };
    const r = await (pdf ? api.pagePdf({ ...common, fileName: `${title}.pdf` }) : api.page({ ...common, deviceName: pagePrinters.find((p) => p.id === pid)?.deviceName ?? '', copies: 1 })).catch((e: unknown) => ({ state: 'fehler', error: e instanceof Error ? e.message : 'Fehler' } as Res));
    setBusy(false);
    setMsg(r.state === 'uebergeben' ? { ok: true, text: 'An den Drucker übergeben.' } : r.state === 'gespeichert' ? { ok: true, text: `Gespeichert: ${r.path ?? ''}` } : r.state === 'abgebrochen' ? { ok: false, text: 'Abgebrochen.' } : { ok: false, text: r.error || 'Der Druck ist fehlgeschlagen.' });
  };
  return createPortal(
    <div className="print-dialog-back no-print" role="dialog" aria-modal="true" aria-label="Drucken" data-print-dialog onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="print-dialog">
        <header><h2>„{title}“ drucken</h2><button type="button" className="btn icon" aria-label="Schließen" onClick={onClose}><X size={18} /></button></header>
        <div className="form-grid">
          <label className="field"><span className="field-label">Was wird gedruckt?</span><select aria-label="Dokumentart" value={o.kind} onChange={(e) => up({ kind: e.target.value as DocKind })}><option value="dokument">Dokument / Liste</option><option value="plan">Plan / Zeichnung</option></select></label>
          <label className="field"><span className="field-label">Drucker</span><select aria-label="Drucker" value={pid} onChange={(e) => setPid(e.target.value)}><option value="">Windows fragen (Druckdialog)</option>{pagePrinters.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="field"><span className="field-label">Papier</span><select aria-label="Papier" value={o.paper} onChange={(e) => up({ paper: e.target.value as Paper })}><option value="A4">A4</option><option value="A3">A3</option><option value="A5">A5</option><option value="Letter">Letter</option></select></label>
          <label className="field"><span className="field-label">Ausrichtung</span><select aria-label="Ausrichtung" value={o.landscape ? 'quer' : 'hoch'} onChange={(e) => up({ landscape: e.target.value === 'quer' })}><option value="hoch">Hochformat</option><option value="quer">Querformat</option></select></label>
          <label className="field"><span className="field-label">Ränder</span><select aria-label="Ränder" value={o.margins} onChange={(e) => up({ margins: e.target.value as Margins })}><option value="normal">normal (ca. 10 mm)</option><option value="schmal">schmal (ca. 5 mm)</option><option value="keine">keine</option></select></label>
          <label className="field"><span className="field-label">Größe</span><select aria-label="Größe" value={o.scale} onChange={(e) => up({ scale: Number(e.target.value) })}>{[50, 60, 70, 80, 90, 100, 115, 130, 150, 200].map((s) => <option key={s} value={s}>{s === 100 ? '100 % – Originalgröße' : `${s} %`}</option>)}</select></label>
        </div>
        <p className="small muted">Bei 100 % erscheinen Schablonen und Zeichnungen, die in Millimetern angelegt sind, in echter Größe. Kleinere Werte bringen mehr auf ein Blatt; lange Seiten laufen automatisch über mehrere Blätter. Ein fester Planmaßstab wie 1:50 lässt sich hier noch nicht einstellen.</p>
        {pagePrinters.length === 0 && <p className="small muted">Unter „Drucken &amp; Etiketten › Drucker“ eingerichtete Windows-Drucker stehen hier zur Wahl und drucken dann ohne Rückfrage.</p>}
        {msg && <p className={`notice ${msg.ok ? 'ok' : 'warn'}`} data-print-result>{msg.text}</p>}
        <p className="row-actions">
          <button type="button" className="btn primary print-go" data-print-run disabled={busy} onClick={() => void run(false)}><Printer size={20} /> Drucken</button>
          <button type="button" className="btn" data-print-pdf disabled={busy} onClick={() => void run(true)}><FileDown size={18} /> Als PDF speichern</button>
        </p>
      </div>
    </div>, document.body);
}
