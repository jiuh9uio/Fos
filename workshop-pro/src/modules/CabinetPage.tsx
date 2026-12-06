import { Box as TiBox, Grip as TiGrip, Inbox as TiInbox } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LineLaserBar } from '../ui/LineLaser';
import { PositionList, SizeList } from '../ui/PositionList';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Ruler, Send } from 'lucide-react';
import { GuidedMeasure } from './GuidedMeasure';
import { NICHE_PLAN } from '../calc/guidedMeasure';
import { cabinet, type BackType, type CabinetConstruction, type CabinetInput, type CabinetResult } from '../calc/cabinet';
import { CalcError, fmt } from '../core/num';
import { fmtArea, fmtLength } from '../core/units';
import { readDraft, replaceDraft, writeDraft } from '../store/projects';
import { useSettings } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps, Tabs } from '../ui/components';
import { CabinetShop } from './CabinetShop';
import { DrawerTab, FittingsTab } from './FurnitureDetails';
import { PANEL_DEFAULTS, PANEL_MATERIALS, PANEL_MODULE, type PanelState } from './cutting/PanelPage';
import { stepTitle } from '../ui/CalcPicker';
import { Cabinet3D } from '../ui/Scenes3D';

export const CABINET_MODULE = 'moebelbau';

interface CabinetState extends CabinetInput { material: string; backMaterial: string }

const DEFAULTS: CabinetState = {
  material: 'Spanplatte beschichtet', backMaterial: 'HDF',
  width: 800, height: 2000, depth: 580, thickness: 19, backThickness: 8, shelves: 4, doors: 2,
  construction: 'seiten', backType: 'nut', grooveDepth: 8, backInset: 15, backClearance: 1,
  plinthHeight: 100, doorGapOuter: 2, doorGapBetween: 3, shelfClearance: 1, shelfSetback: 10, edgeThickness: 1,
};

/** Maßstäbliche Vorderansicht (1 Einheit = 1 mm) aus den Eingaben und den berechneten Fachbodenhöhen. */
export function CabinetSvg({ s, r }: { s: CabinetInput; r: CabinetResult }) {
  const { width: W, height: H, thickness: t, plinthHeight: hs } = s;
  const pad = Math.max(W, H) * 0.06;
  const fs = Math.max(W, H) / 40;
  const y = (h: number) => H - h; // SVG-y aus Höhe über Boden
  const through = s.construction === 'seiten';
  const door = r.parts.find((p) => p.key === 'tuer');
  return (
    <svg className="joint-svg cabinet-svg" viewBox={`${-pad - fs * 4} ${-pad} ${W + 2 * pad + fs * 4} ${H + 2 * pad + fs * 2}`} role="img" aria-label={`Vorderansicht Korpus ${W} × ${H} mm mit ${s.shelves} Fachböden und ${s.doors} Türen`}>
      {/* Seiten */}
      <rect data-part="seite" x={0} y={through ? 0 : t} width={t} height={through ? H : H - 2 * t} className="wood" />
      <rect data-part="seite" x={W - t} y={through ? 0 : t} width={t} height={through ? H : H - 2 * t} className="wood" />
      {/* Ober- und Unterboden */}
      <rect data-part="oberboden" x={through ? t : 0} y={0} width={through ? W - 2 * t : W} height={t} className="wood" />
      <rect data-part="unterboden" x={through ? t : 0} y={y(hs + t)} width={through ? W - 2 * t : W} height={t} className="wood" />
      {hs > 0 && <rect data-part="sockel" x={t} y={y(hs)} width={W - 2 * t} height={hs} className="waste" />}
      {r.shelfHeights.map((h, i) => (
        <rect key={i} data-part="fachboden" x={t + s.shelfClearance} y={y(h)} width={W - 2 * t - 2 * s.shelfClearance} height={t} className="wood" />
      ))}
      {/* Türen (gestrichelt) */}
      {door && r.doorWidths.map((dw, i) => (
        <rect key={`d${i}`} data-door x={s.doorGapOuter + r.doorWidths.slice(0, i).reduce((a, x) => a + x + s.doorGapBetween, 0)} y={s.doorGapOuter} width={dw} height={door.length} className="door" strokeDasharray={`${fs} ${fs / 2}`} />
      ))}
      <line x1={0} y1={H + pad * 0.6} x2={W} y2={H + pad * 0.6} className="dimline" />
      <text x={W / 2} y={H + pad * 0.6 + fs * 1.3} fontSize={fs} textAnchor="middle" className="dim">{fmt(W, 1)}</text>
      <line x1={-pad * 0.6} y1={0} x2={-pad * 0.6} y2={H} className="dimline" />
      <text x={-pad * 0.6 - fs * 0.4} y={H / 2} fontSize={fs} textAnchor="end" dominantBaseline="central" className="dim">{fmt(H, 1)}</text>
      {r.shelfHeights.length > 0 && !r.manualShelves && <text x={s.doors === 2 ? W / 4 + t / 2 : W / 2} y={y(hs + t + r.compartmentHeight / 2)} fontSize={fs} textAnchor="middle" dominantBaseline="central" className="dim">licht {fmt(r.compartmentHeight, 1)}</text>}
    </svg>
  );
}

