import { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AREAS, DRIVES, FAMILIES, searchCatalog, type DriveId } from '../../data/screwCatalog';
import { designOf } from '../../print/library';
import type { Data } from '../../print/model';
import { SCREW_DESIGNS, SCREW_PRESETS, TABLE_ROWS, de, needsDriveSize, rowsOf, screwFields, sizeText, toggleSize, type DrivePick, type Size } from '../../print/screwPresets';

/** Für Schrauben-Etiketten: Schraube suchen oder Art antippen, dann Unterart, Kopf, Antrieb und übliche Größen – füllt die Felder darunter. */
/** `inStep`: steht schon unter einer Überschrift „Welche Schraube?“ – dann ohne eigene Nummern */
export function ScrewPicker({ templateId, values, onFill, inStep = false }: { templateId: string; values: Data; onFill: (d: Data) => void; inStep?: boolean }) {
  /** zuletzt von hier eingesetzte Werte – was jemand selbst eingetippt hat, wird nie überschrieben */
  const last = useRef<Data>({});
  const design = designOf(templateId)?.design.id ?? '';
  const mode = SCREW_DESIGNS[design];
  const [q, setQ] = useState(''), [gid, setGid] = useState(''), [pid, setPid] = useState(''), [sel, setSel] = useState<Size[]>([]), [head, setHead] = useState(''), [drive, setDrive] = useState<DrivePick | undefined>();
  if (!mode) return null;
  const fill = (d: Data) => {
    const out: Data = {};
    for (const [k, v] of Object.entries(d)) { const cur = values[k] ?? ''; if (!cur.trim() || cur === last.current[k]) out[k] = v; }
    last.current = { ...last.current, ...out };
    onFill(out);
  };
  const g = FAMILIES.find((x) => x.id === gid);
  const p = SCREW_PRESETS.find((x) => x.id === pid);
  const refill = (o: { sel?: Size[]; head?: string; drive?: DrivePick | undefined } = {}) => { if (p) fill(screwFields(design, p, o.sel ?? sel, 'head' in o ? o.head ?? '' : head, 'drive' in o ? o.drive : drive)); };
  const pick = (id: string) => {
    const np = SCREW_PRESETS.find((x) => x.id === id)!;
    const nd: DrivePick | undefined = np.drives.length === 1 && !needsDriveSize(np, np.drives[0]) ? { id: np.drives[0] } : undefined;
    setPid(id); setSel([]); setHead(''); setDrive(nd); fill(screwFields(design, np, [], '', nd));
  };
  const pickGroup = (id: string, type?: string) => {
    const ng = FAMILIES.find((x) => x.id === id)!;
    setGid(id); setQ('');
    if (type || ng.types.length === 1) pick(type ?? ng.types[0]); else { setPid(''); setSel([]); setHead(''); setDrive(undefined); }
  };
  const tap = (s: Size) => { const n = toggleSize(mode, sel, s); setSel(n); refill({ sel: n }); };
  const on = (s: Size) => sel.some((x) => x.d === s.d && x.l === s.l && x.t === s.t);
  const ask = mode === 'eine' ? 'Welche Größe?' : mode === 'laengen' ? 'Welcher Durchmesser, welche Längen? (alle antippen, die im Fach liegen)' : `Welche Größen? (bis zu ${TABLE_ROWS}, jede wird eine Tabellenzeile)`;
  const hits = q.trim() ? searchCatalog(q) : [];
  let n = 1;
  const h = (t: string) => <h3 className="sub-h">{inStep ? t : `${n++}. ${t}`}</h3>;
  const driveChoices = p ? p.drives : [];
  const showDrive = !!p && (driveChoices.length > 1 || needsDriveSize(p, driveChoices[0]));
  const rows = p ? rowsOf(p) : [];
  return (
    <div className="screw-pick" data-screw-picker>
      {!inStep && h('Was für eine Schraube?')}
      {g ? (
        <p className="screw-chosen-family" data-screw-family={g.id}><strong>{g.name}</strong><span className="small muted"> · {g.area}</span>
          <button type="button" className="btn small ghost" data-screw-change onClick={() => { setGid(''); setPid(''); setSel([]); }}><X size={14} /> andere Schraube</button></p>
      ) : <>
        <label className="search screw-search"><Search size={18} aria-hidden /><input type="search" aria-label="Schraube suchen" placeholder="Suchen, z. B. Betonschraube, DIN 912, Torx, Mutter …" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {q.trim() ? (
          hits.length ? <div className="screw-hits" data-screw-hits>{hits.slice(0, 30).map(({ family, type }) => (
            <button key={`${family.id}-${type.id}`} type="button" className="choice-btn" data-screw-hit={type.id} onClick={() => pickGroup(family.id, type.id)}><strong>{type.name}</strong><span className="small muted">{[type.norm, type.alt?.split(' · ')[0], family.name].filter(Boolean).join(' · ')}</span></button>))}</div>
            : <p className="small muted">Nichts gefunden. Anders schreiben oder unten selbst eintragen.</p>
        ) : AREAS.map((a) => (
          <div key={a} className="screw-area"><span className="screw-area-name">{a}</span>
            <div className="choice-row compact">{FAMILIES.filter((f) => f.area === a).map((f) => <button key={f.id} type="button" className="choice-btn small" data-screw-group={f.id} onClick={() => pickGroup(f.id)}>{f.name}</button>)}</div>
          </div>))}
      </>}
      {g && g.types.length > 1 && <>
        {h('Welche genau?')}
        <div className="choice-row compact">{g.types.map((id) => { const x = SCREW_PRESETS.find((y) => y.id === id)!; return <button key={id} type="button" className={`choice-btn${id === pid ? ' on' : ''}`} aria-pressed={id === pid} data-screw-type={id} onClick={() => pick(id)}><strong>{x.name}</strong>{(x.norm || x.alt) && <span className="small muted">{[x.norm, x.alt?.split(' · ')[0]].filter(Boolean).join(' · früher ')}</span>}</button>; })}</div>
      </>}
      {p?.heads && <>
        {h('Welcher Kopf?')}
        <div className="choice-row compact">{p.heads.map((x) => <button key={x} type="button" className={`choice-btn${x === head ? ' on' : ''}`} aria-pressed={x === head} data-screw-head={x} onClick={() => { const nh = x === head ? '' : x; setHead(nh); refill({ head: nh }); }}>{x}</button>)}</div>
      </>}
      {p && showDrive && <>
        {h('Welcher Antrieb?')}
        <div className="choice-row compact">{driveChoices.map((d: DriveId) => <button key={d} type="button" className={`choice-btn${drive?.id === d ? ' on' : ''}`} aria-pressed={drive?.id === d} data-screw-drive={d} onClick={() => { const nd = drive?.id === d ? undefined : { id: d }; setDrive(nd); refill({ drive: nd }); }}>{DRIVES[d].name}</button>)}</div>
        {drive && needsDriveSize(p, drive.id) && <div className="screw-sizes screw-bits" data-screw-bits>{DRIVES[drive.id].sizes.map((x) => <button key={x} type="button" className={`screw-size${drive.n === x ? ' sel' : ''}`} aria-pressed={drive.n === x} data-screw-bit={x} onClick={() => { const nd = { id: drive.id, n: drive.n === x ? undefined : x }; setDrive(nd); refill({ drive: nd }); }}>{DRIVES[drive.id].text(x)}</button>)}</div>}
        {drive && needsDriveSize(p, drive.id) && <p className="small muted">Bit bzw. Schlüsselweite selbst wählen – sie hängt vom Hersteller ab.</p>}
      </>}
      {p && rows.length > 0 && <>
        {h(ask)}
        <div className="screw-table-wrap">
          <table className="screw-table" data-screw-sizes>
            <tbody>{rows.map((r) => (
              <tr key={r.label}><th scope="row">{r.label}</th>
                <td><div className="screw-sizes">{r.sizes.map((s) => <button key={`${s.d}-${s.l ?? ''}`} type="button" className={`screw-size${on(s) ? ' sel' : ''}`} aria-pressed={on(s)} data-screw-size={s.t ? `${s.t}${s.l ? `x${s.l}` : ''}` : s.l !== undefined ? `${s.d}x${s.l}` : `${s.d}`} onClick={() => tap(s)}>{s.l !== undefined ? (p.kind === 'stange' ? `${s.l / 1000} m` : de(s.l)) : sizeText(p, s)}</button>)}</div></td></tr>
            ))}</tbody>
          </table>
        </div>
        {sel.length > 0 && <p className="small" data-screw-chosen>Gewählt: {sel.map((s) => sizeText(p, s)).join(' · ')}</p>}
        <p className="small muted" data-screw-note>{p.note ? `${p.note} ` : ''}Größen sind übliche Handelsgrößen (Richtwert) – nicht jede gibt es überall.{p.norm ? ' Normnummer aus Fachwissen, nicht gegen die aktuelle Ausgabe geprüft.' : ''}{p.tool ? ' Schlüsselweite aus der Maßtabelle des Schrauben-Nachschlagewerks.' : ''} Alles lässt sich unten noch ändern.</p>
      </>}
    </div>
  );
}
