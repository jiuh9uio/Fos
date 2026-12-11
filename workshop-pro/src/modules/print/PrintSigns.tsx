import { useState } from 'react';
import { inkLabel, loadedCassette, signCassette } from '../../print/cassette';
import { autoSignLines, inkLighter, inkRgb, SIGN_KINDS, SIGN_TAPES, SIGN_WIDTHS, signDoc, SIGNS, signSrc, signTapeDoc, signText, TAPE_INKS, type SignKind, type TapeInk } from '../../print/signs';
import { Card, Field, Notice } from '../../ui/components';
import { LabelPreview } from './LabelPreview';
import { PrinterPanel } from './PrinterPanel';

/**
 * Färbt die Vorschau so ein, wie das Band aussieht: Was gedruckt wird (dunkler als die Druckschwelle), bekommt die Schriftfarbe,
 * alles andere die Bandfarbe. Die Schwelle entspricht der des Rasterdrucks (150 von 255).
 */
function TapeTint({ ink, tape }: { ink: TapeInk; tape: TapeInk }) {
  const a = inkRgb(ink), b = inkRgb(tape);
  const table = (i: number) => Array.from({ length: 17 }, (_, k) => ((k < 10 ? a[i] : b[i]) / 255).toFixed(3)).join(' ');
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="wp-tape-tint" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" />
        <feComponentTransfer><feFuncR type="discrete" tableValues={table(0)} /><feFuncG type="discrete" tableValues={table(1)} /><feFuncB type="discrete" tableValues={table(2)} /></feComponentTransfer>
      </filter>
    </svg>
  );
}

