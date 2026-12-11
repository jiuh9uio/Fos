import { PenTool as TiPenTool, BookOpen as TiBookOpen, Cable as TiCable, Calculator as TiCalculator, CheckCircle2 as TiCheckCircle2, ClipboardList as TiClipboardList, LayoutGrid as TiLayoutGrid, Lightbulb as TiLightbulb, Link2 as TiLink2, Ruler as TiRuler, Search as TiSearch, ToggleRight as TiToggleRight } from 'lucide-react';
import { LabelShortcuts } from './print/LabelShortcuts';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList, Stethoscope } from 'lucide-react';
import { useCalcParam } from '../ui/useCalcParam';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { PageHeader, Tabs } from '../ui/components';
import { CablePanel } from './CablePanel';
import { ConnectorAdvisor } from './ConnectorAdvisor';
import { ElektroSwitches } from './ElektroSwitches';
import { ElektroSchematic } from './ElektroSchematic';
import { ElektroBoard } from './ElektroBoard';
import { ElektroLight } from './ElektroLight';
import { ElektroLookup } from './ElektroLookup';
import { ElektroParts } from './ElektroParts';
import { ElektroTest } from './ElektroTest';
import { SerialMonitor } from './SerialMonitor';
import InspectionPage from './InspectionPage';
import { ElectroInfo, TECH_SETS } from './TechnikPage';

/** Eigenständiges Elektro-Modul: Schnelltest, Rechner, Leitungen, Klemmen – vorher Reiter in der Haustechnik. */
export const ELEKTRO_MODULE = 'elektro';
type Tab = 'test' | 'pruefung' | 'bauteil' | 'seriell' | 'rechner' | 'leitung' | 'verteiler' | 'licht' | 'verbinden' | 'schalter' | 'schaltplan' | 'nachschlagen';
const TABS: Tab[] = ['test', 'pruefung', 'bauteil', 'seriell', 'rechner', 'leitung', 'verteiler', 'licht', 'verbinden', 'schalter', 'schaltplan', 'nachschlagen'];
/** „Einfach“ zeigt nur, was man im Haus ohne Prüfgerät braucht; „Alle Werkzeuge“ alles für die Fachkraft. */
const SIMPLE_TABS: Tab[] = ['test', 'schalter', 'schaltplan', 'licht', 'verbinden', 'rechner', 'nachschlagen'];
interface ElektroState extends CollectionState { tab: Tab; mode?: 'einfach' | 'alle' }
const CALCS = TECH_SETS.elektro;
const DEFAULTS: ElektroState = { tab: 'test', calcId: CALCS[0].id, values: {}, mode: 'einfach' };

