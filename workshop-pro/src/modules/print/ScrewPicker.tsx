import { useRef, useState } from 'react';
import { designOf } from '../../print/library';
import type { Data } from '../../print/model';
import { SCREW_DESIGNS, SCREW_GROUPS, SCREW_PRESETS, TABLE_ROWS, de, screwFields, sizeText, sizesOf, toggleSize, type Size } from '../../print/screwPresets';

/** Für Schrauben-Etiketten: Art antippen, dann Kopf und Norm, dann übliche Größen aus der Tabelle – füllt die Felder darunter. */
/** `inStep`: steht schon unter einer Überschrift „Welche Schraube?“ – dann ohne eigene Nummern */
export function ScrewPicker({ templateId, values, onFill, inStep = false }: { templateId: string; values: Data; onFill: (d: Data) => void; inStep?: boolean }) {
  /** zuletzt von hier eingesetzte Werte – was jemand selbst eingetippt hat, wird nie überschrieben */
  const last = useRef<Data>({});
  const design = designOf(templateId)?.design.id ?? '';
  const mode = SCREW_DESIGNS[design];
  const [gid, setGid] = useState(''), [pid, setPid] = useState(''), [sel, setSel] = useState<Size[]>([]), [head, setHead] = useState('');
  if (!mode) return null;
  const fill = (d: Data) => {
    const out: Data = {};
    for (const [k, v] of Object.entries(d)) { const cur = values[k] ?? ''; if (!cur.trim() || cur === last.current[k]) out[k] = v; }
    last.current = { ...last.current, ...out };
    onFill(out);
  };
  const g = SCREW_GROUPS.find((x) => x.id === gid);
  const p = SCREW_PRESETS.find((x) => x.id === pid);
  const pick = (id: string) => { const np = SCREW_PRESETS.find((x) => x.id === id)!; setPid(id); setSel([]); setHead(''); fill(screwFields(design, np, [])); };
  const pickGroup = (ng: (typeof SCREW_GROUPS)[number]) => { setGid(ng.id); if (ng.presets.length === 1) pick(ng.presets[0]); else { setPid(''); setSel([]); setHead(''); } };
  const tap = (s: Size) => { const n = toggleSize(mode, sel, s); setSel(n); fill(screwFields(design, p!, n, head)); };
  const on = (s: Size) => sel.some((x) => x.d === s.d && x.l === s.l);
  const sizes = p ? sizesOf(p) : undefined;
  const ask = mode === 'eine' ? 'Welche Größe?' : mode === 'laengen' ? 'Welcher Durchmesser, welche Längen? (alle antippen, die im Fach liegen)' : `Welche Größen? (bis zu ${TABLE_ROWS}, jede wird eine Tabellenzeile)`;
  const multi = !!g && g.presets.length > 1;
  let n = 1;
  const h = (t: string) => <h3 className="sub-h">{inStep ? t : `${n++}. ${t}`}</h3>;
  return (
    <div className="screw-pick" data-screw-picker>
      {!inStep && h('Was für eine Schraube?')}
      <div className="choice-row compact">{SCREW_GROUPS.map((x) => <button key={x.id} type="button" className={`choice-btn${x.id === gid ? ' on' : ''}`} aria-pressed={x.id === gid} data-screw-group={x.id} onClick={() => pickGroup(x)}><strong>{x.name}</strong><span className="small muted">{x.sub}</span></button>)}</div>
      {multi && <>
        {h('Welcher Kopf, welche Norm?')}
        <div className="choice-row compact">{g!.presets.map((id) => { const x = SCREW_PRESETS.find((y) => y.id === id)!; return <button key={id} type="button" className={`choice-btn${id === pid ? ' on' : ''}`} aria-pressed={id === pid} data-screw-type={id} onClick={() => pick(id)}><strong>{x.head}</strong><span className="small muted">{x.norm}</span></button>; })}</div>
      </>}
      {p?.heads && <>
        {h('Welcher Kopf?')}
        <div className="choice-row compact">{p.heads.map((h) => <button key={h} type="button" className={`choice-btn${h === head ? ' on' : ''}`} aria-pressed={h === head} data-screw-head={h} onClick={() => { const nh = h === head ? '' : h; setHead(nh); fill(screwFields(design, p, sel, nh)); }}>{h}</button>)}</div>
      </>}
      {p && sizes && <>
        {h(ask)}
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
