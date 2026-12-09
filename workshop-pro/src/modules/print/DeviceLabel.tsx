import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Plus, QrCode, Save } from 'lucide-react';
import { DEV_EXAMPLE, DEV_FIELDS, DEV_LABEL, defaultDevFormat, devFormats, deviceLayout, PRESETS, setDevPrefs, useDevPrefs, type DevField } from '../../print/deviceLabel';
import { FORMATS } from '../../print/library';
import { resolve, type Data, type LabelDoc } from '../../print/model';
import { setCassette } from '../../print/cassette';
import { printerFor, usePrinters } from '../../print/printers';
import { assetData } from '../../print/sources';
import { addAsset, labelName, ASSET_CATEGORIES, assetByInventoryNo, assetStore, KIND_LABEL, KIND_PREFIX, nextInventoryNo, updateAsset, useAssetDb, type Asset, type AssetKind } from '../../store/assets';
import { assetUrl, identOf } from '../../store/ident';
import { useSettings } from '../../store/settings';
import { Card, Field, Notice } from '../../ui/components';
import { ToolWizard } from '../inventory/ToolWizard';
import { LabelPreview } from './LabelPreview';
import { PrinterPanel } from './PrinterPanel';

type Draft = Pick<Asset, 'kind' | 'name' | 'category' | 'manufacturer' | 'model' | 'serial' | 'purchaseDate' | 'warrantyUntil' | 'location'> & { inventoryNo: string; warrantyNo: string };
const KINDS: AssetKind[] = ['werkzeug', 'anlage', 'messgeraet'];
const blank = (kind: AssetKind = 'werkzeug', keep: Partial<Draft> = {}): Draft => ({ kind, name: '', category: ASSET_CATEGORIES[kind][0], manufacturer: '', model: '', serial: '', purchaseDate: '', warrantyUntil: '', location: '', inventoryNo: '', warrantyNo: '', ...keep });
const de = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
/** Datum + n Jahre (29.02. → 28.02., wenn das Zieljahr kein Schaltjahr ist) */
export function plusYears(iso: string, n: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const y = Number(m[1]) + n, mo = Number(m[2]), last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return `${y}-${m[2]}-${String(Math.min(Number(m[3]), last)).padStart(2, '0')}`;
}
const filled = (d: Draft) => [d.name, d.manufacturer, d.model, d.serial, d.purchaseDate, d.warrantyUntil, d.location, d.inventoryNo, d.warrantyNo].some((v) => v.trim());

/**
 * Gerät direkt im Etikettendruck anlegen (oder ein vorhandenes wählen), Angaben fürs Etikett antippen,
 * Etikett live sehen, speichern und drucken. Gespeichert wird ins Inventar – der QR-Code führt dorthin zurück.
 */
