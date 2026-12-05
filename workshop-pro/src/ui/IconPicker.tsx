import { ICONS, iconSrc, type IconGroup } from '../print/icons';

const TITLE: Record<IconGroup, string> = { elektro: 'Schaltzeichen', netz: 'Netzwerk-Symbole' };
/** Auswahl eines gezeichneten Symbols fürs Etikett (ohne / Schaltzeichen / Netzwerk-Symbole – je nach Kategorie). */
export function IconPicker({ value, onChange, groups = ['elektro'] }: { value: string; onChange: (id: string) => void; groups?: IconGroup[] }) {
  return (
    <div className="field" data-icon-picker>
      <span className="field-label">{groups.length === 1 && groups[0] === 'elektro' ? 'Schaltzeichen links auf dem Etikett' : 'Symbol links auf dem Etikett'}</span>
      <div className="variants">
        <button type="button" className={`btn small ${value === '' ? 'active' : ''}`} aria-pressed={value === ''} data-icon="" onClick={() => onChange('')}>ohne</button>
      </div>
      {groups.map((g) => (
        <div key={g} className="icon-group" data-icon-group={g}>
          {groups.length > 1 && <span className="small muted">{TITLE[g]}</span>}
          <div className="variants">
            {ICONS.filter((i) => i.group === g).map((i) => <button key={i.id} type="button" className={`btn small icon-btn ${value === i.id ? 'active' : ''}`} aria-pressed={value === i.id} data-icon={i.id} onClick={() => onChange(i.id)}><img src={iconSrc(i)} alt="" width={22} height={22} /> {i.name}</button>)}
          </div>
        </div>
      ))}
      <span className="field-help small muted">Vereinfachte Zeichnung, nicht normgeprüft. Auf Band wird das Etikett um das Zeichen länger.</span>
    </div>
  );
}
