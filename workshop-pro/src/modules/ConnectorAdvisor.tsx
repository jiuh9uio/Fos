import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plug, Plus, ShoppingCart, Wrench } from 'lucide-react';
import { adviseConnector, CONDUCTOR_TEXT, CRIMP_KIND, CROSS_SECTIONS, crimpColors, ferruleColor, type Conductor, type CrimpKind, type Job, type Suggestion, type Swatch } from '../calc/connectors';
import { CalcError } from '../core/num';
import { addListItem, createShopList, FREE_SOURCE, shoppingStore } from '../store/shopping';
import { settingsStore } from '../store/settings';
import { useModuleState } from '../store/useModuleState';
import { Card, Notice, SaveBar } from '../ui/components';
import { reward } from '../ui/reward';
import './connectors.css';

export const CONNECTOR_MODULE = 'klemmen';
export const CONNECTOR_LIST_TITLE = 'Elektro-Kleinteile (Klemmen & Crimpen)';
interface State { mm2: number; conductor: Conductor; job: Job; count: number; twin: boolean; crimp: CrimpKind }
const DEFAULTS: State = { mm2: 1.5, conductor: 'fein', job: 'klemme', count: 2, twin: false, crimp: 'ring' };
const JOBS: { id: Job; title: string; text: string }[] = [
  { id: 'klemme', title: 'In eine Klemme stecken', text: 'Gerät, Steckdose, Schalter, Reihenklemme' },
  { id: 'verbinden', title: 'Leitungen verbinden', text: 'Mehrere Adern in der Dose zusammenklemmen' },
  { id: 'crimp', title: 'Kabelschuh / Quetschverbinder', text: 'Ringöse, Flachstecker, Stoßverbinder' },
];
const mm = (q: number) => `${String(q).replace('.', ',')} mm²`;

/** Kleine Teile-Skizze in der richtigen Farbe. */
export function PartPic({ s, crimp }: { s: Suggestion; crimp: CrimpKind }) {
  const c = s.color?.hex ?? '#9aa3ad';
  if (s.id === 'aeh') return (
    <svg viewBox="0 0 120 40" className="cn-pic" aria-hidden><rect x="4" y="16" width="26" height="8" rx="2" fill="#6d4c41" /><path className="edge" d="M30 10 h22 l6 6 v8 l-6 6 h-22 z" fill={c} /><rect x="58" y="15" width="46" height="10" rx="1" fill="#c9cdd2" stroke="#0003" /><path d="M104 15 h10 M104 18 h12 M104 22 h12 M104 25 h10" stroke="#b87333" strokeWidth="1.4" /></svg>
  );
  if (s.id === 'blank') return (
    <svg viewBox="0 0 120 40" className="cn-pic" aria-hidden><rect x="4" y="13" width="64" height="14" rx="4" fill="#5b8def" /><rect x="68" y="17" width="46" height="6" rx="3" fill="#b87333" /></svg>
  );
  if (s.id === '221') return (
    <svg viewBox="0 0 120 40" className="cn-pic" aria-hidden><rect x="10" y="8" width="100" height="26" rx="4" fill="#e8f1ff55" stroke="#8aa" />{[0, 1, 2, 3, 4].slice(0, Number(/(\d)-Leiter/.exec(s.title)?.[1] ?? 3)).map((k) => <rect key={k} x={16 + k * 19} y="2" width="14" height="14" rx="2" fill={c} stroke="#0003" />)}</svg>
  );
  if (s.id === '2273') return (
    <svg viewBox="0 0 120 40" className="cn-pic" aria-hidden><rect x="14" y="6" width="92" height="28" rx="4" fill="#e8f1ff55" stroke="#8aa" /><rect x="14" y="6" width="22" height="28" rx="4" fill={c} stroke="#0003" />{[0, 1, 2, 3].map((k) => <circle key={k} cx={50 + k * 15} cy="20" r="4" fill="#fff8" stroke="#8aa" />)}</svg>
  );
  if (s.id === 'crimp') {
    const head = crimp === 'ring' ? <circle cx="98" cy="20" r="11" fill="none" stroke="#c9cdd2" strokeWidth="6" />
      : crimp === 'gabel' ? <path d="M86 12 h18 v5 h-12 v6 h12 v5 h-18 z" fill="#c9cdd2" />
      : crimp === 'flach' ? <rect x="84" y="13" width="26" height="14" rx="2" fill="#c9cdd2" />
      : crimp === 'stift' ? <rect x="84" y="17" width="30" height="6" rx="3" fill="#c9cdd2" />
      : <><path d="M82 10 h18 l6 6 v8 l-6 6 h-18 z" fill={c} stroke="#0003" /><rect x="106" y="16" width="10" height="8" fill="#6d4c41" /></>;
    return (<svg viewBox="0 0 120 40" className="cn-pic" aria-hidden><rect x="4" y="16" width="34" height="8" rx="2" fill="#6d4c41" /><path className="edge" d="M38 10 h38 l8 6 v8 l-8 6 h-38 z" fill={c} />{head}</svg>);
  }
  return <svg viewBox="0 0 120 40" className="cn-pic" aria-hidden><rect x="4" y="14" width="80" height="12" rx="3" fill="#9aa3ad" /></svg>;
}

