/** Etikett → SVG in echten Millimetern (Vorschau, Windows-Druck, PDF). Codes kommen aus bwip-js (geprüfte Encoder). */
import bwipjs from 'bwip-js/browser';
import { boxOf, PT, textWidthMm, type LabelDoc, type LabelEl } from './model';

/** Schriftarten: nur auf jedem Windows vorhandene Familien (Arial, Times New Roman, Courier New) */
export const FONTS = { sans: 'Arial, Helvetica, sans-serif', serif: "'Times New Roman', Times, serif", mono: "'Courier New', Courier, monospace" } as const;
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Strichcode / 2D-Code als eingebettetes SVG in der gewünschten Größe; bei ungültigem Inhalt ein sichtbarer Fehlerkasten. */
export function codeSvg(bcid: 'qrcode' | 'datamatrix' | 'code128', text: string, w: number, h: number, withText = false): string {
  if (!text) return `<rect width="${w}" height="${h}" fill="none" stroke="#999" stroke-width="0.2" stroke-dasharray="1 1"/>`;
  try {
    const svg = bwipjs.toSVG({ bcid, text, scale: 1, ...(bcid === 'code128' ? { height: 10, includetext: withText, textxalign: 'center' as const } : {}) });
    const vb = /viewBox="([^"]+)"/.exec(svg)?.[1] ?? '0 0 1 1';
    const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    return `<svg x="0" y="0" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="${bcid === 'code128' ? 'none' : 'xMidYMid meet'}">${inner}</svg>`;
  } catch {
    return `<rect width="${w}" height="${h}" fill="none" stroke="#c00" stroke-width="0.3"/><text x="0.5" y="${Math.min(h, 3)}" font-size="2" fill="#c00">Code?</text>`;
  }
}
function el(e: LabelEl): string {
  // Gedreht wird so, dass x/y die linke obere Ecke des gedrehten Elements bleibt (wie bei ZPL ^FO und im Editor).
  const b = boxOf({ ...e, rot: 0 } as LabelEl);
  const dx = e.rot === 90 ? b.h : e.rot === 180 ? b.w : 0, dy = e.rot === 180 ? b.h : e.rot === 270 ? b.w : 0;
  const rot = e.rot ? ` rotate(${e.rot})` : '';
  const g = (inner: string) => `<g transform="translate(${e.x + dx} ${e.y + dy})${rot}" data-el="${esc(e.id)}">${inner}</g>`;
  switch (e.type) {
    case 'text': {
      const fs = e.size * PT, anchor = e.align === 'center' ? 'middle' : e.align === 'right' ? 'end' : 'start';
      const x = e.w ? (e.align === 'center' ? e.w / 2 : e.align === 'right' ? e.w : 0) : 0;
      // Breite fest vorgeben (Zeichenbreiten von Arial, höchstens die Feldbreite): so läuft der Text auch dann nicht
      // in den Code oder ins Nachbarfeld, wenn die eingesetzte Schrift etwas breiter ausfällt als berechnet (Serifenschrift ist schmaler: nur bei Überlänge)
      const est = textWidthMm(e.text, e.size, e.bold, e.font), tooWide = !!e.w && est > e.w;
      const len = tooWide ? e.w! : est, xs = tooWide ? 0 : x, as = tooWide ? 'start' : anchor;
      const fit = e.text.trim() && len > 0 && (tooWide || e.font !== 'serif') ? ` textLength="${+len.toFixed(3)}" lengthAdjust="spacingAndGlyphs"` : '';
      return g(`<text x="${xs}" y="${fs * 0.82}" font-family="${FONTS[e.font ?? 'sans']}" font-size="${fs}"${e.bold ? ' font-weight="700"' : ''} text-anchor="${as}"${fit}>${esc(e.text)}</text>`);
    }
    case 'qr': return g(codeSvg('qrcode', e.data, e.size, e.size));
    case 'datamatrix': return g(codeSvg('datamatrix', e.data, e.size, e.size));
    case 'barcode': return g(codeSvg('code128', e.data, e.w, e.h, e.text));
    case 'line': return g(`<rect width="${e.w}" height="${e.thickness}" fill="#000"/>`);
    case 'ellipse': return g(`<ellipse cx="${e.w / 2}" cy="${e.h / 2}" rx="${Math.max(0, (e.w - (e.fill ? 0 : e.thickness)) / 2)}" ry="${Math.max(0, (e.h - (e.fill ? 0 : e.thickness)) / 2)}" fill="${e.fill ? '#000' : 'none'}" stroke="${e.fill ? 'none' : '#000'}" stroke-width="${e.thickness}"/>`);
    case 'rect': return g(`<rect x="${e.thickness / 2}" y="${e.thickness / 2}" width="${Math.max(0, e.w - e.thickness)}" height="${Math.max(0, e.h - e.thickness)}" fill="none" stroke="#000" stroke-width="${e.thickness}"/>`);
    case 'image': return g(e.src ? `<image href="${esc(e.src)}" width="${e.w}" height="${e.h}" preserveAspectRatio="xMidYMid meet"${e.invert ? ' filter="url(#wp-invert)"' : ''}/>` : `<rect width="${e.w}" height="${e.h}" fill="none" stroke="#999" stroke-width="0.2" stroke-dasharray="1 1"/>`);
    case 'table': {
      const cols = Math.max(1, ...e.rows.map((r) => r.length)), cw = e.w / cols, fs = e.size * PT, h = e.rows.length * e.rowH;
      let s = `<rect width="${e.w}" height="${h}" fill="none" stroke="#000" stroke-width="0.2"/>`;
      for (let r = 1; r < e.rows.length; r++) s += `<line x1="0" y1="${r * e.rowH}" x2="${e.w}" y2="${r * e.rowH}" stroke="#000" stroke-width="0.15"/>`;
      for (let c = 1; c < cols; c++) s += `<line x1="${c * cw}" y1="0" x2="${c * cw}" y2="${h}" stroke="#000" stroke-width="0.15"/>`;
      // zu lange Zelleninhalte schmaler setzen, damit sie nie in die Nachbarzelle laufen (gleiche Schätzung wie bei Text)
      e.rows.forEach((row, r) => row.forEach((t, c) => { const room = cw - 1.4, fit = textWidthMm(t, e.size, r === 0 && !!e.head) > room && room > 0 ? ` textLength="${room}" lengthAdjust="spacingAndGlyphs"` : ''; s += `<text x="${c * cw + 0.7}" y="${r * e.rowH + e.rowH / 2 + fs * 0.35}" font-family="Arial, Helvetica, sans-serif" font-size="${fs}"${r === 0 && e.head ? ' font-weight="700"' : ''}${fit}>${esc(t)}</text>`; }));
      return g(s);
    }
  }
}
/** Vollständiges SVG; width/height in mm → druckt in Originalgröße. */
/** Hell und Dunkel tauschen (Deckkraft bleibt): für Bilder mit `invert`. */
const INVERT_FILTER = '<defs><filter id="wp-invert" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="table" tableValues="1 0"/><feFuncG type="table" tableValues="1 0"/><feFuncB type="table" tableValues="1 0"/></feComponentTransfer></filter></defs>';
export function labelSvg(doc: LabelDoc, opts: { frame?: boolean } = {}): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${doc.w}mm" height="${doc.h}mm" viewBox="0 0 ${doc.w} ${doc.h}">${opts.frame ? `<rect width="${doc.w}" height="${doc.h}" fill="#fff" stroke="#bbb" stroke-width="0.2"/>` : `<rect width="${doc.w}" height="${doc.h}" fill="#fff"/>`}${doc.elements.some((e) => e.type === 'image' && e.invert) ? INVERT_FILTER : ''}${doc.elements.map(el).join('')}</svg>`;
}
/** Druckseite(n) als HTML: je Etikett eine Seite in Etikettengröße, ohne Ränder. */
export function labelsHtml(docs: LabelDoc[]): string {
  const d = docs[0];
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:${d.w}mm ${d.h}mm;margin:0}html,body{margin:0;padding:0;background:#fff}svg{display:block;page-break-after:always;break-after:page}svg:last-child{page-break-after:auto;break-after:auto}</style></head><body>${docs.map((x) => labelSvg(x)).join('')}</body></html>`;
}

const modCache = new Map<string, number | null>();
/**
 * Zahl der Module eines Codes quer (QR, DataMatrix: Kantenlänge; Code 128: Gesamtbreite inkl. Start/Stopp, ohne Ruhezone).
 * bwip-js zeichnet bei scale 1 QR/DataMatrix mit 2 Bildpunkten je Modul, Code 128 mit 1. null = ungültiger Inhalt.
 */
export function codeModules(bcid: 'qrcode' | 'datamatrix' | 'code128', text: string): number | null {
  const key = `${bcid}|${text}`;
  if (modCache.has(key)) return modCache.get(key)!;
  let n: number | null = null;
  try {
    const svg = bwipjs.toSVG({ bcid, text, scale: 1, ...(bcid === 'code128' ? { height: 10 } : {}) });
    const vb = /viewBox="0 0 (\d+(?:\.\d+)?) /.exec(svg);
    n = vb ? Number(vb[1]) / (bcid === 'code128' ? 1 : 2) : null;
  } catch { n = null; }
  if (modCache.size > 500) modCache.clear();
  modCache.set(key, n);
  return n;
}
