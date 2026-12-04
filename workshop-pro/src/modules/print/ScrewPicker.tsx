import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, Search, X } from 'lucide-react';
import { AREAS, DRIVES, FAMILIES, searchCatalog, type DriveId } from '../../data/screwCatalog';
import { designOf } from '../../print/library';
import { sketchById } from '../../print/screwSketch';
import { ScrewSketch } from '../../ui/ScrewSketch';
import type { Data } from '../../print/model';
import { ANCHOR_DESIGNS, SCREW_DESIGNS, SCREW_PRESETS, TABLE_ROWS, de, drillText, needsDriveSize, rowsOf, screwFields, sizeText, toggleSize, type DrivePick, type Size } from '../../print/screwPresets';

const ANCHOR_AREA = 'Dübel & Anker';
/** Bild je Oberkategorie: eine typische Unterart */
const AREA_PIC: Record<string, string> = { Holz: 'spanplatte', 'Metall & Maschinenbau': 'zylinder', 'Trockenbau, Blech & Dach': 'schnellbau-fein', 'Beton & Mauerwerk': 'beton', 'Möbel & Innenausbau': 'confirmat', 'Fahrzeug & Motor': 'rad-kegel', 'Elektro, Sanitär & Heizung': 'geraet', 'Sicherheits- & Sonderschrauben': 'sicher-tr', 'Muttern & Scheiben': 'mutter' };
const Pic = ({ id, label, small = true }: { id: string; label: string; small?: boolean }) => { const sk = sketchById(id); return sk ? <ScrewSketch sketch={sk} label={label} small={small} /> : null; };
type StepId = 'art' | 'typ' | 'kopf' | 'antrieb' | 'groesse';

/**
 * Schrauben- und Dübel-Konfigurator für Etiketten: Art → Unterart → Kopf → Antrieb (mit Bit/SW) → Größe.
 * Erledigte Schritte klappen zu einer Zeile zusammen („ändern“); oben steht die ganze Auswahl. Füllt die Felder darunter.
 * `inStep`: steht schon unter einer Überschrift „Welche Schraube?“ – dann ohne eigene Nummern.
 */
