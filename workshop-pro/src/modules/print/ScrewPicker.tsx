import { useRef, useState } from 'react';
import { designOf } from '../../print/library';
import type { Data } from '../../print/model';
import { SCREW_DESIGNS, SCREW_PRESETS, TABLE_ROWS, de, screwFields, sizeText, sizesOf, toggleSize, type Size } from '../../print/screwPresets';

/** Für Schrauben-Etiketten: Art antippen, dann übliche Größen aus der Tabelle – füllt die Felder darunter. */
export function ScrewPicker({ templateId, values, onFill }: { templateId: string; values: Data; onFill: (d: Data) => void }) {
  /** zuletzt von hier eingesetzte Werte – was jemand selbst eingetippt hat, wird nie überschrieben */
  const last = useRef<Data>({});
  const design = designOf(templateId)?.design.id ?? '';
  const mode = SCREW_DESIGNS[design];
  const [pid, setPid] = useState(''), [sel, setSel] = useState<Size[]>([]), [head, setHead] = useState('');
  if (!mode) return null;
  const fill = (d: Data) => {
    const out: Data = {};
    for (const [k, v] of Object.entries(d)) { const cur = values[k] ?? ''; if (!cur.trim() || cur === last.current[k]) out[k] = v; }
    last.current = { ...last.current, ...out };
    onFill(out);
  };
  const p = SCREW_PRESETS.find((x) => x.id === pid);
  const pick = (id: string) => { const np = SCREW_PRESETS.find((x) => x.id === id)!; setPid(id); setSel([]); setHead(''); fill(screwFields(design, np, [])); };
  const tap = (s: Size) => { const n = toggleSize(mode, sel, s); setSel(n); fill(screwFields(design, p!, n, head)); };
  const on = (s: Size) => sel.some((x) => x.d === s.d && x.l === s.l);
  const sizes = p ? sizesOf(p) : undefined;
  const ask = mode === 'eine' ? 'Größe antippen' : mode === 'laengen' ? 'Durchmesser-Zeile wählen und alle Längen antippen, die im Fach liegen' : `Bis zu ${TABLE_ROWS} Größen antippen – jede wird eine Tabellenzeile`;
  return (
    <div className="screw-pick" data-screw-picker>
      <h3 className="sub-h">1. Welche Schraube?</h3>
      <div className="choice-row compact">{SCREW_PRESETS.map((x) => <button key={x.id} type="button" className={`choice-btn${x.id === pid ? ' on' : ''}`} aria-pressed={x.id === pid} data-screw-type={x.id} onClick={() => pick(x.id)}>{x.name}</button>)}</div>
      {p?.heads && <>
        <h3 className="sub-h">Welcher Kopf?</h3>
        <div className="choice-row compact">{p.heads.map((h) => <button key={h} type="button" className={`choice-btn${h === head ? ' on' : ''}`} aria-pressed={h === head} data-screw-head={h} onClick={() => { const nh = h === head ? '' : h; setHead(nh); fill(screwFields(design, p, sel, nh)); }}>{h}</button>)}</div>
      </>}
      {p && sizes && <>
        <h3 className="sub-h">2. {ask}</h3>
        <div className="screw-table-wrap">
          <table className="screw-table" data-screw-sizes>
            <tbody>{sizes.d.map((d) => (
              <tr key={d}><th scope="row">{p.kind === 'holz' ? `Ø ${de(d)}` : `M${d}`}</th>
                <td><div className="screw-sizes">{sizes.l.length ? sizes.l.map((l) => <button key={l} type="button" className={`screw-size${on({ d, l }) ? ' sel' : ''}`} aria-pressed={on({ d, l })} data-screw-size={`${d}x${l}`} onClick={() => tap({ d, l })}>{p.kind === 'stange' ? `${l / 1000} m` : l}</button>)
                  : <button type="button" className={`screw-size${on({ d }) ? ' sel' : ''}`} aria-pressed={on({ d })} data-screw-size={`${d}`} onClick={() => tap({ d })}>{sizeText(p, { d })}</button>}</div></td></tr>
            ))}</tbody>
          </table>
        </div>
        {sel.length > 0 && <p className="small" data-screw-chosen>Gewählt: {sel.map((s) => sizeText(p, s)).join(' · ')}</p>}
        <p className="small muted">{p.kind === 'holz' ? 'Übliche Durchmesser und Längen aus dem Schrauben-Nachschlagewerk.' : p.kind === 'stange' ? 'Gewindestangen gibt es meist in 1 m, 2 m oder 3 m.' : p.kind === 'metrisch' ? 'Längen sind übliche Handelslängen (Richtwert) – nicht jede Größe gibt es in jeder Länge.' : 'Durchmesser aus der Maßtabelle.'}
          {p.tool ? ' Schlüssel bzw. Innensechskant: Tabellenwert aus dem Schrauben-Nachschlagewerk, nicht gegen die aktuelle Norm geprüft.' : ''} Alles lässt sich unten noch ändern.</p>
      </>}
    </div>
  );
}
