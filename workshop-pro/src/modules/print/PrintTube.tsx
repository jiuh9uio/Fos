import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { diaFromGirth, TUBE_MAX, TUBE_MIN, TUBE_SOURCE, TUBES, tubesFor } from '../../print/cableTube';
import { BAND_MIN, bandLines, fitBandLength, FORMATS, libraryTemplate, squeezeOf, type FormatId } from '../../print/library';
import { resolve, type Data } from '../../print/model';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { LabelPreview } from './LabelPreview';
import { PrinterPanel } from './PrinterPanel';

const de = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });

/** Schemaskizze: Leitung im Schnitt mit Maß, daneben die Leitung mit aufgeschobenem, beschriftetem Schlauch. Nicht maßstäblich. */
function TubeSketch({ dia, text, tube }: { dia: number; text: string; tube?: string }) {
  const r = Math.max(10, Math.min(30, 8 + dia * 1.6));
  return (
    <svg className="tube-sketch" viewBox="0 0 360 110" role="img" aria-label="Skizze: Leitung mit Schrumpfschlauch" data-tube-sketch>
      <circle cx="50" cy="52" r={r} fill="#d9d4c7" stroke="#333" strokeWidth="2" />
      <circle cx="50" cy="52" r={r * 0.45} fill="#b87333" stroke="#333" strokeWidth="1" />
      <line x1={50 - r} y1="96" x2={50 + r} y2="96" stroke="#333" strokeWidth="1.5" />
      <line x1={50 - r} y1="90" x2={50 - r} y2="102" stroke="#333" strokeWidth="1.5" /><line x1={50 + r} y1="90" x2={50 + r} y2="102" stroke="#333" strokeWidth="1.5" />
      <text x="50" y="12" textAnchor="middle" fontSize="12" fill="currentColor">{dia > 0 ? `Ø ${de(dia)} mm` : 'Ø messen'}</text>
      <rect x="120" y={52 - r * 0.6} width="230" height={r * 1.2} rx={r * 0.6} fill="#d9d4c7" stroke="#333" strokeWidth="2" />
      <rect x="170" y={52 - r * 0.6 - 5} width="130" height={r * 1.2 + 10} rx="4" fill="#fff" stroke="#333" strokeWidth="2" />
      <text x="235" y="57" textAnchor="middle" fontSize="13" fontWeight="700" fill="#111">{(text || 'W12').slice(0, 14)}</text>
      <text x="235" y="104" textAnchor="middle" fontSize="11" fill="currentColor">{tube ? `Schlauch ${tube}` : 'Schlauch'}</text>
    </svg>
  );
}

