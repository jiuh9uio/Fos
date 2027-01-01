import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Grid2x2 } from 'lucide-react';
import { BOX_DEFAULTS, boxing, type BoxDir, type BoxFrame, type BoxInput, type BoxKind, type BoxResult } from '../calc/boxing';
import { GK_FORMATS } from '../calc/cutting/gipskarton';
import { CalcError, fmt } from '../core/num';
import { readDraft, replaceDraft, writeDraft } from '../store/projects';
import { useModuleState } from '../store/useModuleState';
import { StepLabel, stepTitle } from '../ui/CalcPicker';
import { ShopActions, ShopItems, useChecked } from '../ui/ShoppingList';
import { Card, Notice, NumField, PageHeader, SaveBar, Stat, Steps } from '../ui/components';
import { GK_DEFAULTS, GK_MODULE, type PanelState } from './cutting/PanelPage';

export const BOX_MODULE = 'verkofferung';

export const SHAPES: { kind: BoxKind; dir: BoxDir; title: string; text: string }[] = [
  { kind: 'ecke', dir: 'senkrecht', title: 'Rohr in der Ecke', text: '2 Seiten verkleiden' },
  { kind: 'wand', dir: 'senkrecht', title: 'Rohr an der Wand', text: '3 Seiten verkleiden' },
  { kind: 'ecke', dir: 'waagerecht', title: 'Unter der Decke in der Ecke', text: 'unten + vorn' },
  { kind: 'wand', dir: 'waagerecht', title: 'Unter der Decke, frei', text: 'unten + 2 Seiten' },
];

/** Querschnitt als Bild: Wand/Decke grau, Rohr, Koffer orange */
export function ShapePic({ kind, dir }: { kind: BoxKind; dir: BoxDir }) {
  // Senkrecht: Blick von oben (Wand hinten). Waagerecht: Blick von der Seite (Decke oben).
  const box = kind === 'ecke'
    ? <path d="M48 14 V40 H20" className="box-pic-board" />
    : <path d="M22 14 V40 H58 V14" className="box-pic-board" />;
  return (
    <svg viewBox="0 0 80 52" aria-hidden className="box-pic">
      {dir === 'senkrecht'
        ? <><rect x="4" y="4" width="72" height="9" className="box-pic-wall" />{kind === 'ecke' && <rect x="4" y="4" width="10" height="44" className="box-pic-wall" />}</>
        : <><rect x="4" y="4" width="72" height="9" className="box-pic-wall" />{kind === 'ecke' && <rect x="4" y="4" width="10" height="44" className="box-pic-wall" />}</>}
      <circle cx={kind === 'ecke' ? 30 : 40} cy="24" r="7" className="box-pic-pipe" />
      {box}
      {dir === 'waagerecht' && <text x="66" y="11" className="box-pic-label">Decke</text>}
    </svg>
  );
}

/** Teile der Verkofferung als Stand des Gipskarton-Zuschnitts (Reststücke und Einstellungen bleiben). */
export function boxPanelDraft(s: BoxInput, res: BoxResult, cur: PanelState): PanelState {
  return {
    ...cur, material: cur.material || GK_DEFAULTS.material, thickness: s.boardThickness,
    stocks: [...cur.stocks.filter((x) => x.remnant), { id: 'box-st', name: `Platte ${fmt(s.boardLength, 0)} × ${fmt(s.boardWidth, 0)}`, length: s.boardLength, width: s.boardWidth, qty: null, price: null, remnant: false }],
    parts: res.parts.map((p, i) => ({ ...p, id: `box${i + 1}` })),
  };
}
/** Neue Verkofferung aus dem Projekt-Assistenten: Eingaben in den Planer, Teile in den Gipskarton-Zuschnitt. */
export function startBoxing(s: BoxInput) {
  writeDraft(BOX_MODULE, s);
  try { writeDraft(GK_MODULE, boxPanelDraft(s, boxing(s), readDraft<PanelState | null>(GK_MODULE, null) ?? GK_DEFAULTS)); } catch { /* Maße unvollständig – Zuschnitt später */ }
}

function sanitize(raw: unknown, d: BoxInput): BoxInput {
  const r = (raw ?? {}) as Partial<BoxInput>;
  const out = { ...d } as BoxInput;
  for (const k of Object.keys(d) as (keyof BoxInput)[]) if (typeof r[k] === typeof d[k]) (out as unknown as Record<string, unknown>)[k] = r[k];
  return out;
}

