import { Link } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { DESIGNS, SUBCATS, type Category } from '../../print/library';
import { usePrinters } from '../../print/printers';
import { designTemplate } from '../../print/quickLabel';
import { Card } from '../../ui/components';

/**
 * „Etiketten dazu“: Sprung aus einem Arbeitsbereich (z. B. Elektro › Leitung) direkt zu den passenden Etiketten –
 * gleich im Format des eingerichteten Druckers (beim P-touch: das eingelegte Band).
 */
export function LabelShortcuts({ cat, sub, title, only }: { cat: Category; sub: string; title?: string; /** nur diese Etiketten der Unterkategorie zeigen */ only?: string[] }) {
  const db = usePrinters();
  const s = SUBCATS[cat]?.find((x) => x.id === sub);
  if (!s) return null;
  const items = s.designs.filter((id) => !only || only.includes(id)).map((id) => ({ d: DESIGNS.find((x) => x.id === id), t: designTemplate(id, db) })).filter((x): x is { d: NonNullable<typeof x.d>; t: string } => !!x.d && !!x.t);
  return (
    <Card title={title ?? `Etiketten dazu: ${s.name}`} className="no-print">
      <div className="variants" data-label-shortcuts={s.id}>
        {items.map(({ d, t }) => <Link key={d.id} className="btn" to={`/drucken?vorlage=${t}`} data-label-shortcut={d.id}><Tag size={16} /> {d.name}</Link>)}
        <Link className="btn ghost" to={`/drucken?reiter=bibliothek&kat=${encodeURIComponent(cat)}&unter=${s.id}`} data-label-shortcut-all>Alle anzeigen</Link>
      </div>
    </Card>
  );
}
