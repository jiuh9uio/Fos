import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { termFor } from '../data/glossary';

/**
 * Kleines „?“ hinter einer Beschriftung, wenn darin ein Fachbegriff steckt. Antippen zeigt die Erklärung in
 * Alltagssprache; erneut antippen, daneben tippen oder Esc schließt sie. Ohne Fachbegriff: nichts.
 * Die Erklärung hängt am Seitenende (Portal) und wird an den Bildschirmrand angepasst, damit sie nie
 * abgeschnitten wird oder seitlich herausragt.
 */
export function TermHelp({ label }: { label: string }) {
  const t = termFor(label);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const q = useRef<HTMLSpanElement>(null), pop = useRef<HTMLSpanElement>(null), id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { const n = e.target as Node; if (!q.current?.contains(n) && !pop.current?.contains(n)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const a = q.current?.getBoundingClientRect(), p = pop.current;
      if (!a || !p) return;
      const vw = document.documentElement.clientWidth, vh = window.innerHeight, w = p.offsetWidth, h = p.offsetHeight;
      const left = Math.max(8, Math.min(a.left - 10, vw - w - 8));
      const below = a.bottom + 6, above = a.top - 6 - h;
      setPos({ left, top: below + h > vh - 8 && above > 8 ? above : below });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  if (!t) return null;
  const toggle = (e: { preventDefault(): void; stopPropagation(): void }) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o); };
  return (
    <span className="term no-print">
      {/* Kein <button>: ein Button im <label> würde dem Eingabefeld die Beschriftung wegnehmen. Das „?“ kommt per CSS,
          damit es nicht im Beschriftungstext landet. */}
      <span ref={q} role="button" tabIndex={0} className="term-q" aria-label={`Was bedeutet „${t.term}“?`} aria-expanded={open} aria-controls={open ? id : undefined} data-term={t.term}
        onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggle(e); }} />
      {open && createPortal(
        <span ref={pop} className="term-pop no-print" id={id} role="note" data-term-pop style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden', left: 0, top: 0 }}
          onClick={(e) => e.stopPropagation()}>
          <strong>{t.term}</strong>
          <span>{t.text}</span>
          {t.example && <span className="term-ex">Beispiel: {t.example}</span>}
        </span>, document.body)}
    </span>
  );
}
