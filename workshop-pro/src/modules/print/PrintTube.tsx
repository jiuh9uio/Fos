import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { alongTapes, alongWidth, CABLE_TYPES, diaFromGirth, flagTapes, TUBE_MAX, TUBE_MIN, TUBE_SOURCE, TUBES, tubesForRange } from '../../print/cableTube';
import { BAND_MIN, bandLines, cableFlagDoc, fitBandLength, FORMATS, libraryTemplate, squeezeOf, type FormatId } from '../../print/library';
import { loadedCassette } from '../../print/cassette';
import { resolve, type Data } from '../../print/model';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { LabelPreview } from './LabelPreview';
import { PrinterPanel } from './PrinterPanel';

const de = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });

/** Schemaskizze: Leitung im Schnitt mit Maß, daneben die Leitung mit aufgeschobenem, beschriftetem Schlauch. Nicht maßstäblich. */
function TubeSketch({ dia, text, tube, diaText }: { dia: number; text: string; tube: string; diaText?: string }) {
  const r = Math.max(10, Math.min(30, 8 + dia * 1.6));
  return (
    <svg className="tube-sketch" viewBox="0 0 360 110" role="img" aria-label="Skizze: Leitung mit Schrumpfschlauch" data-tube-sketch>
      <circle cx="50" cy="52" r={r} fill="#d9d4c7" stroke="#333" strokeWidth="2" />
      <circle cx="50" cy="52" r={r * 0.45} fill="#b87333" stroke="#333" strokeWidth="1" />
      <line x1={50 - r} y1="96" x2={50 + r} y2="96" stroke="#333" strokeWidth="1.5" />
      <line x1={50 - r} y1="90" x2={50 - r} y2="102" stroke="#333" strokeWidth="1.5" /><line x1={50 + r} y1="90" x2={50 + r} y2="102" stroke="#333" strokeWidth="1.5" />
      <text x="50" y="12" textAnchor="middle" fontSize="12" fill="currentColor">{diaText ?? (dia > 0 ? `Ø ${de(dia)} mm` : 'Ø messen')}</text>
      <rect x="120" y={52 - r * 0.6} width="230" height={r * 1.2} rx={r * 0.6} fill="#d9d4c7" stroke="#333" strokeWidth="2" />
      <rect x="170" y={52 - r * 0.6 - 5} width="130" height={r * 1.2 + 10} rx="4" fill="#fff" stroke="#333" strokeWidth="2" />
      <text x="235" y="57" textAnchor="middle" fontSize="13" fontWeight="700" fill="#111">{(text || 'W12').slice(0, 14)}</text>
      <text x="235" y="104" textAnchor="middle" fontSize="11" fill="currentColor">{tube}</text>
    </svg>
  );
}

