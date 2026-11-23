import { useState } from 'react';
import { Copy, Plus, Printer, Share2, Trash2 } from 'lucide-react';
import { drywall, DRYWALL_DEFAULTS, shoppingText, type CeilingElement, type DryElement, type DryItem, type DrySettings, type ElementResult, type WallElement } from '../calc/drywall';
import { CalcError, fmt, uid } from '../core/num';
import { fmtArea } from '../core/units';
import { readJson, writeJson } from '../store/storage';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps } from '../ui/components';

export const DRYWALL_MODULE = 'trockenbau';

interface DryState { elements: DryElement[]; settings: DrySettings; selected: string | null }

const newWall = (n: number): WallElement => ({ id: uid('tw'), kind: 'wand', name: `Wand ${n}`, length: 4000, height: 2500, sides: 2, layers: 1, doors: [], insulation: true });
const newCeiling = (n: number): CeilingElement => ({ id: uid('td'), kind: 'decke', name: `Decke ${n}`, length: 5000, width: 4000, layers: 1 });
const DEFAULTS: DryState = { elements: [{ ...newWall(1), id: 'tw1' }], settings: DRYWALL_DEFAULTS, selected: 'tw1' };

/** Ansicht der Wand mit Ständerachsen und Türöffnungen (Türen gleichmäßig verteilt gezeichnet – die Lage ist nicht erfasst). */
export function WallSvg({ e, r, boardWidth }: { e: WallElement; r: ElementResult; boardWidth: number }) {
  const m = Math.max(e.length, e.height) * 0.04;
  const sw = Math.max(e.length, e.height) / 500;
  const gap = e.doors.length ? (e.length - e.doors.reduce((a, d) => a + d.width, 0)) / (e.doors.length + 1) : 0;
  let x = 0;
  const doors = e.doors.map((d) => { x += gap; const o = { x, ...d }; x += d.width; return o; });
  return (
    <svg className="sheet-svg dry-svg" viewBox={`${-m} ${-m} ${e.length + 2 * m} ${e.height + 2 * m}`} role="img" aria-label={`Wandansicht mit ${r.studs} Ständern`}>
      <rect x={0} y={0} width={e.length} height={e.height} className="dry-board" strokeWidth={sw} />
      {Array.from({ length: Math.max(0, Math.ceil(e.length / boardWidth) - 1) }, (_, i) => <line key={`b${i}`} x1={(i + 1) * boardWidth} y1={0} x2={(i + 1) * boardWidth} y2={e.height} className="dry-joint" strokeWidth={sw} />)}
      {(r.studPositions ?? []).map((p, i) => <line key={i} data-stud x1={p} y1={0} x2={p} y2={e.height} className="dry-stud" strokeWidth={sw * 2.5} />)}
      <line x1={0} y1={0} x2={e.length} y2={0} className="dry-uw" strokeWidth={sw * 4} /><line x1={0} y1={e.height} x2={e.length} y2={e.height} className="dry-uw" strokeWidth={sw * 4} />
      {doors.map((d, i) => <rect key={i} data-door x={d.x} y={e.height - d.height} width={d.width} height={d.height} className="dry-door" strokeWidth={sw * 2.5} />)}
    </svg>
  );
}

