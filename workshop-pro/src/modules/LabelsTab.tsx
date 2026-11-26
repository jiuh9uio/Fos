import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Plus, Printer, Share2, Trash2, Zap } from 'lucide-react';
import { uid } from '../core/num';
import { COMMON_WOOD_SCREW_D, COMMON_WOOD_SCREW_L, SCREW_TYPES } from '../data/screwData';
import { useModuleState } from '../store/useModuleState';
import { Card, Field, Notice, NumField, SelectField } from '../ui/components';

export const LABEL_MODULE = 'etiketten';

export interface LabelFormat { id: string; label: string; w: number; h: number }
/** Gängige Endlos- und Einzeletiketten – Maße am eigenen Etikett prüfen. */
export const LABEL_FORMATS: LabelFormat[] = [
  { id: '62x29', label: '62 × 29 mm (z. B. Brother DK-11209)', w: 62, h: 29 },
  { id: '90x29', label: '90 × 29 mm (z. B. Brother DK-11201)', w: 90, h: 29 },
  { id: '89x36', label: '89 × 36 mm (z. B. Dymo 99012)', w: 89, h: 36 },
  { id: '57x32', label: '57 × 32 mm (z. B. Dymo 11354)', w: 57, h: 32 },
  { id: '54x25', label: '54 × 25 mm (z. B. Dymo 11352)', w: 54, h: 25 },
  { id: '50x25', label: '50 × 25 mm', w: 50, h: 25 },
  { id: 'frei', label: 'Eigenes Format', w: 0, h: 0 },
];

export interface LabelItem { id: string; title: string; size: string; detail: string; copies: number }
interface LabelState { format: string; customW: number; customH: number; labels: LabelItem[]; printer: string }
export const LABEL_DEFAULTS: LabelState = {
  format: '62x29', customW: 60, customH: 30, printer: '',
  labels: [{ id: 'l1', title: 'Spanplattenschraube', size: '4,5 × 40', detail: 'TX20 · verzinkt · Teilgewinde', copies: 1 }],
};

interface DesktopApi { listPrinters: () => Promise<{ name: string; displayName?: string; isDefault?: boolean }[]>; printLabels: (o: { deviceName: string; widthMm: number; heightMm: number }) => Promise<{ ok: boolean; reason?: string }> }
const desktop = (): DesktopApi | undefined => (window as unknown as { workshopDesktop?: DesktopApi }).workshopDesktop;

export function labelSize(s: Pick<LabelState, 'format' | 'customW' | 'customH'>): { w: number; h: number } {
  const f = LABEL_FORMATS.find((x) => x.id === s.format);
  return f && f.id !== 'frei' ? { w: f.w, h: f.h } : { w: s.customW, h: s.customH };
}

/** Schriftgrößen in mm so wählen, dass die längste Zeile in die Etikettenbreite passt. */
export function labelFont(text: string, w: number, maxMm: number): number {
  const usable = Math.max(1, w - 4);
  return Math.max(1.6, Math.min(maxMm, usable / (Math.max(1, text.length) * 0.56)));
}

export function LabelView({ item, w, h }: { item: LabelItem; w: number; h: number }) {
  return (
    <div className="label" style={{ width: `${w}mm`, height: `${h}mm` }}>
      {item.title && <div className="label-title" style={{ fontSize: `${labelFont(item.title, w, h * 0.17)}mm` }}>{item.title}</div>}
      {item.size && <div className="label-size" style={{ fontSize: `${labelFont(item.size, w, h * (item.title || item.detail ? 0.4 : 0.6))}mm` }}>{item.size}</div>}
      {item.detail && <div className="label-detail" style={{ fontSize: `${labelFont(item.detail, w, h * 0.14)}mm` }}>{item.detail}</div>}
    </div>
  );
}

/**
 * Etikett als PNG zeichnen (Standard 300 dpi) – gleiche Zeilenaufteilung und Schriftgrößen wie die Druckansicht.
 * Für Etikettendrucker, die nur über die Hersteller-App drucken: Bild teilen oder speichern und dort öffnen.
 */
