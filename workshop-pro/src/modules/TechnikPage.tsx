import { Droplets as TiDroplets, Flame as TiFlame, PiggyBank as TiPiggyBank, Wind as TiWind, Wrench as TiWrench } from 'lucide-react';
import { AUSBAU_CALCS, ELECTRO_CALCS, ELECTRO_EXTRA, renameCalcIds, SHK_CALCS, TORQUE_CALCS } from '../calc/technik';
import { ELEKTRO_PLUS_CALCS } from '../calc/elektroPlus';
import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { replaceDraft } from '../store/projects';
import { ELEKTRO_GRUND_CALCS, HEIZUNG_CALCS, LUEFTUNG_CALCS, SANITAER_CALCS } from '../calc/trades/gebaeude';
import { ENERGIE_CALCS } from '../calc/trades/sonstiges';
import { linkValues, useCalcParam } from '../ui/useCalcParam';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { Card, Notice, PageHeader, Tabs } from '../ui/components';
import { LabelShortcuts } from './print/LabelShortcuts';
import { WebLookup } from '../ui/WebLookup';

export const TECH_MODULE = 'haustechnik';
type Tab = 'shk' | 'heizung' | 'lueftung' | 'moment' | 'elektro' | 'leitung' | 'verbinden' | 'energie';
interface TechState extends CollectionState { tab: Tab }
export const TECH_SETS = {
  shk: [...SHK_CALCS, ...SANITAER_CALCS],
  heizung: HEIZUNG_CALCS,
  lueftung: LUEFTUNG_CALCS,
  moment: TORQUE_CALCS,
  elektro: [...ELECTRO_CALCS, ...ELECTRO_EXTRA, ...ELEKTRO_GRUND_CALCS, ...ELEKTRO_PLUS_CALCS],
  energie: ENERGIE_CALCS,
};
const SETS = TECH_SETS;
type CalcTab = keyof typeof SETS;
const DEFAULTS: TechState = { tab: 'shk', calcId: 'rohrinhalt', values: {} };

const WIRE_COLORS = [
  ['Schutzleiter (PE)', 'grün-gelb', 'darf für nichts anderes verwendet werden'],
  ['Neutralleiter (N)', 'blau', ''],
  ['Außenleiter L1', 'braun', ''],
  ['Außenleiter L2', 'schwarz', ''],
  ['Außenleiter L3', 'grau', ''],
];

export function ElectroInfo() {
  return (
    <>
      <Notice kind="warn">
        <strong>Für Elektrofachkräfte.</strong> Rechner und Suche unterstützen Planung und Kontrolle; Errichtung, Prüfung und Verantwortung liegen bei der Elektrofachkraft. Der Anschluss an das Netz ist eingetragenen Installationsbetrieben vorbehalten.
      </Notice>
      <Card title="Die fünf Sicherheitsregeln (DIN VDE 0105-100)">
        <ol>
          <li>Freischalten</li>
          <li>Gegen Wiedereinschalten sichern</li>
          <li>Spannungsfreiheit feststellen (allpolig, mit zweipoligem Spannungsprüfer)</li>
          <li>Erden und kurzschließen</li>
          <li>Benachbarte, unter Spannung stehende Teile abdecken oder abschranken</li>
        </ol>
        <p className="muted small">In dieser Reihenfolge vor Arbeitsbeginn; die Freigabe erfolgt in umgekehrter Reihenfolge. Die Regeln 4 und 5 können in Niederspannungsanlagen unter bestimmten Bedingungen entfallen – das entscheidet die Elektrofachkraft.</p>
      </Card>
      <Card title="Aderfarben fester Leitungen (harmonisiert)">
        <table className="list">
          <thead><tr><th>Leiter</th><th>Farbe</th><th /></tr></thead>
          <tbody>{WIRE_COLORS.map((r) => <tr key={r[0]}><td>{r[0]}</td><td><strong>{r[1]}</strong></td><td className="muted small">{r[2]}</td></tr>)}</tbody>
        </table>
        <p className="muted small">Kennzeichnung nach DIN VDE 0293-308 (HD 308). In Altanlagen kommen abweichende Farben vor (z. B. Rot als Schutzleiter, Grau als Neutralleiter) – niemals auf die Farbe verlassen, immer messen.</p>
      </Card>
      <WebLookup
        title="Schalt- und Verlegepläne im Web suchen"
        placeholder="z. B. Wechselschaltung, Herdanschluss, Wallbox 11 kW"
        suffix="Schaltplan Anschluss"
        presets={[
          { label: 'Wechselschaltung', query: 'Wechselschaltung Schaltplan', mode: 'bilder' },
          { label: 'Kreuzschaltung', query: 'Kreuzschaltung Schaltplan', mode: 'bilder' },
          { label: 'Stromstoßschaltung', query: 'Stromstoßschaltung Schaltplan Taster', mode: 'bilder' },
          { label: 'Serienschaltung', query: 'Serienschaltung Schaltplan Serienschalter', mode: 'bilder' },
          { label: 'Stern-Dreieck', query: 'Stern-Dreieck-Schaltung Schaltplan Motor', mode: 'bilder' },
          { label: 'Installationszonen', query: 'Installationszonen DIN 18015-3 Leitungsführung', mode: 'bilder' },
          { label: 'Verlegearten', query: 'Verlegearten DIN VDE 0298-4 Übersicht A1 A2 B1 B2 C E', mode: 'bilder' },
          { label: 'TAB Netzbetreiber', query: 'Technische Anschlussbedingungen TAB Niederspannung', mode: 'pdf' },
        ]}
      />
      <Card title="Hinweis zu Anleitungen">
        <p className="muted small">Die App enthält keine eigenen Anschlussanleitungen. Schalt- und Verlegepläne hängen von Gerät, Anlage und Normstand ab; die Suche führt zu Hersteller- und Fachquellen, die du als Elektrofachkraft bewertest. Treffer aus Foren und Bildersuche sind keine geprüften Unterlagen.</p>
      </Card>
    </>
  );
}

