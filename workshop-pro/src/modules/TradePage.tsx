import type { CalcDef } from '../core/calcdef';
import { BAU_CALCS, DACH_CALCS, FLIESEN_CALCS, GARTEN_CALCS, MALER_CALCS, TROCKENBAU_CALCS } from '../calc/trades/bau';
import { DRUCKLUFT_CALCS, HYDRAULIK_CALCS, MECHANIK_CALCS, METALL_CALCS, SCHWEISS_CALCS, ZERSPANUNG_CALCS } from '../calc/trades/metall';
import { FENSTER_CALCS } from '../calc/trades/sonstiges';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { Notice, PageHeader, Tabs } from '../ui/components';
import { useCalcParam } from '../ui/useCalcParam';

export interface TradeTab { id: string; label: string; calcs: CalcDef[]; notice?: string }

/** Gewerke-Seite: mehrere Reiter mit je einer Rechnersammlung. Der Reiter ergibt sich aus dem gewählten Rechner. */
export function TradePage({ moduleId, title, subtitle, tabs }: { moduleId: string; title: string; subtitle: string; tabs: TradeTab[] }) {
  const { state, patch } = useModuleState<CollectionState>(moduleId, { calcId: tabs[0].calcs[0].id, values: {} });
  useCalcParam(tabs.flatMap((t) => t.calcs), (calcId) => patch({ calcId }));
  const tab = tabs.find((t) => t.calcs.some((c) => c.id === state.calcId)) ?? tabs[0];
  return (
    <>
      <PageHeader moduleId={moduleId} title={title} subtitle={subtitle} />
      <Tabs value={tab.id} onChange={(id) => patch({ calcId: tabs.find((t) => t.id === id)!.calcs[0].id })} tabs={tabs.map((t) => ({ id: t.id, label: t.label }))} />
      {tab.notice && <Notice kind="warn">{tab.notice}</Notice>}
      <CalcCollection moduleId={moduleId} calcs={tab.calcs} state={state} patch={patch} />
    </>
  );
}

export const BAU_TABS: TradeTab[] = [
  { id: 'rohbau', label: 'Rohbau', calcs: BAU_CALCS, notice: 'Mengenermittlung. Statische Nachweise, Bewehrungsplanung und Treppen nach Bauordnung sind Fachplanung und werden hier nicht ersetzt.' },
  { id: 'trockenbau', label: 'Trockenbau', calcs: TROCKENBAU_CALCS, notice: 'Mengen für Standardkonstruktionen. Brand- und Schallschutzwände nur nach dem geprüften Systemaufbau des Herstellers – Abstände und Befestigungsmittel dort entnehmen.' },
  { id: 'maler', label: 'Maler', calcs: MALER_CALCS },
  { id: 'fliesen', label: 'Fliesen & Boden', calcs: FLIESEN_CALCS },
  { id: 'dach', label: 'Dach & Fassade', calcs: DACH_CALCS },
  { id: 'fenster', label: 'Türen & Fenster', calcs: FENSTER_CALCS },
  { id: 'garten', label: 'Garten', calcs: GARTEN_CALCS },
];

export const METALL_TABS: TradeTab[] = [
  { id: 'profile', label: 'Profile & Blech', calcs: METALL_CALCS },
  { id: 'zerspanung', label: 'Zerspanung', calcs: ZERSPANUNG_CALCS, notice: 'Schnittgeschwindigkeiten und Vorschübe sind Eingaben nach Werkzeughersteller – die App hinterlegt hier keine Richtwerte.' },
  { id: 'schweissen', label: 'Schweißen', calcs: SCHWEISS_CALCS, notice: 'Mengen- und Wärmeberechnung. Die Bemessung tragender oder sicherheitsrelevanter Schweißnähte ist Fachplanung; hier gibt es keine Tragfähigkeitsaussagen.' },
  { id: 'mechanik', label: 'Mechanik', calcs: MECHANIK_CALCS },
  { id: 'hydraulik', label: 'Hydraulik', calcs: HYDRAULIK_CALCS },
  { id: 'druckluft', label: 'Druckluft', calcs: DRUCKLUFT_CALCS },
];

export function BauPage() { return <TradePage moduleId="bau" title="Bau & Ausbau" subtitle="Rohbau, Trockenbau, Maler, Fliesen, Dach, Türen und Fenster, Garten" tabs={BAU_TABS} />; }
export function MetallPage() { return <TradePage moduleId="metall" title="Metall & Mechanik" subtitle="Profilgewichte, Zerspanung, Schweißen, Mechanik, Hydraulik, Druckluft" tabs={METALL_TABS} />; }
