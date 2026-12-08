import { useState } from 'react';
import { SIGN_KINDS, SIGN_WIDTHS, signDoc, SIGNS, signSrc, type SignKind } from '../../print/signs';
import { Card, Field, Notice } from '../../ui/components';
import { LabelPreview } from './LabelPreview';
import { PrinterPanel } from './PrinterPanel';

/** Warn-, Brandschutz- und Rettungszeichen aussuchen und als Schild drucken. */
export function PrintSigns() {
  const [kind, setKind] = useState<SignKind>('warn');
  const [q, setQ] = useState('');
  const [code, setCode] = useState('');
  const [text, setText] = useState('');
  const [width, setWidth] = useState(100);
  const needle = q.trim().toLowerCase();
  const shown = SIGNS.filter((s) => (needle ? `${s.code} ${s.name}`.toLowerCase().includes(needle) : s.kind === kind));
  const sign = SIGNS.find((s) => s.code === code);
  const doc = sign ? signDoc({ code, text, width }) : null;
  const pick = (c: string) => { const s = SIGNS.find((x) => x.code === c); setCode(c); setText(s?.name ?? ''); };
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
              <h3 className="sub-h">2. Soll Text darunter stehen?</h3>
              <Field label="Text unter dem Zeichen" help="leer lassen = nur das Zeichen"><input type="text" data-sign-text value={text} onChange={(e) => setText(e.target.value)} /></Field>
              <h3 className="sub-h">3. Wie breit soll das Zeichen sein?</h3>
              <div className="variants" data-sign-widths>
                {SIGN_WIDTHS.map((w) => <button key={w} type="button" className={`btn ${width === w ? 'active' : ''}`} aria-pressed={width === w} onClick={() => setWidth(w)}>{w} mm</button>)}
              </div>
              <p className="muted small">Je weiter weg man es erkennen soll, desto größer. 190 mm passt noch auf ein A4-Blatt.</p>
            </>
          )}
        </div>
        <div className="print-side">
          {doc ? (
            <>
              <div className="label-stage"><LabelPreview doc={doc} zoom={Math.min(4, 70 / doc.w)} /></div>
              <p className="small muted">Vorschau. Gedruckt wird {doc.w.toLocaleString('de-DE')} × {doc.h.toLocaleString('de-DE')} mm.</p>
              {sign?.raster && <p className="small muted" data-sign-raster>Dieses Zeichen liegt als Bild aus Punkten vor (1200 Punkte breit). Bis etwa 10 cm Breite ist es scharf, bei sehr großen Schildern werden die Kanten etwas weicher.</p>}
            </>
          ) : <p className="lib-example" data-sign-empty>Links ein Zeichen antippen – hier erscheint die Vorschau.</p>}
          <PrinterPanel docs={doc ? [doc] : []} title={`Schild ${sign?.name ?? ''}`.trim()} waitText={!doc ? 'Erst links ein Zeichen antippen' : undefined} goLabel="Schild drucken" />
          <Notice kind="warn">Diese Zeichen leben von ihrer Farbe (Gelb, Rot, Blau, Grün). Ein Etikettendrucker, der nur Schwarz kann, macht daraus kein richtiges Schild – dafür einen Farbdrucker nehmen.</Notice>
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
