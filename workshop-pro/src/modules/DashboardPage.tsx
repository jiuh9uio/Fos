import { Link } from 'react-router-dom';
import { useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { Card, PageHeader } from '../ui/components';
import { CALC_MODULES, MODULES, SAVED_ROUTES, STATUS_LABEL } from './registry';

export default function DashboardPage() {
  const projects = useProjects();
  const { favorites, activeProjectId } = useSettings();
  const active = projects.find((p) => p.id === activeProjectId);
  const favs = MODULES.filter((m) => favorites.includes(m.id));
  return (
    <>
      <PageHeader title="Workshop Pro" subtitle="Werkstattrechner und Nachschlagewerk für Holz- und Metallbearbeitung" />
      {favs.length > 0 && (
        <Card title="Favoriten">
          <div className="tiles">
            {favs.map((m) => <Link key={m.id} to={m.path} className="tile"><m.icon size={22} /><strong>{m.title}</strong></Link>)}
          </div>
        </Card>
      )}
      <Card title="Module">
        <div className="tiles">
          {CALC_MODULES.map((m) => (
            <Link key={m.id} to={m.path} className={`tile ${m.status}`}>
              <m.icon size={22} />
              <strong>{m.title}</strong>
              <span className="muted small">{m.description}</span>
              {m.status !== 'fertig' && <span className={`tag ${m.status}`}>{STATUS_LABEL[m.status]}</span>}
            </Link>
          ))}
        </div>
      </Card>
      <Card title="Aktives Projekt" actions={<Link className="btn small" to="/projekte">Projekte verwalten</Link>}>
        {active ? (
          <>
            <p><strong>{active.name}</strong> <span className="muted">· {active.items.length} gespeicherte Berechnung(en)</span></p>
            <ul className="plain-list">
              {active.items.slice(0, 5).map((i) => (
                <li key={i.id}><span>{i.title} <span className="muted">({SAVED_ROUTES[i.moduleId]?.label ?? i.moduleId})</span></span><span className="muted small">{new Date(i.savedAt).toLocaleDateString('de-DE')}</span></li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">Noch kein Projekt aktiv. Beim ersten Speichern einer Berechnung wird automatisch „Mein Projekt“ angelegt.</p>
        )}
      </Card>
      <p className="muted small">Alle Daten bleiben lokal auf diesem Gerät. Richtwerte sind als solche gekennzeichnet; Herstellerangaben und gültige Normen haben immer Vorrang.</p>
    </>
  );
}
