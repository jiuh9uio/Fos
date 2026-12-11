import { useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { GRIT_STEPS, NORM_PUBLISHERS, normMeta, NORMS, NORMS_CHECKED, PAPER_FORMATS, TOOTH_FORMS } from '../data/normsData';
import { METRIC_ROWS, SCREW_NOTE } from '../data/screwData';
import { searchUrl } from '../store/references';
import { fmt } from '../core/num';
import { Card, Notice } from '../ui/components';

const AREAS = ['Alle', ...new Set(NORMS.map((n) => n.area))];

/** Normenverzeichnis bzw. Werkstatt-Tabellen – Reiter im Modul „Nachschlagen“ (früher eigener Menüpunkt /normen). */
export function NormsTab({ tab }: { tab: 'normen' | 'tabellen' }) {
  const [q, setQ] = useState('');
  const [area, setArea] = useState('Alle');
  const needle = q.trim().toLowerCase();
  const list = NORMS.filter((n) => (area === 'Alle' || n.area === area) && (!needle || `${n.id} ${n.title} ${n.note ?? ''} ${n.area}`.toLowerCase().includes(needle)));
  return (
    <>
      {tab === 'normen' && (
        <Card>
          <Notice kind="warn">
            Das Verzeichnis nennt, welche Norm welches Thema regelt – es gibt keine Norminhalte wieder. Ausgabestände sind bewusst nicht angegeben, weil sie hier nicht geprüft werden können.
            Jeder Eintrag zeigt unter „Art, Stand und Quelle“, ob er eine technische Regel, ein Gesetz, eine Vorschrift der Unfallversicherung oder eine Vorgabe des Netzbetreibers ist – und dass er noch nicht gegen die Quelle geprüft wurde.
            Stand der Zusammenstellung: {NORMS_CHECKED}. Normen werden geändert und zurückgezogen. {NORM_PUBLISHERS}
          </Notice>
          <label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Normnummer oder Thema suchen …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Normen durchsuchen" /></label>
          <div className="variants">{AREAS.map((a) => <button key={a} className={`btn small ${area === a ? 'active' : ''}`} onClick={() => setArea(a)}>{a}</button>)}</div>
          <div className="table-wrap">
            <table className="list">
              <thead><tr><th>Norm</th><th>Thema</th><th>Bereich</th><th /></tr></thead>
              <tbody>
                {list.map((n) => (
                  <tr key={n.id}>
                    <td><strong>{n.id}</strong></td>
                    <td>{n.title}{n.note && <><br /><span className="muted small">{n.note}</span></>}
                      <details className="norm-meta" data-norm-meta={n.id}><summary>Art, Stand und Quelle</summary>
                        {(() => { const m = normMeta(n); return <dl>
                          <dt>Art</dt><dd data-norm-kind>{m.kind}</dd>
                          <dt>Gilt für</dt><dd>{m.scope}</dd>
                          <dt>Ausgabestand</dt><dd data-norm-edition>{m.edition}</dd>
                          <dt>Überprüft</dt><dd>{m.checked}</dd>
                          <dt>Quelle</dt><dd>{m.source}</dd>
                          <dt>Status</dt><dd data-norm-status><strong>{m.status}</strong></dd>
                        </dl>; })()}
                      </details></td>
                    <td className="small">{n.area}</td>
                    <td><a className="btn small no-print" href={searchUrl(`${n.id} aktuelle Ausgabe`)} target="_blank" rel="noopener noreferrer" title="Aktuelle Ausgabe im Web suchen">Suchen <ExternalLink size={12} /></a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.length === 0 && <p className="muted">Keine Norm gefunden.</p>}
        </Card>
      )}
      {tab === 'tabellen' && (
        <>
          <Card title="Metrische Schrauben: Schlüsselweiten, Innensechskant, Durchgangsloch">
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>Gewinde</th><th>Schlüsselweite</th><th>Innensechskant</th><th>Kopf-Ø Zylinderschraube</th><th>Durchgangsloch (mittel)</th></tr></thead>
                <tbody>{METRIC_ROWS.map((r) => <tr key={r.d}><td><strong>M{r.d}</strong></td><td>{fmt(r.sw, 1)}{r.swDin ? ` (alte DIN: ${r.swDin})` : ''}</td><td>{fmt(r.hex, 1)}</td><td>{fmt(r.headD, 1)}</td><td>{fmt(r.clearance, 1)}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="muted small">Maße in mm. {SCREW_NOTE} Kernlöcher und Gewindemaße: Modul „Gewinde & Schrauben“.</p>
          </Card>
          <Card title="Sägeblatt-Zahnformen">
            <div className="table-wrap"><table className="list"><thead><tr><th>Zahnform</th><th>Merkmal</th><th>Einsatz</th></tr></thead><tbody>{TOOTH_FORMS.map((t) => <tr key={t[0]}><td><strong>{t[0]}</strong></td><td>{t[1]}</td><td>{t[2]}</td></tr>)}</tbody></table></div>
          </Card>
          <Card title="Schleifmittel-Körnungsfolge">
            <table className="list"><tbody>{GRIT_STEPS.map((g) => <tr key={g[0]}><td><strong>{g[0]}</strong></td><td>{g[1]}</td></tr>)}</tbody></table>
            <p className="muted small">Werkstattempfehlung: höchstens eine Körnungsstufe überspringen, in Faserrichtung schleifen.</p>
          </Card>
          <Card title="Papier- und Zeichnungsformate (A-Reihe)">
            <table className="list"><thead><tr><th>Format</th><th>Maße</th></tr></thead><tbody>{PAPER_FORMATS.map((p) => <tr key={p[0]}><td><strong>{p[0]}</strong></td><td>{p[1]} × {p[2]} mm</td></tr>)}</tbody></table>
          </Card>
        </>
      )}
    </>
  );
}
