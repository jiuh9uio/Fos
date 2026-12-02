import { Download } from 'lucide-react';
import { createBackup } from '../store/backup';
import { useStorageHealth } from '../store/storage';

/** Sicherungsdatei mit dem aktuellen Stand (auch Ungespeichertes) herunterladen. */
export function downloadBackup(name = 'facilityos-sicherung') {
  const url = URL.createObjectURL(new Blob([JSON.stringify(createBackup(__APP_VERSION__))], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Warnt, wenn Änderungen nicht gespeichert werden konnten – mit einem Weg, sie trotzdem zu sichern. */
export function StorageBanner() {
  const h = useStorageHealth();
  if (h.failed.length === 0) return null;
  return (
    <div className="notice error no-print" role="alert" data-storage-banner>
      <strong>Speichern fehlgeschlagen.</strong> Der Gerätespeicher ist voll oder gesperrt – die letzten Änderungen sind nur bis zum Schließen da.
      Jetzt eine Sicherungsdatei herunterladen (enthält auch das Ungespeicherte) und unnötige Daten oder Fotos löschen.
      <div className="row-actions"><button type="button" className="btn small primary" onClick={() => downloadBackup('facilityos-notsicherung')}><Download size={15} /> Sicherung herunterladen</button></div>
    </div>
  );
}