export function labelCanvas(item: LabelItem, w: number, h: number, dpi = 300): HTMLCanvasElement {
  const k = dpi / 25.4; // px je mm
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Zeichenfläche nicht verfügbar.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'top';
  const lines: { text: string; size: number; weight: number }[] = [];
  if (item.title) lines.push({ text: item.title, size: labelFont(item.title, w, h * 0.17), weight: 600 });
  if (item.size) lines.push({ text: item.size, size: labelFont(item.size, w, h * (item.title || item.detail ? 0.4 : 0.6)), weight: 800 });
  if (item.detail) lines.push({ text: item.detail, size: labelFont(item.detail, w, h * 0.14), weight: 400 });
  const gap = 0.4;
  const total = lines.reduce((a, l) => a + l.size * 1.05, 0) + gap * Math.max(0, lines.length - 1);
  let y = (h - total) / 2;
  for (const l of lines) {
    ctx.font = `${l.weight} ${l.size * k}px Arial, Helvetica, sans-serif`;
    // Sicherheitsnetz: zu breite Zeilen auf die nutzbare Breite stauchen
    ctx.fillText(l.text, 2 * k, y * k, (w - 4) * k);
    y += l.size * 1.05 + gap;
  }
  return c;
}

const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht erzeugt werden.'))), 'image/png'));
const fileName = (l: LabelItem, i: number) => `etikett-${String(i + 1).padStart(2, '0')}-${(l.size || l.title || 'leer').replace(/[^\wäöüÄÖÜß]+/g, '_').slice(0, 30)}.png`;

export function setPrintMode(on: boolean, w = 0, h = 0) {
  document.documentElement.classList.toggle('print-labels', on);
  document.getElementById('label-page-style')?.remove();
  if (on) {
    const st = document.createElement('style');
    st.id = 'label-page-style';
    st.textContent = `@page { size: ${w}mm ${h}mm; margin: 0; }`;
    document.head.appendChild(st);
  }
}

