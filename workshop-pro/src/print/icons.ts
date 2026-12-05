/**
 * Gezeichnete Schaltzeichen für Etiketten (links neben dem Text). Eigene, vereinfachte Zeichnungen nach Art der üblichen
 * Installationsplan-Zeichen – keine Bilder von Brother und nicht gegen eine Norm geprüft.
 */
import type { LabelDoc, LabelEl } from './model';
import { PT_TAPES, safeMm } from './ptouch';

export interface Icon { id: string; name: string; /** Inhalt eines SVG mit viewBox 0 0 24 24 */ body: string }
const S = 'fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS: Icon[] = [
  { id: 'steckdose', name: 'Steckdose', body: `<g ${S}><path d="M4 19 A8 8 0 0 1 20 19"/><path d="M12 11 V4"/><path d="M6.5 11 H17.5"/></g>` },
  { id: 'schalter', name: 'Schalter', body: `<g ${S}><circle cx="7" cy="18" r="2.6"/><path d="M8.7 16 L18 5 L21.4 7.9"/></g>` },
  { id: 'leuchte', name: 'Leuchte', body: `<g ${S}><circle cx="12" cy="12" r="9"/><path d="M5.64 5.64 L18.36 18.36 M18.36 5.64 L5.64 18.36"/></g>` },
];
export const iconOf = (id: string | undefined) => ICONS.find((i) => i.id === id);
export const iconSvg = (i: Icon) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${i.body}</svg>`;
export const iconSrc = (i: Icon) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg(i))}`;

const r2 = (n: number) => Math.round(n * 100) / 100;
const GAP = 1.5;
/**
 * Schaltzeichen links aufs Etikett setzen. Band: Das Etikett wird um das Zeichen länger, der Inhalt rückt nach rechts.
 * Festes Etikett: Der Inhalt wird in der Breite zusammengeschoben (Rahmen bleibt).
 */
export function withIcon(doc: LabelDoc, id: string | undefined): LabelDoc {
  const icon = iconOf(id);
  if (!icon) return doc;
  const els = doc.elements.filter((e) => e.id !== 'schaltzeichen');
  if (doc.continuous) {
    const tape = PT_TAPES.find((t) => Math.abs(t.mm - doc.h) < 0.01 && (t.kind === 'hse') === !!doc.tube);
    const s = r2(Math.min(tape ? safeMm(tape) - 0.3 : doc.h - 2, 20)), add = s + GAP;
    const img: LabelEl = { id: 'schaltzeichen', type: 'image', x: GAP, y: r2((doc.h - s) / 2), w: s, h: s, src: iconSrc(icon) };
    return { ...doc, w: r2(Math.min(doc.w + add, tape?.maxLen ?? 1000)), elements: [img, ...els.map((e) => ({ ...e, x: r2(e.x + add) }))] };
  }
  const pad = doc.w <= 50 ? 1.5 : 2.5, inner = doc.w - 2 * pad;
  const s = r2(Math.min(doc.h - 2 * pad, inner * 0.28)), k = (inner - s - GAP) / inner;
  const img: LabelEl = { id: 'schaltzeichen', type: 'image', x: pad, y: r2((doc.h - s) / 2), w: s, h: s, src: iconSrc(icon) };
  const moved = els.map((e): LabelEl => {
    if (e.type === 'rect' && e.w >= doc.w - 3) return e; // Rahmen ums ganze Etikett bleibt
    const x = r2(pad + s + GAP + (e.x - pad) * k);
    if (e.type === 'qr' || e.type === 'datamatrix') return { ...e, x, y: r2(e.y + (e.size * (1 - k)) / 2), size: r2(e.size * k) };
    if (e.type === 'line' && e.rot) return { ...e, x };
    return 'w' in e && typeof e.w === 'number' ? { ...e, x, w: r2(e.w * k) } : { ...e, x };
  });
  return { ...doc, elements: [img, ...moved] };
}
