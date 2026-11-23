import { useSearchParams } from 'react-router-dom';
import { PageHeader, Tabs } from '../../ui/components';
import { LinearPage } from './LinearPage';
import { PanelPage } from './PanelPage';

export default function CuttingPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('art') === 'leiste' ? 'leiste' : 'platte';
  return (
    <>
      <PageHeader moduleId="zuschnitt" title="Zuschnittoptimierung" subtitle="Platten- und Leistenzuschnitt mit Schnittfuge, Faserrichtung und Reststückverwaltung" />
      <Tabs value={tab} onChange={(t) => setParams(t === 'leiste' ? { art: 'leiste' } : {}, { replace: true })} tabs={[{ id: 'platte', label: 'Platten' }, { id: 'leiste', label: 'Leisten & Balken' }]} />
      {tab === 'platte' ? <PanelPage /> : <LinearPage />}
    </>
  );
}
