import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bluetooth, Check, Ruler, X } from 'lucide-react';
import { Notice, NumInput } from '../../ui/components';
import { useCito } from '../../ui/CitoPanel';
import { citoSupported, connectCito, useCitoSetup } from '../../ui/citoLink';
import { laserState, onLaser, setMeasureCapture } from '../../ui/laser';
import { fitsOnStock, GK_USES, PART_USES, remnantFit, suggestGrain, type PartUse, type RemnantFit } from '../../calc/cutting/measureWizard';
import { SheetSvg } from './SheetSvg';
import { isGipskarton } from '../../calc/cutting/gipskarton';
import type { Grain, PanelOptions, PartSpec, StockSpec } from '../../calc/cutting/panel';
import { fmt } from '../../core/num';

type Step = 'platte' | 'verbinden' | 'breite' | 'laenge' | 'zweck' | 'rest';
const STEPS: { id: Step; label: string }[] = [
  { id: 'platte', label: 'Platte' }, { id: 'verbinden', label: 'Maßband' }, { id: 'breite', label: 'Breite' }, { id: 'laenge', label: 'Länge' }, { id: 'zweck', label: 'Wofür?' },
];
const GRAIN_TEXT: Record<Grain, string> = { laengs: 'Maserung längs zum Teil', quer: 'Maserung quer zum Teil', egal: 'Richtung egal' };

/**
 * Geführtes Messen im Plattenzuschnitt: Platte prüfen → Maßband verbinden → Breite messen → Länge messen → Zweck wählen.
 * Danach steht das Teil in der Liste und der Schnittplan rechnet es sofort auf die Platte. Ohne Maßband: Werte eintippen.
 */
