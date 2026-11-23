import { AUSBAU_CALCS, ELECTRO_CALCS, SHK_CALCS, TORQUE_CALCS } from '../calc/technik';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { Card, Notice, PageHeader, Tabs } from '../ui/components';

export const TECH_MODULE = 'haustechnik';
type Tab = 'shk' | 'moment' | 'elektro' | 'ausbau';
interface TechState extends CollectionState { tab: Tab }
const SETS = { shk: SHK_CALCS, moment: TORQUE_CALCS, elektro: ELECTRO_CALCS, ausbau: AUSBAU_CALCS };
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
      <Notice kind="error">
        <strong>Lebensgefahr.</strong> Arbeiten an elektrischen Anlagen dürfen nur Elektrofachkräfte ausführen; der Anschluss an das Netz ist eingetragenen Installationsbetrieben vorbehalten.
        Diese Seite hilft beim Rechnen und Nachschlagen – sie ist keine Arbeitsanleitung und ersetzt keine Leitungsbemessung.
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
      <Card title="Bewusst nicht enthalten">
        <p className="muted small">Strombelastbarkeit von Leitungen, Auswahl von Sicherungen und Fehlerstrom-Schutzeinrichtungen sowie Schaltungs- und Anschlussanleitungen. Diese hängen von Verlegeart, Häufung, Umgebungstemperatur, Abschaltbedingungen und den Anschlussbedingungen des Netzbetreibers ab und gehören in die Hand der Elektrofachkraft.</p>
      </Card>
    </>
  );
}

export default function TechnikPage() {
  const { state, patch } = useModuleState<TechState>(TECH_MODULE, DEFAULTS);
  // gespeicherte Berechnungen enthalten nur calcId: passenden Reiter ableiten
  const tabOfCalc = (Object.keys(SETS) as Tab[]).find((t) => SETS[t].some((c) => c.id === state.calcId));
  const tab: Tab = state.tab && SETS[state.tab].some((c) => c.id === state.calcId) ? state.tab : tabOfCalc ?? 'shk';
  return (
    <>
      <PageHeader moduleId={TECH_MODULE} title="Haustechnik" subtitle="SHK, Drehmoment, Elektro und Ausbau – rechnen und nachschlagen" />
      <Tabs value={tab} onChange={(t) => patch({ tab: t, calcId: SETS[t][0].id })} tabs={[{ id: 'shk', label: 'SHK' }, { id: 'moment', label: 'Drehmoment' }, { id: 'elektro', label: 'Elektro' }, { id: 'ausbau', label: 'Ausbau' }]} />
      {tab === 'elektro' && <Notice kind="warn">Rechenhilfe für Planung und Plausibilitätskontrolle. Ausführung und Bemessung: Elektrofachkraft.</Notice>}
      {tab === 'shk' && <Notice>Physikalische Rechner. Für Trinkwasser-, Gas- und Abwasserinstallationen gelten die technischen Regelwerke; Arbeiten an Gas- und Trinkwasseranlagen sind Fachbetrieben vorbehalten.</Notice>}
      <CalcCollection moduleId={TECH_MODULE} calcs={SETS[tab]} state={state} patch={patch} />
      {tab === 'elektro' && <ElectroInfo />}
      {tab === 'moment' && (
        <Card title="Nicht enthalten">
          <p className="muted small">Anzugsmomente für Sanitär- und Heizungsverschraubungen (Klemmring, Pressfitting, Flansche, WC- und Waschtischbefestigungen), Radschrauben und Holzverbindungen. Dafür gibt es keine allgemein gültige Formel – maßgeblich ist die Montageanleitung des Herstellers.</p>
        </Card>
      )}
    </>
  );
}