export function LabelsTab() {
  const { state: s, patch, setState } = useModuleState<LabelState>(LABEL_MODULE, LABEL_DEFAULTS, (raw, d) => {
    const r = raw as Partial<LabelState>;
    return { ...d, ...r, labels: Array.isArray(r.labels) ? r.labels.filter((l) => l && typeof l.id === 'string') : d.labels };
  });
  const { w, h } = labelSize(s);
  const valid = w >= 10 && h >= 8 && w <= 300 && h <= 300;
  const total = s.labels.reduce((a, l) => a + (Number.isInteger(l.copies) && l.copies > 0 ? l.copies : 0), 0);
  const [gen, setGen] = useState({ type: SCREW_TYPES[0].name, d: 4.5, lengths: '30, 40, 50', detail: 'TX20 · verzinkt' });
  const [printers, setPrinters] = useState<{ name: string; displayName?: string; isDefault?: boolean }[]>([]);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const api = desktop();

  useEffect(() => {
    api?.listPrinters().then(setPrinters).catch(() => setPrinters([]));
    const off = () => setPrintMode(false);
    window.addEventListener('afterprint', off);
    return () => { window.removeEventListener('afterprint', off); setPrintMode(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLabel = (id: string, p: Partial<LabelItem>) => setState((st) => ({ ...st, labels: st.labels.map((l) => (l.id === id ? { ...l, ...p } : l)) }));
  const printDialog = () => {
    setPrintMode(true, w, h);
    // dem Browser einen Moment für das Seitenformat lassen
    setTimeout(() => window.print(), 50);
  };
  const printDirect = async () => {
    if (!api) return;
    setPrintMode(true, w, h);
    try {
      const res = await api.printLabels({ deviceName: s.printer, widthMm: w, heightMm: h });
      setMsg(res.ok ? { kind: 'ok', text: `${total} Etikett(en) an „${s.printer || 'Standarddrucker'}“ gesendet.` } : { kind: 'error', text: `Druck fehlgeschlagen: ${res.reason ?? 'unbekannter Fehler'}` });
    } catch (e) {
      setMsg({ kind: 'error', text: `Druck fehlgeschlagen: ${e instanceof Error ? e.message : 'unbekannter Fehler'}` });
    } finally {
      setPrintMode(false);
    }
  };
  const shareImages = async () => {
    try {
      const items = s.labels.filter((l) => l.title || l.size || l.detail);
      const files = await Promise.all(items.map(async (l, i) => new File([await canvasBlob(labelCanvas(l, w, h))], fileName(l, i), { type: 'image/png' })));
      if (!files.length) return;
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.share && nav.canShare?.({ files })) {
        await nav.share({ files, title: 'Etiketten' });
        setMsg({ kind: 'ok', text: `${files.length} Etikettenbild(er) geteilt.` });
      } else {
        for (const f of files) {
          const url = URL.createObjectURL(f);
          const a = document.createElement('a');
          a.href = url;
          a.download = f.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        }
        setMsg({ kind: 'ok', text: `${files.length} Etikettenbild(er) gespeichert (${Math.round((w / 25.4) * 300)} × ${Math.round((h / 25.4) * 300)} Pixel, 300 dpi).` });
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // Teilen abgebrochen
      setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Bilder konnten nicht erzeugt werden.' });
    }
  };
  const generate = () => {
    const lengths = gen.lengths.split(/[;,\s]+/).map((x) => x.trim().replace(',', '.')).filter(Boolean).map(Number).filter((n) => Number.isFinite(n) && n > 0);
    if (!lengths.length) { setMsg({ kind: 'error', text: 'Bitte mindestens eine Länge angeben, z. B. „30, 40, 50“.' }); return; }
    const d = String(gen.d).replace('.', ',');
    setState((st) => ({ ...st, labels: [...st.labels, ...lengths.map((l) => ({ id: uid('lb'), title: gen.type, size: `${d} × ${String(l).replace('.', ',')}`, detail: gen.detail, copies: 1 }))] }));
    setMsg({ kind: 'ok', text: `${lengths.length} Etikett(en) hinzugefügt.` });
  };

  const sheet = valid && (
    <div className="label-sheet" aria-hidden>
      {s.labels.flatMap((l) => Array.from({ length: Number.isInteger(l.copies) && l.copies > 0 ? Math.min(l.copies, 200) : 0 }, (_, i) => <LabelView key={`${l.id}-${i}`} item={l} w={w} h={h} />))}
    </div>
  );

  return (
    <>
      <Card title="Etikettenformat und Drucker">
        <div className="form-grid">
          <SelectField label="Etikett" value={s.format} onChange={(v) => patch({ format: v })} options={LABEL_FORMATS.map((f) => ({ value: f.id, label: f.label }))} />
          {s.format === 'frei' && <NumField label="Breite" unit="mm" value={s.customW} onChange={(v) => patch({ customW: v })} />}
          {s.format === 'frei' && <NumField label="Höhe" unit="mm" value={s.customH} onChange={(v) => patch({ customH: v })} />}
          {api && (
            <Field label="Drucker (Direktdruck)">
              <select value={s.printer} onChange={(e) => patch({ printer: e.target.value })}>
                <option value="">Standarddrucker</option>
                {printers.map((p) => <option key={p.name} value={p.name}>{p.displayName || p.name}{p.isDefault ? ' (Standard)' : ''}</option>)}
              </select>
            </Field>
          )}
        </div>
        {!valid && <Notice kind="error">Etikettenmaße müssen zwischen 10 × 8 mm und 300 × 300 mm liegen.</Notice>}
        <div className="row-actions">
          <button className="btn primary" disabled={!valid || total === 0} onClick={printDialog}><Printer size={16} /> {total} Etikett(en) drucken</button>
          {api && <button className="btn" disabled={!valid || total === 0} onClick={printDirect}><Zap size={16} /> Direkt drucken</button>}
          <button className="btn" disabled={!valid || s.labels.length === 0} onClick={shareImages}><Share2 size={16} /> Als Bilder teilen / speichern</button>
        </div>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <p className="muted small">
          Gedruckt wird ein Etikett je Seite im gewählten Format – der Etikettendrucker muss im Betriebssystem installiert sein (Treiber des Herstellers). Im Druckdialog den Etikettendrucker wählen, Ränder „Keine“ und Skalierung 100 %.
          {api ? ' „Direkt drucken“ sendet ohne Dialog an den oben gewählten Drucker.' : ' Im Windows-Programm gibt es zusätzlich „Direkt drucken“ ohne Dialog.'} Vom Handy oder iPad: direkt drucken nur mit AirPrint- (Apple) bzw. Mopria-fähigem Drucker (Android) im selben WLAN.
        </p>
        <p className="muted small">Für Bluetooth-Etikettendrucker, die nur über die Hersteller-App drucken: „Als Bilder teilen / speichern“ erzeugt je Etikett ein PNG in Originalgröße (300 dpi), das sich in der Drucker-App öffnen lässt. Stückzahlen stellst du dann dort ein.</p>
      </Card>

      <Card title="Schrauben-Etiketten erzeugen">
        <div className="form-grid">
          <Field label="Schraubenart"><input type="text" list="screw-types" value={gen.type} onChange={(e) => setGen({ ...gen, type: e.target.value })} /><datalist id="screw-types">{SCREW_TYPES.map((t) => <option key={t.id} value={t.name} />)}</datalist></Field>
          <Field label="Durchmesser"><select value={gen.d} onChange={(e) => setGen({ ...gen, d: Number(e.target.value) })}>{[...COMMON_WOOD_SCREW_D, 10, 12].map((d) => <option key={d} value={d}>{String(d).replace('.', ',')} mm</option>)}</select></Field>
          <Field label="Längen (durch Komma getrennt)" help={`gängig: ${COMMON_WOOD_SCREW_L.slice(0, 9).join(', ')} …`}><input type="text" value={gen.lengths} onChange={(e) => setGen({ ...gen, lengths: e.target.value })} /></Field>
          <Field label="Zusatzzeile"><input type="text" value={gen.detail} onChange={(e) => setGen({ ...gen, detail: e.target.value })} /></Field>
        </div>
        <button className="btn" onClick={generate}><Plus size={16} /> Etiketten für diese Längen anlegen</button>
      </Card>

      <Card title={`Etiketten (${s.labels.length})`} actions={<button className="btn" onClick={() => setState((st) => ({ ...st, labels: [...st.labels, { id: uid('lb'), title: '', size: '', detail: '', copies: 1 }] }))}><Plus size={16} /> Leeres Etikett</button>}>
        {s.labels.length === 0 && <p className="muted">Noch keine Etiketten. Oben erzeugen oder ein leeres anlegen.</p>}
        <ul className="label-list">
          {s.labels.map((l) => (
            <li key={l.id}>
              <div className="label-fields">
                <input type="text" value={l.title} placeholder="Zeile 1, z. B. Schraubenart" aria-label="Etikett Zeile 1" onChange={(e) => setLabel(l.id, { title: e.target.value })} />
                <input type="text" value={l.size} placeholder="Hauptzeile, z. B. 4,5 × 40" aria-label="Etikett Hauptzeile" onChange={(e) => setLabel(l.id, { size: e.target.value })} />
                <input type="text" value={l.detail} placeholder="Zeile 3, z. B. TX20 · verzinkt" aria-label="Etikett Zeile 3" onChange={(e) => setLabel(l.id, { detail: e.target.value })} />
                <span className="row-actions">
                  <label className="check small">Anzahl <input className="copies" type="number" min={0} max={200} value={l.copies} aria-label="Anzahl Exemplare" onChange={(e) => setLabel(l.id, { copies: Math.max(0, Math.min(200, Math.floor(Number(e.target.value) || 0))) })} /></label>
                  <button className="btn icon ghost" aria-label="Etikett duplizieren" onClick={() => setState((st) => ({ ...st, labels: st.labels.flatMap((x) => (x.id === l.id ? [x, { ...x, id: uid('lb') }] : [x])) }))}><Copy size={16} /></button>
                  <button className="btn icon ghost" aria-label="Etikett löschen" onClick={() => setState((st) => ({ ...st, labels: st.labels.filter((x) => x.id !== l.id) }))}><Trash2 size={16} /></button>
                </span>
              </div>
              {valid && <div className="label-preview"><LabelView item={l} w={w} h={h} /></div>}
            </li>
          ))}
        </ul>
      </Card>
      {sheet && createPortal(sheet, document.body)}
    </>
  );
}
