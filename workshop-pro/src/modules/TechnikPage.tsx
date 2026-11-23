import { AUSBAU_CALCS, ELECTRO_CALCS, ELECTRO_EXTRA, SHK_CALCS, TORQUE_CALCS } from '../calc/technik';
import { useSearchParams } from 'react-router-dom';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { Card, Notice, PageHeader, Tabs } from '../ui/components';
import { WebLookup } from '../ui/WebLookup';
import { CablePanel } from './CablePanel';

export const TECH_MODULE = 'haustechnik';
type Tab = 'shk' | 'moment' | 'elektro' | 'leitung' | 'ausbau';
interface TechState extends CollectionState { tab: Tab }
const SETS = { shk: SHK_CALCS, moment: TORQUE_CALCS, elektro: [...ELECTRO_CALCS, ...ELECTRO_EXTRA], ausbau: AUSBAU_CALCS };
type CalcTab = keyof typeof SETS;
const DEFAULTS: TechState = { tab: 'shk', calcId: 'rohrinhalt', values: {} };

const WIRE_COLORS = [
  ['Schutzleiter (PE)', 'grün-gelb', 'darf für nichts anderes verwendet werden'],
  ['Neutralleiter (N)', 'blau', ''],
  ['Außenleiter L1', 'braun', ''],
  ['Außenleiter L2', 'schwarz', ''],
  ['Außenleiter L3', 'grau', ''],
];

function ElectroInfo() {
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
  const { state, patch } = useModuleState<TechState>(TECH_MODULE, DEFAULTS);
  // gespeicherte Berechnungen enthalten nur calcId: passenden Reiter ableiten
  const tabOfCalc = (Object.keys(SETS) as CalcTab[]).find((t) => SETS[t].some((c) => c.id === state.calcId));
  const [params, setParams] = useSearchParams();
  // gespeicherte Leitungsberechnungen öffnen direkt den Reiter (…?reiter=leitung)
  const tab: Tab = params.get('reiter') === 'leitung' || state.tab === 'leitung' ? 'leitung' : state.tab && SETS[state.tab].some((c) => c.id === state.calcId) ? state.tab : tabOfCalc ?? 'shk';
  return (
    <>
      <PageHeader moduleId={TECH_MODULE} title="Haustechnik" subtitle="SHK, Drehmoment, Elektro und Ausbau – rechnen und nachschlagen" />
      <Tabs value={tab} onChange={(t) => { if (params.has('reiter')) setParams({}, { replace: true }); patch(t === 'leitung' ? { tab: t } : { tab: t, calcId: SETS[t][0].id }); }} tabs={[{ id: 'shk', label: 'SHK' }, { id: 'moment', label: 'Drehmoment' }, { id: 'elektro', label: 'Elektro-Rechner' }, { id: 'leitung', label: 'Leitungsdimensionierung' }, { id: 'ausbau', label: 'Ausbau' }]} />
      {tab === 'shk' && <Notice>Physikalische Rechner. Für Trinkwasser-, Gas- und Abwasserinstallationen gelten die technischen Regelwerke; Arbeiten an Gas- und Trinkwasseranlagen sind Fachbetrieben vorbehalten.</Notice>}
      {tab === 'leitung' ? <CablePanel /> : <CalcCollection moduleId={TECH_MODULE} calcs={SETS[tab]} state={state} patch={patch} />}
      {(tab === 'elektro' || tab === 'leitung') && <ElectroInfo />}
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
