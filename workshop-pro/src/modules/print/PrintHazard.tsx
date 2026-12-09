import { useMemo, useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { EMPTY_HAZARD, hazardLayout, hazardReady, HEADLINE_HINTS, HEADLINE_MAX, MIN_BODY_PT, sizeOf, TAPE_COLORS, TAPE_PTS, tapePtOf, type HazardInput } from '../../print/ghs';
import { COMMON_PRECAUTIONS, hazardSuggestions, H_STATEMENTS, HAZARD_SIZES, P_STATEMENTS, PICTOGRAMS, pictogramSrc, SIGNAL_WORDS, type Statement } from '../../print/ghsData';
import { removeHazard, saveHazard, useHazardLabels } from '../../store/hazardLabels';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { LabelPreview } from './LabelPreview';
import { loadedCassette } from '../../print/cassette';
import { PrinterPanel } from './PrinterPanel';

/** Sätze aussuchen (nach Nummer oder Wort suchen), Text bleibt änderbar – gedruckt wird, was im Feld steht. */
function StatementPicker({ kind, all, value, onChange, example, suggest, suggestTitle }: { kind: 'h' | 'p'; all: Statement[]; value: string[]; onChange: (v: string[]) => void; example: string; suggest: Statement[]; suggestTitle: string }) {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase().replace(/\s+/g, '');
  const hits = needle ? all.filter((s) => `${s.code}${s.text}`.toLowerCase().replace(/\s+/g, '').includes(needle)).slice(0, 12) : [];
  const add = (t: string) => { if (t.trim() && !value.includes(t)) onChange([...value, t]); setQ(''); };
  const open = suggest.filter((s) => !value.includes(s.text));
  return (
    <div data-ghs-statements={kind}>
      {open.length > 0 && (
        <div className="ghs-suggest" data-ghs-suggest={kind}>
          <p className="small"><strong>{suggestTitle}</strong> Antippen, was auch auf dem Original steht:</p>
          <ul className="plain-list ghs-hits">
            {open.map((s) => <li key={s.code}><button type="button" className="btn small ghs-hit" data-ghs-suggestion={s.code} onClick={() => add(s.text)}><strong>{s.code}</strong> {s.text}</button></li>)}
          </ul>
        </div>
      )}
      <input type="search" aria-label={kind === 'h' ? 'Gefahrenhinweis suchen' : 'Sicherheitshinweis suchen'} placeholder={`Nummer oder Wort eintippen, ${example}`} value={q} onChange={(e) => setQ(e.target.value)} />
      {needle && (
        <ul className="plain-list ghs-hits">
          {hits.map((s) => <li key={s.code}><button type="button" className="btn small ghs-hit" data-ghs-hit={s.code} onClick={() => add(s.text)}><strong>{s.code}</strong> {s.text}</button></li>)}
          <li><button type="button" className="btn small ghost" data-ghs-free onClick={() => add(q.trim())}><Plus size={14} /> „{q.trim()}" als eigenen Text übernehmen</button></li>
        </ul>
      )}
      {value.length > 0 && (
        <ul className="plain-list ghs-chosen">
          {value.map((t, i) => (
            <li key={i}>
              <textarea rows={2} aria-label={`${kind === 'h' ? 'Gefahrenhinweis' : 'Sicherheitshinweis'} ${i + 1}`} value={t} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} />
              <button type="button" className="btn small ghost" aria-label="Satz entfernen" onClick={() => onChange(value.filter((_, j) => j !== i))}><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Gefahrstoff-Etikett: Angaben vom Originalgebinde abschreiben, Vorschau, drucken. */
export function PrintHazard() {
  const saved = useHazardLabels();
  const [d, setD] = useState<HazardInput>(EMPTY_HAZARD);
  const [msg, setMsg] = useState('');
  const set = (p: Partial<HazardInput>) => { setD((x) => ({ ...x, ...p })); setMsg(''); };
  const lay = useMemo(() => hazardLayout(d), [d]);
  const size = sizeOf(d);
  const ready = hazardReady(d);
  const toggle = (id: string) => set({ pictograms: d.pictograms.includes(id) ? d.pictograms.filter((p) => p !== id) : PICTOGRAMS.filter((p) => p.id === id || d.pictograms.includes(p.id)).map((p) => p.id) });
  const example = hazardLayout({ ...EMPTY_HAZARD, name: 'Sanitärreiniger (Beispiel)', pictograms: ['acid'], signal: 'Gefahr', hazards: ['Verursacht schwere Verätzungen der Haut und schwere Augenschäden.'], precautions: ['Darf nicht in die Hände von Kindern gelangen.'], sizeId: d.sizeId, headline: d.headline, w: d.w, h: d.h, mono: d.mono, tapePt: d.tapePt });
  const tape = !!size.tape, de = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const shown = ready ? lay : example;
  /** ohne eigene Wahl: Weiß, wenn im P-touch ein weißes Band eingelegt ist, sonst Gelb */
  const tapeColor = d.tapeColor ?? (loadedCassette()?.known && loadedCassette()?.tape === 'weiss' ? 'weiss' : 'gelb');
  const headHints = d.pictograms.map((id) => HEADLINE_HINTS[id]).filter((h): h is string => !!h);

  return (
    <>
      <Notice kind="warn">
        <strong>Bitte abschreiben, nicht raten.</strong> Nimm die Originalflasche oder das Sicherheitsdatenblatt und übertrage genau, was dort steht: Zeichen, Signalwort und Sätze. Das Programm weiß nicht, was in deiner Flasche ist, und entscheidet nicht, welches Zeichen gilt.
      </Notice>
      {saved.length > 0 && (
        <Card title="Gespeicherte Etiketten">
          <ul className="plain-list" data-ghs-saved>
            {saved.map((s) => (
              <li key={s.id} className="ghs-saved-row">
                <button type="button" className="btn small" onClick={() => { const { id: _i, savedAt: _s, ...rest } = s; void _i; void _s; setD(rest); setMsg(''); }}>{s.name}</button>
                <span className="muted small">{s.pictograms.length} Zeichen{s.signal ? ` · ${s.signal}` : ''}</span>
                <button type="button" className="btn small ghost" aria-label={`${s.name} löschen`} onClick={() => removeHazard(s.id)}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Gefahrstoff-Etikett">
        <div className="print-quick">
          <div className="ghs-form">
            <h3 className="sub-h">1. Was ist in der Flasche?</h3>
            <Field label="Name des Produkts" help="genau wie auf dem Original, z. B. Sanitärreiniger Marke XY"><input type="text" data-ghs-name value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>

            <h3 className="sub-h">2. Welche Zeichen sind auf dem Original?</h3>
            <p className="muted small">Alle antippen, die auf der Originalflasche abgebildet sind.</p>
            <div className="ghs-grid" data-ghs-pictograms>
              {PICTOGRAMS.map((p) => (
                <button key={p.id} type="button" className={`ghs-tile ${d.pictograms.includes(p.id) ? 'active' : ''}`} aria-pressed={d.pictograms.includes(p.id)} data-ghs-pic={p.id} onClick={() => toggle(p.id)}>
                  <img src={pictogramSrc(p)} alt="" width={64} height={64} />
                  <strong>{p.name}</strong>
                  <span className="muted small">{p.plain} · {p.code}</span>
                </button>
              ))}
            </div>

            <h3 className="sub-h">3. Welches Wort steht groß darunter?</h3>
            <div className="variants" data-ghs-signal>
              {SIGNAL_WORDS.map((s) => <button key={s.id || 'keins'} type="button" className={`btn ${d.signal === s.id ? 'active' : ''}`} aria-pressed={d.signal === s.id} title={s.hint} onClick={() => set({ signal: s.id })}>{s.label}</button>)}
            </div>

            <h3 className="sub-h">4. Gefahrenhinweise (was passieren kann)</h3>
            <p className="muted small">Auf dem Original oft mit „H" und einer Nummer, z. B. H314.</p>
            <StatementPicker kind="h" all={H_STATEMENTS} value={d.hazards} onChange={(v) => set({ hazards: v })} example="z. B. H314 oder „Verätzungen“" suggest={hazardSuggestions(d.pictograms)} suggestTitle="Passend zu deinen Zeichen." />

            <h3 className="sub-h">5. Sicherheitshinweise (was man tun soll)</h3>
            <p className="muted small">Auf dem Original oft mit „P" und einer Nummer, z. B. P102. Hier ist nur eine Auswahl häufiger Sätze hinterlegt – fehlt einer, als eigenen Text eintippen.</p>
            <StatementPicker kind="p" all={P_STATEMENTS} value={d.precautions} onChange={(v) => set({ precautions: v })} example="z. B. P102 oder „Kinder“" suggest={d.pictograms.length ? COMMON_PRECAUTIONS : []} suggestTitle="Steht häufig auf Reinigern." />

            <h3 className="sub-h">6. Zusatz (freiwillig)</h3>
            <Field label="Weitere Zeilen" help="eine Zeile je Angabe, z. B. Hersteller und Telefon, Menge, „abgefüllt am 07.12.2026“"><textarea rows={3} data-ghs-extra value={d.extra.join('\n')} onChange={(e) => set({ extra: e.target.value.split('\n') })} /></Field>

            <h3 className="sub-h">7. Worauf druckst du?</h3>
            <div className="variants" data-ghs-medium>
              <button type="button" className={`btn ${tape ? '' : 'active'}`} aria-pressed={!tape} onClick={() => set({ sizeId: 'bis3' })}>Etikett (Bogen oder Rolle)</button>
              <button type="button" className={`btn ${tape ? 'active' : ''}`} aria-pressed={tape} data-ghs-tape onClick={() => set({ sizeId: 'band24' })}>Schriftband (z. B. P-touch)</button>
            </div>
            {tape ? (
              <>
                <Field label="Breite des Bands" help="steht auf der Kassette, z. B. 24 mm">
                  <div className="variants" data-ghs-tape-width>{HAZARD_SIZES.filter((s) => s.tape).map((s) => <button key={s.id} type="button" className={`btn ${d.sizeId === s.id ? 'active' : ''}`} aria-pressed={d.sizeId === s.id} onClick={() => set({ sizeId: s.id })}>{s.tape} mm</button>)}</div>
                </Field>
                <Field label="Schrift" help="je kleiner, desto kürzer wird das Band">
                  <div className="variants" data-ghs-tape-pt>{TAPE_PTS.map((p) => <button key={p} type="button" className={`btn ${tapePtOf(d) === p ? 'active' : ''}`} aria-pressed={tapePtOf(d) === p} onClick={() => set({ tapePt: p })}>{p === 4 ? 'Winzig' : p === 5 ? 'Klein' : 'Gut lesbar'} ({p} pt)</button>)}</div>
                </Field>
                <p className="muted small">Das Band wird so lang, wie der Text es braucht. Breiteres Band = mehr Zeilen = kürzeres Etikett.</p>
                <Field label="Farbe des Bands" help="steht auf der Kassette – ändert nur die Vorschau, gedruckt wird immer schwarz">
                  <div className="variants" data-ghs-tape-color>{TAPE_COLORS.map((c) => <button key={c.id} type="button" className={`btn ${tapeColor === c.id ? 'active' : ''}`} aria-pressed={tapeColor === c.id} onClick={() => set({ tapeColor: c.id })}>{c.label}</button>)}</div>
                </Field>
                <Field label="Großes Wort neben dem Zeichen (freiwillig)" help="ein Wort, das man von Weitem liest, z. B. Ätzend. Es steht groß unter dem Signalwort.">
                  <input type="text" data-ghs-headline maxLength={HEADLINE_MAX} value={d.headline ?? ''} onChange={(e) => set({ headline: e.target.value })} placeholder="z. B. Ätzend" />
                </Field>
                {headHints.length > 0 && <div className="variants" data-ghs-headline-hints>{headHints.map((h) => <button key={h} type="button" className={`btn small ${(d.headline ?? '').trim() === h ? 'active' : ''}`} onClick={() => set({ headline: h })}>{h}</button>)}</div>}
                <p className="muted small">Das große Wort ist dein eigenes Kurzwort, kein Text aus der Vorschrift. Die Gefahren- und Sicherheitshinweise vom Original gehören trotzdem klein dahinter.</p>
              </>
            ) : (
              <>
                <Field label="Wie groß ist der Behälter?"><select aria-label="Etikettengröße" data-ghs-size value={d.sizeId} onChange={(e) => set({ sizeId: e.target.value })}>{HAZARD_SIZES.filter((s) => !s.tape).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
                {!size.clp && (
                  <div className="form-grid">
                    <Field label="Breite (mm)"><NumInput ariaLabel="Etikett Breite in mm" value={d.w ?? size.w} onChange={(v) => set({ w: v })} unit="mm" /></Field>
                    <Field label="Höhe (mm)"><NumInput ariaLabel="Etikett Höhe in mm" value={d.h ?? size.h} onChange={(v) => set({ h: v })} unit="mm" /></Field>
                  </div>
                )}
                <label className="check"><input type="checkbox" data-ghs-mono checked={!!d.mono} onChange={(e) => set({ mono: e.target.checked })} /> Mein Drucker druckt nur Schwarz (Rand der Zeichen schwarz statt rot)</label>
              </>
            )}
          </div>

          <div className="print-side">
            <div className={`label-stage ${tape ? `ghs-tape-stage ${tapeColor === 'gelb' ? 'ghs-tape-yellow' : ''}` : ''}`} data-ghs-stage={tape ? tapeColor : undefined}><LabelPreview tint={false} doc={shown.doc} zoom={tape ? 3 : Math.min(4, 70 / shown.doc.w)} /></div>
            {!ready && <p className="lib-example" data-ghs-example>Beispiel – gedruckt wird nur, was du einträgst.</p>}
            {tape
              ? <p className="small muted" data-ghs-tape-len>Vorschau, dreifach vergrößert – zur Seite schieben, um alles zu sehen. Gedruckt wird ein Band von <strong>{de(shown.doc.w / 10)} cm</strong> Länge ({size.tape} mm breit, Schrift {shown.bodyPt} pt).</p>
              : <p className="small muted">Vorschau. Gedruckt wird {size.w} × {size.h} mm, Zeichen mit {shown.pictoSide.toLocaleString('de-DE')} mm Kantenlänge.</p>}
            {ready && lay.overflow && tape && <Notice kind="error"><span data-ghs-overflow>Das Band würde länger als 1 Meter. Bitte ein breiteres Band nehmen.</span></Notice>}
            {ready && lay.overflow && !tape && <Notice kind="error"><span data-ghs-overflow>Das passt nicht alles auf dieses Etikett (kleinste Schrift {MIN_BODY_PT} pt). Bitte ein größeres Etikett wählen – Sätze weglassen darfst du nur, wenn sie auch auf dem Original fehlen.</span></Notice>}
            {tape && <Notice kind="warn"><span data-ghs-tape-note>Ein Schriftband ist ein <strong>Behelf für den eigenen Betrieb</strong>: Es druckt nur eine Farbe (kein roter Rand), und die Zeichen sind mit {de(shown.pictoSide)} mm Kantenlänge kleiner als die für Etiketten vorgesehenen 16 mm (Richtwert). Ob das bei euch ausreicht, regelt die TRGS 201 – das hat das Programm nicht geprüft.{shown.bodyPt <= 4 ? ' Die winzige Schrift ist am Drucker nicht erprobt: erst ein Band drucken und prüfen, ob du es lesen kannst – sonst „Klein“ wählen.' : ''}</span></Notice>}
            {ready && !tape && !lay.overflow && lay.pictoSmall && <Notice kind="warn"><span data-ghs-small>Die Zeichen sind kleiner als für diese Behältergröße vorgesehen ({size.picto} mm). Besser ein größeres Etikett wählen.</span></Notice>}
            {d.mono && !tape && <Notice kind="warn">Vorgeschrieben ist ein <strong>roter</strong> Rand. Ein schwarz-weißes Etikett ist deshalb höchstens eine Kennzeichnung für den eigenen Betrieb – ob das bei euch ausreicht, regelt die TRGS 201; das hat das Programm nicht geprüft. Für alles, was das Haus verlässt, in Farbe drucken.</Notice>}
            <PrinterPanel docs={ready && !lay.overflow ? [lay.doc] : []} title={`Gefahrstoff-Etikett ${d.name}`.trim()} waitText={!ready ? 'Erst den Namen und mindestens ein Zeichen oder einen Gefahrenhinweis eintragen' : undefined} blockText={ready && lay.overflow ? (tape ? 'Band würde länger als 1 Meter – breiteres Band wählen' : 'Passt nicht aufs Etikett – größeres Etikett wählen') : undefined} />
            <p className="row-actions">
              <button type="button" className="btn" data-ghs-save disabled={!ready} onClick={() => { saveHazard(d); setMsg(`„${d.name.trim()}“ gespeichert – beim nächsten Mal oben antippen.`); }}><Save size={16} /> Für später speichern</button>
              <button type="button" className="btn ghost" onClick={() => { setD(EMPTY_HAZARD); setMsg(''); }}>Leeren</button>
            </p>
            {msg && <Notice kind="ok">{msg}</Notice>}
          </div>
        </div>
        <details className="ghs-about">
          <summary>Was du über diese Etiketten wissen musst</summary>
          <ul>
            <li>Die Zeichen sind die Gefahrenpiktogramme des weltweiten GHS-Systems der Vereinten Nationen, unverändert übernommen von Wikimedia Commons (dort als gemeinfrei ausgewiesen).</li>
            <li>Die hinterlegten Sätze wurden <strong>nicht mit dem aktuellen Text der CLP-Verordnung (EG) Nr. 1272/2008 abgeglichen</strong>. Der Wortlaut ändert sich gelegentlich. Vergleiche jeden Satz mit dem Original und ändere ihn im Feld, wenn er abweicht.</li>
            <li>Die Etikettengrößen und Mindestmaße der Zeichen je Behältergröße sind ein Richtwert nach Anhang I der Verordnung, ebenfalls nicht abgeglichen.</li>
            <li>Für den eigenen Betrieb gedacht (umgefüllte Flaschen, Kanister, Sprühflaschen). Wer Gefahrstoffe an andere abgibt oder verkauft, braucht ein vollständiges Etikett vom Hersteller bzw. eine fachkundige Prüfung.</li>
            <li>Umfüllen am besten nur in Behälter, die dafür gedacht sind – nie in Getränkeflaschen.</li>
          </ul>
        </details>
      </Card>
    </>
  );
}
