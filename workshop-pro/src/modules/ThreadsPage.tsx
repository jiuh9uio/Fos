import { Anchor as TiAnchor, CircleDot as TiCircleDot, Tag as TiTag, Wrench as TiWrench } from 'lucide-react';
import { TermHelp } from '../ui/TermHelp';
import { threadEngagement, threadGeometry, threadTurns } from '../calc/threads';
import { CalcError, fmt } from '../core/num';
import { COARSE_THREADS, FINE_THREADS, THREAD_CHECKED, threadLabel, type ThreadSize } from '../data/threadData';
import { useModuleState } from '../store/useModuleState';
import { useSearchParams } from 'react-router-dom';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps, Tabs } from '../ui/components';
import { AnchorsTab } from './AnchorsTab';
import { LabelsTab } from './LabelsTab';
import { ScrewsTab } from './ScrewsTab';
import { METRIC_ROWS } from '../data/screwData';
import { stepTitle } from '../ui/CalcPicker';

export const THREAD_MODULE = 'gewinde';

interface ThreadState { series: 'regel' | 'fein' | 'frei'; index: number; d: number; p: number; depth: number; drill: number }
const DEFAULTS: ThreadState = { series: 'regel', index: 8, d: 6, p: 1, depth: 12, drill: NaN };

const mm = (v: number, d = 3) => `${fmt(v, d)} mm`;
/** die gängigen Größen als große Knöpfe */
const QUICK = [3, 4, 5, 6, 8, 10, 12];

/** Schemabild: Werkstück im Schnitt mit Bohrloch, daneben die Schraube mit Steigung. Nicht maßstäblich. */
function ThreadPicture({ label, drill, pitch, d }: { label: string; drill: number; pitch: number; d: number }) {
  const hole = 34, bolt = 34 * Math.min(1.15, d / Math.max(drill, 0.1)) + 6;
  const turns = 7, top = 40, len = 132, step = len / turns;
  let teeth = '';
  for (let i = 0; i < turns; i++) { const y = top + i * step; teeth += `M${205 - bolt / 2} ${y} l-5 ${step / 2} l5 ${step / 2} M${205 + bolt / 2} ${y} l5 ${step / 2} l-5 ${step / 2} `; }
  return (
    <svg className="thread-pic" viewBox="0 0 300 210" role="img" aria-label={`Bild: Loch mit ${fmt(drill, 1)} mm bohren, dann Gewinde ${label} schneiden`}>
      <rect x="20" y="40" width="110" height="140" rx="6" className="tp-block" />
      <rect x={75 - hole / 2} y="40" width={hole} height="140" className="tp-hole" />
      <line x1={75 - hole / 2} y1="28" x2={75 + hole / 2} y2="28" className="tp-dim" markerStart="url(#tpa)" markerEnd="url(#tpa)" />
      <text x="75" y="20" textAnchor="middle" className="tp-text">Ø {fmt(drill, 1)} mm bohren</text>
      <text x="75" y="200" textAnchor="middle" className="tp-sub">Loch im Werkstück</text>
      <rect x={205 - bolt / 2} y={top} width={bolt} height={len} className="tp-bolt" />
      <path d={teeth} className="tp-teeth" />
      <rect x={205 - bolt / 2 - 10} y={top - 22} width={bolt + 20} height="22" rx="3" className="tp-head" />
      <line x1={205 + bolt / 2 + 18} y1={top + step} x2={205 + bolt / 2 + 18} y2={top + 2 * step} className="tp-dim" markerStart="url(#tpa)" markerEnd="url(#tpa)" />
      <text x={205 + bolt / 2 + 24} y={top + 1.5 * step + 4} className="tp-sub">{fmt(pitch, 2)}</text>
      <text x="205" y="200" textAnchor="middle" className="tp-text">{label}</text>
      <defs><marker id="tpa" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" className="tp-arrow" /></marker></defs>
    </svg>
  );
}

type ThreadTab = 'gewinde' | 'schrauben' | 'duebel' | 'etiketten';