/** Kabel beschriften: Durchmesser messen → passender Schrumpfschlauch → Text → drucken. */
export function PrintTube() {
  const [dia, setDia] = useState(0), [girth, setGirth] = useState(0), [by, setBy] = useState<'dia' | 'umfang'>('dia');
  const [pick, setPick] = useState(''), [text, setText] = useState(''), [line2, setLine2] = useState('');
  const d = by === 'dia' ? dia : diaFromGirth(girth);
  const fits = tubesFor(d);
  const tube = fits.find((t) => t.code === pick) ?? fits[0];
  const fmt = tube ? FORMATS[tube.format as FormatId] : undefined, two = fmt ? bandLines(fmt) >= 2 : false;
  const data: Data = useMemo(() => ({ text: text.trim(), zeile2: two ? line2.trim() : '', zeile3: '' }), [text, line2, two]);
  const typed = !!data.text;
  const doc = useMemo(() => {
    if (!tube) return undefined;
    const id = `lib-leitung-${tube.format}`, shown: Data = typed ? data : { text: 'W12', zeile2: two ? 'Küche' : '', zeile3: '' };
    let t = libraryTemplate(id);
    if (t && squeezeOf(resolve(t.doc, shown)) > 1) { const n = fitBandLength(id, shown, undefined, Math.max(BAND_MIN, t.doc.w)); if (n) t = libraryTemplate(id, { bandLen: n }) ?? t; }
    return t ? resolve(t.doc, shown) : undefined;
  }, [tube, data, typed, two]);
  return (
    <>
      <p className="row-actions no-print"><Link className="btn ghost" to="/drucken">← Andere Vorlage</Link></p>
      <Card title="Kabel beschriften – Schrumpfschlauch">
        <section className="lib-step"><h4><span className="lib-step-nr">1</span> Wie dick ist das Kabel?</h4>
          <div className="choice-row compact" role="group" aria-label="Was wurde gemessen?">
            <button type="button" className={`choice-btn${by === 'dia' ? ' on' : ''}`} aria-pressed={by === 'dia'} data-tube-by="dia" onClick={() => setBy('dia')}>Durchmesser gemessen (Messschieber)</button>
            <button type="button" className={`choice-btn${by === 'umfang' ? ' on' : ''}`} aria-pressed={by === 'umfang'} data-tube-by="umfang" onClick={() => setBy('umfang')}>Umfang gemessen (Maßband herum)</button>
          </div>
          <div className="tube-measure">
            {by === 'dia' ? <Field label="Außendurchmesser in mm"><NumInput ariaLabel="Außendurchmesser in mm" value={dia} onChange={setDia} placeholder="z. B. 9" /></Field>
              : <Field label="Umfang in mm"><NumInput ariaLabel="Umfang in mm" value={girth} onChange={setGirth} placeholder="z. B. 28" /></Field>}
            <TubeSketch dia={d} text={data.text} tube={tube ? `${de(tube.mm)} mm` : undefined} />
          </div>
          {by === 'umfang' && d > 0 && <p className="small" data-tube-dia>Das sind etwa <strong>Ø {de(d)} mm</strong> (Umfang geteilt durch 3,14).</p>}
          <p className="small muted">Außen über den Mantel messen, an der Stelle, wo der Schlauch sitzen soll. Skizze nicht maßstäblich.</p>
        </section>

        <section className="lib-step"><h4><span className="lib-step-nr">2</span> Welcher Schlauch passt?</h4>
          {d <= 0 ? <p className="muted" data-tube-wait>Erst oben das Maß eintragen.</p>
            : fits.length === 0 ? <div data-tube-none><Notice kind="warn">{d < TUBE_MIN ? `Für Ø ${de(d)} mm ist auch der kleinste Schlauch zu groß (Brother empfiehlt ihn ab ${de(TUBE_MIN)} mm). Er würde nicht fest sitzen – besser ein Band als Fahne um die Leitung kleben.` : `Für Ø ${de(d)} mm ist auch der größte Schlauch zu klein (Brother empfiehlt ihn bis ${de(TUBE_MAX)} mm). Besser ein Band um die Leitung kleben.`} <Link to="/drucken?reiter=bibliothek&kat=Elektro">Zu den Kabel-Etiketten</Link></Notice></div>
            : <>
              <div className="variants" data-tube-fits>{fits.map((t) => <button key={t.code} type="button" className={`btn ${tube?.code === t.code ? 'active' : ''}`} aria-pressed={tube?.code === t.code} data-tube={t.code} onClick={() => setPick(t.code)}><strong>{de(t.mm)} mm</strong> · {t.code}<span className="small muted"> · für Ø {de(t.min)}–{de(t.max)} mm</span></button>)}</div>
              {fits.length > 1 && <p className="small" data-tube-two>Laut Brother passen beide. Der breitere hat mehr Platz für die Schrift.</p>}
            </>}
          <details className="lib-more"><summary>Alle Schläuche ansehen</summary>
            <table className="table" data-tube-table><thead><tr><th>Schlauch (flach)</th><th>Kassette</th><th>für Kabel Ø</th></tr></thead><tbody>{TUBES.map((t) => <tr key={t.code}><td>{de(t.mm)} mm</td><td>{t.code}</td><td>{de(t.min)}–{de(t.max)} mm</td></tr>)}</tbody></table>
            <p className="small muted">Quelle: {TUBE_SOURCE}. Schwarz auf Weiß, 1,5 m je Kassette. Die Breite gilt für den flach gelegten Schlauch.</p>
          </details>
        </section>

        {tube && doc && <section className="lib-step"><h4><span className="lib-step-nr">3</span> Was soll draufstehen?</h4>
          <div className="print-quick">
            <div className="form-grid">
              <Field label="Bezeichnung"><input type="text" aria-label="Bezeichnung" placeholder="z. B. W12" value={text} onChange={(e) => setText(e.target.value)} /></Field>
              {two ? <Field label="Zweite Zeile (wenn gewünscht)"><input type="text" aria-label="Zweite Zeile" placeholder="z. B. Küche" value={line2} onChange={(e) => setLine2(e.target.value)} /></Field>
                : <p className="small muted" data-tube-oneline>Auf diesen schmalen Schlauch passt eine Zeile.</p>}
            </div>
            <div className="print-side">
              <div className="label-stage"><LabelPreview doc={doc} zoom={Math.min(3, 70 / Math.max(doc.w, 1))} /></div>
              {!typed && <p className="lib-example" data-print-example>Beispiel – gedruckt wird nur, was du einträgst.</p>}
              <p className="small muted">Gedruckt wird {de(doc.w)} mm lang auf Schlauch {de(tube.mm)} mm ({tube.code}).</p>
              <Notice>Schlauch vor dem Anschließen über die Leitung schieben, dann mit Heißluft schrumpfen. Der Druck auf Schrumpfschlauch ist mit dem PT-E560BT noch nicht an einem echten Gerät erprobt – erst ein Stück zur Probe drucken.</Notice>
              <PrinterPanel docs={typed ? [doc] : []} title={`Kabel ${data.text}`.trim()} waitText={typed ? undefined : 'Erst die Bezeichnung eintragen'} goLabel="Schlauch drucken" />
            </div>
          </div>
        </section>}
      </Card>
    </>
  );
}
