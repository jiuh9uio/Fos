import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Router, WifiOff, X } from 'lucide-react';
import { netApi, type NetAlert } from '../store/net';

const ACK = 'wp.net.boxAck';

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
  const [ack, setAck] = useState(() => { try { return localStorage.getItem(ACK) ?? ''; } catch { return ''; } });
  // Ausblenden gilt bis zur nächsten neuen Meldung (Schlüssel = neueste Meldung).
  const ev = a?.events ?? [];
  const evKey = ev.length ? `${ev[0].seenAt ?? ''}|${ev[0].stamp}|${ev[0].text}` : '';
  if (!a?.offline || !a.since) {
    if (!ev.length || evKey === ack) return null;
    return (
      <div className="update-banner warn box no-print" role="status" data-box-alert>
        <Router size={18} aria-hidden />
        <span><strong>FRITZ!Box meldet:</strong> {ev[0].text}{ev.length > 1 && <span className="muted small"> · und {ev.length - 1} weitere</span>}</span>
        <Link className="btn small" to="/internet?tab=box">Ansehen</Link>
        <button type="button" className="btn small ghost" aria-label="Hinweis ausblenden" onClick={() => { try { localStorage.setItem(ACK, evKey); } catch { /* nur Anzeige */ } setAck(evKey); }}><X size={16} /></button>
      </div>
    );
  }
  const min = Math.max(1, Math.round((Date.now() - Date.parse(a.since)) / 60_000));
  return (
    <div className="update-banner warn no-print" role="status" data-net-alert>
      <WifiOff size={18} aria-hidden />
      <span><strong>Kein Internet seit {min} Min.</strong>{a.steps.length > 0 && <span className="muted small"> · {a.steps.join(' · ')}</span>}</span>
      <Link className="btn small" to="/internet">Ansehen</Link>
    </div>
  );
}
