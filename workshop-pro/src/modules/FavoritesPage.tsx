import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { toggleFavorite, useSettings } from '../store/settings';
import { Card, PageHeader } from '../ui/components';
import { CALC_MODULES } from './registry';

export default function FavoritesPage() {
  const { favorites } = useSettings();
  return (
    <>
      <PageHeader title="Favoriten" subtitle="Häufig genutzte Module für den Schnellzugriff auf der Startseite" />
      <Card>
        <ul className="plain-list">
          {CALC_MODULES.filter((m) => m.component).map((m) => {
            const fav = favorites.includes(m.id);
            return (
              <li key={m.id}>
                <Link to={m.path}><m.icon size={18} /> {m.title}</Link>
                <button className={`btn icon ${fav ? 'active' : ''}`} aria-pressed={fav} aria-label={`${m.title} ${fav ? 'aus Favoriten entfernen' : 'zu Favoriten hinzufügen'}`} onClick={() => toggleFavorite(m.id)}>
                  <Star size={18} fill={fav ? 'currentColor' : 'none'} />
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
