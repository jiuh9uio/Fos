import { useEffect, useState } from 'react';
import { Copy, Download, History, RotateCcw, Save, Trash2 } from 'lucide-react';
import { clearLog, readLog, type LogEntry } from '../store/diag';
import { listSnapshots, restoreSnapshot, saveSnapshot, snapshotJson, type SnapshotInfo } from '../store/snapshots';
import { useStorageHealth } from '../store/storage';
import { Card, Notice } from './components';

const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024)).toLocaleString('de-DE')} kB`;

/** Automatische Sicherungsstände auf diesem Gerät: ansehen, herunterladen, zurückholen. */
export function SnapshotCard() {
  const [list, setList] = useState<SnapshotInfo[] | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const health = useStorageHealth();
  const load = () => listSnapshots().then(setList).catch((e) => { setList([]); setMsg(e instanceof Error ? e.message : 'Sicherungsstände nicht lesbar.'); });
  useEffect(() => { void load(); }, []);
  const download = async (s: SnapshotInfo) => {
    const url = URL.createObjectURL(new Blob([await snapshotJson(s.id)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `facilityos-sicherung-${s.at.slice(0, 16).replace(/[:T]/g, '-')}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <Card title="Automatische Sicherungsstände" actions={<button type="button" className="btn small" data-snapshot-now disabled={busy} onClick={() => { setBusy(true); saveSnapshot('von Hand', __APP_VERSION__).then(() => { setMsg('Sicherungsstand angelegt.'); return load(); }).catch((e) => setMsg(e instanceof Error ? e.message : 'Fehlgeschlagen.')).finally(() => setBusy(false)); }}><Save size={15} /> Jetzt sichern</button>}>
      <p className="small muted">FacilityOS legt selbst Sicherungsstände an: einmal täglich beim Start, vor jedem Update-Paket, vor jeder Wiederherstellung und vor „Alle Daten löschen“. Die neuesten 15 bleiben erhalten. Sie liegen auf diesem Gerät – gegen Geräteverlust hilft nur die Sicherungsdatei an einem anderen Ort (USB-Stick, Netzlaufwerk). Fotos sind nicht enthalten.</p>
      {health.rescued.length > 0 && <Notice kind="warn">Beim Start war ein Datenbereich beschädigt und wurde unverändert beiseitegelegt ({health.rescued.join(', ')}). Bei Bedarf einen Sicherungsstand von vorher zurückholen.</Notice>}
      {msg && <Notice>{msg}</Notice>}
      {list === null ? <p className="muted">Lade …</p> : list.length === 0 ? <p className="muted">Noch kein Sicherungsstand vorhanden.</p> : (
        <ul className="plain-list" data-snapshots>{list.map((s) => (
          <li key={s.id}><span className="grow"><strong>{when(s.at)}</strong><br /><span className="small muted">{s.reason}{s.app ? ` · Version ${s.app}` : ''} · {kb(s.size)}</span></span>
            <span className="row-actions">
              <button type="button" className="btn small" aria-label={`Sicherungsstand ${when(s.at)} herunterladen`} onClick={() => { void download(s); }}><Download size={15} /></button>
              <button type="button" className="btn small" data-snapshot-restore={s.id} onClick={() => {
                if (!confirm(`Alle Daten auf den Stand vom ${when(s.at)} zurücksetzen? Der jetzige Stand wird vorher als eigener Sicherungsstand abgelegt.`)) return;
                restoreSnapshot(s.id, __APP_VERSION__).then(() => { alert('Stand wiederhergestellt. Die App wird neu geladen.'); location.reload(); }).catch((e) => setMsg(e instanceof Error ? e.message : 'Wiederherstellung fehlgeschlagen.'));
              }}><RotateCcw size={15} /> Zurückholen</button>
            </span></li>))}</ul>
      )}
    </Card>
  );
}

/** Die letzten Fehler – zum Nachsehen oder Weitergeben bei der Fehlersuche. */
export function ErrorLogCard() {
  const [log, setLog] = useState<LogEntry[]>(() => readLog());
  return (
    <Card title={`Fehlerprotokoll${log.length ? ` (${log.length})` : ''}`} actions={log.length > 0 && <span className="row-actions">
      <button type="button" className="btn small" onClick={() => { void navigator.clipboard?.writeText(log.map((e) => `${e.at}  ${e.where}: ${e.message}`).join('\n')); }}><Copy size={15} /> Kopieren</button>
      <button type="button" className="btn small" onClick={() => { clearLog(); setLog([]); }}><Trash2 size={15} /> Leeren</button></span>}>
      {log.length === 0 ? <p className="muted small"><History size={14} /> Keine Fehler aufgezeichnet.</p> : (
        <ul className="plain-list small" data-error-log>{log.slice(-20).reverse().map((e, i) => <li key={i}><span><strong>{when(e.at)}</strong> · {e.where}<br /><span className="muted">{e.message}</span></span></li>)}</ul>
      )}
      <p className="small muted">Das Protokoll bleibt auf diesem Gerät; es wird nichts verschickt.</p>
    </Card>
  );
}