/** Warn-, Verbots-, Gebots-, Brandschutz- und Rettungszeichen aussuchen und als Schild oder auf Schriftband drucken. */
export function PrintSigns() {
  const [kind, setKind] = useState<SignKind>('warn');
  const [q, setQ] = useState('');
  const [code, setCode] = useState('');
  const [text, setText] = useState('');
  const [width, setWidth] = useState(100);
  const [medium, setMedium] = useState<'blatt' | 'band'>('blatt');
  /** Vorgabe: was im P-touch eingelegt ist (Breite und – wenn gewählt – Farben) */
  const [loaded] = useState(() => loadedCassette());
  /** Farben stehen fest (Kassette im Drucker hinterlegt oder von Hand gewählt)? Dann schlägt das Programm nur vor, stellt aber nichts um. */
  const [ownCol, setOwnCol] = useState(!!loaded?.known);
  const [tapeMm, setTapeMm] = useState(loaded && SIGN_TAPES.includes(loaded.mm) ? loaded.mm : 24);
  /** 0 = automatisch: größte Schrift, bei der das Band handlich bleibt */
  const [lines, setLines] = useState(0);

  const [ink, setInk] = useState<TapeInk>(loaded?.known ? loaded.ink : 'schwarz');
  const [tapeCol, setTapeCol] = useState<TapeInk>(loaded?.known ? loaded.tape : 'weiss');
  const band = medium === 'band', invert = inkLighter(ink, tapeCol), sameCol = ink === tapeCol;
  const needle = q.trim().toLowerCase();
  const shown = SIGNS.filter((s) => (needle ? `${s.code} ${s.name}`.toLowerCase().includes(needle) : s.kind === kind));
  const sign = SIGNS.find((s) => s.code === code);
  const useLines = lines || (sign ? autoSignLines(code, text, tapeMm) : 1);
  const doc = !sign ? null : band ? signTapeDoc({ code, text, tapeMm, lines: useLines, invert }) : signDoc({ code, text, width });
  /** passende Kassette zur Art des Zeichens in der gewählten Breite (nur, wenn sie in der Materialliste steht) */
  const wish = sign ? signCassette(sign.kind, tapeMm) : undefined;
  const suggest = (k: SignKind | undefined, mm: number) => { const w = k ? signCassette(k, mm) : undefined; if (w) { setInk(w.ink); setTapeCol(w.tape); } };
  const pick = (c: string) => { const s = SIGNS.find((x) => x.code === c); setCode(c); setText(signText(c)); if (!ownCol) suggest(s?.kind, tapeMm); };
  const short = sign ? signText(sign.code) : '';
  return (
    <Card title="Warn-, Verbots-, Gebots-, Brandschutz- oder Rettungszeichen">
      <div className="print-quick">
        <div className="ghs-form">
          <h3 className="sub-h">1. Welches Zeichen brauchst du?</h3>
          <div className="variants" data-sign-kinds>
            {SIGN_KINDS.map((k) => <button key={k.id} type="button" className={`btn ${!needle && kind === k.id ? 'active' : ''}`} aria-pressed={!needle && kind === k.id} title={k.hint} data-sign-kind={k.id} onClick={() => { setKind(k.id); setQ(''); }}>{k.label}</button>)}
          </div>
          <input type="search" aria-label="Zeichen suchen" placeholder="oder suchen, z. B. Feuerlöscher, Strom, Notausgang" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="ghs-grid sign-grid" data-sign-grid>
            {shown.map((s) => (
              <button key={s.code} type="button" className={`ghs-tile ${code === s.code ? 'active' : ''}`} aria-pressed={code === s.code} data-sign={s.code} onClick={() => pick(s.code)}>
                <img src={signSrc(s)} alt="" width={64} height={64} />
                <strong>{s.name}</strong>
                <span className="muted small">{s.code}</span>
              </button>
            ))}
            {shown.length === 0 && <p className="muted">Dazu ist kein Zeichen hinterlegt.</p>}
          </div>
          {sign && (
            <>
              <h3 className="sub-h">2. Worauf druckst du?</h3>
              <div className="variants" data-sign-medium>
                <button type="button" className={`btn ${band ? '' : 'active'}`} aria-pressed={!band} onClick={() => setMedium('blatt')}>Blatt oder Etikett (farbig)</button>
                <button type="button" className={`btn ${band ? 'active' : ''}`} aria-pressed={band} data-sign-tape onClick={() => { setMedium('band'); if (!ownCol) suggest(sign.kind, tapeMm); }}>Schriftband (z. B. P-touch)</button>
              </div>
              <h3 className="sub-h">3. Welcher Text soll dabeistehen?</h3>
              <p className="muted small">Der passende Text steht schon da. Du kannst ihn ändern oder einen anderen antippen.</p>
              <div className="variants" data-sign-texts>
                <button type="button" className={`btn small ${text === short ? 'active' : ''}`} aria-pressed={text === short} data-sign-text-short onClick={() => setText(short)}>Kurz: {short}</button>
                {sign.name !== short && <button type="button" className={`btn small ${text === sign.name ? 'active' : ''}`} aria-pressed={text === sign.name} data-sign-text-name onClick={() => setText(sign.name)}>Amtlicher Name</button>}
                <button type="button" className={`btn small ${text === '' ? 'active' : ''}`} aria-pressed={text === ''} data-sign-text-none onClick={() => setText('')}>Ohne Text</button>
              </div>
              <Field label={band ? 'Text neben dem Zeichen' : 'Text unter dem Zeichen'} help="leer lassen = nur das Zeichen"><input type="text" data-sign-text value={text} onChange={(e) => setText(e.target.value)} /></Field>
              {band ? (
                <>
                  <h3 className="sub-h">4. Welches Band liegt im Gerät?</h3>
                  <Field label="Breite des Bands" help="steht auf der Kassette, z. B. 24 mm">
                    <div className="variants" data-sign-tape-width>{SIGN_TAPES.map((w) => <button key={w} type="button" className={`btn ${tapeMm === w ? 'active' : ''}`} aria-pressed={tapeMm === w} onClick={() => { setTapeMm(w); if (!ownCol) suggest(sign.kind, w); }}>{w} mm</button>)}</div>
                  </Field>
                  {wish
                    ? <p className="small" data-sign-wish><span className="ink-dot" style={{ background: `rgb(${inkRgb(wish.tape).join(',')})` }} /> Passend zu diesem Zeichen: <strong>{inkLabel(wish.ink)} auf {inkLabel(wish.tape)}</strong>, {tapeMm} mm ({wish.code}). {ink === wish.ink && tapeCol === wish.tape ? 'Die Vorschau zeigt diese Kassette – sie muss im Gerät liegen.' : <>Eingestellt ist {inkLabel(ink)} auf {inkLabel(tapeCol)}. <button type="button" className="btn small" data-sign-wish-use onClick={() => { setInk(wish.ink); setTapeCol(wish.tape); setOwnCol(false); }}>Vorschau so einstellen</button></>}</p>
                    : <p className="small muted" data-sign-nowish>Für {tapeMm} mm ist keine Kassette in der passenden Farbe hinterlegt. Stell unten ein, was auf deiner Kassette steht.</p>}
                  <Field label="Farbe der Schrift" help="steht auf der Kassette, z. B. „Schwarz auf Gelb“ – das erste Wort ist die Schrift">
                    <div className="variants" data-sign-ink>{TAPE_INKS.map((c) => <button key={c.id} type="button" className={`btn small ${ink === c.id ? 'active' : ''}`} aria-pressed={ink === c.id} onClick={() => { setInk(c.id); setOwnCol(true); }}><span className="ink-dot" style={{ background: `rgb(${c.rgb.join(',')})` }} /> {c.label}</button>)}</div>
                  </Field>
                  <Field label="Farbe des Bands" help="das zweite Wort auf der Kassette">
                    <div className="variants" data-sign-tapecol>{TAPE_INKS.map((c) => <button key={c.id} type="button" className={`btn small ${tapeCol === c.id ? 'active' : ''}`} aria-pressed={tapeCol === c.id} onClick={() => { setTapeCol(c.id); setOwnCol(true); }}><span className="ink-dot" style={{ background: `rgb(${c.rgb.join(',')})` }} /> {c.label}</button>)}</div>
                  </Field>
                  <Field label="Größe der Schrift" help="Automatisch = so groß wie möglich, ohne dass das Band zu lang wird">
                    <div className="variants" data-sign-lines>{[0, 1, 2, 3].map((n) => <button key={n} type="button" className={`btn ${lines === n ? 'active' : ''}`} aria-pressed={lines === n} data-sign-lines-opt={n} onClick={() => setLines(n)}>{n === 0 ? `Automatisch (${useLines} ${useLines === 1 ? 'Zeile' : 'Zeilen'})` : n === 1 ? 'Groß (1 Zeile)' : n === 2 ? 'Mittel (2 Zeilen)' : 'Klein (3 Zeilen)'}</button>)}</div>
                  </Field>
                  <p className="muted small">Die Farben ändern nur die Vorschau – gedruckt wird immer in der Farbe der Kassette. Welche Kassetten es gibt, steht beim Hersteller des Geräts.</p>
                </>
              ) : (
                <>
                  <h3 className="sub-h">4. Wie breit soll das Zeichen sein?</h3>
                  <div className="variants" data-sign-widths>
                    {SIGN_WIDTHS.map((w) => <button key={w} type="button" className={`btn ${width === w ? 'active' : ''}`} aria-pressed={width === w} onClick={() => setWidth(w)}>{w} mm</button>)}
                  </div>
                  <p className="muted small">Je weiter weg man es erkennen soll, desto größer. 190 mm passt noch auf ein A4-Blatt.</p>
                </>
              )}
            </>
          )}
        </div>
        <div className="print-side">
          {doc ? (
            <>
              {band && <TapeTint ink={ink} tape={tapeCol} />}
              <div className={`label-stage ${band ? 'ghs-tape-stage sign-tape-stage' : ''}`} data-sign-stage={band ? `${ink}-auf-${tapeCol}` : undefined}><LabelPreview tint={false} doc={doc} zoom={band ? 3 : Math.min(4, 70 / doc.w)} /></div>
              {band
                ? <p className="small muted" data-sign-tape-len>Vorschau, dreifach vergrößert. Gedruckt wird ein Band von <strong>{(doc.w / 10).toLocaleString('de-DE', { maximumFractionDigits: 1 })} cm</strong> Länge ({tapeMm} mm breit).</p>
                : <p className="small muted">Vorschau. Gedruckt wird {doc.w.toLocaleString('de-DE')} × {doc.h.toLocaleString('de-DE')} mm.</p>}
              {band && invert && !sameCol && <p className="small muted" data-sign-invert>Die Schrift ist heller als das Band. Deshalb wird das Zeichen umgekehrt gedruckt: Die hellen Flächen bekommen Farbe, die dunklen bleiben bandfarben.</p>}
              {band && sameCol && <Notice kind="error"><span data-sign-samecol>Schrift und Band haben dieselbe Farbe – so wäre nichts zu sehen. Bitte so einstellen, wie es auf der Kassette steht.</span></Notice>}
              {!band && sign?.raster && <p className="small muted" data-sign-raster>Dieses Zeichen liegt als Bild aus Punkten vor (1200 Punkte breit). Bis etwa 10 cm Breite ist es scharf, bei sehr großen Schildern werden die Kanten etwas weicher.</p>}
            </>
          ) : <p className="lib-example" data-sign-empty>Links ein Zeichen antippen – hier erscheint die Vorschau.</p>}
          <PrinterPanel docs={doc ? [doc] : []} title={`Schild ${sign?.name ?? ''}`.trim()} waitText={!doc ? 'Erst links ein Zeichen antippen' : undefined} goLabel="Schild drucken" />
          {band
            ? <Notice kind="warn"><span data-sign-tape-note>Auf dem Band ist das Zeichen einfarbig. Das ist eine Beschriftung, die man gut erkennt – aber kein Sicherheitsschild in den vorgeschriebenen Farben. Wo ein richtiges Schild Pflicht ist, das farbige Blatt oder ein gekauftes Schild nehmen.</span></Notice>
            : <Notice kind="warn">Diese Zeichen leben von ihrer Farbe (Gelb, Rot, Blau, Grün). Ein Etikettendrucker, der nur Schwarz kann, macht daraus kein richtiges Schild – dafür einen Farbdrucker nehmen.</Notice>}
        </div>
      </div>
      <details className="ghs-about">
        <summary>Was du über diese Schilder wissen musst</summary>
        <ul>
          <li>Die Bilder stammen von Wikimedia Commons (dort als gemeinfrei ausgewiesen). Die meisten sind die Originaldateien, ein Teil ist die von Wikimedia daraus berechnete Bildfassung. Es sind Zeichen nach ISO 7010 – aber nicht alle, die es gibt, sondern nur die hier gezeigten.</li>
          <li>Nicht geprüft: ob Bild, Name und Größe genau der Norm (DIN EN ISO 7010) und der Arbeitsstättenregel ASR A1.3 entsprechen.</li>
          <li>Für <strong>vorgeschriebene</strong> Schilder – Fluchtwege, Feuerlöscher, Notausgänge – gelten Regeln zu Größe, Material (oft nachleuchtend) und Anbringung. Ein Papierausdruck ist dafür kein Ersatz, sondern eine Übergangslösung oder ein zusätzlicher Hinweis.</li>
        </ul>
      </details>
    </Card>
  );
}