export default function ThreadsPage() {
  const [params, setParams] = useSearchParams();
  const t = params.get('teil');
  const tab: ThreadTab = t === 'schrauben' || t === 'etiketten' || t === 'duebel' ? t : 'gewinde';
  return (
    <>
      <PageHeader moduleId={THREAD_MODULE} title="Gewinde & Schrauben" subtitle="Metrische Gewinde, Schrauben, Dübel- und Ankerkatalog, Etikettendruck" />
      <Tabs<ThreadTab> menu="Worum geht es?" tone="holz" value={tab} onChange={(v) => setParams(v === 'gewinde' ? {} : { teil: v }, { replace: true })} tabs={[{ id: 'gewinde', hint: 'Maße und Bohrer', icon: TiCircleDot, label: 'Gewinde' }, { id: 'schrauben', hint: 'Die passende Schraube', icon: TiWrench, label: 'Schrauben' }, { id: 'duebel', hint: 'Was hält in welcher Wand?', icon: TiAnchor, label: 'Dübel & Anker' }, { id: 'etiketten', hint: 'Sortierkästen beschriften', icon: TiTag, label: 'Etiketten drucken' }]} />
      {tab === 'gewinde' && <ThreadTabView />}
      {tab === 'schrauben' && <ScrewsTab />}
      {tab === 'duebel' && <AnchorsTab />}
      {tab === 'etiketten' && <LabelsTab />}
    </>
  );
}