export default function ElektroPage() {
  const { state, patch } = useModuleState<ElektroState>(ELEKTRO_MODULE, DEFAULTS);
  const [params, setParams] = useSearchParams();
  useCalcParam(CALCS, (calcId, values) => patch({ calcId, tab: 'rechner', ...(values ? { values: { ...state.values, [calcId]: values } } : {}) }));
  const wanted = params.get('reiter') as Tab | null;
  const tab: Tab = wanted && TABS.includes(wanted) ? wanted : TABS.includes(state.tab) ? state.tab : 'test';
  const calcId = CALCS.some((c) => c.id === state.calcId) ? state.calcId : CALCS[0].id;
  return (
    <>
      <PageHeader moduleId={ELEKTRO_MODULE} title="Elektro" subtitle="Messwerte und Bauteile prüfen (i. O. / n. i. O.), Prüfprotokolle, Rechner, Leitungen, Verteiler, Lichtplaner, Klemmen, Nachschlagen" />
      <div className="choice-row no-print" role="group" aria-label="Ansicht" data-elektro-mode>
        <button type="button" className={`choice-btn ${state.mode !== 'alle' ? 'on' : ''}`} aria-pressed={state.mode !== 'alle'} data-mode="einfach" onClick={() => patch({ mode: 'einfach' })}>Einfach</button>
        <button type="button" className={`choice-btn ${state.mode === 'alle' ? 'on' : ''}`} aria-pressed={state.mode === 'alle'} data-mode="alle" onClick={() => patch({ mode: 'alle' })}>Alle Werkzeuge (Fachkraft)</button>
      </div>
      <Tabs menu="Was möchtest du machen?" tone="bau" value={tab} onChange={(t) => { if (params.has('reiter')) setParams({}, { replace: true }); patch({ tab: t as Tab }); }} tabs={([{ id: 'test', hint: 'Ist es in Ordnung oder nicht?', icon: TiCheckCircle2, label: 'Schnelltest: in Ordnung?' }, { id: 'pruefung', hint: 'Messwerte aufschreiben und drucken', icon: TiClipboardList, label: 'Prüfprotokolle' }, { id: 'bauteil', hint: 'Ein einzelnes Teil testen', icon: TiSearch, label: 'Bauteile prüfen' }, { id: 'seriell', hint: 'Geräte am seriellen Anschluss', icon: TiCable, label: 'Serielle Geräte' }, { id: 'rechner', hint: 'Strom, Leistung, Widerstand', icon: TiCalculator, label: 'Elektro-Rechner' }, { id: 'leitung', hint: 'Welches Kabel für welche Länge?', icon: TiRuler, label: 'Kabel auslegen' }, { id: 'verteiler', hint: 'Sicherungskasten planen', icon: TiLayoutGrid, label: 'Verteiler planen' }, { id: 'licht', hint: 'LED-Streifen und Netzteil', icon: TiLightbulb, label: 'LED-Licht planen' }, { id: 'verbinden', hint: 'Die passende Verbindung finden', icon: TiLink2, label: 'Klemmen & Crimpen' }, { id: 'schalter', hint: 'Aus-, Wechsel-, Kreuz- und Tasterschaltung', icon: TiToggleRight, label: 'Lichtschalter anschließen' }, { id: 'schaltplan', hint: 'Eigene Lichtschaltung bauen und ausprobieren', icon: TiPenTool, label: 'Schaltplan zeichnen' }, { id: 'nachschlagen', hint: 'Farben, Schutzarten, Tabellen', icon: TiBookOpen, label: 'Nachschlagen' }]).filter((x) => state.mode === 'alle' || SIMPLE_TABS.includes(x.id as Tab) || x.id === tab)} />
      {tab === 'test' && <ElektroTest />}
      {tab === 'pruefung' && <InspectionPage />}
      {tab === 'bauteil' && <ElektroParts />}
      {tab === 'seriell' && <SerialMonitor />}
      {tab === 'rechner' && <><CalcCollection moduleId={ELEKTRO_MODULE} calcs={CALCS} state={{ ...state, calcId }} patch={patch} /></>}
      {tab === 'leitung' && <CablePanel />}
      {tab === 'verteiler' && <ElektroBoard />}
      {tab === 'licht' && <ElektroLight />}
      {tab === 'nachschlagen' && <ElektroLookup />}
      {tab === 'verbinden' && <ConnectorAdvisor />}
      {tab === 'schalter' && <ElektroSwitches />}
      {tab === 'schaltplan' && <ElektroSchematic />}
      {tab === 'leitung' && <LabelShortcuts cat="Elektro" sub="kabel" title="Kabel beschriften" />}
      {tab === 'verteiler' && <LabelShortcuts cat="Elektro" sub="verteiler" title="Verteiler und Stromkreise beschriften" />}
      {(tab === 'licht' || tab === 'verbinden') && <LabelShortcuts cat="Elektro" sub="dosen" title="Schalter und Steckdosen beschriften" />}
      {(tab === 'rechner' || tab === 'leitung') && <ElectroInfo />}
      <p className="row-actions no-print">
        {tab !== 'pruefung' && <Link className="btn small" to="/elektro?reiter=pruefung"><ClipboardList size={15} /> Messprotokoll zum Drucken</Link>}
        <Link className="btn small" to="/diagnose"><Stethoscope size={15} /> Fehlersuche Strom</Link>
      </p>
    </>
  );
}
