import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, Plus, Search, X } from 'lucide-react';
import { AREAS, DRIVES, FAMILIES, searchCatalog, type DriveId } from '../../data/screwCatalog';
import { designOf, FORMATS, linesOf } from '../../print/library';
import { sketchById } from '../../print/screwSketch';
import { ScrewSketch } from '../../ui/ScrewSketch';
import type { Data } from '../../print/model';
import { NumPad, padNumber } from '../../ui/NumPad';
import { lengthRule, type LengthRule } from '../../print/screwPresets';
import { ANCHOR_DESIGNS, SCREW_DESIGNS, SCREW_PRESETS, TABLE_ROWS, comboDrive, de, DESIGN_PARTS, drillText, needsDriveSize, PART_DESIGNS, rowsOf, SCREW_PARTS, screwFields, sizeText, snapLength, toggleSize, toolText, type DrivePick, type ScrewLayout, type ScrewPart, type ScrewPreset, type Size } from '../../print/screwPresets';

const ANCHOR_AREA = 'Dübel & Anker';
/** Bild je Oberkategorie: eine typische Unterart */
const AREA_PIC: Record<string, string> = { Holz: 'spanplatte', 'Metall & Maschinenbau': 'zylinder', 'Trockenbau, Blech & Dach': 'schnellbau-fein', 'Beton & Mauerwerk': 'beton', 'Möbel & Innenausbau': 'confirmat', 'Fahrzeug & Motor': 'rad-kegel', 'Elektro, Sanitär & Heizung': 'geraet', 'Sicherheits- & Sonderschrauben': 'sicher-tr', 'Muttern & Scheiben': 'mutter', 'Winkel & Verbinder': 'w-loch' };
const Pic = ({ id, label, small = true }: { id: string; label: string; small?: boolean }) => { const sk = sketchById(id); return sk ? <ScrewSketch sketch={sk} label={label} small={small} /> : null; };
type StepId = 'art' | 'typ' | 'kopf' | 'antrieb' | 'groesse';

/**
 * Schrauben- und Dübel-Konfigurator für Etiketten: Art → Unterart → Kopf → Antrieb (mit Bit/SW) → Größe.
 * Erledigte Schritte klappen zu einer Zeile zusammen („ändern“); oben steht die ganze Auswahl. Füllt die Felder darunter.
 * `inStep`: steht schon unter einer Überschrift „Welche Schraube?“ – dann ohne eigene Nummern.
 */