export default function TechnikPage() {
  // umbenannte Rechner-IDs („hebel“ → „drehmoment-hebel“) in älteren Arbeitsständen und gespeicherten Berechnungen übernehmen
  const { state, patch } = useModuleState<TechState>(TECH_MODULE, DEFAULTS, (raw, d) => ({ ...d, ...renameCalcIds(raw as Partial<TechState>) }));
  // gespeicherte Berechnungen enthalten nur calcId: passenden Reiter ableiten
  const tabOfCalc = (Object.keys(SETS) as CalcTab[]).find((t) => SETS[t].some((c) => c.id === state.calcId));
  const [params] = useSearchParams();
  // Farbe, Wandfläche, Fliesen und Beton stehen jetzt unter „Bau & Ausbau“: alte Links und gespeicherte Berechnungen dorthin mitnehmen
  const navigate = useNavigate();
  const moved = AUSBAU_CALCS.find((c) => c.id === (params.get('rechner') ?? state.calcId));
  useEffect(() => {
    if (!moved) return;
    const lv = linkValues(moved, params.get('werte')) ?? state.values[moved.id];
    replaceDraft('bau', { calcId: moved.id, values: lv ? { [moved.id]: lv } : {} }, 'Rechner aus Haustechnik übernommen');
    patch({ calcId: DEFAULTS.calcId, tab: 'shk' });
    // nach den übrigen Effekten dieser Seite (die den Link-Parameter aufräumen) weiterleiten
    const t = window.setTimeout(() => navigate('/bau', { replace: true }), 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moved?.id]);
  // Elektro ist ein eigenes Modul: alte Links (…?reiter=leitung), gespeicherte Elektro-Berechnungen und Arbeitsstände dorthin mitnehmen
  const eReiter = params.get('reiter') === 'leitung' || params.get('reiter') === 'verbinden' ? params.get('reiter') : state.tab === 'leitung' || state.tab === 'verbinden' ? state.tab : null;
  const eCalc = SETS.elektro.find((c) => c.id === (params.get('rechner') ?? state.calcId));
  useEffect(() => {
    if (!eReiter && !eCalc) return;
    const lv = eCalc ? linkValues(eCalc, params.get('werte')) ?? state.values[eCalc.id] : undefined;
    if (eCalc && !eReiter) replaceDraft('elektro', { tab: 'rechner', calcId: eCalc.id, values: lv ? { [eCalc.id]: lv } : {} }, 'Rechner aus Haustechnik übernommen');
    patch({ calcId: DEFAULTS.calcId, tab: 'shk' });
    const t = window.setTimeout(() => navigate(`/elektro?reiter=${eReiter ?? 'rechner'}`, { replace: true }), 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eReiter, eCalc?.id]);
  useCalcParam(Object.values(SETS).flat(), (calcId, values) => patch({ calcId, ...(values ? { values: { ...state.values, [calcId]: values } } : {}), tab: (Object.keys(SETS) as CalcTab[]).find((t) => SETS[t].some((c) => c.id === calcId)) }));
  // gespeicherte Leitungsberechnungen öffnen direkt den Reiter (…?reiter=leitung)
  const stored: Tab = state.tab && state.tab in SETS && state.tab !== 'elektro' && SETS[state.tab as CalcTab].some((c) => c.id === state.calcId) ? state.tab : tabOfCalc && tabOfCalc !== 'elektro' ? tabOfCalc : 'shk';
  const tab = stored as Exclude<CalcTab, 'elektro'>;
  return (
    <>
      <PageHeader moduleId={TECH_MODULE} title="Haustechnik" subtitle="Sanitär, Heizung, Lüftung, Drehmoment und Energie" />
      <Tabs menu="Worum geht es?" tone="bau" value={tab} onChange={(t) => patch({ tab: t, calcId: SETS[t][0].id })} tabs={[{ id: 'shk', hint: 'Wasser und Abwasser', icon: TiDroplets, label: 'Sanitär' }, { id: 'heizung', hint: 'Heizkörper und Wärme', icon: TiFlame, label: 'Heizung' }, { id: 'lueftung', hint: 'Frische Luft und Kühlung', icon: TiWind, label: 'Lüftung & Klima' }, { id: 'moment', hint: 'Schrauben richtig anziehen', icon: TiWrench, label: 'Drehmoment' }, { id: 'energie', hint: 'Was kostet der Verbrauch?', icon: TiPiggyBank, label: 'Energie & Kosten' }]} />
      <p className="small muted no-print">Elektro-Rechner, Leitungen und Klemmen stehen jetzt im eigenen Modul <Link to="/elektro">Elektro</Link>.</p>
      {tab === 'heizung' && <Notice kind="warn">Überschlägige Berechnungen zur Orientierung. Heizlast, Heizflächen und hydraulischer Abgleich nach den Regelwerken (z. B. DIN EN 12831) sind Fachplanung.</Notice>}
      {tab === 'lueftung' && <Notice kind="warn">Physikalische Rechner und Vorabschätzungen. Luftmengen für Aufenthaltsräume und gewerbliche Küchen ergeben sich aus den einschlägigen Regelwerken; für Küchenabluft gelten zusätzlich Brandschutz- und Hygieneanforderungen – die App legt hier keine Sollwerte fest.</Notice>}
      {tab === 'shk' && <Notice>Physikalische Rechner. Für Trinkwasser-, Gas- und Abwasserinstallationen gelten die technischen Regelwerke; Arbeiten an Gas- und Trinkwasseranlagen sind Fachbetrieben vorbehalten.</Notice>}
      <CalcCollection moduleId={TECH_MODULE} calcs={SETS[tab]} state={state} patch={patch} />
      {tab === 'shk' && <LabelShortcuts cat="Sanitär, Heizung & Kühlung" sub="rohre" title="Rohre beschriften" />}
      {tab === 'heizung' && <><LabelShortcuts cat="Sanitär, Heizung & Kühlung" sub="rohre" title="Rohre beschriften" /><LabelShortcuts cat="Sanitär, Heizung & Kühlung" sub="armaturen" only={['ventil']} title="Ventile beschriften" /></>}
      {tab === 'moment' && (
        <>
        <WebLookup
          title="Anzugsmoment laut Hersteller suchen"
          placeholder="Bauteil / Produkt, z. B. Klemmringverschraubung 15 mm, Radschraube Golf 7"
          suffix="Anzugsmoment Nm Herstellerangabe"
          presets={[
            { label: 'Tabelle metrische Schrauben', query: 'Anzugsmomente metrische Schrauben Tabelle 8.8 10.9 Reibungszahl', mode: 'pdf' },
            { label: 'Edelstahlschrauben A2/A4', query: 'Anzugsmomente Edelstahlschrauben A2-70 A4-70 Tabelle', mode: 'pdf' },
            { label: 'Feingewinde', query: 'Anzugsmomente metrisches Feingewinde Tabelle', mode: 'pdf' },
          ]}
        />
        <Card title="Wofür die Formel nicht gilt">
          <p className="muted small">Sanitär- und Heizungsverschraubungen (Klemmring, Pressfitting, Flansche, WC- und Waschtischbefestigungen), Radschrauben, Dehnschrauben mit Drehwinkelanzug und Holzverbindungen. Dafür zählt nur die Herstellerangabe – oben suchen und den Wert mit Quelle in der eigenen Datenbank speichern.</p>
        </Card>
        </>
      )}
    </>
  );
}