type FurnitureTab = 'korpus' | 'schubkasten' | 'beschlaege';

export default function CabinetPage() {
  const [params, setParams] = useSearchParams();
  const t = params.get('teil');
  const tab: FurnitureTab = t === 'schubkasten' || t === 'beschlaege' ? t : 'korpus';
  return (
    <>
      <PageHeader moduleId={CABINET_MODULE} title="Möbelbau" subtitle="Korpusrechner mit Zuschnitt- und Einkaufsliste, Schubkästen, Lochreihen und Scharnierpositionen" />
      <LineLaserBar hint="Hängeschränke und Regale waagerecht ausrichten" />
      <Tabs<FurnitureTab> menu="Was möchtest du bauen?" tone="holz" value={tab} onChange={(v) => setParams(v === 'korpus' ? {} : { teil: v }, { replace: true })} tabs={[{ id: 'korpus', hint: 'Schrank oder Regal', icon: TiBox, label: 'Korpus' }, { id: 'schubkasten', hint: 'Eine Schublade', icon: TiInbox, label: 'Schubkasten' }, { id: 'beschlaege', hint: 'Löcher für Böden und Türen', icon: TiGrip, label: 'Lochreihe & Scharniere' }]} />
      {tab === 'korpus' && <CorpusTab />}
      {tab === 'schubkasten' && <DrawerTab />}
      {tab === 'beschlaege' && <FittingsTab />}
    </>
  );
}

/** Plattenzuschnitt-Stand aus den Korpusteilen (Korpus bzw. nur Rückwände); Säge- und Platteneinstellungen bleiben. */
export function cabinetPanelDraft(s: CabinetState, r: CabinetResult, back: boolean, current: PanelState, count = shopCount()): PanelState {
  const list = r.parts.filter((p) => (p.key === 'rueckwand') === back);
  const n = Number.isInteger(count) && count > 0 ? count : 1;
  return {
    ...PANEL_DEFAULTS, ...current,
    material: back ? s.backMaterial : s.material,
    thickness: back ? s.backThickness : s.thickness,
    // Anzahl gleicher Korpusse (Einkaufsliste) gilt auch für den Zuschnitt – sonst passen Plattenzahl und Teile nicht zusammen
    parts: list.map((p, k) => ({ id: `k${k}-${p.key}`, name: p.name, length: p.cutLength, width: p.cutWidth, qty: p.qty * n, grain: p.grain })),
  };
}
/** Anzahl gleicher Korpusse aus der Einkaufsliste des Möbelbaus */
const shopCount = () => readDraft<{ qty?: number } | null>('moebelbau-einkauf', null)?.qty ?? 1;
/** Fehlertext für Maße eines neuen Möbelstücks (null = rechnet). */
export function cabinetError(m: { width: number; height: number; depth: number; thickness: number; shelves: number; doors: number }): string | null {
  try { cabinet({ ...DEFAULTS, ...m }); return null; } catch (e) { return e instanceof CalcError ? e.message : 'Die Maße ergeben kein Möbel.'; }
}
/** Neues Möbelstück aus dem Projekt-Assistenten: Maße in den Möbelbau, Teile in den Zuschnitt; Zuschnitt läuft ab jetzt mit. */
export function startCabinet(m: { width: number; height: number; depth: number; thickness: number; shelves: number; doors: number }) {
  const st: CabinetState = { ...DEFAULTS, ...m };
  writeDraft(CABINET_MODULE, st);
  try { writeDraft(PANEL_MODULE, cabinetPanelDraft(st, cabinet(st), false, readDraft<PanelState | null>(PANEL_MODULE, null) ?? PANEL_DEFAULTS)); writeDraft(SYNC_KEY, true); } catch { /* Maße unvollständig – Zuschnitt später */ }
}
/** Merker je Projekt: Plattenzuschnitt folgt dem Korpus automatisch */
const SYNC_KEY = 'moebelbau-zuschnitt-sync';