export interface ScrewChoice { preset: ScrewPreset; sel: Size[]; head: string; drive?: DrivePick }
export function ScrewPicker({ templateId, values, onFill, onBatch, inStep = false, onPick }: { templateId: string; values: Data; onFill: (d: Data) => void; /** Sammeldruck: je gewählter Größe ein Satz Felder (leer = kein Sammeldruck) */ onBatch?: (list: Data[]) => void; inStep?: boolean; /** Auswahl ohne Etikett nutzen (Einkaufszettel): meldet jede Änderung, blendet die Etikett-Fragen aus */ onPick?: (c: ScrewChoice | null) => void }) {
  /** zuletzt von hier eingesetzte Werte – was jemand selbst eingetippt hat, wird nie überschrieben */
  // Werte, mit denen die Auswahl startet (z. B. vom vorigen Etikett übernommen), gelten als eingesetzt – sonst bliebe beim Wechsel die alte Schraube stehen
  const last = useRef<Data>(values);
  const design = designOf(templateId)?.design.id ?? '';
  const mode = SCREW_DESIGNS[design];
  const anchors = ANCHOR_DESIGNS.has(design);
  const [q, setQ] = useState(''), [gid, setGid] = useState(''), [pid, setPid] = useState(''), [sel, setSel] = useState<Size[]>([]), [head, setHead] = useState(''), [drive, setDrive] = useState<DrivePick | undefined>();
  const [edit, setEdit] = useState<StepId | ''>('');
  /** Was auf dem Etikett stehen soll (nur Schrauben-Etikett) und wie viele Zeilen das gewählte Format hergibt */
  const partDef = DESIGN_PARTS[design], partKey = `wp.schraube.angaben${design === 'schraube' ? '' : `.${design}`}`;
  const [show, setShow] = useState<ScrewPart[]>(() => { const def = partDef?.on ?? []; try { const v = JSON.parse(localStorage.getItem(partKey) ?? 'null'); return Array.isArray(v) ? (partDef?.parts ?? []).filter((id) => v.includes(id)) : def; } catch { return def; } });
  /** Sammeldruck: mehrere Größen antippen, je Größe ein Etikett */
  const [multi, setMulti] = useState(false);
  /** Sammeldruck: abweichende Bit-Größe je Durchmesser (Schlüssel „Antrieb:Durchmesser“) */
  const [bitBy, setBitBy] = useState<Record<string, number>>({});
  const ref0 = designOf(templateId), fmt = ref0?.format, lines = ref0 && fmt ? linesOf(ref0.design, FORMATS[fmt]) : 3;
  const parts = PART_DESIGNS.has(design);
  const layout: ScrewLayout | undefined = parts ? { show, lines } : undefined;
  const refillRef = useRef<() => void>(() => {});
  const showKey = show.join(',');
  useEffect(() => { refillRef.current(); }, [showKey, lines]);
  const [area, setArea] = useState('');
  const pickRef = useRef<() => void>(() => {});
  const pickKey = `${pid}|${head}|${JSON.stringify(drive ?? null)}|${sel.map((x) => `${x.t ?? x.d}x${x.l ?? ''}`).join(',')}`;
  useEffect(() => { pickRef.current(); }, [pickKey]);
  /** Größe: gewählte Durchmesser-Zeile, eingetippte Länge, Einheit der Eingabe, Zahlenfeld offen */
  const [dia, setDia] = useState(''), [len, setLen] = useState(''), [unit, setUnit] = useState<'mm' | 'cm'>(() => { try { return localStorage.getItem('wp.schraube.einheit') === 'cm' ? 'cm' : 'mm'; } catch { return 'mm'; } }), [pad, setPad] = useState(false);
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
  pickRef.current = () => onPick?.(p ? { preset: p, sel, head, drive } : null);
  const bitKey = (d: DrivePick, x: Size) => `${d.id}:${x.t ?? x.d}`;
  /** Antrieb für genau diese Größe: im Sammeldruck gilt die je Durchmesser angepasste Bit-Größe */
  const driveFor = (x: Size | undefined, d: DrivePick | undefined): DrivePick | undefined => (multi && d && x && bitBy[bitKey(d, x)] !== undefined ? { ...d, n: bitBy[bitKey(d, x)] } : d);
  const refill = (o: { sel?: Size[]; head?: string; drive?: DrivePick | undefined } = {}) => { if (p) { const l = o.sel ?? sel; fill(screwFields(design, p, l, 'head' in o ? o.head ?? '' : head, driveFor(l[0], 'drive' in o ? o.drive : drive), layout)); } };
  refillRef.current = () => refill();
  const toolNow = p ? toolText(p, sel[0], drive) : '';
  const toggleShow = (id: ScrewPart) => { const n = (partDef?.parts ?? []).filter((x) => (x === id ? !show.includes(x) : show.includes(x))); setShow(n); try { localStorage.setItem(partKey, JSON.stringify(n)); } catch { /* ohne Speicher gilt die Wahl nur jetzt */ } };
  const canMulti = mode === 'eine' && !!onBatch;
  /** je gewählter Größe die Felder eines eigenen Etiketts */
  const batchOf = (list: Size[], o: { head?: string; drive?: DrivePick | undefined } = {}): Data[] => (p && multi && list.length > 1 ? list.map((x) => screwFields(design, p, [x], 'head' in o ? o.head ?? '' : head, driveFor(x, 'drive' in o ? o.drive : drive), layout)) : []);
  const batchRef = useRef<() => void>(() => {});
  batchRef.current = () => onBatch?.(batchOf(sel));
  const batchKey = `${multi}|${pid}|${head}|${JSON.stringify(drive ?? null)}|${sel.map((x) => `${x.t ?? x.d}x${x.l ?? ''}`).join(',')}|${showKey}|${lines}|${JSON.stringify(bitBy)}`;
  useEffect(() => { batchRef.current(); }, [batchKey]);
  const bitByKey = JSON.stringify(bitBy);
  const bitFirst = useRef(true);
  useEffect(() => { if (bitFirst.current) { bitFirst.current = false; return; } refillRef.current(); }, [bitByKey]);
  const pick = (id: string) => {
    const np = SCREW_PRESETS.find((x) => x.id === id)!;
    // Nur ein Antrieb möglich (z. B. Sechskant-Holzschraube): gleich vorwählen, dann stehen die Schlüsselweiten sofort zur Wahl
    const nd: DrivePick | undefined = np.drives.length === 1 ? { id: np.drives[0] } : undefined;
    setPid(id); setSel([]); setBitBy({}); setHead(''); setDrive(nd); setEdit(''); setDia(''); setLen(''); setPad(false); fill(screwFields(design, np, [], '', nd, layout));
  };
  const pickGroup = (id: string, type?: string) => {
    const ng = FAMILIES.find((x) => x.id === id)!;
    setGid(id); setQ(''); setEdit(''); setArea('');
    if (type || ng.types.length === 1) pick(type ?? ng.types[0]); else { setPid(''); setSel([]); setHead(''); setDrive(undefined); }
  };
  const tap = (s: Size) => { const n = toggleSize(mode, sel, s, multi); setSel(n); refill({ sel: n }); };
  const on = (s: Size) => sel.some((x) => x.d === s.d && x.l === s.l && x.t === s.t);
  const ask = mode === 'eine' ? (multi ? 'Welche Größen? (alle antippen – jede bekommt ein eigenes Etikett)' : 'Welche Größe?') : mode === 'laengen' ? 'Welcher Durchmesser, welche Längen? (alle antippen, die im Fach liegen)' : `Welche Größen? (bis zu ${TABLE_ROWS}, jede wird eine Tabellenzeile)`;
  const hits = q.trim() ? searchCatalog(q).filter((x) => (x.family.area === ANCHOR_AREA) === anchors) : [];
  const rows = p ? rowsOf(p) : [];
  /** Größen mit Länge: Durchmesser antippen, Länge eintippen (wird auf die übliche Länge gerundet) */
  const withLen = rows.some((r) => r.sizes.some((x) => x.l !== undefined));
  const diaRow = rows.find((r) => r.label === dia);
  const lenText = (l: number) => (p?.kind === 'stange' ? `${de(l / 1000)} m` : `${de(l)} mm`);
  const typedRaw = padNumber(len);
  const typed = typedRaw === undefined || typedRaw <= 0 ? undefined : Math.round(typedRaw * (unit === 'cm' ? 10 : 1) * 10) / 10;
  const snapped = diaRow ? snapLength(diaRow.sizes.map((x) => x.l).filter((x): x is number => x !== undefined), typed) : undefined;
  const exact = typed !== undefined && typed === snapped;
  const takeLen = (l: number) => { if (!diaRow) return; const s: Size = { ...diaRow.sizes[0], l }; if (!on(s)) tap(s); setLen(''); if (mode === 'eine' && !multi) setPad(false); };
  const sizeBtn = (s: Size) => <button key={`${s.d}-${s.l ?? ''}`} type="button" className={`screw-size${on(s) ? ' sel' : ''}`} aria-pressed={on(s)} data-screw-size={s.t ? `${s.t}${s.l ? `x${s.l}` : ''}` : s.l !== undefined ? `${s.d}x${s.l}` : `${s.d}`} onClick={() => tap(s)}>{s.l !== undefined ? (p!.kind === 'stange' ? `${s.l / 1000} m` : de(s.l)) : sizeText(p!, s)}</button>;
  let n = 1;
  const title = (t: string) => (inStep ? t : `${n++}. ${t}`);
  /** Schritt: offen mit Auswahl, oder erledigt als eine Zeile mit „ändern“ */
  const step = (id: StepId, t: string, done: string, body: ReactNode, extra?: ReactNode) => (done && edit !== id ? (
    <div className="screw-step done" data-screw-step={id}><span className="screw-step-t">{title(t)}</span><strong>{done}</strong>{extra}
      <button type="button" className="btn small ghost" data-screw-edit={id} onClick={() => setEdit(id)}><Pencil size={13} /> ändern</button></div>
  ) : <div className="screw-step" data-screw-step={id}><h3 className="sub-h">{title(t)}</h3>{body}</div>);
  const driveChoices: DriveId[] = p ? p.drives : [];
  const showDrive = !!p && (driveChoices.length > 1 || needsDriveSize(p, driveChoices[0]));
  const part = (d: { id: DriveId; n?: number }) => `${DRIVES[d.id].name}${d.n !== undefined ? ` · ${DRIVES[d.id].text(d.n)}` : ''}`;
  const full = (d: { id: DriveId; n?: number }) => !needsDriveSize(p!, d.id) || d.n !== undefined;
  const driveDone = drive && full(drive) && (!drive.also || full(drive.also)) ? [part(drive), drive.also ? part(drive.also) : ''].filter(Boolean).join(' + ') : '';
  /** zweiter Antrieb am selben Kopf: nur Sechskant + Torx (z. B. Betonschraube) */
  const combo = p && drive ? comboDrive(p, drive.id) : undefined;
  const setAlso = (also: DrivePick['also']) => { if (!drive) return; const nd: DrivePick = { id: drive.id, n: drive.n, ...(also ? { also } : {}) }; setDrive(nd); refill({ drive: nd }); return nd; };
  const drill = p ? drillText(p, sel[0]) : '';
  const sk = p ? sketchById(p.id, head) : undefined;
  const summary = [g?.name, p && g && g.types.length > 1 ? p.name : '', head, drive ? [DRIVES[drive.id].text(drive.n), drive.also ? DRIVES[drive.also.id].text(drive.also.n) : ''].filter(Boolean).join(' + ') : '', sel.length && p ? sel.map((s) => sizeText(p, s)).join(', ') : ''].filter(Boolean);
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
        <div className="choice-row compact">{p.heads.map((x) => <button key={x} type="button" className={`choice-btn${x === head ? ' on' : ''}`} aria-pressed={x === head} data-screw-head={x} onClick={() => { const nh = x === head ? '' : x; setHead(nh); setEdit(''); /* Sechskantkopf: Außensechskant gleich vorwählen, Schlüsselweite wählt man dann */ const nd = nh.includes('Sechskant') && p.drives.includes('SW') && drive?.id !== 'SW' ? { id: 'SW' as DriveId } : drive; if (nd !== drive) setDrive(nd); refill({ head: nh, drive: nd }); }}>{x}</button>)}</div>)}
      {p && showDrive && step('antrieb', 'Welcher Antrieb?', driveDone, <>
        <div className="choice-row compact">{driveChoices.map((d) => <button key={d} type="button" className={`choice-btn${drive?.id === d ? ' on' : ''}`} aria-pressed={drive?.id === d} data-screw-drive={d} onClick={() => { /* nochmal antippen hebt nicht auf (z. B. vorgewählter Sechskant) – anderer Antrieb wechselt */ const nd = drive?.id === d ? drive : { id: d }; setDrive(nd); if (nd && !needsDriveSize(p, d)) setEdit(''); refill({ drive: nd }); }}>{DRIVES[d].name}</button>)}</div>
        {drive && needsDriveSize(p, drive.id) && <>
          <div className="screw-sizes screw-bits" data-screw-bits>{DRIVES[drive.id].sizes.map((x) => <button key={x} type="button" className={`screw-size${drive.n === x ? ' sel' : ''}`} aria-pressed={drive.n === x} data-screw-bit={x} onClick={() => { const nd: DrivePick = { id: drive.id, n: drive.n === x ? undefined : x, ...(drive.also ? { also: drive.also } : {}) }; setDrive(nd); if (nd.n !== undefined && (!nd.also || full(nd.also))) setEdit(''); refill({ drive: nd }); }}>{DRIVES[drive.id].text(x)}</button>)}</div>
          <p className="small muted">Bit bzw. Schlüsselweite selbst wählen – sie hängt vom Hersteller ab.</p>
        </>}
        {drive && combo && !drive.also && <p className="row-actions"><button type="button" className="btn small" data-screw-also-add={combo} onClick={() => setAlso({ id: combo })}><Plus size={14} /> {DRIVES[combo].name} dazu (Kopf hat beides)</button></p>}
        {drive?.also && <div data-screw-also={drive.also.id}>
          <h4 className="sub-h">Dazu: {DRIVES[drive.also.id].name} <button type="button" className="btn small ghost" data-screw-also-remove onClick={() => { const nd = setAlso(undefined); if (nd && full(nd)) setEdit(''); }}><X size={13} /> weglassen</button></h4>
          {needsDriveSize(p, drive.also.id) && <div className="screw-sizes screw-bits" data-screw-bits-also>{DRIVES[drive.also.id].sizes.map((x) => { const a = drive.also!; return <button key={x} type="button" className={`screw-size${a.n === x ? ' sel' : ''}`} aria-pressed={a.n === x} data-screw-bit-also={x} onClick={() => { const nd = setAlso({ id: a.id, n: a.n === x ? undefined : x }); if (nd && full(nd) && nd.also && full(nd.also)) setEdit(''); }}>{DRIVES[a.id].text(x)}</button>; })}</div>}
        </div>}
      </>, drive && combo && !drive.also ? <button type="button" className="btn small" data-screw-also-add={combo} onClick={() => { setAlso({ id: combo }); setEdit('antrieb'); }}><Plus size={13} /> {DRIVES[combo].name} dazu</button> : undefined)}
      {p && rows.length > 0 && step('groesse', ask, '', <>
        {canMulti && <div className="choice-row compact" role="group" aria-label="Ein Etikett oder mehrere" data-screw-multi>
          <button type="button" className={`choice-btn${multi ? '' : ' on'}`} aria-pressed={!multi} data-screw-multi-off onClick={() => { setMulti(false); if (sel.length > 1) { const n = sel.slice(0, 1); setSel(n); refill({ sel: n }); } }}>Ein Etikett</button>
          <button type="button" className={`choice-btn${multi ? ' on' : ''}`} aria-pressed={multi} data-screw-multi-on onClick={() => setMulti(true)}>Mehrere Größen – je ein Etikett</button>
        </div>}
        {withLen ? <>
          <p className="small muted">Erst den Durchmesser antippen, dann die Länge eintippen – gemessen reicht, das Programm nimmt die nächste übliche Länge.</p>
          {(() => { const lr = lengthRule(p, head); return lr && <details className="len-how" data-len-how={lr.rule}><summary>Wie wird die Länge gemessen?</summary><div className="len-how-body"><LengthPic rule={lr.rule} /><p>{lr.text}</p><p className="small muted">Übliche Regel der Schraubennormen. Bei Sonderschrauben gilt die Angabe auf der Packung.</p></div></details>; })()}
          <div className="screw-sizes" data-screw-dias>{rows.map((r) => <button key={r.label} type="button" className={`screw-size${r.label === dia ? ' sel' : ''}`} aria-pressed={r.label === dia} data-screw-dia={r.label} onClick={() => { setDia(r.label === dia ? '' : r.label); setLen(''); setPad(r.label !== dia); }}>{r.label}</button>)}</div>
          {diaRow && <div className="len-entry" data-len-entry>
            <div className="len-field">
              <label htmlFor="screw-len"><strong>Länge</strong></label>
              <input id="screw-len" type="text" inputMode="none" autoComplete="off" value={len} placeholder="" aria-label={`Länge in ${unit}`} data-len-input onFocus={() => setPad(true)} onClick={() => setPad(true)} onChange={(e) => setLen(e.target.value.replace(/[^\d,.]/g, '').replace('.', ',').slice(0, 6))} onKeyDown={(e) => { if (e.key === 'Enter' && snapped !== undefined) { e.preventDefault(); takeLen(snapped); } }} />
              <span className="choice-row compact" role="group" aria-label="Einheit der Eingabe">{(['mm', 'cm'] as const).map((u) => <button key={u} type="button" className={`choice-btn${unit === u ? ' on' : ''}`} aria-pressed={unit === u} data-len-unit={u} onClick={() => { setUnit(u); try { localStorage.setItem('wp.schraube.einheit', u); } catch { /* egal */ } }}>{u}</button>)}</span>
            </div>
            {pad && <NumPad value={len} onChange={setLen} label="Länge eintippen" />}
            {typed !== undefined && snapped !== undefined && <>
              <p className="len-result" data-len-result>{exact ? <>Übliche Länge: <strong>{lenText(snapped)}</strong></> : <>Eingetippt {de(typed)} mm → nächste übliche Länge: <strong>{lenText(snapped)}</strong></>}</p>
              <p className="row-actions">
                <button type="button" className="btn primary" data-len-take onClick={() => takeLen(snapped)}>{lenText(snapped)} übernehmen</button>
                {!exact && <button type="button" className="btn ghost" data-len-exact onClick={() => takeLen(typed)}>genau {de(typed)} mm nehmen</button>}
              </p>
            </>}
            <details className="advanced" open={multi || undefined}><summary>{multi ? 'Übliche Längen – alle antippen, die du brauchst' : 'Übliche Längen als Liste zeigen'}</summary>
              <div className="screw-sizes" data-screw-sizes>{diaRow.sizes.map(sizeBtn)}</div>
            </details>
          </div>}
          {sel.length > 0 && <div className="len-chips" data-screw-chosen>{sel.map((s) => <button key={`${s.t ?? s.d}-${s.l ?? ''}`} type="button" className="screw-size sel" aria-label={`${sizeText(p, s)} entfernen`} data-screw-chip={sizeText(p, s)} onClick={() => tap(s)}>{sizeText(p, s)} <X size={13} aria-hidden /></button>)}</div>}
          {multi && drive && sel.length > 0 && DRIVES[drive.id].sizes.length > 0 && <details className="screw-bit-by" data-screw-bit-by>
            <summary>Passt der Antrieb nicht bei jeder Größe? Hier je Durchmesser ändern</summary>
            {[...new Map(sel.map((x) => [bitKey(drive, x), x])).values()].map((x) => { const k = bitKey(drive, x), cur = bitBy[k] ?? drive.n; return (
              <div key={k} className="screw-bit-row" data-screw-bit-row={x.t ?? `Ø ${String(x.d).replace('.', ',')}`}>
                <strong>{x.t ?? `Ø ${String(x.d).replace('.', ',')}`}</strong>
                <div className="screw-sizes screw-bits">{DRIVES[drive.id].sizes.map((n) => <button key={n} type="button" className={`screw-size${cur === n ? ' sel' : ''}`} aria-pressed={cur === n} data-screw-bit-for={n} onClick={() => setBitBy((b) => { const o = { ...b }; if (n === drive.n) delete o[k]; else o[k] = n; return o; })}>{DRIVES[drive.id].text(n)}</button>)}</div>
              </div>); })}
            <p className="small muted">Welches Bit passt, steht auf der Packung – es hängt vom Hersteller ab.</p>
          </details>}
        </> : <>
        <div className="screw-table-wrap">
          <table className="screw-table" data-screw-sizes>
            <tbody>{rows.map((r) => (
              <tr key={r.label}><th scope="row">{r.label}</th>
                <td><div className="screw-sizes">{r.sizes.map(sizeBtn)}</div></td></tr>
            ))}</tbody>
          </table>
        </div>
        {sel.length > 0 && mode !== 'eine' && <p className="small" data-screw-chosen>Gewählt: {sel.map((s) => sizeText(p, s)).join(' · ')}</p>}
        </>}
      </>)}
      {p && rows.length === 0 && <p className="small muted">{onPick ? 'Größe laut Packung – im Laden nachsehen.' : 'Größe laut Packung unten selbst eintragen.'}</p>}
      {p && parts && !onPick && <div className="screw-step" data-screw-step="angaben">
        <h3 className="sub-h">{title('Was soll auf dem Etikett stehen?')}</h3>
        <div className="choice-row compact" data-screw-parts>
          <span className="choice-btn on" aria-disabled="true">{design === 'sortiment' ? 'Inhalt' : 'Größe'} <small>immer</small></span>
          {SCREW_PARTS.filter((x) => partDef?.parts.includes(x.id)).map((x) => <button key={x.id} type="button" className={`choice-btn${show.includes(x.id) ? ' on' : ''}`} aria-pressed={show.includes(x.id)} title={x.hint} data-screw-part={x.id} onClick={() => toggleShow(x.id)}>{partDef?.labels?.[x.id] ?? x.label}</button>)}
        </div>
        <p className="small muted" data-screw-parts-note>{1 + show.length > lines
          ? `Auf dieses Format ${lines === 1 ? 'passt eine Zeile' : `passen ${lines} Zeilen`}. Damit nichts wegfällt, ${show.includes('antrieb') ? 'steht der Antrieb gleich neben der Größe' : 'teilen sich die Angaben eine Zeile'}.`
          : 'Antippen, was draufstehen soll. Das gilt für jede Bandbreite.'}</p>
        {show.includes('antrieb') && !toolNow && <p className="small" data-screw-parts-missing>Der Antrieb fehlt noch – oben bei „Welcher Antrieb?" antippen, dann steht er auf dem Etikett.</p>}
      </div>}
      {p && <div className="screw-facts screw-facts-row" data-screw-facts>
        {sk && <ScrewSketch sketch={sk} drive={drive?.id ?? (p.drives.length === 1 ? p.drives[0] : undefined)} label={[p.name, head].filter(Boolean).join(' ')} caption />}
        <div>
          <p><strong>{p.name}</strong>{head ? ` · ${head}` : p.heads ? '' : p.head ? ` · ${p.head}` : ''}{drive && drive.id !== 'NIX' ? ` · ${DRIVES[drive.id].name}` : ''}</p>
          {drill && <p data-screw-drill><strong>Vorbohren:</strong> {drill}</p>}
          {p.note && <p className="small">{p.note}</p>}
        </div>
      </div>}
      {p && <p className="small muted" data-screw-note>Größen sind übliche Handelsgrößen (Richtwert) – nicht jede gibt es überall.{p.norm ? ' Normnummer aus Fachwissen, nicht gegen die aktuelle Ausgabe geprüft.' : ''}{p.tool ? ' Schlüsselweite aus der Maßtabelle des Schrauben-Nachschlagewerks.' : ''}{p.drill === 'holz' ? ' Vorbohren: Werkstattregel für Hartholz – die Angabe des Schraubenherstellers geht vor.' : ''}{onPick ? '' : ' Alles lässt sich unten noch ändern.'}</p>}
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

/** Bild: Schraube liegend, darunter der Pfeil über die Länge, die zählt */
function LengthPic({ rule }: { rule: LengthRule }) {
  // Kopf links (x 10–30), Schaft bis x 150; Pfeil von a bis 150
  const a = rule === 'gesamt' ? 10 : rule === 'senkkante' ? 16 : rule === 'ohneKopf' ? 10 : 30;
  const head = rule === 'gesamt' ? <path className="ssk-m" d="M10 12L30 26V34L10 48Z" />
    : rule === 'senkkante' ? <><path className="ssk-m" d="M16 12L30 26V34L16 48Z" /><path className="ssk-m" d="M16 12Q6 30 16 48Z" /></>
    : rule === 'ohneKopf' ? null : <rect className="ssk-m" x={14} y={14} width={16} height={32} rx={2} />;
  return (
    <svg className="ssk len-pic" viewBox="0 0 160 76" role="img" aria-label="So wird die Länge gemessen">
      {head}
      <path className="ssk-m" d={rule === 'ohneKopf' ? 'M10 25H150V35H10Z' : 'M30 25H140L150 30L140 35H30Z'} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} className="ssk-l" x1={(rule === 'ohneKopf' ? 16 : 40) + i * 9} y1={25} x2={(rule === 'ohneKopf' ? 20 : 44) + i * 9} y2={35} />)}
      <line className="len-pic-mark" x1={a} y1={8} x2={a} y2={66} /><line className="len-pic-mark" x1={150} y1={8} x2={150} y2={66} />
      <path className="len-pic-arrow" d={`M${a + 1} 62H149M${a + 6} 58L${a + 1} 62L${a + 6} 66M144 58L149 62L144 66`} />
    </svg>
  );
}