const Dot = ({ c }: { c?: Swatch }) => (c ? <span className="cn-dot" style={{ background: c.hex }} title={c.name} /> : null);

/** Klemmen & Crimpen: Querschnitt + Leiterart + Vorhaben → passende Hülse, Klemme oder Kabelschuh mit Farbe. */
export function ConnectorAdvisor() {
  const { state: s, patch } = useModuleState<State>(CONNECTOR_MODULE, DEFAULTS, (raw, d) => {
    const r = (raw ?? {}) as Partial<State>;
    return {
      mm2: CROSS_SECTIONS.includes(r.mm2 as never) ? (r.mm2 as number) : d.mm2,
      conductor: r.conductor === 'starr' || r.conductor === 'fein' ? r.conductor : d.conductor,
      job: r.job === 'klemme' || r.job === 'verbinden' || r.job === 'crimp' ? r.job : d.job,
      count: Number.isInteger(r.count) && (r.count as number) >= 2 && (r.count as number) <= 12 ? (r.count as number) : d.count,
      twin: r.twin === true,
      crimp: r.crimp && r.crimp in CRIMP_KIND ? r.crimp : d.crimp,
    };
  });
  const [shopped, setShopped] = useState<{ id: string; names: string[] } | null>(null);
  const res = useMemo(() => {
    try { return { value: adviseConnector({ mm2: s.mm2, conductor: s.conductor, job: s.job, count: s.count, twin: s.twin, crimp: s.crimp }) }; } catch (e) { return { error: e instanceof CalcError ? e.message : 'Eingaben prüfen.' }; }
  }, [s]);
  const toList = (sg: Suggestion) => {
    if (!sg.catalog) return;
    const lists = shoppingStore.get();
    const list = lists.find((l) => l.title === CONNECTOR_LIST_TITLE && l.source === FREE_SOURCE) ?? createShopList(CONNECTOR_LIST_TITLE, { projectId: settingsStore.get().activeProjectId ?? null });
    const name = sg.catalog.size ? `${sg.catalog.name} ${sg.catalog.size}` : sg.catalog.name;
    const qty = sg.count ?? 1;
    addListItem(list.id, { name, qty, unit: 'Packung', group: 'Elektro', detail: `für ${mm(s.mm2)}, ${CONDUCTOR_TEXT[s.conductor].title.toLowerCase()}` });
    const names = [`${qty} Packung ${name}`];
    if (sg.tool) { const tool = sg.tool.replace(/\s*\(.*\)$/, ''); addListItem(list.id, { name: tool, qty: 1, unit: 'Stück', group: 'Elektro', detail: 'falls noch keine vorhanden' }); names.push(`Werkzeug: ${tool}`); }
    setShopped({ id: list.id, names });
    reward('tick', 'Auf dem Einkaufszettel');
  };

  return (
    <div className="cn" data-connector>
      <Card>
        <div className="cn-sec">
          <span className="field-label">1. Welcher Querschnitt?</span>
          <div className="cn-cross" role="group" aria-label="Leiterquerschnitt">
            {CROSS_SECTIONS.map((q) => (
              <button key={q} type="button" className={`choice-btn ${s.mm2 === q ? 'on' : ''}`} aria-pressed={s.mm2 === q} data-mm2={q} onClick={() => patch({ mm2: q })}>
                {mm(q)}<span className="cn-dots">{s.job === 'crimp' ? crimpColors(q).map((c) => <Dot key={c.name} c={c} />) : s.conductor === 'fein' && s.job === 'klemme' ? <Dot c={ferruleColor(q)} /> : null}</span>
              </button>
            ))}
          </div>
          <p className="small muted">Steht auf der Leitung, z. B. „3G1,5“ = 3 Adern mit je 1,5 mm².</p>
        </div>
        <div className="cn-sec">
          <span className="field-label">2. Was für ein Leiter?</span>
          <div className="cn-tiles" role="group" aria-label="Leiterart">
            {(['starr', 'fein'] as Conductor[]).map((c) => (
              <button key={c} type="button" className={`cn-tile ${s.conductor === c ? 'on' : ''}`} aria-pressed={s.conductor === c} data-conductor={c} onClick={() => patch({ conductor: c })}>
                <svg viewBox="0 0 60 20" aria-hidden className="cn-wire">{c === 'starr' ? <rect x="2" y="7" width="56" height="6" rx="3" fill="#b87333" /> : [4, 7, 10, 13, 16].map((y) => <path key={y} d={`M2 ${y} C 20 ${y - 2}, 40 ${y + 2}, 58 ${y}`} stroke="#b87333" strokeWidth="1.6" fill="none" />)}</svg>
                <strong>{CONDUCTOR_TEXT[c].title}</strong><span className="small muted">{CONDUCTOR_TEXT[c].text}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="cn-sec">
          <span className="field-label">3. Was hast du vor?</span>
          <div className="cn-tiles three" role="group" aria-label="Vorhaben">
            {JOBS.map((j) => (
              <button key={j.id} type="button" className={`cn-tile ${s.job === j.id ? 'on' : ''}`} aria-pressed={s.job === j.id} data-job={j.id} onClick={() => patch({ job: j.id })}>
                <strong>{j.title}</strong><span className="small muted">{j.text}</span>
              </button>
            ))}
          </div>
          {s.job === 'verbinden' && (
            <div className="cn-count" role="group" aria-label="Anzahl Leiter">
              <span className="small muted">Wie viele Adern kommen zusammen?</span>
              <button type="button" className="btn small" aria-label="Weniger Adern" disabled={s.count <= 2} onClick={() => patch({ count: s.count - 1 })}>−</button>
              <strong data-count>{s.count}</strong>
              <button type="button" className="btn small" aria-label="Mehr Adern" disabled={s.count >= 12} onClick={() => patch({ count: s.count + 1 })}>+</button>
            </div>
          )}
          {s.job === 'klemme' && s.conductor === 'fein' && (
            <label className="cn-check"><input type="checkbox" checked={s.twin} onChange={(e) => patch({ twin: e.target.checked })} /> <span className="small">Zwei Adern in dieselbe Klemmstelle</span></label>
          )}
          {s.job === 'crimp' && (
            <div className="choice-row compact" role="group" aria-label="Art des Kabelschuhs">
              {(Object.keys(CRIMP_KIND) as CrimpKind[]).map((k) => <button key={k} type="button" className={`choice-btn ${s.crimp === k ? 'on' : ''}`} aria-pressed={s.crimp === k} data-crimp={k} onClick={() => patch({ crimp: k })}>{CRIMP_KIND[k]}</button>)}
            </div>
          )}
        </div>
      </Card>

      {res.error && <Notice kind="error">{res.error}</Notice>}
      {res.value && (
        <Card title={<><Plug size={18} /> Das nimmst du</>}>
          <div className="cn-results">
            {res.value.suggestions.map((sg) => (
              <div key={sg.id} className={`cn-res ${sg.rank}`} data-suggestion={sg.id}>
                <PartPic s={sg} crimp={s.crimp} />
                <div className="grow">
                  <span className="cn-rank small">{sg.rank === 'empfohlen' ? 'Nimm das' : 'Geht auch'}</span>
                  <strong className="cn-title">{sg.color && <Dot c={sg.color} />}{sg.alt && <Dot c={sg.alt} />}{sg.title}</strong>
                  <p className="small">{sg.text}</p>
                  {sg.tool && <p className="small muted"><Wrench size={13} /> {sg.tool}</p>}
                </div>
                {sg.catalog && <button type="button" className="btn" onClick={() => toList(sg)}><Plus size={15} /> Auf den Zettel</button>}
              </div>
            ))}
          </div>
          {res.value.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
          {res.value.notes.length > 0 && <ul className="small cn-notes">{res.value.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          {shopped && <p className="small" data-shopped><ShoppingCart size={14} /> Auf der Liste „{CONNECTOR_LIST_TITLE}“: {shopped.names.join(' · ')} – <Link to={`/einkauf?liste=${shopped.id}`}>zum Einkaufszettel</Link></p>}
          <p className="small muted">Farben und Bereiche nach Herstellerangaben (u. a. WAGO-Datenblätter, Farbreihe der Aderendhülsen nach DIN 46228-4) – auf der Packung bzw. im Datenblatt steht, was gilt. Vor dem Arbeiten freischalten und Spannungsfreiheit feststellen.</p>
        </Card>
      )}
      <SaveBar moduleId={CONNECTOR_MODULE} defaultTitle="Klemmen & Crimpen" input={s} />
    </div>
  );
}
