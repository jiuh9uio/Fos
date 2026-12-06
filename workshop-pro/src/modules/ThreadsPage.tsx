import { Anchor as TiAnchor, CircleDot as TiCircleDot, Tag as TiTag, Wrench as TiWrench } from 'lucide-react';
import { threadEngagement, threadGeometry, threadTurns } from '../calc/threads';
import { CalcError, fmt } from '../core/num';
import { COARSE_THREADS, FINE_THREADS, THREAD_CHECKED, threadLabel, type ThreadSize } from '../data/threadData';
import { useModuleState } from '../store/useModuleState';
import { useSearchParams } from 'react-router-dom';
import { Card, Errors, Notice, NumField, PageHeader, SaveBar, SelectField, Stat, Steps, Tabs } from '../ui/components';
import { AnchorsTab } from './AnchorsTab';
import { LabelsTab } from './LabelsTab';
import { ScrewsTab } from './ScrewsTab';
import { stepTitle } from '../ui/CalcPicker';

export const THREAD_MODULE = 'gewinde';

interface ThreadState { series: 'regel' | 'fein' | 'frei'; index: number; d: number; p: number; depth: number; drill: number }
const DEFAULTS: ThreadState = { series: 'regel', index: 8, d: 6, p: 1, depth: 12, drill: NaN };

const mm = (v: number, d = 3) => `${fmt(v, d)} mm`;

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

  return (
    <>
      <Card title={stepTitle(1, 'Gewinde wählen')}>
        <div className="form-grid">
          <SelectField label="Gewindeart" value={s.series} onChange={(v) => patch({ series: v, index: v === 'fein' ? 2 : 8, drill: NaN })} options={[{ value: 'regel', label: 'ISO-Regelgewinde' }, { value: 'fein', label: 'ISO-Feingewinde' }, { value: 'frei', label: 'Freie Eingabe (d und P)' }]} />
          {s.series === 'frei' ? (
            <>
              <NumField label="Nenndurchmesser d" unit="mm" value={s.d} onChange={(v) => patch({ d: v })} />
              <NumField label="Steigung P" unit="mm" value={s.p} onChange={(v) => patch({ p: v })} />
            </>
          ) : (
            <SelectField label="Gewindegröße" value={Math.min(s.index, list.length - 1)} onChange={(v) => patch({ index: v, drill: NaN })} options={list.map((t, i) => ({ value: i, label: `${threadLabel(t, s.series === 'fein')}  (P = ${fmt(t.p, 2)} mm)` }))} />
          )}
          <NumField label="Nutzbare Gewindetiefe" unit="mm" value={s.depth} onChange={(v) => patch({ depth: v })} />
          <NumField label="Kernlochbohrer (optional)" unit="mm" allowEmpty placeholder={Number.isFinite(drill) ? fmt(drill, 2) : ''} value={s.drill} onChange={(v) => patch({ drill: v })} help="Leer = Tabellenwert bzw. d − P" />
        </div>
        <Errors errors={errors} />
        {g && engagement !== null && turns !== null && (
          <>
            <div className="stats">
              <Stat primary label={`Kernlochbohrer ${label}`} value={mm(drill, 2)} sub={Number.isFinite(s.drill) ? 'eigene Vorgabe' : sel.drill !== undefined ? 'Tabellenwert' : 'Faustformel d − P'} />
              <Stat primary label="Steigung P" value={mm(g.p, 2)} />
              <Stat label="Flankendurchmesser d2 = D2" value={mm(g.d2)} />
              <Stat label="Kerndurchmesser Mutter D1" value={mm(g.d1)} />
              <Stat label="Kerndurchmesser Bolzen d3" value={mm(g.d3)} />
              <Stat label="Gewindetiefe Bolzen h3" value={mm(g.h3)} />
              <Stat label="Spannungsquerschnitt As" value={`${fmt(g.As, 2)} mm²`} />
              <Stat label="Steigungswinkel" value={`${fmt(g.leadAngle, 2)}°`} />
              <Stat label="Flankenüberdeckung" value={`${fmt(engagement, 0)} %`} sub="bezogen auf H1 (Nennprofil)" />
              <Stat label="Gänge im Eingriff" value={fmt(turns, 1)} sub={`bei ${fmt(s.depth, 1)} mm Tiefe`} />
            </div>
            {engagement > 100 && <Notice kind="warn">Das Kernloch ist kleiner als der Nenn-Kerndurchmesser D1 – erhöhte Bruchgefahr für den Gewindebohrer.</Notice>}
            {engagement < 60 && <Notice kind="warn">Geringe Flankenüberdeckung – das Gewinde trägt deutlich weniger als ein Normgewinde.</Notice>}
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
          </>
        )}
      </Card>

      <Card title="Tabelle ISO-Regelgewinde">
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
      </Card>

      <SaveBar moduleId={THREAD_MODULE} defaultTitle={`Gewinde ${label}`} input={s} />
    </>
  );
}
