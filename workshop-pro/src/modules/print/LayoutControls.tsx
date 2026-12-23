import { Field, NumInput } from '../../ui/components';

/** Länge (automatisch oder fest) und Seite von Symbol bzw. QR-Code – gemeinsam für „Eigene Beschriftung“ und den Schnelldruck. */
export function LayoutControls({ auto, onAuto, len, onLen, side, onSide, sideWhat, canLen = true }: {
  auto: boolean; onAuto: (v: boolean) => void; len: number; onLen: (v: number) => void;
  side: 'links' | 'rechts'; onSide: (s: 'links' | 'rechts') => void;
  /** was auf einer Seite steht, z. B. „Symbol“ oder „QR-Code“; null = keine Wahl anbieten */ sideWhat: string | null; canLen?: boolean;
}) {
  return (
    <div className="layout-controls" data-layout-controls>
      {canLen && (
        <div>
          <label className="check" data-auto-len-label><input type="checkbox" data-auto-len checked={auto} onChange={(e) => onAuto(e.target.checked)} /> Länge automatisch anpassen – das Etikett wird nur so lang, wie der Inhalt es braucht</label>
          {!auto && (
            <div className="form-grid" style={{ marginTop: '0.4rem' }}>
              <Field label="Feste Länge" help="Passt der Text nicht, wird die Schrift kleiner gedruckt – nicht gequetscht."><NumInput ariaLabel="Feste Länge" unit="mm" value={len} onChange={onLen} /></Field>
            </div>
          )}
        </div>
      )}
      {sideWhat && (
        <div className="field" data-layout-side>
          <span className="field-label">Wo steht der {sideWhat}?</span>
          <div className="row-actions" role="group" aria-label={`Seite des ${sideWhat}s`}>
            {(['links', 'rechts'] as const).map((s) => <button key={s} type="button" className={`btn ${side === s ? 'active' : ''}`} aria-pressed={side === s} data-side={s} onClick={() => onSide(s)}>{s === 'links' ? 'Links vom Text' : 'Rechts vom Text'}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}
