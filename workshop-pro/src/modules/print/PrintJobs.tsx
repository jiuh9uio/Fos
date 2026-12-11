import { Eraser, RotateCcw, X } from 'lucide-react';
import { fmtDateTime } from '../../core/date';
import { cancelJob, cancellable, clearHistory, reprint, STATUS_LABEL, useJobs, type JobStatus } from '../../print/queue';
import { Card, Notice } from '../../ui/components';

const TONE: Record<JobStatus, string> = { wartend: '', laeuft: '', uebergeben: 'good', bestaetigt: 'good', gespeichert: 'good', gestoert: 'bad', unklar: 'bad', fehler: 'bad', abgebrochen: '' };
/** Warteschlange und Historie: jeder Auftrag mit klarem Ausgang, Abbruch und bewusstem Wiederholungsdruck. */
export function PrintJobs() {
  const jobs = useJobs();
  return (
    <Card title="Druckaufträge" actions={<button type="button" className="btn small" disabled={!jobs.some((j) => j.status !== 'wartend' && j.status !== 'laeuft')} onClick={() => clearHistory()}><Eraser size={15} /> Verlauf leeren</button>}>
      <Notice>„An den Drucker übergeben“ heißt: Die Daten sind raus. „Vom Drucker bestätigt“ gibt es nur, wenn der Drucker selbst zurückmeldet (Zebra und Brother QL im Netzwerk). Bei „unklar“ erst am Drucker nachsehen – das Programm sendet nie von selbst ein zweites Mal.</Notice>
      {jobs.length === 0 ? <p className="muted">Noch keine Aufträge.</p> : (
        <ul className="plain-list" data-print-jobs>{jobs.map((j) => (
          <li key={j.id} data-job={j.status}>
            <span className="print-info"><strong>{j.title}</strong> <span className={`badge ${TONE[j.status]}`}>{STATUS_LABEL[j.status]}</span><br />
              <span className="small muted">{j.printerName} · {j.docs.length} Etikett(e){j.copies > 1 ? ` × ${j.copies}` : ''} · {fmtDateTime(j.created)}</span>
              {j.message && <span className="small"><br />{j.message}</span>}
              {j.notes.map((n) => <span key={n} className="small muted"><br />{n}</span>)}</span>
            {cancellable(j) ? <button type="button" className="btn small" data-job-cancel onClick={() => void cancelJob(j.id)}><X size={15} /> Abbrechen</button>
              : j.status === 'laeuft' ? <span className="small muted" data-job-nocancel>Läuft schon bei Windows bzw. am Anschluss – stoppen nur im Windows-Druckerfenster oder am Drucker.</span>
              : <button type="button" className="btn small" data-reprint onClick={() => { if (j.status !== 'unklar' && j.status !== 'gestoert' || confirm('Der Ausgang dieses Auftrags ist nicht sicher. Wirklich noch einmal drucken? (Sonst kommt das Etikett womöglich doppelt.)')) reprint(j.id); }}><RotateCcw size={15} /> Erneut drucken</button>}
          </li>
        ))}</ul>
      )}
    </Card>
  );
}
