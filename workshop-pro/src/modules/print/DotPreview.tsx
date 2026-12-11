import { useEffect, useRef, useState } from 'react';
import type { LabelDoc } from '../../print/model';
import type { PrinterProfile } from '../../print/printers';
import { printBits } from '../../print/queue';

/** Zeigt das Schwarz-Weiß-Bild in Druckpunkten, das an den Drucker geht – auf Knopfdruck, weil das Zeichnen etwas dauert. */
export function DotPreview({ doc, printer }: { doc: LabelDoc; printer: PrinterProfile }) {
  const [open, setOpen] = useState(false), [msg, setMsg] = useState(''), [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(doc) + printer.id + printer.dpi + printer.media.w + (printer.ptTape ?? '') + (printer.qlLabel ?? '');
  useEffect(() => {
    if (!open) return;
    let live = true;
    setMsg('Wird gezeichnet …'); setSize(null);
    printBits(doc, printer).then((r) => {
      if (!live) return;
      if (!r) { setMsg('Bei diesem Drucker rechnet der Drucker bzw. Windows das Bild selbst – eine Punktvorschau gibt es dafür nicht.'); return; }
      if ('error' in r) { setMsg(r.error); return; }
      setSize({ w: r.w, h: r.h }); setMsg('');
      const c = ref.current, g = c?.getContext('2d');
      if (!c || !g) return;
      c.width = r.w; c.height = r.h;
      const img = g.createImageData(r.w, r.h);
      for (let i = 0; i < r.px.length; i++) { const v = r.px[i] ? 0 : 255; img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
      g.putImageData(img, 0, 0);
    }).catch((e) => { if (live) setMsg(`Vorschau ging nicht: ${e instanceof Error ? e.message : String(e)}`); });
    return () => { live = false; };
  }, [open, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="dot-preview" data-dot-preview>
      <button type="button" className="btn small" aria-expanded={open} data-dot-toggle onClick={() => setOpen(!open)}>{open ? 'Druckpunkte ausblenden' : 'So kommt es aus dem Drucker (Druckpunkte)'}</button>
      {open && <>
        {msg && <p className="small muted" data-dot-msg>{msg}</p>}
        <canvas ref={ref} data-dot-canvas style={{ display: size ? 'block' : 'none', width: `${doc.w}mm`, maxWidth: '100%', imageRendering: 'pixelated', border: '1px solid var(--line, #ccc)', background: '#fff' }} />
        {size && <p className="small muted" data-dot-size>{size.w} × {size.h} Druckpunkte, nur Schwarz und Weiß – genau dieses Bild schickt das Programm an den Drucker. Dünne Linien oder kleine Schrift, die hier ausfransen, kommen auch so aufs Etikett.</p>}
      </>}
    </div>
  );
}
