import { useState } from 'react';
import { ExternalLink, FileText, Image, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { searchUrl } from '../store/references';

export interface LookupPreset { label: string; query: string; mode?: 'web' | 'bilder' | 'pdf' }

/**
 * Websuche aus der App heraus: öffnet die Suchmaschine im Browser mit vorbereiteter Anfrage.
 * Die App selbst lädt keine Suchergebnisse – gefundene Werte trägt man mit Quelle in die eigene Datenbank ein.
 */
export function WebLookup({ title = 'Im Web nachschlagen', placeholder, suffix = '', presets = [], showDbLink = true }: { title?: string; placeholder: string; suffix?: string; presets?: LookupPreset[]; showDbLink?: boolean }) {
  const [q, setQ] = useState('');
  const open = (query: string, mode: 'web' | 'bilder' | 'pdf' = 'web') => {
    if (!query.trim()) return;
    window.open(searchUrl(query, mode), '_blank', 'noopener,noreferrer');
  };
  const full = `${q.trim()} ${suffix}`.trim();
  return (
    <section className="card lookup no-print">
      <header className="card-head"><h2>{title}</h2></header>
      <form className="savebar" onSubmit={(e) => { e.preventDefault(); open(full); }}>
        <input type="text" value={q} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary" type="submit" disabled={!q.trim()}><Search size={16} /> Suchen</button>
        <button className="btn" type="button" disabled={!q.trim()} onClick={() => open(full, 'bilder')}><Image size={16} /> Bilder</button>
        <button className="btn" type="button" disabled={!q.trim()} onClick={() => open(full, 'pdf')}><FileText size={16} /> PDF</button>
      </form>
      {presets.length > 0 && (
        <div className="variants">
          {presets.map((p) => (
            <button key={p.label} className="btn small" onClick={() => open(p.query, p.mode)}>{p.label} <ExternalLink size={12} /></button>
          ))}
        </div>
      )}
      <p className="muted small">
        Öffnet die Google-Suche im Browser (Internetverbindung nötig; der Suchbegriff wird dabei an Google übertragen). Treffer immer an der Originalquelle – Hersteller, Norm – prüfen.
        {showDbLink && <> Gefundene Werte lassen sich unter <Link to="/nachschlagen?reiter=werte">Nachschlagen → Eigene Werte</Link> mit Quelle dauerhaft speichern.</>}
      </p>
    </section>
  );
}
