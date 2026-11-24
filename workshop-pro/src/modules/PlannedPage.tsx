import { Link } from 'react-router-dom';
import { Card, Notice, PageHeader } from '../ui/components';
import type { ModuleDef } from './registry';

export default function PlannedPage({ module }: { module: ModuleDef }) {
  return (
    <>
      <PageHeader title={module.title} subtitle={module.description} />
      <Notice kind="warn">Dieses Modul ist noch nicht implementiert. Es werden bewusst keine Platzhalterwerte oder Schein-Funktionen angezeigt.</Notice>
      <Card title="Geplanter Funktionsumfang">
        <ul>{module.planned?.map((p) => <li key={p}>{p}</li>)}</ul>
        <p><Link to="/" className="btn">Zur Startseite</Link></p>
      </Card>
    </>
  );
}
