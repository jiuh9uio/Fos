/**
 * Gezeichnete Schaltzeichen für Etiketten (links neben dem Text). Eigene, vereinfachte Zeichnungen nach Art der üblichen
 * Installationsplan-Zeichen – keine Bilder von Brother und nicht gegen eine Norm geprüft.
 */
import type { LabelDoc, LabelEl } from './model';
import { PT_TAPES, safeMm } from './ptouch';

export type IconGroup = 'elektro' | 'netz';
export interface Icon { id: string; name: string; group: IconGroup; /** Inhalt eines SVG mit viewBox 0 0 24 24 */ body: string }
const S = 'fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS: Icon[] = [
  { id: 'steckdose', name: 'Steckdose', group: 'elektro', body: `<g ${S}><path d="M4 19 A8 8 0 0 1 20 19"/><path d="M12 11 V4"/><path d="M6.5 11 H17.5"/></g>` },
  { id: 'schalter', name: 'Schalter', group: 'elektro', body: `<g ${S}><circle cx="7" cy="18" r="2.6"/><path d="M8.7 16 L18 5 L21.4 7.9"/></g>` },
  { id: 'leuchte', name: 'Leuchte', group: 'elektro', body: `<g ${S}><circle cx="12" cy="12" r="9"/><path d="M5.64 5.64 L18.36 18.36 M18.36 5.64 L5.64 18.36"/></g>` },
  // Netzwerk & IT – eigene, vereinfachte Zeichnungen (keine Hersteller-Symbole)
  { id: 'router', name: 'Router', group: 'netz', body: `<g ${S}><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 16.5 h.01 M10.5 16.5 h.01 M14 16.5 h.01"/><path d="M17 13 V8"/><path d="M13.5 6.5 A5 5 0 0 1 20.5 6.5 M15.3 8.4 A2.4 2.4 0 0 1 18.7 8.4"/></g>` },
  { id: 'switch', name: 'Switch', group: 'netz', body: `<g ${S}><rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6 11 v2 M9 11 v2 M12 11 v2 M15 11 v2 M18 11 v2"/></g>` },
  { id: 'server', name: 'Server', group: 'netz', body: `<g ${S}><rect x="4" y="3" width="16" height="5.5" rx="1"/><rect x="4" y="9.25" width="16" height="5.5" rx="1"/><rect x="4" y="15.5" width="16" height="5.5" rx="1"/><path d="M7 5.75 h.01 M7 12 h.01 M7 18.25 h.01 M11 5.75 h6 M11 12 h6 M11 18.25 h6"/></g>` },
  { id: 'wlan', name: 'WLAN', group: 'netz', body: `<g ${S}><path d="M2.5 9 A14 14 0 0 1 21.5 9"/><path d="M5.8 12.6 A9 9 0 0 1 18.2 12.6"/><path d="M9 16.1 A4.3 4.3 0 0 1 15 16.1"/><path d="M12 19.6 h.01"/></g>` },
  { id: 'patchfeld', name: 'Patchfeld', group: 'netz', body: `<g ${S}><rect x="2" y="7" width="20" height="10" rx="1"/><path d="M5 10 h2.5 v3.5 h-2.5 z M9.2 10 h2.5 v3.5 h-2.5 z M13.4 10 h2.5 v3.5 h-2.5 z M17.5 10 h2 v3.5 h-2 z"/></g>` },
  { id: 'netzdose', name: 'Netzwerkdose', group: 'netz', body: `<g ${S}><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M8 9 h8 v6 h-2 v2 h-4 v-2 h-2 z"/><path d="M10.5 9 v2 M12 9 v2 M13.5 9 v2"/></g>` },
  { id: 'firewall', name: 'Firewall', group: 'netz', body: `<g ${S}><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9.33 h18 M3 14.66 h18 M9 4 v5.33 M15 4 v5.33 M6 9.33 v5.33 M12 9.33 v5.33 M18 9.33 v5.33 M9 14.66 v5.34 M15 14.66 v5.34"/></g>` },
  { id: 'nas', name: 'NAS / Speicher', group: 'netz', body: `<g ${S}><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6 v12 c0 1.7 3.6 3 8 3 s8 -1.3 8 -3 V6"/><path d="M4 12 c0 1.7 3.6 3 8 3 s8 -1.3 8 -3"/></g>` },
  { id: 'pc', name: 'PC / Arbeitsplatz', group: 'netz', body: `<g ${S}><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20 h6 M12 16 v4"/></g>` },
  { id: 'drucker', name: 'Drucker', group: 'netz', body: `<g ${S}><path d="M7 9 V3.5 h10 V9"/><rect x="3" y="9" width="18" height="8" rx="1.5"/><path d="M7 14 h10 v6.5 H7 z"/><path d="M17.5 12 h.01"/></g>` },
  { id: 'kamera', name: 'Kamera', group: 'netz', body: `<g ${S}><path d="M3 7 l13 -3 l1.5 6 l-13 3 z"/><path d="M17.2 8.6 l3.3 -.8 l.7 2.9 l-3.3 .8"/><path d="M8 12 l1.5 4 H5 v5"/></g>` },
  { id: 'telefon', name: 'Telefon', group: 'netz', body: `<g ${S}><path d="M5 4 h4 l1.5 4.5 l-2.5 1.5 a11 11 0 0 0 6 6 l1.5 -2.5 L20 15 v4 a2 2 0 0 1 -2 2 A15 15 0 0 1 3 6 a2 2 0 0 1 2 -2 z"/></g>` },
  { id: 'internet', name: 'Internet', group: 'netz', body: `<g ${S}><circle cx="12" cy="12" r="9"/><path d="M3 12 h18"/><path d="M12 3 c3 3 3 15 0 18 M12 3 c-3 3 -3 15 0 18"/></g>` },
  { id: 'cloud', name: 'Cloud', group: 'netz', body: `<g ${S}><path d="M7 18.5 a4.5 4.5 0 0 1 -.6 -8.96 A6 6 0 0 1 18 8.5 a5 5 0 0 1 .5 10 z"/></g>` },
  { id: 'usv', name: 'USV / Akku', group: 'netz', body: `<g ${S}><rect x="2.5" y="7" width="17" height="10" rx="1.5"/><path d="M21.5 10.5 v3"/><path d="M12 9 l-3 3.5 h4 l-3 3.5"/></g>` },
  { id: 'schrank', name: 'Netzwerkschrank', group: 'netz', body: `<g ${S}><rect x="5" y="2.5" width="14" height="19" rx="1"/><path d="M5 7 h14 M5 11.5 h14 M5 16 h14 M8 4.75 h.01 M8 9.25 h.01 M8 13.75 h.01 M8 18.75 h.01"/></g>` },
  { id: 'glasfaser', name: 'Glasfaser', group: 'netz', body: `<g ${S}><path d="M3 12 h6"/><circle cx="11" cy="12" r="2"/><path d="M13.5 9.5 l5 -4 M14 12 h7 M13.5 14.5 l5 4 M12.5 8.5 l2 -5 M12.5 15.5 l2 5"/></g>` },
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
