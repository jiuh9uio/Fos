import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { netApi, type NetAlert } from '../store/net';

/** Hinweis oben im Windows-Programm, solange das Internet weg ist (Prüfung im Hintergrund, aus dem PMS übernommen). */
export function NetAlertBanner() {
  const [a, setA] = useState<NetAlert | null>(null);
  useEffect(() => {
    const api = netApi();
    if (!api) return;
    const poll = () => void api.alert().then((r) => setA(r.value ?? null)).catch(() => {});
    poll();
    const t = window.setInterval(poll, 30_000);
    return () => window.clearInterval(t);
  }, []);
  if (!a?.offline || !a.since) return null;
  const min = Math.max(1, Math.round((Date.now() - Date.parse(a.since)) / 60_000));
  return (
    <div className="update-banner warn no-print" role="status" data-net-alert>
      <WifiOff size={18} aria-hidden />
      <span><strong>Kein Internet seit {min} Min.</strong>{a.steps.length > 0 && <span className="muted small"> · {a.steps.join(' · ')}</span>}</span>
      <Link className="btn small" to="/internet">Ansehen</Link>
    </div>
  );
}