export function PanelMeasureWizard({ material, thickness, stocks, trim, parts = [], options, onAdd, onAddStock, onClose }: {
  material: string; thickness: number; stocks: StockSpec[]; trim: number; parts?: PartSpec[]; options?: PanelOptions;
  onAdd: (p: Omit<PartSpec, 'id'>) => void; onAddStock: (s: { name: string; length: number; width: number }) => void; onClose: () => void;
}) {
  // Was wird gerade gemessen: die Platte selbst (Reststück/vorhandene Platte) oder ein Teil daraus
  const [target, setTarget] = useState<'teil' | 'platte'>('teil');
  const [plateMsg, setPlateMsg] = useState('');
  const [rest, setRest] = useState<{ L: number; B: number; fit: RemnantFit } | null>(null);
  const uses = isGipskarton(material) ? GK_USES : PART_USES;
  const cito = useCito(), setup = useCitoSetup();
  const [laser, setLaser] = useState(laserState().status);
  useEffect(() => onLaser(() => setLaser(laserState().status)), []);
  const ready = (cito.status === 'verbunden' && !!setup.decoder) || laser === 'verbunden';
  const [manual, setManual] = useState(false);
  const [step, setStep] = useState<Step>('platte');
  const [width, setWidth] = useState(NaN), [length, setLength] = useState(NaN);
  const [use, setUse] = useState<PartUse | null>(null), [grain, setGrain] = useState<Grain>('egal'), [qty, setQty] = useState(1);
  const [added, setAdded] = useState<string[]>([]), [got, setGot] = useState(false);
  const stepRef = useRef(step); stepRef.current = step;
  const targetRef = useRef(target); targetRef.current = target;
  const widthRef = useRef(width); widthRef.current = width;
  // Gemessene Platte als Rohplatte übernehmen, danach geht es mit den Teilen weiter
  const takePlate = (w: number, l: number) => {
    if (!(w > 0 && l > 0)) return;
    const L = Math.max(w, l), B = Math.min(w, l);
    onAddStock({ name: `Gemessene Platte ${fmt(L, 0)} × ${fmt(B, 0)}`, length: L, width: B });
    setPlateMsg(`Platte ${fmt(L, 0)} × ${fmt(B, 0)} mm übernommen – sie wird zuerst verplant. Jetzt die Teile messen.`);
    setTarget('teil'); setWidth(NaN); setLength(NaN);
    // Vorschlag: was von der Teileliste passt auf dieses Stück?
    setRest({ L, B, fit: remnantFit(parts, L, B, options ?? { kerf: 3.2, trim, minRemnantLength: 300, minRemnantWidth: 150 }) });
    setStep('rest');
  };

  // Maßband verbunden und angelernt (oder Bosch-Laser verbunden): Schritt „Maßband“ überspringen
  useEffect(() => { if (step === 'verbinden' && ready) setStep('breite'); }, [step, ready]);
  // Messwerte abnehmen, solange Breite oder Länge gefragt ist
  useEffect(() => {
    if (step !== 'breite' && step !== 'laenge') return;
    return setMeasureCapture(`Zuschnitt: ${targetRef.current === 'platte' ? 'Platte ' : ''}${step === 'breite' ? 'Breite' : 'Länge'}`, (mm) => {
      if (stepRef.current === 'breite') { setWidth(mm); setGot(true); setStep('laenge'); }
      else if (targetRef.current === 'platte') { setGot(true); takePlate(widthRef.current, mm); }
      else { setLength(mm); setGot(true); setStep('zweck'); }
      window.setTimeout(() => setGot(false), 1200);
      return true;
    });
  }, [step]);

  const fit = fitsOnStock(length, width, grain, stocks, trim);
  const nextPart = () => { setWidth(NaN); setLength(NaN); setUse(null); setGrain('egal'); setQty(1); setStep('breite'); };
  const add = (more: boolean) => {
    if (!(length > 0 && width > 0)) return;
    const name = use ? `${use.label}${added.filter((a) => a.startsWith(use.label)).length ? ` ${added.filter((a) => a.startsWith(use.label)).length + 1}` : ''}` : `Teil ${added.length + 1}`;
    onAdd({ name, length, width, qty: Math.max(1, Math.round(qty) || 1), grain });
    setAdded((a) => [...a, name]);
    if (more) nextPart(); else onClose();
  };
  const idx = step === 'rest' ? STEPS.length : STEPS.findIndex((s) => s.id === step);

  return (
    <div className="measure-wiz" data-measure-wizard>
      <div className="measure-wiz-head">
        <ol className="measure-steps" aria-label="Schritte">{STEPS.map((s, i) => <li key={s.id} className={i < idx ? 'done' : i === idx ? 'on' : ''} aria-current={i === idx ? 'step' : undefined}><span>{i < idx ? <Check size={12} /> : i + 1}</span>{s.label}</li>)}</ol>
        <button type="button" className="btn icon ghost" aria-label="Mess-Assistent schließen" onClick={onClose}><X size={18} /></button>
      </div>

      {step === 'platte' && (
        <div data-wiz-step="platte">
          <h3>Ist das die richtige Platte?</h3>
          <p className="measure-plate"><strong>{material || 'Werkstoff fehlt'}</strong> · {thickness > 0 ? `${fmt(thickness, 1)} mm dick` : 'Stärke fehlt'}</p>
          <ul className="plain-list small">{stocks.map((s) => <li key={s.id}>{s.name}: {fmt(s.length, 0)} × {fmt(s.width, 0)} mm{s.qty !== null ? ` · ${s.qty} Stück` : ''}</li>)}</ul>
          {!(thickness > 0) || !material ? <Notice kind="warn">Bitte oben bei Schritt 1 Werkstoff und Stärke eintragen.</Notice> : null}
          <p className="small muted">Stimmt etwas nicht? Oben bei Schritt 1 (Werkstoff, Stärke) und Schritt 2 (Plattengröße) ändern – der Assistent bleibt offen.</p>
          <p className="row-actions">
            <button type="button" className="btn primary" data-wiz-next disabled={!(thickness > 0) || !material} onClick={() => { setTarget('teil'); setStep(ready || manual ? 'breite' : 'verbinden'); }}>Ja, Teile messen <ArrowRight size={16} /></button>
            <button type="button" className="btn" data-wiz-plate disabled={!(thickness > 0) || !material} onClick={() => { setTarget('platte'); setStep(ready || manual ? 'breite' : 'verbinden'); }}><Ruler size={16} /> Erst die Platte ausmessen</button>
          </p>
          <p className="small muted">„Platte ausmessen“: für ein Reststück oder eine Platte, die schon da liegt. Erst die Platte messen, dann schauen, was draus wird.</p>
        </div>
      )}

      {step === 'verbinden' && (
        <div data-wiz-step="verbinden">
          <h3>Maßband verbinden</h3>
          {cito.status === 'verbunden' && !setup.decoder ? (
            <Notice kind="warn">Das Maßband ist verbunden, aber noch nicht angelernt. Einmal <Link to="/laser?reiter=massband">anlernen</Link> (zwei Messungen), dann hierher zurück.</Notice>
          ) : !citoSupported() ? (
            <Notice kind="warn">Bluetooth geht nur im Windows-Programm von F.O.S (oder in Chrome/Edge am PC).</Notice>
          ) : (
            <>
              <p className="small">Maßband einschalten, Bluetooth am CITO an, SOLA-App am Handy schließen.</p>
              <button type="button" className="btn primary" data-wiz-connect disabled={cito.status === 'suche'} onClick={() => void connectCito()}><Bluetooth size={16} /> {cito.status === 'suche' ? 'Suche …' : 'Maßband verbinden'}</button>
              {cito.status === 'suche' && cito.choices.length > 0 && <p className="small">Gerät in der Liste wählen: <Link to="/laser?reiter=massband">Liste öffnen</Link></p>}
              {cito.status === 'fehler' && <Notice kind="error">{cito.message}</Notice>}
            </>
          )}
          <p><button type="button" className="btn ghost small" data-wiz-manual onClick={() => { setManual(true); setStep('breite'); }}>Ohne Maßband weiter – Maße eintippen</button></p>
        </div>
      )}

      {(step === 'breite' || step === 'laenge') && (
        <div data-wiz-step={step} className={got ? 'laser-got' : ''}>
          <h3 className="measure-big"><Ruler size={22} aria-hidden /> {target === 'platte' ? (step === 'breite' ? 'Platte: Breite messen' : 'Platte: Länge messen') : step === 'breite' ? 'Breite messen' : 'Länge messen'}</h3>
          {plateMsg && target === 'teil' && <Notice kind="ok"><span data-wiz-plate-ok>{plateMsg}</span></Notice>}
          <p className="small muted">{ready ? 'Messen und am Maßband senden – der Wert erscheint hier und es geht von allein weiter.' : 'Maß eintippen und „Weiter“ drücken.'}</p>
          {step === 'laenge' && width > 0 && <p className="small">Breite: <strong>{fmt(width, 1)} mm</strong></p>}
          <div className="door-row">
            <NumInput length value={step === 'breite' ? width : length} allowEmpty ariaLabel={step === 'breite' ? 'Gemessene Breite' : 'Gemessene Länge'} onChange={(v) => (step === 'breite' ? setWidth(v) : setLength(v))} />
            <button type="button" className="btn primary" data-wiz-next disabled={!((step === 'breite' ? width : length) > 0)} onClick={() => (step === 'breite' ? setStep('laenge') : target === 'platte' ? takePlate(width, length) : setStep('zweck'))}>{target === 'platte' && step === 'laenge' ? 'Platte übernehmen' : 'Weiter'} <ArrowRight size={16} /></button>
          </div>
        </div>
      )}

      {step === 'rest' && rest && (
        <div data-wiz-step="rest">
          <h3>Was passt auf dein Reststück?</h3>
          <p className="measure-plate"><strong>{fmt(rest.L, 0)} × {fmt(rest.B, 0)} mm</strong> · übernommen, wird zuerst verplant</p>
          {rest.fit.neededCount === 0 ? (
            <p className="small">Noch keine Teile in der Liste. Miss jetzt, was du daraus brauchst – die App zeigt dann im Schnittplan, wie es am besten passt.</p>
          ) : rest.fit.placedCount === 0 ? (
            <Notice kind="warn"><span data-wiz-rest-fit="0">Keins deiner Teile passt auf dieses Stück{trim > 0 ? ` (mit ${fmt(trim, 1)} mm Randzugabe)` : ''}. Kleinere Teile messen oder das Stück fürs Lager aufheben.</span></Notice>
          ) : (
            <>
              <Notice kind="ok"><span data-wiz-rest-fit={rest.fit.placedCount}>Es passen <strong>{rest.fit.placedCount} von {rest.fit.neededCount}</strong> Teilen drauf – {fmt(rest.fit.utilization * 100, 0)} % vom Stück genutzt.</span></Notice>
              {rest.fit.sheet && <SheetSvg sheet={rest.fit.sheet} trim={trim} partIndex={(id) => parts.findIndex((p) => p.id === id)} showCuts={false} sheetNo={0} />}
              <ul className="plain-list small">{rest.fit.parts.filter((p) => p.needed > 0).map((p, i) => <li key={i}>{p.name}: {p.placed > 0 ? <strong>{p.placed} von {p.needed}</strong> : <span className="muted">passt nicht / kein Platz mehr</span>}</li>)}</ul>
              <p className="small muted">Vorschlag des Optimierers (durchgehende Schnitte) – gut, aber nicht garantiert der beste. Der Schnittplan unten nutzt das Reststück zuerst.</p>
            </>
          )}
          <p className="row-actions">
            <button type="button" className="btn primary" data-wiz-rest-measure onClick={() => setStep('breite')}><Ruler size={16} /> Teile dazu messen</button>
            <button type="button" className="btn" data-wiz-rest-done onClick={onClose}>Fertig – zum Schnittplan</button>
          </p>
        </div>
      )}

      {step === 'zweck' && (
        <div data-wiz-step="zweck">
          <h3>Wofür ist das Teil?</h3>
          <p className="measure-plate" data-wiz-size><strong>{fmt(length, 1)} × {fmt(width, 1)} mm</strong> · {thickness > 0 ? `${fmt(thickness, 1)} mm ${material}` : material}</p>
          <div className="thread-pick words">{uses.map((u) => <button key={u.id} type="button" className={`thread-chip ${use?.id === u.id ? 'on' : ''}`} data-wiz-use={u.id} aria-pressed={use?.id === u.id} onClick={() => { setUse(u); setGrain(suggestGrain(u, material)); }}><strong>{u.label}</strong></button>)}</div>
          {use?.hint && <p className="small muted">{use.hint}{grain === 'egal' && use.grain !== 'egal' ? ' – bei diesem Werkstoff ohne Maserung ist die Richtung egal.' : ''}</p>}
          <div className="form-grid">
            <label className="field"><span className="field-label">Faserrichtung</span>
              <select value={grain} aria-label="Faserrichtung" onChange={(e) => setGrain(e.target.value as Grain)}>{(['egal', 'laengs', 'quer'] as Grain[]).map((g) => <option key={g} value={g}>{GRAIN_TEXT[g]}</option>)}</select>
            </label>
            <label className="field"><span className="field-label">Wie viele davon?</span><NumInput value={qty} ariaLabel="Anzahl" onChange={setQty} /></label>
          </div>
          <Notice kind={fit.ok ? 'ok' : 'warn'}><span data-wiz-fit={fit.ok ? 'ok' : 'nein'}>{fit.text}</span></Notice>
          <p className="row-actions">
            <button type="button" className="btn primary" data-wiz-add-more onClick={() => add(true)}>Teil übernehmen – nächstes messen</button>
            <button type="button" className="btn" data-wiz-add-done onClick={() => add(false)}>Übernehmen und fertig</button>
          </p>
        </div>
      )}
      {added.length > 0 && <p className="small muted" data-wiz-added>Schon übernommen: {added.join(', ')} – der Schnittplan unten ist bereits angepasst.</p>}
    </div>
  );
}