export default function BoxingPage() {
  const navigate = useNavigate();
  const { state: s, patch } = useModuleState<BoxInput>(BOX_MODULE, BOX_DEFAULTS, sanitize);
  const [checked, toggle] = useChecked('wp.verkofferung.checked');
  const calc = useMemo((): { res: BoxResult | null; error: string | null } => {
    try { return { res: boxing(s), error: null }; } catch (e) { return { res: null, error: e instanceof CalcError ? e.message : 'Eingaben prüfen.' }; }
  }, [s]);
  const res = calc.res;
  const title = `Verkofferung ${fmt(s.width, 0)} × ${fmt(s.depth, 0)} × ${fmt(s.length, 0)} mm`;
  const setFrame = (f: BoxFrame) => patch({ frame: f, barLength: f === 'metall' ? 2750 : 3000 });
  const toCutting = () => {
    if (!res) return;
    replaceDraft(GK_MODULE, boxPanelDraft(s, res, readDraft<PanelState | null>(GK_MODULE, null) ?? GK_DEFAULTS), 'Teile aus der Verkofferung übernommen');
    navigate('/zuschnitt?art=gipskarton');
  };

  return (
    <>
      <PageHeader moduleId={BOX_MODULE} title="Verkofferung" subtitle="Rohr oder Schacht mit Gipskarton verkleiden – erst planen, dann Einkaufsliste und Zuschnitt" />

      <Card className="no-print">
        <StepLabel n={1}>Was verkleidest du?</StepLabel>
        <div className="box-shapes">
          {SHAPES.map((x) => {
            const on = s.kind === x.kind && s.dir === x.dir;
            return (
              <button key={`${x.kind}-${x.dir}`} type="button" className={`cut-art-card ${on ? 'on' : ''}`} aria-pressed={on} data-box-shape={`${x.kind}-${x.dir}`} onClick={() => patch({ kind: x.kind, dir: x.dir })}>
                <ShapePic kind={x.kind} dir={x.dir} /><strong>{x.title}</strong><span>{x.text}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="no-print">
        <StepLabel n={2}>Womit baust du das Gerüst?</StepLabel>
        <div className="thread-pick words" role="group" aria-label="Unterkonstruktion">
          <button type="button" className={`thread-chip ${s.frame === 'holz' ? 'on' : ''}`} aria-pressed={s.frame === 'holz'} data-box-frame="holz" onClick={() => setFrame('holz')}><strong>Holzlatten</strong><span>schnell, mit Akkuschrauber</span></button>
          <button type="button" className={`thread-chip ${s.frame === 'metall' ? 'on' : ''}`} aria-pressed={s.frame === 'metall'} data-box-frame="metall" onClick={() => setFrame('metall')}><strong>Metallprofile</strong><span>UW an Wand/Decke, CW an Ecken</span></button>
        </div>
      </Card>

      <Card className="no-print">
        <StepLabel n={3}>Maße (außen, fertiger Koffer)</StepLabel>
        <div className="form-grid">
          <NumField label={s.dir === 'senkrecht' ? 'Breite vorn' : 'Breite unten'} length value={s.width} onChange={(v) => patch({ width: v })} help="Außenmaß inklusive Platte" />
          <NumField label={s.dir === 'senkrecht' ? 'Tiefe (von der Wand)' : 'Höhe (von der Decke)'} length value={s.depth} onChange={(v) => patch({ depth: v })} help="Außenmaß inklusive Platte" />
          <NumField label={s.dir === 'senkrecht' ? 'Höhe (Boden bis Decke)' : 'Länge'} length value={s.length} onChange={(v) => patch({ length: v })} />
        </div>
        <p className="small muted">Tipp: Rohr plus Abstand plus Gerüst plus Platte messen. Mit Laser oder Maßband einfach ins Feld tippen und messen.</p>
        <h4 className="small">Platte</h4>
        <div className="thread-pick">
          {GK_FORMATS.map((f) => {
            const on = s.boardLength === f.length && s.boardWidth === f.width;
            return <button key={f.id} type="button" className={`thread-chip ${on ? 'on' : ''}`} aria-pressed={on} data-box-board={f.id} onClick={() => patch({ boardLength: f.length, boardWidth: f.width, boardThickness: f.thickness })}><strong>{fmt(f.length, 0)} × {fmt(f.width, 0)}</strong><span>{f.kind === 'einmann' ? 'Einmannplatte' : 'Zweimannplatte'}{f.unverified ? ' · nur Händler' : ''}</span></button>;
          })}
        </div>
        <details className="advanced">
          <summary>Lagen, Abstände, Lieferlängen</summary>
          <div className="form-grid">
            <NumField label="Plattendicke" length value={s.boardThickness} onChange={(v) => patch({ boardThickness: v })} />
            <label className="field"><span className="field-label">Lagen</span><select value={s.layers} aria-label="Lagen" onChange={(e) => patch({ layers: Number(e.target.value) === 2 ? 2 : 1 })}><option value={1}>1 Lage</option><option value={2}>2 Lagen</option></select></label>
            <NumField label="Abstand der Querstücke" length value={s.spacing} onChange={(v) => patch({ spacing: v })} help="Vorgabe 625 mm wie Ständerabstand bei 12,5-mm-Platten (Herstellerunterlagen); bei Holz Richtwert – mit dem Plattenhersteller abgleichen" />
            <NumField label="Schraubenabstand" length value={s.screwSpacing} onChange={(v) => patch({ screwSpacing: v })} help="an Wänden höchstens 250 mm laut Herstellerunterlagen" />
            {s.layers === 2 && <NumField label="Schraubenabstand innere Lage" length value={s.screwSpacingInner} onChange={(v) => patch({ screwSpacingInner: v })} />}
            <NumField label="Abstand Befestigung Wand/Decke" length value={s.anchorSpacing} onChange={(v) => patch({ anchorSpacing: v })} help="üblicher Wert, kein Tragfähigkeitsnachweis" />
            <NumField label={s.frame === 'metall' ? 'Lieferlänge CW-Profil' : 'Lieferlänge Latten'} length value={s.barLength} onChange={(v) => patch({ barLength: v })} />
            {s.frame === 'metall' && <NumField label="Lieferlänge UW-Profil" length value={s.uwLength} onChange={(v) => patch({ uwLength: v })} />}
          </div>
        </details>
      </Card>

      {calc.error && <Notice kind="error">{calc.error}</Notice>}
      {res && (
        <>
          <Card title={stepTitle(4, 'Ergebnis')}>
            <div className="stats">
              <Stat primary label="Gipskartonplatten" value={<span data-box-sheets>{res.sheets}</span>} sub={`${fmt(s.boardLength, 0)} × ${fmt(s.boardWidth, 0)} mm`} />
              <Stat primary label="Zuschnittteile" value={res.parts.reduce((a, p) => a + p.qty, 0)} sub={`${res.faces.length} Flächen`} />
              {s.frame === 'metall'
                ? <><Stat label="UW-Profile" value={res.uwBars} sub={`${fmt(s.uwLength / 1000, 2)} m`} /><Stat label="CW-Profile" value={res.bars} sub={`${fmt(s.barLength / 1000, 2)} m`} /></>
                : <Stat label="Holzlatten" value={<span data-box-bars>{res.bars}</span>} sub={`${fmt(s.barLength / 1000, 2)} m`} />}
            </div>
            <h3>Zuschnitt Gipskarton</h3>
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>Teil</th><th>Länge</th><th>Breite</th><th>Anzahl</th></tr></thead>
                <tbody>{res.parts.map((p) => <tr key={p.id} data-box-part><td>{p.name}</td><td>{fmt(p.length, 1)} mm</td><td>{fmt(p.width, 1)} mm</td><td>{p.qty}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="row-actions no-print"><button type="button" className="btn primary" data-box-to-cut onClick={toCutting}><Grid2x2 size={16} /> Im Gipskarton-Zuschnitt aufteilen</button></p>
            <div className="gk-chamfer" data-box-chamfer>
              <strong>Kanten anfasen – immer</strong>
              <p>Jede selbst geschnittene Kante leicht anfasen (etwa 45°, Hobel oder Raspel), auch an den Stößen und Ecken. Nur die ab Werk gefasste Längskante der Platte bleibt, wie sie ist.</p>
              <p className="small muted" data-box-chamfer-len>Zusammen ca. {fmt(res.chamferLength / 1000, 1)} m Schnittkante{res.chamferLengthAll !== res.chamferLength ? ` (bei ungefasster Platte ${fmt(res.chamferLengthAll / 1000, 1)} m)` : ''}. Maß der Fase und der Spachtelfuge laut Plattenhersteller.</p>
            </div>
            <p className="small muted">Dort siehst du den Schnittplan, die gefassten Kanten und welche Kanten du anfasen musst. Ein Reststück kannst du dort ausmessen – es wird zuerst verplant.</p>
            <details className="advanced">
              <summary>Gerüst ablängen ({s.frame === 'metall' ? 'Profile' : 'Latten'})</summary>
              <ul className="plain-list small">{res.frameParts.map((p, i) => <li key={i}>{p.name}: {p.qty} × {fmt(p.length, 0)} mm{s.frame === 'metall' ? ` · ${p.group === 'wand' ? 'UW' : 'CW'}` : ''}</li>)}</ul>
            </details>
            <Steps steps={res.steps} source="Abstände aus Herstellerunterlagen (Verweis DIN 18181) bzw. übliche Werte – vor der Ausführung mit dem gewählten System abgleichen" />
            {res.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <Notice>Hinter dem Koffer liegen Absperrhähne, Zähler oder Reinigungsöffnungen? Dann eine Revisionsöffnung einplanen. Mengen sind für den Einkauf – kein Nachweis für Brand-, Schall- oder Feuchteschutz und keine Aussage zur Tragfähigkeit.</Notice>
          </Card>

          <Card title="Einkaufsliste" actions={<ShopActions title={title} source="Verkofferung" items={res.items} />}>
            <ShopItems items={res.items} checked={checked} onToggle={toggle} />
          </Card>
          <SaveBar moduleId={BOX_MODULE} defaultTitle={title} input={s} />
        </>
      )}
    </>
  );
}

