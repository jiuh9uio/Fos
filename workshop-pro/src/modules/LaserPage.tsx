import { useSearchParams } from 'react-router-dom';
import { Card, PageHeader, Tabs } from '../ui/components';
import { LaserControl, LaserDiagnose, LaserPrefsForm } from '../ui/LaserControl';
import { LineLaserPanel } from '../ui/LineLaser';
import { CitoPanel } from '../ui/CitoPanel';

type Tab = 'messen' | 'linie' | 'massband';
/** Beide Laser an einem Ort: Entfernungsmesser (Bosch GLM) und Kreuzlinienlaser. */
export default function LaserPage() {
  const [params, setParams] = useSearchParams();
  const r = params.get('reiter');
  const tab: Tab = r === 'linie' || r === 'massband' ? r : 'messen';
  return (
    <>
      <PageHeader moduleId="laser" title="Laser" subtitle="Entfernungsmesser, digitales Maßband und Kreuzlinienlaser verbinden und einrichten" />
      <Tabs value={tab} onChange={(t) => setParams(t === 'messen' ? {} : { reiter: t }, { replace: true })} tabs={[{ id: 'messen', label: 'Entfernungsmesser' }, { id: 'massband', label: 'Maßband' }, { id: 'linie', label: 'Kreuzlinienlaser' }]} />
      {tab === 'messen' ? (
        <>
          <Card title="Entfernungsmesser (Bosch GLM mit Bluetooth)">
            <p className="small">Einmal verbinden – danach landet jeder Messwert im gerade angeklickten Längenfeld, in jedem Modul. Der Knopf zum Verbinden steht auch oben in der Kopfzeile.</p>
            <LaserControl />
          </Card>
          <Card title="Einstellungen"><LaserPrefsForm /></Card>
          <LaserDiagnose />
        </>
      ) : tab === 'massband' ? <CitoPanel /> : <LineLaserPanel />}
    </>
  );
}
