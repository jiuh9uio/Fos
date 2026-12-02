import { labelSvg } from '../../print/renderSvg';
import type { LabelDoc } from '../../print/model';

/** Etikett in echter Größe (CSS-Millimeter) oder vergrößert; der Inhalt ist exakt das, was gedruckt wird. */
export function LabelPreview({ doc, zoom = 1, frame = true }: { doc: LabelDoc; zoom?: number; frame?: boolean }) {
  return <div className="label-preview" data-label-preview style={{ width: `${doc.w * zoom}mm`, height: `${doc.h * zoom}mm`, aspectRatio: `${doc.w} / ${doc.h}` }} dangerouslySetInnerHTML={{ __html: labelSvg(doc, { frame }).replace(/width="[^"]+mm" height="[^"]+mm"/, 'width="100%" height="100%"') }} />;
}