function CorpusTab() {
  const { lengthUnit: lu } = useSettings();
  const navigate = useNavigate();
  const { state: s, patch } = useModuleState<CabinetState>(CABINET_MODULE, DEFAULTS);
  const shopQty = useModuleState<{ qty: number }>('moebelbau-einkauf', { qty: 1 }).state.qty;
  const [niche, setNiche] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  let r: CabinetResult | null = null;
  let error: string | null = null;
  try {
    r = cabinet(s);
  } catch (e) {
    if (e instanceof CalcError) error = e.message;
    else throw e;
  }

  // Zuschnitt läuft mit: ist er an den Korpus gekoppelt (Projekt-Assistent oder „an Zuschnitt übergeben“), folgt er jeder Änderung
  const sync = readDraft<boolean>(SYNC_KEY, false);
  const sig = r ? JSON.stringify([r.parts.map((p) => [p.key, p.cutLength, p.cutWidth, p.qty]), s.material, s.thickness, shopQty]) : '';
  useEffect(() => {
    if (!r || !sync) return;
    const t = window.setTimeout(() => { writeDraft(PANEL_MODULE, cabinetPanelDraft(s, r!, false, readDraft<PanelState | null>(PANEL_MODULE, null) ?? PANEL_DEFAULTS)); }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, sync]);

  /** Übergibt die Zuschnittliste als Arbeitsstand an den Plattenzuschnitt (Säge-/Platteneinstellungen bleiben erhalten). */
  const handOver = (back: boolean) => {
    if (!r) return;
    const current = readDraft<PanelState | null>(PANEL_MODULE, null) ?? PANEL_DEFAULTS;
    const next = cabinetPanelDraft(s, r, back, current);
    writeDraft(SYNC_KEY, !back);
    if (!replaceDraft(PANEL_MODULE, next, 'Teile aus dem Korpus übernommen')) {
      setSent('Übergabe fehlgeschlagen: Der lokale Speicher ist nicht verfügbar.');
      return;
    }
    navigate('/zuschnitt');
  };

  return (
    <>
      <Card title={stepTitle(1, 'Maße und Aufbau des Korpus')}>
        {niche ? <GuidedMeasure plan={NICHE_PLAN} onCancel={() => setNiche(false)} onDone={(r) => { patch({ width: r.width ?? s.width, height: r.height ?? s.height, depth: r.depth ?? s.depth }); setNiche(false); }} />
          : <p className="no-print"><button type="button" className="btn small" data-guide="nische" onClick={() => setNiche(true)}><Ruler size={15} /> Nische geführt messen</button> <span className="small muted">Für Einbauten: misst an mehreren Stellen und übernimmt das kleinste Maß – die Luft zum Einbauen ziehst du selbst ab.</span></p>}
          <div className="form-grid">
          <NumField label="Gesamtbreite B" length value={s.width} onChange={(v) => patch({ width: v })} />
          <NumField label="Gesamthöhe H" length value={s.height} onChange={(v) => patch({ height: v })} help="inkl. Sockel" />
          <NumField label="Korpustiefe T" length value={s.depth} onChange={(v) => patch({ depth: v })} help="ohne Türen" />
          <NumField label="Materialstärke" length value={s.thickness} onChange={(v) => patch({ thickness: v })} />
          <NumField label="Anzahl Fachböden" value={s.shelves} onChange={(v) => patch({ shelves: v })} />
          <NumField label="Anzahl Türen" value={s.doors} onChange={(v) => patch({ doors: v })} help="0 = offenes Regal" />
          <SelectField<CabinetConstruction> label="Konstruktionsart" value={s.construction} onChange={(v) => patch({ construction: v, ...(v === 'boeden' ? { plinthHeight: 0 } : {}) })} options={[{ value: 'seiten', label: 'Seiten durchlaufend' }, { value: 'boeden', label: 'Böden durchlaufend' }]} />
          <SelectField<BackType> label="Rückwand" value={s.backType} onChange={(v) => patch({ backType: v })} options={[{ value: 'nut', label: 'eingenutet' }, { value: 'aufgesetzt', label: 'aufgesetzt (geschraubt)' }, { value: 'ohne', label: 'ohne Rückwand' }]} />
          {s.backType !== 'ohne' && <NumField label="Rückwandstärke" length value={s.backThickness} onChange={(v) => patch({ backThickness: v })} />}
          <NumField label="Kantenstärke" length value={s.edgeThickness} onChange={(v) => patch({ edgeThickness: v })} help="0 = ohne Kantenmaterial" />
        </div>
        <details className="advanced">
          <summary>Erweiterte Einstellungen: Material, Fugen und Abstände</summary>
          <div className="form-grid">
            <label className="field"><span className="field-label">Korpusmaterial</span><input type="text" list="cab-mat" value={s.material} onChange={(e) => patch({ material: e.target.value })} /><datalist id="cab-mat">{PANEL_MATERIALS.map((m) => <option key={m} value={m} />)}</datalist></label>
            {s.backType !== 'ohne' && <label className="field"><span className="field-label">Rückwandmaterial</span><input type="text" value={s.backMaterial} onChange={(e) => patch({ backMaterial: e.target.value })} /></label>}
            {s.construction === 'seiten' && <NumField label="Sockelhöhe" length value={s.plinthHeight} onChange={(v) => patch({ plinthHeight: v })} help="0 = kein Sockel" />}
            {s.backType === 'nut' && <NumField label="Nuttiefe Rückwand" length value={s.grooveDepth} onChange={(v) => patch({ grooveDepth: v })} />}
            {s.backType === 'nut' && <NumField label="Rücksprung Rückwand" length value={s.backInset} onChange={(v) => patch({ backInset: v })} help="Abstand zur Korpus-Hinterkante" />}
            {s.backType !== 'ohne' && <NumField label={s.backType === 'nut' ? 'Luft Rückwand in der Nut' : 'Rücksprung Rückwand je Kante'} length value={s.backClearance} onChange={(v) => patch({ backClearance: v })} />}
            {s.doors > 0 && <NumField label="Türfuge außen (rundum)" length value={s.doorGapOuter} onChange={(v) => patch({ doorGapOuter: v })} />}
            {s.doors > 1 && <NumField label="Fuge zwischen Türen" length value={s.doorGapBetween} onChange={(v) => patch({ doorGapBetween: v })} />}
            {s.shelves > 0 && <NumField label="Luft Fachboden je Seite" length value={s.shelfClearance} onChange={(v) => patch({ shelfClearance: v })} />}
            {s.shelves > 0 && <NumField label="Rücksprung Fachboden vorn" length value={s.shelfSetback} onChange={(v) => patch({ shelfSetback: v })} />}
          </div>
          <p className="muted small">Fugen und Abstände sind beschlag- und herstellerabhängig – Werte laut Datenblatt der verwendeten Scharniere und Bodenträger eintragen.</p>
        </details>
        {r && <PositionList id="fachboeden" item="Fachboden" where="Oberkante des Fachbodens ab Unterkante des Möbels" note="Die Anzahl ergibt sich dann aus dieser Liste." auto={r.manualShelves ? [] : r.shelfHeights} values={s.shelfPositions} lo={s.plinthHeight + s.thickness} hi={s.height - s.thickness} onChange={(v) => patch({ shelfPositions: v })} />}
        {s.doors > 1 && <SizeList id="tueren" item="Türbreite" count={Number.isInteger(s.doors) && s.doors <= 4 ? s.doors : 0} values={s.doorWidths} result={r?.doorWidths ?? []} onChange={(v) => patch({ doorWidths: v })} />}
      </Card>

      {error && <Errors errors={[error]} />}
      {r && (
        <>
          <Card title={stepTitle(2, 'Vorschau prüfen')}>
            <div className="cabinet-layout">
              <div className="d3-pair"><div className="d3-stage no-print"><Cabinet3D s={s} r={r} /></div><CabinetSvg s={s} r={r} /></div>
              <div>
                <div className="stats">
                  <Stat primary label="Innenmaß B × H" value={`${fmtLength(r.innerWidth, lu, false)} × ${fmtLength(r.innerHeight, lu)}`} />
                  <Stat label="Nutzbare Innentiefe" value={fmtLength(r.innerDepth, lu)} />
                  {r.shelfHeights.length > 0 && <Stat primary label={r.manualShelves ? 'Lichte Fachhöhen von unten' : 'Lichte Fachhöhe'} value={r.manualShelves ? r.compartments.map((c) => fmt(c, 0)).join(' / ') + ' mm' : fmtLength(r.compartmentHeight, lu)} sub={r.manualShelves ? `${r.compartments.length} Fächer, einzeln gesetzt` : `${s.shelves + 1} Fächer, gleichmäßig`} />}
                  <Stat label={`Bedarf ${s.material}`} value={fmtArea(r.areaBoard, lu)} sub="Zuschnittfläche netto" />
                  {r.areaBack > 0 && <Stat label={`Bedarf ${s.backMaterial}`} value={fmtArea(r.areaBack, lu)} />}
                  {r.edgeLength > 0 && <Stat label="Kantenmaterial" value={`${fmt(r.edgeLength / 1000, 2)} m`} sub="netto, ohne Überstand/Verschnitt" />}
                </div>
                {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
              </div>
            </div>
            <Steps steps={r.steps} formula={['Innenbreite = B − 2 · s', 'Innenhöhe = H − Sockel − 2 · s', 'Lichte Fachhöhe = (Innenhöhe − n · s) / (n + 1)', 'Türbreite = (B − 2 · Fuge außen − (Anzahl − 1) · Fuge Mitte) / Anzahl', 'Zuschnittmaß = Fertigmaß − Kantenstärke je bekanteter Kante']} />
          </Card>

          <Card title={stepTitle(3, 'Zuschnittliste')}>
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>Teil</th><th>Stk.</th><th>Fertigmaß</th><th>Zuschnittmaß</th><th>Stärke</th><th>Hinweis</th></tr></thead>
                <tbody>
                  {r.parts.map((p) => (
                    <tr key={p.key}>
                      <td><strong>{p.name}</strong></td>
                      <td>{p.qty}</td>
                      <td>{fmtLength(p.length, lu, false)} × {fmtLength(p.width, lu)}</td>
                      <td>{fmtLength(p.cutLength, lu, false)} × {fmtLength(p.cutWidth, lu)}</td>
                      <td>{fmtLength(p.thickness, lu)}</td>
                      <td className="muted small">{p.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small">Erstes Maß = Faserrichtung (bei Seiten und Türen die Höhe, bei Böden die Breite). Bohrbilder für Beschläge sind nicht enthalten.</p>
            <div className="row-actions no-print">
              <button className="btn primary" onClick={() => handOver(false)}><Send size={16} /> Korpusteile an Zuschnitt übergeben</button>
              {r.areaBack > 0 && <button className="btn" onClick={() => handOver(true)}><Send size={16} /> Rückwand an Zuschnitt übergeben</button>}
            </div>
            {sync ? <p className="small no-print" data-cut-sync>Der Plattenzuschnitt ist an dieses Möbel gekoppelt und rechnet jede Änderung automatisch mit. <Link to="/zuschnitt">Zum Zuschnitt</Link> · <button type="button" className="btn small ghost" onClick={() => { writeDraft(SYNC_KEY, false); setSent(null); }}>Kopplung lösen</button></p>
              : <p className="muted small no-print">Die Übergabe ersetzt die Werkstückliste im Plattenzuschnitt und koppelt ihn an dieses Möbel; Rohplatten und Sägeeinstellungen dort bleiben erhalten.</p>}
            {sent && <Notice kind="error">{sent}</Notice>}
          </Card>
          <CabinetShop input={s} result={r} material={s.material} backMaterial={s.backMaterial} />
          <SaveBar moduleId={CABINET_MODULE} defaultTitle={`Korpus ${fmt(s.width, 0)} × ${fmt(s.height, 0)} × ${fmt(s.depth, 0)}`} input={s} />
        </>
      )}
      <Notice>Noch nicht enthalten: Korpusverbinder (Exzenter, Rastex u. Ä.) und Unterflur-/Systemzargen – deren Bohrbilder sind rein herstellerspezifisch.</Notice>
    </>
  );
}
