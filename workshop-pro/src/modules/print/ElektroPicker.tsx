import { useEffect, useRef, useState } from 'react';
import { designOf } from '../../print/library';
import { ELEKTRO_KINDS, elektroFields, elektroTexts, type ElektroArt, type ElektroMode } from '../../print/elektroParts';
import type { Data } from '../../print/model';

export const ELEKTRO_DESIGNS: Record<string, ElektroMode> = { 'elektro-kurz': 'kurz', 'elektro-lang': 'lang', 'elektro-beides': 'beides' };

/**
 * Auswahl für Elektro-Kleinteile: Teil → Größe/Farbe → (Zusatz) – füllt die Felder des Etiketts.
 * Was jemand selbst eingetippt hat, wird nie überschrieben (nur Werte, die von hier stammen).
 */
export function ElektroPicker({ templateId, values, onFill }: { templateId: string; values: Data; onFill: (d: Data) => void }) {
  const design = designOf(templateId)?.design.id ?? '';
  const mode = ELEKTRO_DESIGNS[design];
  const [art, setArt] = useState<ElektroArt | ''>(''), [choice, setChoice] = useState(''), [extra, setExtra] = useState(''), [note, setNote] = useState('');
  const [own, setOwn] = useState({ kurz: '', lang: '' });
  const last = useRef<Data>(values);
  const kind = ELEKTRO_KINDS.find((k) => k.id === art);
  useEffect(() => {
    if (!mode || !art) return;
    const out = elektroFields(elektroTexts({ art, choice, extra, own, note }), mode);
    const put: Data = {};
    for (const k of ['text', 'zeile2', 'zeile3']) {
      const cur = values[k] ?? '', v = out[k] ?? '';
      if (!cur.trim() || cur === last.current[k]) put[k] = v;
    }
    last.current = { ...last.current, ...put };
    if (Object.keys(put).length) onFill(put);
    // nur bei geänderter Auswahl neu füllen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art, choice, extra, note, own.kurz, own.lang, mode]);
  if (!mode) return null;
  const chip = (on: boolean, label: string, onClick: () => void, attr: Record<string, string>, swatch?: string) => <button type="button" key={label} className={`btn small${on ? ' primary' : ''}`} aria-pressed={on} onClick={onClick} {...attr}>{swatch && <i className="color-dot" data-swatch={swatch} aria-hidden="true" style={{ background: swatch }} />}{label}</button>;
  return (
    <div className="elektro-picker" data-elektro-picker>
      <h4 className="sub-h">Welches Teil?</h4>
      <p className="row-actions">{ELEKTRO_KINDS.map((k) => chip(art === k.id, k.name, () => { setArt(k.id); setChoice(''); setExtra(''); }, { 'data-elektro-art': k.id }))}
        {chip(art === 'eigen', 'Anderes Teil (selbst eintragen)', () => { setArt('eigen'); setChoice(''); setExtra(''); }, { 'data-elektro-art': 'eigen' })}</p>
      {kind && <>
        <h4 className="sub-h">Welche Größe oder Farbe?</h4>
        <p className="row-actions">{kind.choices.map((c) => chip(choice === c.id, c.label, () => setChoice(c.id), { 'data-elektro-choice': c.id }, c.swatch))}</p>
        {kind.extra && <>
          <h4 className="sub-h">{kind.extra.label}</h4>
          <p className="row-actions">{kind.extra.options.map((o) => chip(extra === o.id, o.label, () => setExtra(extra === o.id ? '' : o.id), { 'data-elektro-extra': o.id }))}</p>
        </>}
        <p className="muted small">{kind.hint} Die Kürzel sind Vorschläge – unten lässt sich alles ändern.</p>
      </>}
      {art === 'eigen' && <div className="form-grid">
        <label className="field"><span>Kürzel</span><input type="text" aria-label="Eigenes Kürzel" value={own.kurz} placeholder="z. B. VK 3" onChange={(e) => setOwn({ ...own, kurz: e.target.value })} /></label>
        <label className="field"><span>Lange Beschriftung</span><input type="text" aria-label="Eigene lange Beschriftung" value={own.lang} placeholder="z. B. Verbindungsklemme 3-fach" onChange={(e) => setOwn({ ...own, lang: e.target.value })} /></label>
      </div>}
      {art && <label className="field"><span>Zusatz (zum Beispiel Länge der Hülse oder „teilisoliert“)</span><input type="text" aria-label="Zusatz" value={note} placeholder="leer lassen, wenn nichts dazu soll" onChange={(e) => setNote(e.target.value)} /></label>}
    </div>
  );
}