/** Kabel beschriften: Kabel wählen oder messen → Schrumpfschlauch oder Band mit passender Kassette → Text → drucken. */
export function PrintTube() {
  const [kind, setKind] = useState(''), [size, setSize] = useState('');
  const [dia, setDia] = useState(0), [girth, setGirth] = useState(0), [by, setBy] = useState<'dia' | 'umfang'>('dia');
  const [how, setHow] = useState<'' | 'schlauch' | 'fahne' | 'laengs'>(''), [pick, setPick] = useState(''), [bandMm, setBandMm] = useState(0);
  const [text, setText] = useState(''), [line2, setLine2] = useState<string | undefined>();
  const type = CABLE_TYPES.find((t) => t.id === kind), sz = type?.sizes.find((x) => x.id === size);
  const measured = by === 'dia' ? dia : diaFromGirth(girth);
  // gemessen geht vor: der Richtwert der Liste gilt nur, solange nichts gemessen ist
  const lo = measured > 0 ? measured : sz?.lo ?? 0, hi = measured > 0 ? measured : sz?.hi ?? 0, known = lo > 0;
  const fits = tubesForRange(lo, hi);
  const mode: 'schlauch' | 'fahne' | 'laengs' = how || (fits.length ? 'schlauch' : 'fahne');
  const tube = fits.find((t) => t.code === pick) ?? fits[0];
  // Bandbreite: gewählt, sonst die eingelegte Kassette, sonst Fahne 12 mm bzw. längs das breiteste Band bis zum halben Umfang
  const tapes = mode === 'laengs' ? alongTapes() : flagTapes(), inMm = loadedCassette()?.mm;
  const flex = tapes.find((t) => t.mm === bandMm) ?? tapes.find((t) => t.mm === inMm) ?? tapes.find((t) => t.mm === (mode === 'laengs' ? alongWidth(hi) : 12)) ?? tapes[0];
  const formatId = (mode === 'schlauch' ? tube?.format : flex.format) as FormatId | undefined;
  const fmt = formatId ? FORMATS[formatId] : undefined, two = fmt ? bandLines(fmt) >= 2 : false;
  const cableName = type && sz ? `${type.name === 'Netzwerk' ? '' : `${type.name} `}${sz.label}` : '';
  const second = line2 ?? cableName;
  const data: Data = useMemo(() => ({ text: text.trim(), zeile2: two ? second.trim() : '', zeile3: '' }), [text, second, two]);
  const typed = !!data.text;
  const doc = useMemo(() => {
    if (!formatId || !known || (mode === 'schlauch' && !tube)) return undefined;
    const shown: Data = typed ? data : { ...data, text: 'W12' };
    if (mode === 'fahne') return cableFlagDoc(formatId, shown, hi)?.doc;
    const id = `lib-leitung-${formatId}`;
    let t = libraryTemplate(id);
    if (t && squeezeOf(resolve(t.doc, shown)) > 1) { const n = fitBandLength(id, shown, undefined, Math.max(BAND_MIN, t.doc.w)); if (n) t = libraryTemplate(id, { bandLen: n }) ?? t; }
    return t ? resolve(t.doc, shown) : undefined;
  }, [formatId, known, mode, tube, data, typed]);
  const range = lo === hi ? `Ø ${de(lo)} mm` : `Ø ${de(lo)}–${de(hi)} mm`;
  return (
    <>
      <p className="row-actions no-print"><Link className="btn ghost" to="/drucken">← Andere Vorlage</Link></p>
      <Card title="Kabel beschriften">
        <section className="lib-step"><h4><span className="lib-step-nr">1</span> Welches Kabel?</h4>
          <div className="choice-row compact" role="group" aria-label="Kabelart" data-cable-types>
            {CABLE_TYPES.map((t) => <button key={t.id} type="button" className={`choice-btn${kind === t.id ? ' on' : ''}`} aria-pressed={kind === t.id} data-cable-type={t.id} onClick={() => { setKind(t.id); setSize(t.sizes.length === 1 ? t.sizes[0].id : ''); setDia(0); setGirth(0); setPick(''); setHow(''); }}><strong>{t.name}</strong><br /><span className="small muted">{t.hint}</span></button>)}
            <button type="button" className={`choice-btn${kind === 'mess' ? ' on' : ''}`} aria-pressed={kind === 'mess'} data-cable-type="mess" onClick={() => { setKind('mess'); setSize(''); setPick(''); setHow(''); }}><strong>Anderes Kabel</strong><br /><span className="small muted">selbst messen</span></button>
          </div>
          {type && type.sizes.length > 1 && <div className="variants" data-cable-sizes>{type.sizes.map((x) => <button key={x.id} type="button" className={`btn ${size === x.id ? 'active' : ''}`} aria-pressed={size === x.id} data-cable-size={x.id} onClick={() => { setSize(x.id); setPick(''); setHow(''); }}>{x.label}</button>)}</div>}
          {sz && <p data-cable-dia>Außen etwa <strong>{sz.lo === sz.hi ? `${de(sz.lo)} mm` : `${de(sz.lo)}–${de(sz.hi)} mm`}</strong> dick. <span className="small muted">Richtwert aus Datenblättern ({sz.src}) – je nach Hersteller etwas anders. Nachmessen ist sicherer.</span></p>}
          {(kind === 'mess' || sz) && <details className="lib-more" open={kind === 'mess'} data-cable-measure><summary>{kind === 'mess' ? 'Maß eintragen' : 'Selbst gemessen? Hier eintragen – das gilt dann'}</summary>
            <div className="choice-row compact" role="group" aria-label="Was wurde gemessen?">
              <button type="button" className={`choice-btn${by === 'dia' ? ' on' : ''}`} aria-pressed={by === 'dia'} data-tube-by="dia" onClick={() => setBy('dia')}>Durchmesser (Messschieber)</button>
              <button type="button" className={`choice-btn${by === 'umfang' ? ' on' : ''}`} aria-pressed={by === 'umfang'} data-tube-by="umfang" onClick={() => setBy('umfang')}>Umfang (Maßband herum)</button>
            </div>
            {by === 'dia' ? <Field label="Außendurchmesser in mm"><NumInput ariaLabel="Außendurchmesser in mm" value={dia} onChange={setDia} placeholder="z. B. 9" /></Field>
              : <Field label="Umfang in mm"><NumInput ariaLabel="Umfang in mm" value={girth} onChange={setGirth} placeholder="z. B. 28" /></Field>}
            {by === 'umfang' && measured > 0 && <p className="small" data-tube-dia>Das sind etwa <strong>Ø {de(measured)} mm</strong> (Umfang geteilt durch 3,14).</p>}
            <p className="small muted">Außen über den Mantel messen, an der Stelle, wo die Beschriftung sitzen soll.</p>
          </details>}
          {known && <><TubeSketch dia={(lo + hi) / 2} diaText={range} text={data.text} tube={mode === 'schlauch' && tube ? `Schlauch ${de(tube.mm)} mm` : mode === 'fahne' ? `Fahne ${flex.mm} mm` : `Band ${flex.mm} mm`} /><p className="small muted">Skizze nicht maßstäblich.</p></>}
        </section>

        {known && <section className="lib-step"><h4><span className="lib-step-nr">2</span> Womit beschriften?</h4>
          <div className="choice-row compact" role="group" aria-label="Schlauch oder Band" data-cable-how>
            <button type="button" className={`choice-btn${mode === 'schlauch' ? ' on' : ''}`} aria-pressed={mode === 'schlauch'} disabled={!fits.length} data-cable-how-tube onClick={() => setHow('schlauch')}><strong>Schrumpfschlauch</strong><br /><span className="small muted">muss vor dem Anschließen aufs Kabel</span></button>
            <button type="button" className={`choice-btn${mode === 'fahne' ? ' on' : ''}`} aria-pressed={mode === 'fahne'} data-cable-how-band onClick={() => { setHow('fahne'); setBandMm(0); }}><strong>Fahne</strong><br /><span className="small muted">Band ums Kabel, Enden zusammenkleben – steht ab und ist gut lesbar</span></button>
            <button type="button" className={`choice-btn${mode === 'laengs' ? ' on' : ''}`} aria-pressed={mode === 'laengs'} data-cable-how-along onClick={() => { setHow('laengs'); setBandMm(0); }}><strong>Längs aufkleben</strong><br /><span className="small muted">Band der Länge nach aufs Kabel – nichts steht ab</span></button>
          </div>
          {!fits.length && <div data-tube-none><Notice kind="warn">{hi < TUBE_MIN ? `Für ${range} ist auch der kleinste Schlauch zu groß (Brother empfiehlt ihn ab ${de(TUBE_MIN)} mm).` : lo > TUBE_MAX ? `Für ${range} ist auch der größte Schlauch zu klein (Brother empfiehlt ihn bis ${de(TUBE_MAX)} mm).` : `Für ${range} passt kein Schlauch über den ganzen Bereich – mit dem gemessenen Durchmesser lässt es sich genau sagen.`} Darum hier die Fahne.</Notice></div>}
          {mode === 'schlauch' && tube && <>
            <p data-cable-advice>Vorschlag für {range}: <strong>Schlauch {de(tube.mm)} mm, Kassette {tube.code}</strong>{fits.length > 1 && tube === fits[0] ? ' – der kleinste, der laut Brother passt.' : '.'}</p>
            <div className="variants" data-tube-fits>{fits.map((t) => <button key={t.code} type="button" className={`btn ${tube.code === t.code ? 'active' : ''}`} aria-pressed={tube.code === t.code} data-tube={t.code} onClick={() => setPick(t.code)}><strong>{de(t.mm)} mm</strong> · {t.code}<span className="small muted"> · für Ø {de(t.min)}–{de(t.max)} mm</span></button>)}</div>
            {fits.length > 1 && <p className="small" data-tube-two>Laut Brother passen beide. Der breitere hat mehr Platz für die Schrift.</p>}
          </>}
          {mode !== 'schlauch' && <>
            <p data-cable-advice>Vorschlag: <strong>flexibles Band {flex.mm} mm, Kassette {flex.code}</strong> – laut Brother zum Umwickeln von Kabeln und für gewölbte Flächen.</p>
            <div className="variants" data-band-widths>{tapes.map((t) => <button key={t.mm} type="button" className={`btn ${flex.mm === t.mm ? 'active' : ''}`} aria-pressed={flex.mm === t.mm} data-band={t.mm} onClick={() => setBandMm(t.mm)}><strong>{t.mm} mm</strong> · {t.code}</button>)}</div>
            {mode === 'fahne' ? <p className="small" data-flag-how>So geht es: Das leere Stück in der Mitte ({Math.ceil(Math.PI * hi + 2)} mm, zwischen den zwei Strichen) kommt ums Kabel, die beiden beschrifteten Enden klebst du aufeinander. Der Text steht dann auf beiden Seiten.</p>
              : <p className="small" data-along-how>So geht es: Band der Länge nach aufs Kabel kleben, der Text läuft am Kabel entlang.{flex.mm > (Math.PI * hi) / 2 ? ` Achtung: ${flex.mm} mm sind mehr als der halbe Kabelumfang (${de((Math.PI * hi) / 2)} mm) – ein Teil der Schrift liegt dann hinten.` : ''}</p>}
          </>}
          <details className="lib-more"><summary>Alle Schläuche ansehen</summary>
            <table className="table" data-tube-table><thead><tr><th>Schlauch (flach)</th><th>Kassette</th><th>für Kabel Ø</th></tr></thead><tbody>{TUBES.map((t) => <tr key={t.code}><td>{de(t.mm)} mm</td><td>{t.code}</td><td>{de(t.min)}–{de(t.max)} mm</td></tr>)}</tbody></table>
            <p className="small muted">Quelle: {TUBE_SOURCE}. Schwarz auf Weiß, 1,5 m je Kassette. Die Breite gilt für den flach gelegten Schlauch.</p>
          </details>
        </section>}

        {doc && <section className="lib-step"><h4><span className="lib-step-nr">3</span> Was soll draufstehen?</h4>
          <div className="print-quick">
            <div className="form-grid">
              <Field label="Bezeichnung"><input type="text" aria-label="Bezeichnung" placeholder="z. B. W12" value={text} onChange={(e) => setText(e.target.value)} /></Field>
              {two ? <Field label="Zweite Zeile (wenn gewünscht)"><input type="text" aria-label="Zweite Zeile" placeholder="z. B. Küche" value={second} onChange={(e) => setLine2(e.target.value)} /></Field>
                : <p className="small muted" data-tube-oneline>Hier passt nur eine Zeile.</p>}
              {two && cableName && line2 === undefined && <p className="small muted" data-cable-line2>Vorschlag für die zweite Zeile: die Kabelart. Du kannst sie überschreiben, z. B. mit dem Ziel „Küche".</p>}
            </div>
            <div className="print-side">
              <div className="label-stage"><LabelPreview doc={doc} zoom={Math.min(3, 85 / Math.max(doc.w, 1))} /></div>
              {!typed && <p className="lib-example" data-print-example>„W12" ist ein Beispiel – gedruckt wird erst, wenn du die Bezeichnung einträgst.</p>}
              <p className="small muted" data-cable-need>Du brauchst: {mode === 'schlauch' && tube ? `Schlauch ${de(tube.mm)} mm (${tube.code})` : `Band ${flex.mm} mm (am besten ${flex.code})`}, {de(doc.w)} mm lang.</p>
              {mode === 'schlauch' && <Notice>Schlauch vor dem Anschließen über die Leitung schieben, dann mit Heißluft schrumpfen. Der Druck auf Schrumpfschlauch ist mit dem PT-E560BT noch nicht an einem echten Gerät erprobt – erst ein Stück zur Probe drucken.</Notice>}
              <PrinterPanel docs={typed ? [doc] : []} title={`Kabel ${data.text}`.trim()} waitText={typed ? undefined : 'Erst die Bezeichnung eintragen'} goLabel={mode === 'schlauch' ? 'Schlauch drucken' : mode === 'fahne' ? 'Fahne drucken' : 'Etikett drucken'} />
            </div>
          </div>
        </section>}
      </Card>
    </>
  );
}
