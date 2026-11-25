import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import { MAX_SIGNATURE } from '../store/loans';

/** Ausgabegröße der gespeicherten Unterschrift (klein, weil alles in localStorage liegt). Seitenverhältnis wie das Feld (8 : 3). */
const OUT_W = 320, OUT_H = 120;
type Pt = [number, number];

function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Pt[][], w: number, h: number, width: number, ink: string) {
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (s.length === 1) { ctx.beginPath(); ctx.arc(s[0][0] * w, s[0][1] * h, width / 2, 0, Math.PI * 2); ctx.fill(); continue; }
    ctx.beginPath();
    s.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
    ctx.stroke();
  }
}

/** Unterschrift verkleinert als Daten-URL: PNG mit durchsichtigem Grund, ersatzweise JPEG, wenn das kleiner ist. */
function exportSignature(strokes: Pt[][]): string | undefined {
  if (!strokes.length) return undefined;
  const c = document.createElement('canvas');
  c.width = OUT_W; c.height = OUT_H;
  const ctx = c.getContext('2d');
  if (!ctx) return undefined;
  drawStrokes(ctx, strokes, OUT_W, OUT_H, 2.4, '#1b1d21');
  let url = c.toDataURL('image/png');
  if (url.length > 16000) {
    ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, OUT_W, OUT_H);
    const jpg = c.toDataURL('image/jpeg', 0.6);
    if (jpg.length < url.length) url = jpg;
  }
  return url.length <= MAX_SIGNATURE ? url : undefined;
}

/**
 * Unterschriftenfeld für Finger, Stift und Maus (Pointer Events).
 * Nur eine Quittung für den Hausgebrauch – keine rechtsverbindliche elektronische Signatur.
 */
export function SignaturePad({ onChange }: { onChange: (dataUrl: string | undefined) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Pt[][]>([]);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  const redraw = () => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const ink = getComputedStyle(c).getPropertyValue('--loan-ink').trim() || '#1b1d21';
    drawStrokes(ctx, strokes.current, w, h, 2.6 * dpr, ink);
  };
  useEffect(() => {
    const onResize = () => { if (strokes.current.length) redraw(); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const point = (e: PointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    return [clamp((e.clientX - r.left) / (r.width || 1)), clamp((e.clientY - r.top) / (r.height || 1))];
  };
  const finish = () => {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(exportSignature(strokes.current));
  };
  const clear = () => { strokes.current = []; setEmpty(true); redraw(); onChange(undefined); };

  return (
    <div className="loan-sig">
      <canvas
        ref={canvas}
        className="loan-sig-pad"
        aria-label="Unterschriftenfeld: mit dem Finger oder Stift unterschreiben"
        onPointerDown={(e) => {
          e.preventDefault();
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* nicht unterstützt */ }
          drawing.current = true;
          strokes.current.push([point(e)]);
          setEmpty(false);
          redraw();
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const s = strokes.current[strokes.current.length - 1];
          const p = point(e), q = s[s.length - 1];
          if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 0.004) return; // Punkte ausdünnen
          s.push(p);
          redraw();
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onPointerLeave={finish}
      />
      <div className="loan-sig-foot">
        <span className="muted small">{empty ? 'Hier mit dem Finger unterschreiben.' : 'Unterschrieben.'} Quittung für den Hausgebrauch – keine rechtsverbindliche elektronische Signatur.</span>
        <button type="button" className="btn small" onClick={clear} disabled={empty}><Eraser size={14} /> Löschen</button>
      </div>
    </div>
  );
}