function ThreadTabView() {
  const { state: s, patch } = useModuleState<ThreadState>(THREAD_MODULE, DEFAULTS, (raw, d) => ({ ...d, ...(raw as Partial<ThreadState>), drill: typeof (raw as ThreadState).drill === 'number' ? (raw as ThreadState).drill : NaN }));
  const list = s.series === 'fein' ? FINE_THREADS : COARSE_THREADS;
  const sel: ThreadSize = s.series === 'frei' ? { d: s.d, p: s.p } : list[Math.min(s.index, list.length - 1)];
  const errors: string[] = [];
  let g: ReturnType<typeof threadGeometry> | null = null;
  try {
    g = threadGeometry(sel.d, sel.p);
  } catch (e) {
    if (e instanceof CalcError) errors.push(e.message);
    else throw e;
  }
  const drill = Number.isFinite(s.drill) ? s.drill : sel.drill ?? (g ? Math.round(g.tapDrillFormula * 10) / 10 : NaN);
  let engagement: number | null = null;
  let turns: number | null = null;
  if (g) {
    try {
      engagement = threadEngagement(sel.d, sel.p, drill);
      turns = threadTurns(s.depth, sel.p);
    } catch (e) {
      if (e instanceof CalcError) errors.push(e.message);
      else throw e;
    }
  }
  const label = s.series === 'frei' ? `M${fmt(sel.d, 2)}×${fmt(sel.p, 2)}` : threadLabel(sel, s.series === 'fein');

  const quick = s.series === 'regel' ? Math.min(s.index, list.length - 1) : -1;
  const ok = g && engagement !== null && turns !== null;
  const tool = s.series === 'regel' ? METRIC_ROWS.find((m) => m.d === sel.d) : undefined;

  return (
    <>
      <Card title={stepTitle(1, 'Welches Gewinde brauchst du?')}>
        <p className="muted small" style={{ marginTop: 0 }}>Die Zahl nach dem „M“ ist der Durchmesser der Schraube in Millimetern – eine M6-Schraube ist 6 mm dick.</p>
        <div className="thread-pick" role="group" aria-label="Gewindegröße">
          {COARSE_THREADS.map((t, i) => ({ t, i })).filter(({ t }) => QUICK.includes(t.d)).map(({ t, i }) => (
            <button key={t.d} type="button" className={`thread-chip${quick === i ? ' on' : ''}`} aria-pressed={quick === i} data-thread-quick={t.d} onClick={() => patch({ series: 'regel', index: i, drill: NaN })}>
              <strong>{threadLabel(t, false)}</strong><span>{fmt(t.d, 1)} mm dick</span>
            </button>
          ))}
        </div>
        <details className="advanced" data-thread-other open={quick < 0 || !QUICK.includes(sel.d) ? true : undefined}>
          <summary>Andere Größe, Feingewinde oder eigene Maße</summary>
          <div className="form-grid">
            <SelectField label="Gewindeart" value={s.series} onChange={(v) => patch({ series: v, index: v === 'fein' ? 2 : 8, drill: NaN })} options={[{ value: 'regel', label: 'Normales Gewinde (ISO-Regelgewinde)' }, { value: 'fein', label: 'Feingewinde (feinere Rillen)' }, { value: 'frei', label: 'Eigene Maße (d und P)' }]} />
            {s.series === 'frei' ? (
              <>
                <NumField label="Durchmesser d" unit="mm" value={s.d} onChange={(v) => patch({ d: v })} />
                <NumField label="Steigung P" unit="mm" value={s.p} onChange={(v) => patch({ p: v })} />
              </>
            ) : (
              <SelectField label="Gewindegröße" value={Math.min(s.index, list.length - 1)} onChange={(v) => patch({ index: v, drill: NaN })} options={list.map((t, i) => ({ value: i, label: `${threadLabel(t, s.series === 'fein')}  (P = ${fmt(t.p, 2)} mm)` }))} />
            )}
          </div>
        </details>
        <Errors errors={errors} />
      </Card>

      {ok && g && (
        <Card title={stepTitle(2, `So schneidest du ${label}`)}>
          <div className="thread-how" data-thread-how>
            <ThreadPicture label={label} drill={drill} pitch={g.p} d={g.d} />
            <ol className="thread-steps">
              <li><span className="step-no">1</span><div><strong>Vorbohren mit <span data-thread-drill>{mm(drill, 1)}</span><TermHelp label="Kernloch" /></strong><span className="muted small">{Number.isFinite(s.drill) ? 'eigene Vorgabe' : sel.drill !== undefined ? 'Wert aus der Gewindetabelle' : 'Faustformel: Durchmesser minus Steigung'}</span></div></li>
              <li><span className="step-no">2</span><div><strong>Gewinde schneiden mit Gewindebohrer {label}</strong><span className="muted small">Gerade ansetzen, mit Schneidöl arbeiten, ab und zu ein Stück zurückdrehen, damit die Späne brechen.</span></div></li>
              <li><span className="step-no">3</span><div><strong>Steigung {mm(g.p, 2)}<TermHelp label="Steigung" /></strong><span className="muted small">So weit wandert die Schraube bei einer ganzen Umdrehung.</span></div></li>
              {tool && <li data-thread-tool><span className="step-no">4</span><div><strong>Passendes Werkzeug: Schlüssel {fmt(tool.sw, 1)}{tool.swDin ? ` (alt: ${tool.swDin})` : ''} · Inbus {fmt(tool.hex, 1)}<TermHelp label="Schlüsselweite" /></strong><span className="muted small">Durchgangsloch für die Schraube: {mm(tool.clearance, 1)} (Tabellenwert aus Fachwissen, nicht gegen die Normausgabe geprüft)</span></div></li>}
            </ol>
          </div>
          {engagement! > 100 && <Notice kind="warn">Das Loch ist kleiner als nötig – der Gewindebohrer kann abbrechen.</Notice>}
          {engagement! < 60 && <Notice kind="warn">Das Loch ist sehr groß – das Gewinde hält deutlich weniger als ein normales.</Notice>}
          <p className="small muted">Sackloch (nicht durchgehend)? Etwas tiefer bohren als das Gewinde lang werden soll – wie viel, steht beim Gewindebohrer.</p>

          <details className="advanced" data-thread-more>
            <summary>Mehr Maße für Fachleute</summary>
            <div className="form-grid">
              <NumField label="Nutzbare Gewindetiefe" unit="mm" value={s.depth} onChange={(v) => patch({ depth: v })} />
              <NumField label="Eigener Kernlochbohrer (optional)" unit="mm" allowEmpty placeholder={Number.isFinite(drill) ? fmt(drill, 2) : ''} value={s.drill} onChange={(v) => patch({ drill: v })} help="Leer = Tabellenwert bzw. d − P" />
            </div>
            <div className="stats">
              <Stat label="Flankendurchmesser d2 = D2" value={mm(g.d2)} />
              <Stat label="Kerndurchmesser Mutter D1" value={mm(g.d1)} />
              <Stat label="Kerndurchmesser Bolzen d3" value={mm(g.d3)} />
              <Stat label="Gewindetiefe Bolzen h3" value={mm(g.h3)} />
              <Stat label="Spannungsquerschnitt As" value={`${fmt(g.As, 2)} mm²`} />
              <Stat label="Steigungswinkel" value={`${fmt(g.leadAngle, 2)}°`} />
              <Stat label="Flankenüberdeckung" value={`${fmt(engagement!, 0)} %`} sub="bezogen auf H1 (Nennprofil)" />
              <Stat label="Gänge im Eingriff" value={fmt(turns!, 1)} sub={`bei ${fmt(s.depth, 1)} mm Tiefe`} />
            </div>
            <Notice>
              Nennmaße des Grundprofils ohne Toleranzen. Toleranzen (üblich 6H für Muttergewinde, 6g für Bolzengewinde) sind in ISO 965-1 festgelegt und hier nicht hinterlegt.
              Sacklöcher: Kernloch um den Anschnitt des Gewindebohrers und eine Sicherheitszugabe tiefer bohren – Angabe des Werkzeugherstellers verwenden.
              Schnittwerte für das Gewindeschneiden sind bewusst nicht hinterlegt (stark werkzeug- und werkstoffabhängig). Anzugsmomente rechnet „Metall & Mechanik“ › Anzugsmoment aus Festigkeitsklasse und Reibungszahl – Herstellerangaben haben Vorrang.
            </Notice>
            <Steps
              formula={['H = √3 / 2 · P', 'd2 = d − 0,75 · H', 'D1 = d − 1,25 · H', 'd3 = d − 17/12 · H', 'As = π / 4 · ((d2 + d3) / 2)²', 'Kernloch ≈ d − P', 'Überdeckung = (d − dK) / (d − D1) · 100 %']}
              steps={[
                `H = 0,866025 · ${fmt(g.p, 3)} = ${fmt(g.H, 4)} mm`,
                `d2 = ${fmt(g.d, 3)} − 0,75 · ${fmt(g.H, 4)} = ${fmt(g.d2, 3)} mm`,
                `D1 = ${fmt(g.d, 3)} − 1,25 · ${fmt(g.H, 4)} = ${fmt(g.d1, 3)} mm`,
                `d3 = ${fmt(g.d, 3)} − 17/12 · ${fmt(g.H, 4)} = ${fmt(g.d3, 3)} mm`,
                `As = π / 4 · ((${fmt(g.d2, 3)} + ${fmt(g.d3, 3)}) / 2)² = ${fmt(g.As, 2)} mm²`,
                `d − P = ${fmt(g.d, 3)} − ${fmt(g.p, 3)} = ${fmt(g.tapDrillFormula, 3)} mm`,
              ]}
              source="Profil nach ISO 68-1; As-Formel wie in ISO 898-1 verwendet."
            />
          </details>
        </Card>
      )}

      <details className="advanced card" data-thread-table>
        <summary>Alle Gewinde als Tabelle</summary>
        <h3>ISO-Regelgewinde</h3>
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Gewinde</th><th>Steigung P</th><th>Kernloch</th><th>Flanken-Ø d2</th><th>Kern-Ø D1</th><th>As</th></tr></thead>
            <tbody>
              {COARSE_THREADS.map((t) => {
                const x = threadGeometry(t.d, t.p);
                return <tr key={t.d}><td><strong>{threadLabel(t, false)}</strong></td><td>{fmt(t.p, 2)}</td><td>{fmt(t.drill!, 2)}</td><td>{fmt(x.d2, 3)}</td><td>{fmt(x.d1, 3)}</td><td>{fmt(x.As, x.As < 10 ? 2 : 1)} mm²</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <h3>Gebräuchliche Feingewinde</h3>
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Gewinde</th><th>Kernloch (d − P)</th><th>Flanken-Ø d2</th><th>Kern-Ø D1</th><th>As</th></tr></thead>
            <tbody>
              {FINE_THREADS.map((t) => {
                const x = threadGeometry(t.d, t.p);
                return <tr key={`${t.d}-${t.p}`}><td><strong>{threadLabel(t, true)}</strong></td><td>{fmt(t.d - t.p, 2)}</td><td>{fmt(x.d2, 3)}</td><td>{fmt(x.d1, 3)}</td><td>{fmt(x.As, 1)} mm²</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">
          Alle Maße in mm. Durchmesser-Steigungs-Reihen nach ISO 261 / DIN 13, Kernlochbohrer als gebräuchliche Tabellenwerte (DIN 336); d2, D1 und As sind aus ISO 68-1 berechnet.
          Stand der Prüfung: {THREAD_CHECKED}. Normen können geändert werden – für verbindliche Anwendungen die aktuelle Ausgabe beim Normenherausgeber (DIN Media / ISO) beziehen.
        </p>
      </details>

      <SaveBar moduleId={THREAD_MODULE} defaultTitle={`Gewinde ${label}`} input={s} />
    </>
  );
}
