import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { addPhoto, listPhotos, removePhoto, type Photo } from '../store/files';
import { fmtDate } from '../core/date';

/** Fotos zu einem Raum, Gerät oder Projekt: aufnehmen oder auswählen, ansehen, löschen. */
export function Photos({ owner }: { owner: string }) {
  const [items, setItems] = useState<{ photo: Photo; url: string }[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [big, setBig] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const load = async () => {
    try {
      const list = await listPhotos(owner);
      setItems((old) => {
        old.forEach((o) => URL.revokeObjectURL(o.url));
        return list.map((photo) => ({ photo, url: URL.createObjectURL(photo.blob) }));
      });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    void load();
    return () => setItems((old) => { old.forEach((o) => URL.revokeObjectURL(o.url)); return []; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);
  return (
    <div className="photos">
      <div className="variants no-print">
        <button className="btn" disabled={busy} onClick={() => input.current?.click()}><Camera size={16} /> {busy ? 'Speichert …' : 'Foto aufnehmen oder wählen'}</button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          setBusy(true);
          setError('');
          try {
            for (const f of files) await addPhoto(owner, f);
          } catch (err) {
            setError((err as Error).message);
          }
          setBusy(false);
          await load();
        }} />
        <span className="muted small">{items.length} Foto(s)</span>
      </div>
      {error && <p className="bad-mark small">{error}</p>}
      {items.length > 0 && (
        <div className="photo-grid">
          {items.map(({ photo, url }) => (
            <figure key={photo.id} data-photo={photo.id}>
              <button type="button" className="photo-thumb" onClick={() => setBig(url)} aria-label={`Foto vom ${fmtDate(photo.createdAt)} vergrößern`}><img src={url} alt="" /></button>
              <figcaption><span className="muted small">{fmtDate(photo.createdAt)}</span><button className="btn icon ghost no-print" aria-label="Foto löschen" onClick={async () => { if (confirm('Foto löschen?')) { await removePhoto(photo.id); await load(); } }}><Trash2 size={15} /></button></figcaption>
            </figure>
          ))}
        </div>
      )}
      <p className="muted small no-print">Fotos liegen nur auf diesem Gerät. Die Sicherungsdatei aus den Einstellungen enthält sie nicht; die automatische Ordner-Sicherung im Windows-Programm sichert sie mit.</p>
      {big && <div className="photo-big no-print" role="dialog" aria-modal="true" aria-label="Foto" onClick={() => setBig(null)}><img src={big} alt="" /><button className="btn icon" aria-label="Schließen"><X size={20} /></button></div>}
    </div>
  );
}
