import { ICONS, iconSrc } from '../print/icons';

/** Auswahl eines Schaltzeichens fürs Etikett (ohne / Steckdose / Schalter / Leuchte). */
export function IconPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="field" data-icon-picker>
      <span className="field-label">Schaltzeichen links auf dem Etikett</span>
      <div className="variants">
        <button type="button" className={`btn small ${value === '' ? 'active' : ''}`} aria-pressed={value === ''} data-icon="" onClick={() => onChange('')}>ohne</button>
        {ICONS.map((i) => <button key={i.id} type="button" className={`btn small icon-btn ${value === i.id ? 'active' : ''}`} aria-pressed={value === i.id} data-icon={i.id} onClick={() => onChange(i.id)}><img src={iconSrc(i)} alt="" width={22} height={22} /> {i.name}</button>)}
      </div>
      <span className="field-help small muted">Vereinfachte Zeichnung, nicht normgeprüft. Auf Band wird das Etikett um das Zeichen länger.</span>
    </div>
  );
}
