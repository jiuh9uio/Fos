import { LabelShortcuts } from './print/LabelShortcuts';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList, Stethoscope } from 'lucide-react';
import { useCalcParam } from '../ui/useCalcParam';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { PageHeader, Tabs } from '../ui/components';
import { CablePanel } from './CablePanel';
import { ConnectorAdvisor } from './ConnectorAdvisor';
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
type Tab = 'test' | 'pruefung' | 'bauteil' | 'seriell' | 'rechner' | 'leitung' | 'verteiler' | 'licht' | 'verbinden' | 'nachschlagen';
const TABS: Tab[] = ['test', 'pruefung', 'bauteil', 'seriell', 'rechner', 'leitung', 'verteiler', 'licht', 'verbinden', 'nachschlagen'];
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
      <PageHeader moduleId={ELEKTRO_MODULE} title="Elektro" subtitle="Messwerte und Bauteile prüfen (i. O. / n. i. O.), Prüfprotokolle, Rechner, Leitungen, Verteiler, Lichtplaner, Klemmen, Nachschlagen" />
      <Tabs value={tab} onChange={(t) => { if (params.has('reiter')) setParams({}, { replace: true }); patch({ tab: t }); }} tabs={[{ id: 'test', label: 'Schnelltest i. O. / n. i. O.' }, { id: 'pruefung', label: 'Elektroprüfung (Protokolle)' }, { id: 'bauteil', label: 'Bauteile prüfen' }, { id: 'seriell', label: 'Schnittstelle (RS-232)' }, { id: 'rechner', label: 'Elektro-Rechner' }, { id: 'leitung', label: 'Leitungsdimensionierung' }, { id: 'verteiler', label: 'Verteiler planen' }, { id: 'licht', label: 'Lichtplaner (LED 12/24 V)' }, { id: 'verbinden', label: 'Klemmen & Crimpen' }, { id: 'nachschlagen', label: 'Nachschlagen' }]} />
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
