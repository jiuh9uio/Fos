import { useId } from 'react';
import { loadedCassette } from '../../print/cassette';
import type { LabelDoc } from '../../print/model';
import { usePrinters } from '../../print/printers';
import { labelSvg } from '../../print/renderSvg';
import { inkRgb, type TapeInk } from '../../print/signs';

/**
 * Etikett in echter Größe (CSS-Millimeter) oder vergrößert; der Inhalt ist exakt das, was gedruckt wird.
 * Schriftband (Endlos bis 24 mm, kein Schlauch) wird in den Farben der eingelegten P-touch-Kassette gezeigt, sobald dort eine Farbe
 * gewählt ist: Was gedruckt wird (dunkler als die Druckschwelle 150 von 255), bekommt die Schriftfarbe, der Rest die Bandfarbe.
 * `tint`: Farben vorgeben oder mit `false` abschalten (Seiten mit eigener Farbwahl).
 */
export function LabelPreview({ doc, zoom = 1, frame = true, tint }: { doc: LabelDoc; zoom?: number; frame?: boolean; tint?: { tape: TapeInk; ink: TapeInk } | false }) {
  const id = `wp-tint-${useId().replace(/[^a-zA-Z0-9]/g, '')}`, db = usePrinters();
  const loaded = tint === undefined && doc.continuous && !doc.tube && doc.h <= 24 ? loadedCassette(db) : undefined;
  const col = tint || (loaded?.known ? loaded : undefined);
  const plain = !col || (col.tape === 'weiss' && col.ink === 'schwarz');
  const a = col ? inkRgb(col.ink) : [0, 0, 0], b = col ? inkRgb(col.tape) : [255, 255, 255];
  const table = (i: number) => Array.from({ length: 17 }, (_, k) => ((k < 10 ? a[i] : b[i]) / 255).toFixed(3)).join(' ');
  const html = labelSvg(doc, { frame }).replace(/width="[^"]+mm" height="[^"]+mm"/, 'width="100%" height="100%"');
  return (
    <div className="label-preview" data-label-preview {...(plain ? {} : { 'data-label-tint': `${col!.ink}-auf-${col!.tape}` })} style={{ width: `${doc.w * zoom}mm`, height: `${doc.h * zoom}mm`, aspectRatio: `${doc.w} / ${doc.h}` }}>
      {!plain && <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><filter id={id} colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" />
        <feComponentTransfer><feFuncR type="discrete" tableValues={table(0)} /><feFuncG type="discrete" tableValues={table(1)} /><feFuncB type="discrete" tableValues={table(2)} /></feComponentTransfer>
      </filter></svg>}
      <div style={plain ? { width: '100%', height: '100%' } : { width: '100%', height: '100%', filter: `url(#${id})` }} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
