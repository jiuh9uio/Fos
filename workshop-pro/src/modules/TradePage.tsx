import { BrickWall, Calculator, Cog, DoorOpen, Droplets, Flame, Grid2x2, Home, Leaf, PaintRoller, Settings2, SquareStack, Wind, type LucideIcon } from 'lucide-react';

/** Bild je Reiter – damit man das Thema auf einen Blick erkennt */
const TAB_ICON: Record<string, LucideIcon> = { rohbau: BrickWall, maler: PaintRoller, fliesen: Grid2x2, dach: Home, fenster: DoorOpen, garten: Leaf, profile: SquareStack, zerspanung: Settings2, schweissen: Flame, mechanik: Cog, hydraulik: Droplets, druckluft: Wind };
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { CalcDef } from '../core/calcdef';
import { AUSBAU_CALCS } from '../calc/technik';
import { BAU_CALCS, DACH_CALCS, FLIESEN_CALCS, GARTEN_CALCS, MALER_CALCS, TROCKENBAU_CALCS } from '../calc/trades/bau';
import { DRUCKLUFT_CALCS, HYDRAULIK_CALCS, MECHANIK_CALCS, METALL_CALCS, SCHWEISS_CALCS, ZERSPANUNG_CALCS } from '../calc/trades/metall';
import { FENSTER_CALCS } from '../calc/trades/sonstiges';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { Notice, PageHeader, SaveBar, Tabs } from '../ui/components';
import { useCalcParam } from '../ui/useCalcParam';

/** Kurzer Kachel-Hinweis: die ersten drei Rechner, je nur der Name vor dem Gedankenstrich */
function shortHint(calcs: CalcDef[]): string { const names = [...new Set(calcs.map((c) => c.title.split(' – ')[0].split(' (')[0]))]; return names.slice(0, 3).join(', ') + (names.length > 3 ? ' …' : ''); }

export interface TradeTab { id: string; label: string; calcs: CalcDef[]; notice?: string; /** eigenes Modul zum selben Thema */ more?: { path: string; label: string; text: string } }

/** Gewerke-Seite: mehrere Reiter mit je einer Rechnersammlung. Der Reiter ergibt sich aus dem gewählten Rechner. */
export function TradePage({ moduleId, title, subtitle, tabs, legacy = [], links = [] }: { moduleId: string; title: string; subtitle: string; tabs: TradeTab[]; /** früher hier geführte Rechner: nur noch für gespeicherte Berechnungen erreichbar */ legacy?: CalcDef[]; links?: { path: string; label: string; text: string }[] }) {
  const { state, patch } = useModuleState<CollectionState>(moduleId, { calcId: tabs[0].calcs[0].id, values: {} });
  useCalcParam(tabs.flatMap((t) => t.calcs), (calcId, values) => patch({ calcId, ...(values ? { values: { ...state.values, [calcId]: values } } : {}) }));
  const old = legacy.find((c) => c.id === state.calcId);
  const tab = tabs.find((t) => t.calcs.some((c) => c.id === state.calcId)) ?? tabs[0];
  const more = old ? [] : [...(tab.more ? [tab.more] : []), ...links];
  return (
    <>
      <PageHeader moduleId={moduleId} title={title} subtitle={subtitle} />
      <Tabs menu="Worum geht es?" tone="bau" value={tab.id} onChange={(id) => patch({ calcId: tabs.find((t) => t.id === id)!.calcs[0].id })} tabs={tabs.map((t) => ({ id: t.id, label: t.label, icon: TAB_ICON[t.id] ?? Calculator, hint: shortHint(t.calcs) }))} />
      {tab.notice && !old && <Notice kind="warn">{tab.notice}</Notice>}
      {old && <Notice>Dieser Schnellrechner ist in ein eigenes Modul gewandert und wird hier nur noch für gespeicherte Berechnungen gezeigt. <button className="btn small" onClick={() => patch({ calcId: tabs[0].calcs[0].id })}>Zur Übersicht</button></Notice>}
      <CalcCollection moduleId={moduleId} calcs={old ? [old] : tab.calcs} state={state} patch={patch} />
      <SaveBar moduleId={moduleId} defaultTitle={(old ?? tab.calcs.find((c) => c.id === state.calcId))?.title ?? title} input={state} />
      {more.map((m) => <Link key={m.path} to={m.path} className="choice more-link no-print"><span><strong>{m.label}</strong><span className="muted small">{m.text}</span></span><ChevronRight size={20} aria-hidden /></Link>)}
    </>
  );
}

/** Rechner zum Ausbau, die früher unter Haustechnik standen, gehören fachlich hierher. */
const pick = (...ids: string[]) => ids.map((id) => AUSBAU_CALCS.find((c) => c.id === id)!).filter(Boolean);

export const BAU_TABS: TradeTab[] = [
  { id: 'rohbau', label: 'Rohbau', calcs: [...BAU_CALCS, ...pick('beton')], notice: 'Mengenermittlung. Statische Nachweise, Bewehrungsplanung und Treppen nach Bauordnung sind Fachplanung und werden hier nicht ersetzt.' },
  { id: 'maler', label: 'Maler', calcs: [...pick('farbe', 'wandflaeche'), ...MALER_CALCS] },
  { id: 'fliesen', label: 'Fliesen & Boden', calcs: [...pick('fliesen'), ...FLIESEN_CALCS], more: { path: '/boden?muster=fliesen', label: 'Boden & Terrasse planen', text: 'Raum zeichnen, Verlegeplan und komplette Materialliste – genauer als die Schnellrechner hier.' } },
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

export function BauPage() { return <TradePage moduleId="bau" title="Bau & Ausbau" subtitle="Rohbau, Maler, Fliesen, Dach, Türen und Fenster, Garten" tabs={BAU_TABS} legacy={TROCKENBAU_CALCS} links={[{ path: '/trockenbau', label: 'Trockenbau: Wände und Decken', text: 'Eigenes Modul mit räumlicher Skizze und Einkaufsliste.' }]} />; }
export function MetallPage() { return <TradePage moduleId="metall" title="Metall & Mechanik" subtitle="Profilgewichte, Zerspanung, Schweißen, Mechanik, Hydraulik, Druckluft" tabs={METALL_TABS} />; }