/** Deckenspiegel: Grundprofile (kräftig, längs), Tragprofile (dünn, quer), Abhänger als Punkte. */
export function CeilingSvg({ e, r, s }: { e: CeilingElement; r: ElementResult; s: DrySettings }) {
  const m = Math.max(e.length, e.width) * 0.04;
  const sw = Math.max(e.length, e.width) / 500;
  const mains = r.mainCount ?? 0, carriers = r.carrierCount ?? 0;
  const hangPerMain = mains ? (r.hangers ?? 0) / mains : 0;
  const ys = Array.from({ length: mains }, (_, i) => (mains > 1 ? (i * e.width) / (mains - 1) : e.width / 2));
  const xs = Array.from({ length: carriers }, (_, i) => (carriers > 1 ? (i * e.length) / (carriers - 1) : e.length / 2));
  void s;
  return (
    <svg className="sheet-svg dry-svg" viewBox={`${-m} ${-m} ${e.length + 2 * m} ${e.width + 2 * m}`} role="img" aria-label={`Deckenspiegel mit ${mains} Grund- und ${carriers} Tragprofilen`}>
      <rect x={0} y={0} width={e.length} height={e.width} className="dry-board" strokeWidth={sw} />
      {xs.map((x, i) => <line key={`c${i}`} data-carrier x1={x} y1={0} x2={x} y2={e.width} className="dry-stud" strokeWidth={sw * 1.5} />)}
      {ys.map((y, i) => <line key={`m${i}`} data-main x1={0} y1={y} x2={e.length} y2={y} className="dry-uw" strokeWidth={sw * 3.5} />)}
      {ys.flatMap((y, i) => Array.from({ length: hangPerMain }, (_, k) => <circle key={`h${i}-${k}`} data-hanger cx={hangPerMain > 1 ? (k * e.length) / (hangPerMain - 1) : e.length / 2} cy={y} r={sw * 5} className="dry-hanger" />))}
    </svg>
  );
}

const CHECK_KEY = 'wp.draft.trockenbau-haken';

