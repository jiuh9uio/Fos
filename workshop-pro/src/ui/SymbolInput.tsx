import { useRef, useState } from 'react';
import { insertSymbol, SYMBOL_GROUPS } from '../print/symbols';

/** Textfeld mit Knopf „Symbol“: fügt Sonderzeichen (Elektro, Pfeile, Maße) an der Schreibmarke ein. */
export function SymbolInput({ value, onChange, ariaLabel, placeholder, className, groups = ['elektro', 'kurz', 'pfeile', 'zeichen'] }: {
  value: string; onChange: (v: string) => void; ariaLabel: string; placeholder?: string; className?: string; groups?: string[];
}) {
  const ref = useRef<HTMLInputElement>(null), [open, setOpen] = useState(false);
  const caret = useRef<[number, number] | null>(null);
  const remember = () => { const el = ref.current; if (el) caret.current = [el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length]; };
  const put = (ch: string, word: boolean) => {
    const [s, e] = caret.current ?? [value.length, value.length];
    const r = insertSymbol(value, ch, s, e, word);
    onChange(r.value); caret.current = [r.caret, r.caret];
    requestAnimationFrame(() => { const el = ref.current; if (el) { el.focus(); try { el.setSelectionRange(r.caret, r.caret); } catch { /* egal */ } } });
  };
  return (
    <div className="sym-input">
      <div className="sym-row">
        <input ref={ref} type="text" className={className} aria-label={ariaLabel} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onSelect={remember} onKeyUp={remember} onClick={remember} onBlur={remember} />
        <button type="button" className={`btn small ${open ? 'active' : ''}`} aria-expanded={open} data-sym-toggle title="Symbol einfügen" onClick={() => setOpen((o) => !o)}>Ω Symbol</button>
      </div>
      {open && (
        <div className="sym-palette" data-sym-palette>
          {SYMBOL_GROUPS.filter((g) => groups.includes(g.id)).map((g) => (
            <div key={g.id} className="sym-group"><span className="small muted">{g.title}</span>
              <div className="sym-keys">{g.items.map((s) => <button key={s.ch} type="button" className={`sym-key ${g.text ? 'word' : ''}`} title={s.name} aria-label={`${s.name} einfügen`} data-sym={s.ch} onMouseDown={(e) => e.preventDefault()} onClick={() => put(s.ch, !!g.text)}>{s.ch}</button>)}</div>
            </div>
          ))}
          <p className="small muted">Die Vorschau zeigt, was gedruckt wird. Erscheint dort ein leeres Kästchen, kennt die Schrift dieses Rechners das Zeichen nicht – dann ein anderes nehmen.</p>
        </div>
      )}
    </div>
  );
}