export function ScrewPicker({ templateId, values, onFill, inStep = false }: { templateId: string; values: Data; onFill: (d: Data) => void; inStep?: boolean }) {
  /** zuletzt von hier eingesetzte Werte – was jemand selbst eingetippt hat, wird nie überschrieben */
  const last = useRef<Data>({});
  const design = designOf(templateId)?.design.id ?? '';
  const mode = SCREW_DESIGNS[design];
  const anchors = ANCHOR_DESIGNS.has(design);
  const [q, setQ] = useState(''), [gid, setGid] = useState(''), [pid, setPid] = useState(''), [sel, setSel] = useState<Size[]>([]), [head, setHead] = useState(''), [drive, setDrive] = useState<DrivePick | undefined>();
  const [edit, setEdit] = useState<StepId | ''>('');
  const [area, setArea] = useState('');
  useEffect(() => { if (!area) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setArea(''); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [area]);
  if (!mode) return null;
  const families = FAMILIES.filter((f) => (f.area === ANCHOR_AREA) === anchors);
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
    setPid(id); setSel([]); setHead(''); setDrive(nd); setEdit(''); fill(screwFields(design, np, [], '', nd));
  };
  const pickGroup = (id: string, type?: string) => {
    const ng = FAMILIES.find((x) => x.id === id)!;
    setGid(id); setQ(''); setEdit(''); setArea('');
    if (type || ng.types.length === 1) pick(type ?? ng.types[0]); else { setPid(''); setSel([]); setHead(''); setDrive(undefined); }
  };
  const tap = (s: Size) => { const n = toggleSize(mode, sel, s); setSel(n); refill({ sel: n }); };
  const on = (s: Size) => sel.some((x) => x.d === s.d && x.l === s.l && x.t === s.t);
  const ask = mode === 'eine' ? 'Welche Größe?' : mode === 'laengen' ? 'Welcher Durchmesser, welche Längen? (alle antippen, die im Fach liegen)' : `Welche Größen? (bis zu ${TABLE_ROWS}, jede wird eine Tabellenzeile)`;
  const hits = q.trim() ? searchCatalog(q).filter((x) => (x.family.area === ANCHOR_AREA) === anchors) : [];
  let n = 1;
  const title = (t: string) => (inStep ? t : `${n++}. ${t}`);
  /** Schritt: offen mit Auswahl, oder erledigt als eine Zeile mit „ändern“ */
  const step = (id: StepId, t: string, done: string, body: ReactNode) => (done && edit !== id ? (
    <div className="screw-step done" data-screw-step={id}><span className="screw-step-t">{title(t)}</span><strong>{done}</strong>
      <button type="button" className="btn small ghost" data-screw-edit={id} onClick={() => setEdit(id)}><Pencil size={13} /> ändern</button></div>
  ) : <div className="screw-step" data-screw-step={id}><h3 className="sub-h">{title(t)}</h3>{body}</div>);
  const driveChoices: DriveId[] = p ? p.drives : [];
  const showDrive = !!p && (driveChoices.length > 1 || needsDriveSize(p, driveChoices[0]));
  const driveDone = drive && (!needsDriveSize(p!, drive.id) || drive.n !== undefined) ? `${DRIVES[drive.id].name}${drive.n !== undefined ? ` · ${DRIVES[drive.id].text(drive.n)}` : ''}` : '';
  const rows = p ? rowsOf(p) : [];
  const drill = p ? drillText(p, sel[0]) : '';
  const sk = p ? sketchById(p.id, head) : undefined;
  const summary = [g?.name, p && g && g.types.length > 1 ? p.name : '', head, drive ? DRIVES[drive.id].text(drive.n) || '' : '', sel.length && p ? sel.map((s) => sizeText(p, s)).join(', ') : ''].filter(Boolean);
  return (
    <div className="screw-pick" data-screw-picker>
      {summary.length > 1 && <p className="screw-summary" data-screw-summary>{summary.map((x, i) => <span key={i}>{x}</span>)}</p>}
      {step('art', anchors ? 'Was für ein Dübel?' : 'Was für eine Schraube?', g ? g.name : '', <>
        <label className="search screw-search"><Search size={18} aria-hidden /><input type="search" aria-label={anchors ? 'Dübel suchen' : 'Schraube suchen'} placeholder={anchors ? 'Suchen, z. B. Rahmendübel, Bolzenanker …' : 'Suchen, z. B. Trockenbau, Betonschraube, DIN 912, Mutter …'} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {q.trim() ? (
          hits.length ? <div className="screw-hits" data-screw-hits>{hits.slice(0, 30).map(({ family, type }) => (
            <button key={`${family.id}-${type.id}`} type="button" className="choice-btn" data-screw-hit={type.id} onClick={() => pickGroup(family.id, type.id)}><strong>{type.name}</strong><span className="small muted">{[type.norm, type.alt?.split(' · ')[0], family.name].filter(Boolean).join(' · ')}</span></button>))}</div>
            : <p className="small muted">Nichts gefunden. Anders schreiben oder unten selbst eintragen.</p>
        ) : anchors ? (
          <div className="screw-fams">{families.map((f) => <FamBtn key={f.id} f={f} on={f.id === gid} pick={pickGroup} />)}</div>
        ) : (
          <div className="screw-areas">{AREAS.filter((a) => families.some((f) => f.area === a)).map((a) => {
            const n = families.filter((f) => f.area === a).length, hasOn = families.some((f) => f.area === a && f.id === gid);
            return <button key={a} type="button" className={`choice-btn screw-area-btn${hasOn ? ' on' : ''}`} data-screw-area={a} onClick={() => setArea(a)}>{AREA_PIC[a] && <Pic id={AREA_PIC[a]} label={a} />}<span>{a}<small>{n} {n === 1 ? 'Art' : 'Arten'} – antippen</small></span></button>;
          })}</div>
        )}
      </>)}
      {g && g.types.length > 1 && step('typ', 'Welche genau?', p ? p.name : '',
        <div className="choice-row compact">{g.types.map((id) => { const x = SCREW_PRESETS.find((y) => y.id === id)!; return <button key={id} type="button" className={`choice-btn screw-type-btn${id === pid ? ' on' : ''}`} aria-pressed={id === pid} data-screw-type={id} onClick={() => pick(id)}><Pic id={id} label={x.name} /><span><strong>{x.name}</strong>{(x.norm || x.alt) && <span className="small muted">{[x.norm, x.alt?.split(' · ')[0]].filter(Boolean).join(' · früher ')}</span>}</span></button>; })}</div>)}
      {p?.heads && step('kopf', 'Welcher Kopf?', head,
        <div className="choice-row compact">{p.heads.map((x) => <button key={x} type="button" className={`choice-btn${x === head ? ' on' : ''}`} aria-pressed={x === head} data-screw-head={x} onClick={() => { const nh = x === head ? '' : x; setHead(nh); setEdit(''); refill({ head: nh }); }}>{x}</button>)}</div>)}
      {p && showDrive && step('antrieb', 'Welcher Antrieb?', driveDone, <>
        <div className="choice-row compact">{driveChoices.map((d) => <button key={d} type="button" className={`choice-btn${drive?.id === d ? ' on' : ''}`} aria-pressed={drive?.id === d} data-screw-drive={d} onClick={() => { const nd = drive?.id === d ? undefined : { id: d }; setDrive(nd); if (nd && !needsDriveSize(p, d)) setEdit(''); refill({ drive: nd }); }}>{DRIVES[d].name}</button>)}</div>
        {drive && needsDriveSize(p, drive.id) && <>
          <div className="screw-sizes screw-bits" data-screw-bits>{DRIVES[drive.id].sizes.map((x) => <button key={x} type="button" className={`screw-size${drive.n === x ? ' sel' : ''}`} aria-pressed={drive.n === x} data-screw-bit={x} onClick={() => { const nd = { id: drive.id, n: drive.n === x ? undefined : x }; setDrive(nd); if (nd.n !== undefined) setEdit(''); refill({ drive: nd }); }}>{DRIVES[drive.id].text(x)}</button>)}</div>
          <p className="small muted">Bit bzw. Schlüsselweite selbst wählen – sie hängt vom Hersteller ab.</p>
        </>}
      </>)}
      {p && rows.length > 0 && step('groesse', ask, '', <>
        <div className="screw-table-wrap">
          <table className="screw-table" data-screw-sizes>
            <tbody>{rows.map((r) => (
              <tr key={r.label}><th scope="row">{r.label}</th>
                <td><div className="screw-sizes">{r.sizes.map((s) => <button key={`${s.d}-${s.l ?? ''}`} type="button" className={`screw-size${on(s) ? ' sel' : ''}`} aria-pressed={on(s)} data-screw-size={s.t ? `${s.t}${s.l ? `x${s.l}` : ''}` : s.l !== undefined ? `${s.d}x${s.l}` : `${s.d}`} onClick={() => tap(s)}>{s.l !== undefined ? (p.kind === 'stange' ? `${s.l / 1000} m` : de(s.l)) : sizeText(p, s)}</button>)}</div></td></tr>
            ))}</tbody>
          </table>
        </div>
        {sel.length > 0 && mode !== 'eine' && <p className="small" data-screw-chosen>Gewählt: {sel.map((s) => sizeText(p, s)).join(' · ')}</p>}
      </>)}
      {p && rows.length === 0 && <p className="small muted">Größe laut Packung unten selbst eintragen.</p>}
      {p && <div className="screw-facts screw-facts-row" data-screw-facts>
        {sk && <ScrewSketch sketch={sk} drive={drive?.id ?? (p.drives.length === 1 ? p.drives[0] : undefined)} label={[p.name, head].filter(Boolean).join(' ')} caption />}
        <div>
          <p><strong>{p.name}</strong>{head ? ` · ${head}` : p.heads ? '' : p.head ? ` · ${p.head}` : ''}{drive ? ` · ${DRIVES[drive.id].name}` : ''}</p>
          {drill && <p data-screw-drill><strong>Vorbohren:</strong> {drill}</p>}
          {p.note && <p className="small">{p.note}</p>}
        </div>
      </div>}
      {p && <p className="small muted" data-screw-note>Größen sind übliche Handelsgrößen (Richtwert) – nicht jede gibt es überall.{p.norm ? ' Normnummer aus Fachwissen, nicht gegen die aktuelle Ausgabe geprüft.' : ''}{p.tool ? ' Schlüsselweite aus der Maßtabelle des Schrauben-Nachschlagewerks.' : ''}{p.drill === 'holz' ? ' Vorbohren: Werkstattregel für Hartholz – die Angabe des Schraubenherstellers geht vor.' : ''} Alles lässt sich unten noch ändern.</p>}
      {area && createPortal(
        <div className="palette-wrap no-print" role="dialog" aria-modal="true" aria-label={area} data-screw-dialog onClick={(e) => { if (e.target === e.currentTarget) setArea(''); }}>
          <div className="palette screw-dialog">
            <div className="lib-edit-head" style={{ padding: '0.8rem 1rem 0.3rem' }}><h2>{area}</h2><button type="button" className="btn small ghost icon" aria-label="Fenster schließen" data-screw-dialog-close onClick={() => setArea('')}><X size={18} /></button></div>
            <div className="screw-dialog-body">
              <p className="small muted">Welche Schraube? Antippen – das Fenster schließt sich dann.</p>
              <div className="screw-fams">{families.filter((f) => f.area === area).map((f) => <FamBtn key={f.id} f={f} on={f.id === gid} pick={pickGroup} />)}</div>
            </div>
          </div>
        </div>
,
        document.body,
      )}
      {g && <p className="row-actions"><button type="button" className="btn small ghost" data-screw-change onClick={() => { setGid(''); setPid(''); setSel([]); setHead(''); setDrive(undefined); setEdit(''); }}><X size={14} /> {anchors ? 'anderer Dübel' : 'andere Schraube'}</button></p>}
    </div>
  );
}

/** Hauptart mit Bild (Bild der ersten Unterart) */
function FamBtn({ f, on, pick }: { f: (typeof FAMILIES)[number]; on: boolean; pick: (id: string) => void }) {
  return <button type="button" className={`choice-btn screw-fam-btn${on ? ' on' : ''}`} data-screw-group={f.id} onClick={() => pick(f.id)}><Pic id={f.types[0]} label={f.name} /><span>{f.name}{f.types.length > 1 && <small>{f.types.length} Unterarten</small>}</span></button>;
}