export default function DrywallPage() {
  const { lengthUnit: lu } = useSettings();
  const { state: s, setState, patch } = useModuleState<DryState>(DRYWALL_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<DryState>;
    return { elements: Array.isArray(r.elements) ? r.elements : d.elements, settings: { ...d.settings, ...(r.settings ?? {}) }, selected: typeof r.selected === 'string' ? r.selected : null };
  });
  const [checked, setChecked] = useState<Set<string>>(() => new Set(readJson<string[]>(CHECK_KEY, [])));
  const [msg, setMsg] = useState('');
  let res: ReturnType<typeof drywall> | null = null, error = '';
  try {
    res = drywall(s.elements, s.settings);
  } catch (e) {
    if (e instanceof CalcError) error = e.message;
    else throw e;
  }
  const setEl = (id: string, p: Partial<WallElement> | Partial<CeilingElement>) => setState((st) => ({ ...st, elements: st.elements.map((e) => (e.id === id ? ({ ...e, ...p } as DryElement) : e)) }));
  const setS = (p: Partial<DrySettings>) => patch({ settings: { ...s.settings, ...p } });
  const sel = s.elements.find((e) => e.id === s.selected) ?? s.elements[0] ?? null;
  const selRes = sel && res ? res.elements.find((r) => r.id === sel.id) : undefined;
  const toggle = (k: string) => setChecked((c) => {
    const n = new Set(c);
    if (!n.delete(k)) n.add(k);
    writeJson(CHECK_KEY, [...n]);
    return n;
  });
  const title = `Trockenbau: ${s.elements.map((e) => e.name).join(', ')}`;
  const text = res ? shoppingText(title, res.items) : '';
  const groups = res ? [...new Set(res.items.map((i) => i.group))] : [];
  const open = res ? res.items.filter((i) => !checked.has(i.key)).length : 0;
  const hasWall = s.elements.some((e) => e.kind === 'wand'), hasCeiling = s.elements.some((e) => e.kind === 'decke');

  return (
    <>
      <PageHeader moduleId={DRYWALL_MODULE} title="Trockenbau" subtitle="Wände und Decken eingeben, Einkaufsliste mit Platten, Profilen, Schrauben, Dübeln und Spachtel erhalten" />

      <Card title={`Bauteile (${s.elements.length})`} className="no-print" actions={<>
        <button className="btn" onClick={() => setState((st) => { const e = newWall(st.elements.filter((x) => x.kind === 'wand').length + 1); return { ...st, elements: [...st.elements, e], selected: e.id }; })}><Plus size={16} /> Wand</button>
        <button className="btn" onClick={() => setState((st) => { const e = newCeiling(st.elements.filter((x) => x.kind === 'decke').length + 1); return { ...st, elements: [...st.elements, e], selected: e.id }; })}><Plus size={16} /> Decke</button>
      </>}>
        {s.elements.length === 0 && <p className="muted">Oben eine Wand oder Decke hinzufügen.</p>}
        {s.elements.map((e) => (
          <div key={e.id} className={`subform op-row ${sel?.id === e.id ? 'picked' : ''}`} onFocus={() => patch({ selected: e.id })} onClick={() => patch({ selected: e.id })}>
            <div className="card-head"><h3>{e.kind === 'wand' ? 'Wand' : 'Decke'}</h3><button className="btn icon ghost" aria-label={`${e.name} entfernen`} onClick={(ev) => { ev.stopPropagation(); setState((st) => ({ ...st, elements: st.elements.filter((x) => x.id !== e.id) })); }}><Trash2 size={16} /></button></div>
            <div className="form-grid">
              <label className="field"><span className="field-label">Bezeichnung</span><input type="text" value={e.name} onChange={(ev) => setEl(e.id, { name: ev.target.value })} /></label>
              {e.kind === 'wand' ? (
                <>
                  <NumField label="Wandlänge" length value={e.length} onChange={(v) => setEl(e.id, { length: v })} />
                  <NumField label="Wandhöhe" length value={e.height} onChange={(v) => setEl(e.id, { height: v })} />
                  <SelectField label="Aufbau" value={String(e.sides)} onChange={(v) => setEl(e.id, { sides: v === '1' ? 1 : 2 })} options={[{ value: '2', label: 'Ständerwand, beidseitig beplankt' }, { value: '1', label: 'Vorsatzschale, einseitig beplankt' }]} />
                  <SelectField label="Beplankung je Seite" value={String(e.layers)} onChange={(v) => setEl(e.id, { layers: v === '2' ? 2 : 1 })} options={[{ value: '1', label: 'einlagig' }, { value: '2', label: 'zweilagig' }]} />
                  <label className="check"><input type="checkbox" checked={e.insulation} onChange={(ev) => setEl(e.id, { insulation: ev.target.checked })} /> Hohlraum dämmen</label>
                </>
              ) : (
                <>
                  <NumField label="Raumlänge" length value={e.length} onChange={(v) => setEl(e.id, { length: v })} />
                  <NumField label="Raumbreite" length value={e.width} onChange={(v) => setEl(e.id, { width: v })} />
                  <SelectField label="Beplankung" value={String(e.layers)} onChange={(v) => setEl(e.id, { layers: v === '2' ? 2 : 1 })} options={[{ value: '1', label: 'einlagig' }, { value: '2', label: 'zweilagig' }]} />
                </>
              )}
            </div>
            {e.kind === 'wand' && (
              <div className="variants">
                {e.doors.map((d, di) => (
                  <span key={di} className="door-row">
                    <NumField label={`Tür ${di + 1} Breite`} length value={d.width} onChange={(v) => setEl(e.id, { doors: e.doors.map((x, k) => (k === di ? { ...x, width: v } : x)) })} />
                    <NumField label="Höhe" length value={d.height} onChange={(v) => setEl(e.id, { doors: e.doors.map((x, k) => (k === di ? { ...x, height: v } : x)) })} />
                    <button className="btn icon ghost" aria-label={`Tür ${di + 1} entfernen`} onClick={() => setEl(e.id, { doors: e.doors.filter((_, k) => k !== di) })}><Trash2 size={16} /></button>
                  </span>
                ))}
                <button className="btn small" onClick={() => setEl(e.id, { doors: [...e.doors, { width: 885, height: 2010 }] })}><Plus size={14} /> Türöffnung</button>
              </div>
            )}
          </div>
        ))}
      </Card>

      <Card title="Material und Abstände" className="no-print">
        <div className="form-grid">
          <NumField label="Plattenlänge" length value={s.settings.boardLength} onChange={(v) => setS({ boardLength: v })} />
          <NumField label="Plattenbreite" length value={s.settings.boardWidth} onChange={(v) => setS({ boardWidth: v })} />
          <NumField label="Plattendicke" length value={s.settings.boardThickness} onChange={(v) => setS({ boardThickness: v })} />
          <NumField label="Verschnittzuschlag Platten" unit="%" value={s.settings.wastePercent} onChange={(v) => setS({ wastePercent: v })} />
        </div>
        <details className="advanced">
          <summary>Abstände und Profillängen (Vorgaben prüfen und anpassen)</summary>
          {hasWall && <>
            <h4>Wand</h4>
            <div className="form-grid">
              <NumField label="Achsabstand Ständer" length value={s.settings.studSpacing} onChange={(v) => setS({ studSpacing: v })} help="höchstens 625 mm bei 12,5-mm-Platten" />
              <NumField label="Schraubenabstand" length value={s.settings.screwWall} onChange={(v) => setS({ screwWall: v })} help="höchstens 250 mm, sichtbare Lage" />
              <NumField label="Schraubenabstand untere Lage" length value={s.settings.screwWallFirstLayer} onChange={(v) => setS({ screwWallFirstLayer: v })} help="bei zwei Lagen, höchstens 750 mm" />
              <NumField label="Dübelabstand Anschlussprofile" length value={s.settings.anchorSpacing} onChange={(v) => setS({ anchorSpacing: v })} help="üblich bis 1000 mm, laut System" />
              <NumField label="Länge CW-Profil" length value={s.settings.cwLength} onChange={(v) => setS({ cwLength: v })} help="Handelslänge, mindestens Wandhöhe" />
              <NumField label="Länge UW-Profil" length value={s.settings.uwLength} onChange={(v) => setS({ uwLength: v })} />
            </div>
          </>}
          {hasCeiling && <>
            <h4>Decke</h4>
            <div className="form-grid">
              <NumField label="Achsabstand Tragprofile" length value={s.settings.carrierSpacing} onChange={(v) => setS({ carrierSpacing: v })} help="höchstens 500 mm bei 12,5-mm-Platten" />
              <NumField label="Achsabstand Grundprofile" length value={s.settings.mainSpacing} onChange={(v) => setS({ mainSpacing: v })} help="laut Systemtabelle, lastabhängig" />
              <NumField label="Abstand der Abhänger" length value={s.settings.hangerSpacing} onChange={(v) => setS({ hangerSpacing: v })} help="laut Systemtabelle, lastabhängig" />
              <NumField label="Schraubenabstand" length value={s.settings.screwCeiling} onChange={(v) => setS({ screwCeiling: v })} help="üblich 170 mm, laut System" />
              <NumField label="Dübelabstand UD-Profil" length value={s.settings.udAnchorSpacing} onChange={(v) => setS({ udAnchorSpacing: v })} help="laut System" />
              <NumField label="Befestiger je Abhänger" value={s.settings.anchorsPerHanger} onChange={(v) => setS({ anchorsPerHanger: v })} />
              <NumField label="Länge CD-Profil" length value={s.settings.cdLength} onChange={(v) => setS({ cdLength: v })} />
              <NumField label="Länge UD-Profil" length value={s.settings.udLength} onChange={(v) => setS({ udLength: v })} />
            </div>
          </>}
          <h4>Verspachtelung</h4>
          <div className="form-grid"><NumField label="Spachtelverbrauch je Meter Fuge" unit="kg/m" value={s.settings.fillerPerMeter} onChange={(v) => setS({ fillerPerMeter: v })} help="laut Gebinde des Spachtels" /></div>
          <button className="btn small" onClick={() => patch({ settings: DRYWALL_DEFAULTS })}>Vorgaben wiederherstellen</button>
        </details>
      </Card>

      {error && <Errors errors={[error]} />}

      {res && sel && selRes && (
        <Card title={`Skizze: ${sel.name}`} className="no-print">
          {sel.kind === 'wand' ? <WallSvg e={sel} r={selRes} boardWidth={s.settings.boardWidth} /> : <CeilingSvg e={sel} r={selRes} s={s.settings} />}
          <p className="muted small">{sel.kind === 'wand' ? 'Ansicht: senkrechte Linien = Ständerachsen, gestrichelt = Plattenstöße, kräftig oben/unten = UW-Profil. Türen sind gleichmäßig verteilt gezeichnet – die genaue Lage ist nicht erfasst.' : 'Deckenspiegel: kräftige Linien = Grundprofile, dünne = Tragprofile, Punkte = Abhänger.'}</p>
          <div className="stats">
            <Stat primary label="Fläche je Lage" value={fmtArea(selRes.area * 1e6, lu)} />
            {sel.kind === 'wand' ? <Stat label="Ständer im Raster" value={selRes.studs ?? 0} sub={`Achsabstand ${fmt(s.settings.studSpacing, 0)} mm`} /> : <>
              <Stat label="Grund- / Tragprofile" value={`${selRes.mainCount} / ${selRes.carrierCount}`} />
              <Stat label="Abhänger" value={selRes.hangers ?? 0} />
            </>}
          </div>
          <Steps steps={selRes.steps} formula={sel.kind === 'wand' ? ['Ständer = Anfang + Raster + Ende', 'Schrauben = Schraubreihen · (aufrunden(Höhe / Abstand) + 1)', 'Platten = aufrunden(Fläche · (1 + Zuschlag) / Plattenfläche)'] : ['Grundprofile = aufrunden(Breite / Abstand) + 1', 'Tragprofile = aufrunden(Länge / Abstand) + 1', 'Abhänger = Grundprofile · (aufrunden(Länge / Abstand) + 1)']} />
        </Card>
      )}

      {res && (
        <>
          <Card title="Einkaufsliste" className="shop-card" actions={<span className="no-print row-actions">
            <button className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>
            <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setMsg('Liste in die Zwischenablage kopiert.'); } catch { setMsg('Kopieren nicht möglich – bitte drucken oder teilen.'); } }}><Copy size={16} /> Kopieren</button>
            {typeof navigator.share === 'function' && <button className="btn" onClick={() => { navigator.share({ title, text }).catch(() => {}); }}><Share2 size={16} /> Teilen</button>}
          </span>}>
            <p className="print-only"><strong>{title}</strong></p>
            {msg && <Notice kind="ok">{msg}</Notice>}
            <p className="muted small no-print">{open === 0 ? 'Alles im Wagen.' : `${open} von ${res.items.length} Positionen offen`} – im Baumarkt antippen zum Abhaken.{checked.size > 0 && <> <button className="btn small" onClick={() => { setChecked(new Set()); writeJson(CHECK_KEY, []); }}>Haken entfernen</button></>}</p>
            {groups.map((g) => (
              <div key={g} className="shop-group">
                <h4>{g}</h4>
                <ul className="shop-list">
                  {res!.items.filter((i) => i.group === g).map((i: DryItem) => (
                    <li key={i.key} data-item={i.key} className={checked.has(i.key) ? 'got' : ''} onClick={() => toggle(i.key)}>
                      <input type="checkbox" className="no-print" checked={checked.has(i.key)} aria-label={`${i.name} im Wagen`} onChange={() => toggle(i.key)} onClick={(e) => e.stopPropagation()} />
                      <span className="shop-qty">{fmt(i.qty, 2)} <small>{i.unit}</small></span>
                      <span className="grow"><strong>{i.name}</strong><span className="muted small">{i.detail}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {res.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
            <Notice>
              Mengenermittlung für Standardaufbauten. Belegt sind Ständerachsabstand ≤ 625 mm, Tragprofilabstand ≤ 500 mm (12,5-mm-Platten) und Schraubenabstand an Wänden ≤ 250 mm; die übrigen Abstände (Decke, Abhänger, Dübel) sind übliche Vorgaben und je nach System verschieden – vor dem Bauen mit der Verarbeitungsrichtlinie des Herstellers abgleichen.
              Brand-, Schall- und Feuchteschutz nur nach geprüftem Systemaufbau; Feuchträume brauchen imprägnierte Platten. Nicht enthalten: Eckschutzschienen, Revisionsklappen, Tiefengrund, Flächenspachtel, Türzargen.
            </Notice>
          </Card>
          <SaveBar moduleId={DRYWALL_MODULE} defaultTitle={title} input={s} />
        </>
      )}
    </>
  );
}