export function DeviceLabel({ start }: { start: 'neu' | 'vorhanden' | string }) {
  const db = useAssetDb(), prefs = useDevPrefs(), printers = usePrinters(), settings = useSettings();
  const [mode, setMode] = useState<'neu' | 'vorhanden'>(start === 'neu' ? 'neu' : 'vorhanden');
  const [draft, setDraft] = useState<Draft>(() => blank());
  const [savedId, setSavedId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string>(start !== 'neu' && start !== 'vorhanden' ? start : '');
  const [q, setQ] = useState(''), [err, setErr] = useState('');
  const asset = db.assets.find((a) => a.id === (mode === 'neu' ? savedId : pickedId));
  const values: Draft = asset ? { kind: asset.kind, name: asset.name, category: asset.category, manufacturer: asset.manufacturer, model: asset.model, serial: asset.serial, purchaseDate: asset.purchaseDate, warrantyUntil: asset.warrantyUntil, location: asset.location, inventoryNo: asset.inventoryNo ?? '', warrantyNo: asset.warrantyNo ?? '' } : draft;
  /** Eingaben: noch nicht gespeichert → Entwurf; gespeichert oder vorhanden → gleich ins Inventar */
  const set = (p: Partial<Draft>) => {
    setErr('');
    if (!asset) { setDraft((d) => ({ ...d, ...p })); return; }
    const { kind: _k, inventoryNo, warrantyNo, ...rest } = p;
    updateAsset(asset.id, { ...rest, ...(inventoryNo !== undefined ? { inventoryNo: inventoryNo || undefined } : {}), ...(warrantyNo !== undefined ? { warrantyNo: warrantyNo || undefined } : {}) });
  };
  const formats = devFormats(printers);
  // P-touch als Etikettendrucker: Das eingelegte Band gibt das Format vor (eine Einstellung statt zwei, die auseinanderlaufen)
  const labelPrinter = printerFor('etikett', printers), ptPrinter = labelPrinter && (labelPrinter.adapter === 'ptouch-win' || labelPrinter.adapter === 'ptouch-serial') ? labelPrinter : null;
  const tapeFormat = ptPrinter ? (`band${ptPrinter.ptTape}` as (typeof formats)[number]) : null;
  const format = tapeFormat && formats.includes(tapeFormat) ? tapeFormat : prefs.format && formats.includes(prefs.format) ? prefs.format : defaultDevFormat(printers);
  const pickFormat = (f: typeof format) => { setDevPrefs({ format: f }); const mm = FORMATS[f].band ? FORMATS[f].h : 0; if (ptPrinter && mm) setCassette(ptPrinter, { mm }); };
  const urlOk = assetUrl('x', settings.appUrl) !== '';
  const qrMode = prefs.qrMode === 'adresse' && urlOk ? 'adresse' : 'kennung';
  const qrOf = (id: string) => (qrMode === 'adresse' ? assetUrl(id, settings.appUrl) : identOf('inv', id));
  const nextCode = `${KIND_PREFIX[values.kind]}-${String((db.counters[values.kind] ?? 0) + 1).padStart(4, '0')}`;
  /** Werkzeug, Akku, Ladegerät: derselbe geführte Assistent wie im Inventar */
  const wiz = mode === 'neu' && !asset && draft.kind === 'werkzeug';
  const example = !asset && (wiz || !filled(draft));
  const data: Data = useMemo(() => {
    if (example) return DEV_EXAMPLE;
    if (asset) return { ...assetData(asset), qr: qrOf(asset.id) };
    return { name: labelName({ name: draft.name, manufacturer: draft.manufacturer, model: draft.model }), inventarnr: draft.inventoryNo.trim() || nextCode, code: nextCode, hersteller: draft.manufacturer, modell: draft.model, seriennummer: draft.serial, kategorie: draft.category, standort: draft.location, kaufdatum: de(draft.purchaseDate), garantie: de(draft.warrantyUntil), garantienr: draft.warrantyNo, qr: qrOf('ger_00000000_000') };
  }, [example, asset, draft, nextCode, qrMode, settings.appUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  const lay = deviceLayout(prefs.fields, data, format, prefs.qr);
  const doc = resolve(lay.template.doc, data);
  const dupNo = values.inventoryNo.trim() ? assetByInventoryNo(db.assets, values.inventoryNo, asset?.id) : undefined;

  const save = (): Asset | null => {
    if (asset) return asset;
    if (!draft.name.trim()) { setErr('Bitte eintragen, was es ist (Bezeichnung), z. B. Akku-Bohrschrauber.'); return null; }
    if (dupNo) { setErr(`Die Inventarnummer ${draft.inventoryNo.trim()} hat schon ${dupNo.code} ${dupNo.name}. Bitte eine andere nehmen.`); return null; }
    const { kind, name, inventoryNo, warrantyNo, ...rest } = draft;
    const made = addAsset(kind, name, null, { ...rest, ...(inventoryNo.trim() ? { inventoryNo: inventoryNo.trim() } : {}), ...(warrantyNo.trim() ? { warrantyNo: warrantyNo.trim() } : {}) });
    setSavedId(made.id);
    return made;
  };
  const prepare = (): LabelDoc[] | null => {
    const a = save();
    if (!a) return null;
    const fresh = assetStore.get().assets.find((x) => x.id === a.id) ?? a;
    const d = { ...assetData(fresh), qr: qrOf(fresh.id) };
    return [resolve(deviceLayout(prefs.fields, d, format, prefs.qr).template.doc, d)];
  };
  const nextDevice = () => {
    const keep = asset ? { manufacturer: asset.manufacturer, location: asset.location, category: asset.category } : {};
    const kind = asset?.kind ?? draft.kind;
    setDraft(blank(kind, { ...keep, inventoryNo: values.inventoryNo.trim() ? nextInventoryNo(assetStore.get().assets, values.inventoryNo) : '' }));
    setSavedId(null); setErr('');
  };
  const toggle = (f: DevField) => setDevPrefs({ fields: prefs.fields.includes(f) ? prefs.fields.filter((x) => x !== f) : [...prefs.fields, f] });
  const needle = q.trim().toLowerCase();
  const list = db.assets.filter((a) => !needle || [a.code, a.inventoryNo ?? '', a.name, a.manufacturer, a.model, a.serial, a.location].join(' ').toLowerCase().includes(needle));

  return (
    <>
      <p className="row-actions no-print"><Link className="btn ghost" to="/drucken"><ArrowLeft size={16} /> Andere Vorlage</Link></p>
      <Card title="Geräte-Etikett">
        <div className="choice-row dl-mode" role="group" aria-label="Neu oder vorhanden">
          <button type="button" className={`choice-btn ${mode === 'neu' ? 'on' : ''}`} aria-pressed={mode === 'neu'} data-dl-mode="neu" onClick={() => { setMode('neu'); setErr(''); }}><Plus size={16} /> Neues Gerät</button>
          <button type="button" className={`choice-btn ${mode === 'vorhanden' ? 'on' : ''}`} aria-pressed={mode === 'vorhanden'} data-dl-mode="vorhanden" onClick={() => { setMode('vorhanden'); setErr(''); }}>Vorhandenes Gerät ({db.assets.length})</button>
        </div>
        <div className="dl-grid">
          <div className="dl-form">
            {mode === 'vorhanden' && !asset && (
              db.assets.length === 0 ? <Notice>Im Inventar ist noch kein Gerät – oben „Neues Gerät“ antippen.</Notice> : <>
                <input type="search" aria-label="Gerät suchen" placeholder="Suchen: Name, Nummer, Hersteller …" value={q} onChange={(e) => setQ(e.target.value)} />
                <ul className="plain-list print-recs" data-dl-list>{list.slice(0, 200).map((a) => <li key={a.id}><button type="button" className="btn ghost dl-pick" data-dl-pick={a.id} onClick={() => setPickedId(a.id)}><strong>{a.inventoryNo ? `${a.inventoryNo} · ` : ''}{a.name}</strong><span className="small muted">{[a.code, a.manufacturer, a.model].filter(Boolean).join(' · ')}</span></button></li>)}</ul>
              </>
            )}
            {(mode === 'neu' || asset) && <>
              <h3 className="sub-h">1. Was ist es?</h3>
              {asset ? (
                <div data-dl-saved={asset.id}>
                  <Notice kind="ok">{mode === 'neu' ? 'Gespeichert im Inventar' : 'Aus dem Inventar'}: <strong>{asset.code}</strong> · {KIND_LABEL[asset.kind]}. Änderungen hier werden gleich im Inventar gespeichert.</Notice>
                  <p className="row-actions"><Link className="btn small" to={`/inventar?id=${encodeURIComponent(asset.id)}`} data-dl-open>Im Inventar ansehen</Link>
                    {mode === 'neu' ? <button type="button" className="btn small" data-dl-next onClick={nextDevice}><Plus size={14} /> Nächstes Gerät anlegen</button> : <button type="button" className="btn small ghost" onClick={() => setPickedId('')}>Anderes Gerät wählen</button>}</p>
                </div>
              ) : (
                <div className="choice-row" role="group" aria-label="Art">{KINDS.map((k) => <button key={k} type="button" className={`choice-btn ${draft.kind === k ? 'on' : ''}`} aria-pressed={draft.kind === k} data-dl-kind={k} onClick={() => setDraft((d) => ({ ...d, kind: k, category: ASSET_CATEGORIES[k].includes(d.category) ? d.category : ASSET_CATEGORIES[k][0] }))}>{KIND_LABEL[k]}</button>)}</div>
              )}
              {wiz ? <ToolWizard embedded onAdded={(made) => { if (made[0]) setSavedId(made[0].id); }} /> : <>
              <div className="form-grid">
                <Field label="Bezeichnung *"><input type="text" aria-label="Bezeichnung" placeholder="z. B. Akku-Bohrschrauber" value={values.name} onChange={(e) => set({ name: e.target.value })} /></Field>
                {asset && <Field label="Kurzname fürs Etikett" help="Was groß auf dem Etikett steht. Leer: Bezeichnung ohne Hersteller und Modell."><input type="text" aria-label="Kurzname fürs Etikett" placeholder={labelName({ ...asset, labelName: '' })} value={asset.labelName ?? ''} onChange={(e) => updateAsset(asset.id, { labelName: e.target.value || undefined })} /></Field>}
                <Field label="Kategorie"><select aria-label="Kategorie" value={values.category} onChange={(e) => set({ category: e.target.value })}>{[...new Set([...ASSET_CATEGORIES[values.kind], values.category])].map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Hersteller"><input type="text" aria-label="Hersteller" placeholder="z. B. Makita" value={values.manufacturer} onChange={(e) => set({ manufacturer: e.target.value })} /></Field>
                <Field label="Modell / Typ"><input type="text" aria-label="Modell" placeholder="z. B. DDF484" value={values.model} onChange={(e) => set({ model: e.target.value })} /></Field>
                <Field label="Seriennummer"><input type="text" aria-label="Seriennummer" placeholder="vom Typenschild" value={values.serial} onChange={(e) => set({ serial: e.target.value })} /></Field>
                <Field label="Inventarnummer" help={dupNo ? `Achtung: schon bei ${dupNo.code} ${dupNo.name}.` : values.inventoryNo.trim() ? 'Deine eigene Nummer.' : `Leer: auf dem Etikett steht ${asset?.code ?? nextCode}.`}>
                  <span className="row-actions"><input type="text" aria-label="Inventarnummer" placeholder="z. B. 017" value={values.inventoryNo} onChange={(e) => set({ inventoryNo: e.target.value })} />
                    {!values.inventoryNo.trim() && <button type="button" className="btn small" data-dl-next-no onClick={() => set({ inventoryNo: nextInventoryNo(db.assets) })}>Nächste freie</button>}</span>
                </Field>
                <Field label="Kaufdatum"><input type="date" aria-label="Kaufdatum" value={values.purchaseDate} onChange={(e) => set({ purchaseDate: e.target.value })} /></Field>
                <Field label="Garantie bis" help={values.purchaseDate ? undefined : 'Mit Kaufdatum gibt es Knöpfe zum Hochzählen.'}>
                  <input type="date" aria-label="Garantie bis" value={values.warrantyUntil} onChange={(e) => set({ warrantyUntil: e.target.value })} />
                  {values.purchaseDate && <span className="row-actions small dl-years">ab Kauf: {[1, 2, 3, 5].map((n) => <button key={n} type="button" className="btn small ghost" data-dl-years={n} onClick={() => set({ warrantyUntil: plusYears(values.purchaseDate, n) })}>+{n} {n === 1 ? 'Jahr' : 'Jahre'}</button>)}</span>}
                </Field>
                <Field label="Garantienummer"><input type="text" aria-label="Garantienummer" placeholder="falls vorhanden" value={values.warrantyNo} onChange={(e) => set({ warrantyNo: e.target.value })} /></Field>
                <Field label="Standort"><input type="text" aria-label="Standort" placeholder="z. B. Werkstatt, Regal 2" value={values.location} onChange={(e) => set({ location: e.target.value })} /></Field>
              </div>
              <p className="small muted">Die Laufzeit der Garantie steht in den Unterlagen des Herstellers – die Knöpfe zählen nur ab Kaufdatum hoch. Akkus mit Akku-System und Spannung: <Link to="/inventar?neu=werkzeug">Werkzeug-Assistent im Inventar</Link>.</p>

              </>}
              {!wiz && <>
              <h3 className="sub-h">2. Was soll auf das Etikett?</h3>
              <div className="choice-row" role="group" aria-label="Vorschläge">{PRESETS.map((p) => <button key={p.id} type="button" className={`choice-btn ${p.fields.length === prefs.fields.length && p.fields.every((f) => prefs.fields.includes(f)) ? 'on' : ''}`} data-dl-preset={p.id} onClick={() => setDevPrefs({ fields: p.fields })}>{p.label}</button>)}</div>
              <div className="dl-fields" data-dl-fields>{DEV_FIELDS.map((f) => {
                const on = prefs.fields.includes(f.id), state = !on ? '' : lay.dropped.includes(f.id) ? 'passt nicht mehr' : lay.empty.includes(f.id) ? 'noch leer' : '';
                return <label key={f.id} className={`check dl-field ${on ? 'on' : ''}`}><input type="checkbox" checked={on} data-dl-field={f.id} onChange={() => toggle(f.id)} /> {f.label}{state && <small className={state === 'passt nicht mehr' ? 'dl-warn' : 'muted'}> – {state}</small>}</label>;
              })}
                <label className={`check dl-field ${prefs.qr ? 'on' : ''}`}><input type="checkbox" checked={prefs.qr} data-dl-qr onChange={() => setDevPrefs({ qr: !prefs.qr })} /> <QrCode size={15} aria-hidden /> QR-Code</label>
              </div>
              {prefs.qr && (
                <div className="dl-qrmode">
                  <p className="field-label">Der QR-Code öffnet beim Scannen:</p>
                  <div className="choice-row" role="group" aria-label="Inhalt des QR-Codes">
                    <button type="button" className={`choice-btn ${qrMode === 'kennung' ? 'on' : ''}`} data-dl-qrmode="kennung" onClick={() => setDevPrefs({ qrMode: 'kennung' })}>Gerät in FacilityOS (Scannen-Knopf)</button>
                    <button type="button" className={`choice-btn ${qrMode === 'adresse' ? 'on' : ''}`} data-dl-qrmode="adresse" disabled={!urlOk} onClick={() => setDevPrefs({ qrMode: 'adresse' })}>Internetadresse (Handy-Kamera)</button>
                  </div>
                  <p className="small muted" data-dl-qrnote>{qrMode === 'kennung'
                    ? 'Mit „Scannen“ in FacilityOS (Kamera oder Handscanner) erscheinen Hersteller, Seriennummer, Garantie und Fälligkeiten; „Öffnen“ zeigt das Gerät im Inventar. Funktioniert offline, auch nach Umbenennen.'
                    : 'Jede Kamera-App öffnet die Adresse im Browser und zeigt das Gerät im Inventar – aber nur, wenn die Daten in diesem Browser gespeichert sind. Längerer Code: auf schmalem Band schlechter lesbar.'}
                    {!urlOk && ' Internetadresse: nur möglich, wenn FacilityOS im Browser über eine Internetadresse läuft (im Windows-Programm nicht).'}</p>
                </div>
              )}
              <Field label="Etikett / Band"><select aria-label="Etikettformat" value={format} onChange={(e) => pickFormat(e.target.value as typeof format)}>{formats.map((f) => <option key={f} value={f}>{FORMATS[f].name}{f === defaultDevFormat(printers) ? ' (passt zum Drucker)' : ''}</option>)}</select></Field>
              </>}
            </>}
          </div>

          {(mode === 'neu' || asset) && (
            <>
            <div className="dl-preview" data-dl-preview>
              <div className="label-stage"><LabelPreview doc={doc} zoom={Math.min(3, 70 / doc.w)} /></div>
              {example ? <p className="lib-example" data-print-example>{wiz ? 'Beispiel – erst links das Werkzeug hinzufügen, dann erscheint hier sein Etikett zum Drucken.' : 'Beispiel – trag die Angaben ein, dann siehst du hier dein Etikett.'}</p> : <p className="small muted" data-dl-live>So sieht es aus. Gedruckt wird {FORMATS[format].band ? `${String(doc.w).replace('.', ',')} mm lang auf ${FORMATS[format].h} mm Band` : `${doc.w} × ${doc.h} mm`}.</p>}
              {!example && lay.dropped.length > 0 && <Notice kind="warn"><span data-dl-dropped>Passt nicht mehr drauf: {lay.dropped.map((f) => DEV_LABEL[f]).join(', ')}.</span> Größeres Etikett wählen oder weniger antippen.</Notice>}
              {!example && lay.merged && <p className="small muted" data-dl-merged>Kurze Angaben stehen zusammen in einer Zeile.</p>}
              {lay.qrWanted && !lay.qrShown && <Notice kind="warn"><span data-dl-noqr>Auf diesem Band ist kein Platz für einen lesbaren QR-Code.</span> Ab 18 mm Band oder auf einem Etikett geht es.</Notice>}
              {!example && lay.squeeze > 1.25 && <Notice kind="warn">Text wird deutlich schmaler gesetzt – größeres Etikett oder weniger Angaben wählen.</Notice>}
            </div>
            {!wiz && <>
            <div className="print-side dl-print">
              {err && <Notice kind="error"><span data-dl-error>{err}</span></Notice>}
              {!asset && <button type="button" className="btn" data-dl-save onClick={() => save()}><Save size={18} /> Nur ins Inventar speichern</button>}
              <PrinterPanel docs={[doc]} title={`Geräte-Etikett ${values.name || ''}`.trim()} prepare={prepare} goLabel={asset ? 'Etikett drucken' : 'Speichern und Etikett drucken'} waitText={example ? 'Erst eintragen, was es ist' : undefined} />
              {asset && mode === 'neu' && <p className="small"><Check size={14} aria-hidden /> Steht im Inventar mit allen Angaben.</p>}
            </div>
            </>}
            </>
          )}
        </div>
      </Card>
    </>
  );
}
