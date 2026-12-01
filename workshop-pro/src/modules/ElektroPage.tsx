import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList, Stethoscope } from 'lucide-react';
import { useCalcParam } from '../ui/useCalcParam';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { PageHeader, SaveBar, Tabs } from '../ui/components';
import { CablePanel } from './CablePanel';
import { ConnectorAdvisor } from './ConnectorAdvisor';
import { ElektroLight } from './ElektroLight';
import { ElektroParts } from './ElektroParts';
import { ElektroTest } from './ElektroTest';
import { SerialMonitor } from './SerialMonitor';
import { ElectroInfo, TECH_SETS } from './TechnikPage';

/** Eigenständiges Elektro-Modul: Schnelltest, Rechner, Leitungen, Klemmen – vorher Reiter in der Haustechnik. */
export const ELEKTRO_MODULE = 'elektro';
type Tab = 'test' | 'bauteil' | 'seriell' | 'rechner' | 'leitung' | 'licht' | 'verbinden';
const TABS: Tab[] = ['test', 'bauteil', 'seriell', 'rechner', 'leitung', 'licht', 'verbinden'];
interface ElektroState extends CollectionState { tab: Tab }
const CALCS = TECH_SETS.elektro;
const DEFAULTS: ElektroState = { tab: 'test', calcId: CALCS[0].id, values: {} };

export default function ElektroPage() {
  const { state, patch } = useModuleState<ElektroState>(ELEKTRO_MODULE, DEFAULTS);
  const [params, setParams] = useSearchParams();
  useCalcParam(CALCS, (calcId) => patch({ calcId, tab: 'rechner' }));
  const wanted = params.get('reiter') as Tab | null;
  const tab: Tab = wanted && TABS.includes(wanted) ? wanted : TABS.includes(state.tab) ? state.tab : 'test';
  const calcId = CALCS.some((c) => c.id === state.calcId) ? state.calcId : CALCS[0].id;
  return (
    <>
      <PageHeader moduleId={ELEKTRO_MODULE} title="Elektro" subtitle="Messwerte und Bauteile prüfen (i. O. / n. i. O.), Rechner, Leitungen, Lichtplaner, Klemmen" />
      <Tabs value={tab} onChange={(t) => { if (params.has('reiter')) setParams({}, { replace: true }); patch({ tab: t }); }} tabs={[{ id: 'test', label: 'Schnelltest i. O. / n. i. O.' }, { id: 'bauteil', label: 'Bauteile prüfen' }, { id: 'seriell', label: 'Schnittstelle (RS-232)' }, { id: 'rechner', label: 'Elektro-Rechner' }, { id: 'leitung', label: 'Leitungsdimensionierung' }, { id: 'licht', label: 'Lichtplaner (LED 12/24 V)' }, { id: 'verbinden', label: 'Klemmen & Crimpen' }]} />
      {tab === 'test' && <ElektroTest />}
      {tab === 'bauteil' && <ElektroParts />}
      {tab === 'seriell' && <SerialMonitor />}
      {tab === 'rechner' && <><CalcCollection moduleId={ELEKTRO_MODULE} calcs={CALCS} state={{ ...state, calcId }} patch={patch} /><SaveBar moduleId={ELEKTRO_MODULE} defaultTitle={CALCS.find((c) => c.id === calcId)?.title ?? 'Elektro'} input={{ ...state, calcId, tab: 'rechner' }} /></>}
      {tab === 'leitung' && <CablePanel />}
      {tab === 'licht' && <ElektroLight />}
      {tab === 'verbinden' && <ConnectorAdvisor />}
      {(tab === 'rechner' || tab === 'leitung') && <ElectroInfo />}
      <p className="row-actions no-print">
        <Link className="btn small" to="/pruefung"><ClipboardList size={15} /> Messprotokoll zum Drucken</Link>
        <Link className="btn small" to="/diagnose"><Stethoscope size={15} /> Fehlersuche Strom</Link>
      </p>
    </>
  );
}
