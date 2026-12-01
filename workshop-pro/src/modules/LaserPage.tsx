import { useSearchParams } from 'react-router-dom';
import { Card, PageHeader, Tabs } from '../ui/components';
import { LaserControl, LaserDiagnose, LaserPrefsForm } from '../ui/LaserControl';
import { LineLaserPanel } from '../ui/LineLaser';

type Tab = 'messen' | 'linie';
/** Beide Laser an einem Ort: Entfernungsmesser (Bosch GLM) und Kreuzlinienlaser. */
export default function LaserPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('reiter') === 'linie' ? 'linie' : 'messen';
  return (
    <>
      <PageHeader moduleId="laser" title="Laser" subtitle="Entfernungsmesser und Kreuzlinienlaser verbinden und einrichten" />
      <Tabs value={tab} onChange={(t) => setParams(t === 'linie' ? { reiter: 'linie' } : {}, { replace: true })} tabs={[{ id: 'messen', label: 'Entfernungsmesser' }, { id: 'linie', label: 'Kreuzlinienlaser' }]} />
      {tab === 'messen' ? (
        <>
          <Card title="Entfernungsmesser (Bosch GLM mit Bluetooth)">
            <p className="small">Einmal verbinden – danach landet jeder Messwert im gerade angeklickten Längenfeld, in jedem Modul. Der Knopf zum Verbinden steht auch oben in der Kopfzeile.</p>
            <LaserControl />
          </Card>
          <Card title="Einstellungen"><LaserPrefsForm /></Card>
          <LaserDiagnose />
        </>
      ) : <LineLaserPanel />}
    </>
  );
}
