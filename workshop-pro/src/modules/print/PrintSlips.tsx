import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BON_WIDTHS, bonMedia, bonWidth, isBon } from '../../print/escpos';
import { emptyProfile, profileError, saveProfile, usePrinters, type AdapterId, type PrinterProfile } from '../../print/printers';
import { slipDef, slipDoc, slipLinkOk, SLIPS, slipStamp, type SlipKind } from '../../print/slips';
import { createStore } from '../../store/storage';

/** Gemerkte Eingaben der Zettel, die man immer wieder gleich druckt (z. B. Bewertungs-Zettel mit Link). */
export const slipMemoStore = createStore<Record<string, string>>('wp.zettel.gemerkt', {}, (raw) => (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, String(v).slice(0, 600)])) : {}));
import { Card, Field, Notice } from '../../ui/components';
import { customSlipDoc, newSlipTemplate, saveSlipTemplate, slipTemplateProblem, useSlipTemplates } from '../../print/slipCustom';
import { LabelPreview } from './LabelPreview';
import { SlipEditor } from './SlipEditor';
import { PrinterPanel } from './PrinterPanel';

/** Für Zettel taugen: der Epson-Bondrucker, die PDF-Ausgabe (zum Ansehen) und ein Windows-Drucker mit schmaler Endlosrolle. */
const forSlips = (p: PrinterProfile) => isBon(p) || p.adapter === 'pdf' || (p.adapter === 'windows' && p.media.continuous && p.media.w >= 45 && p.media.w <= 85);
/** Papierbreite für den Zettel aus dem gewählten Drucker – bei PDF (nur zum Ansehen) keine eigene Breite. */
export function slipWidthFor(p: PrinterProfile | null | undefined): number | undefined {
  if (!p) return undefined;
  if (isBon(p)) return bonWidth(p)?.mm ?? (p.media.w > 0 ? p.media.w : undefined);
  return p.adapter === 'windows' && p.media.w > 0 ? p.media.w : undefined;
}
const WAYS: { id: AdapterId; label: string; hint: string }[] = [
  { id: 'escpos-tcp', label: 'Netzwerk – IP-Adresse eingeben', hint: 'Am einfachsten: Der Drucker hängt am Router (Kabel oder WLAN). Seine Adresse steht auf dem Statusblatt, das er beim Einschalten mit gedrückter Vorschubtaste druckt.' },
  { id: 'escpos-win', label: 'USB-Kabel', hint: 'Der Drucker ist in Windows eingerichtet (Epson-Treiber installiert).' },
  { id: 'escpos-serial', label: 'Bluetooth', hint: 'Erst in Windows koppeln; dabei legt Windows einen COM-Anschluss an.' },
];
interface WinPrinter { name: string; displayName?: string }

/** Bondrucker in drei Angaben einrichten: Anschluss, Ziel, Papier. */
function BonSetup() {
  const [p, setP] = useState(() => emptyProfile({ name: 'Bondrucker', vendor: 'Epson', adapter: 'escpos-tcp', ...bonMedia(BON_WIDTHS[0]) }));
  const [win, setWin] = useState<WinPrinter[]>([]), [err, setErr] = useState('');
  const desktop = (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<WinPrinter[]> } }).workshopDesktop;
  useEffect(() => { void desktop?.listPrinters?.().then((l) => setWin(l ?? [])).catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const way = WAYS.find((w) => w.id === p.adapter) ?? WAYS[0];
  const save = () => { const e = profileError(p); if (e) { setErr(e); return; } saveProfile({ ...p, host: p.host.trim(), serial: p.serial.trim() }); };
  return (
    <Card title="Bondrucker einrichten">
      <div data-bon-setup>
        <p className="small">Einmal einrichten, danach reicht ein Antippen. Gedacht für Epson-Bondrucker der TM-Reihe (Kassenbon-Drucker mit Thermopapier).</p>
        <h3 className="sub-h">1 · Wie ist der Drucker angeschlossen?</h3>
        <div className="variants">{WAYS.map((w) => <button key={w.id} type="button" className={`btn ${p.adapter === w.id ? 'active' : ''}`} aria-pressed={p.adapter === w.id} data-bon-way={w.id} onClick={() => { setErr(''); setP({ ...p, adapter: w.id }); }}>{w.label}</button>)}</div>
        <p className="small muted">{way.hint}</p>
        <div className="form-grid">
          {p.adapter === 'escpos-win' && <Field label="Drucker in Windows" help={win.length ? undefined : 'Die Liste gibt es nur im Windows-Programm.'}><select aria-label="Drucker in Windows" value={p.deviceName} onChange={(e) => setP({ ...p, deviceName: e.target.value })}><option value="">– wählen –</option>{win.map((w) => <option key={w.name} value={w.name}>{w.displayName || w.name}</option>)}</select></Field>}
          {p.adapter === 'escpos-tcp' && <Field label="IP-Adresse des Druckers" help="Vier Zahlen mit Punkten, z. B. 192.168.178.40"><input type="text" inputMode="decimal" aria-label="IP-Adresse des Druckers" placeholder="192.168.178.40" value={p.host} onChange={(e) => setP({ ...p, host: e.target.value })} /></Field>}
          {p.adapter === 'escpos-serial' && <Field label="COM-Anschluss" help="Steht in Windows unter Bluetooth › Weitere Einstellungen › COM-Anschlüsse (ausgehend)"><input type="text" aria-label="COM-Anschluss" placeholder="COM5" value={p.serial} onChange={(e) => setP({ ...p, serial: e.target.value })} /></Field>}
        </div>
        <h3 className="sub-h">2 · Welches Papier ist drin?</h3>
        <div className="variants">{BON_WIDTHS.map((w) => <button key={w.id} type="button" className={`btn ${bonWidth(p)?.id === w.id ? 'active' : ''}`} aria-pressed={bonWidth(p)?.id === w.id} data-bon-paper={w.id} onClick={() => setP({ ...p, ...bonMedia(w) })}>{w.label}</button>)}</div>
        <p className="small muted">Die Auflösung steht im Datenblatt des Druckers. Passt sie nicht, ist der Zettel zu schmal oder rechts abgeschnitten – dann hier die andere wählen.</p>
        <label className="check"><input type="checkbox" checked={p.bonCut !== false} onChange={(e) => setP({ ...p, bonCut: e.target.checked })} /> Papier nach jedem Zettel abschneiden (ausschalten, wenn der Drucker kein Messer hat)</label>
        {err && <Notice kind="error" onClose={() => setErr('')}>{err}</Notice>}
        <p className="row-actions"><button type="button" className="btn primary" data-bon-save onClick={save}>Bondrucker speichern</button></p>
        <Notice kind="warn">Ehrlich gesagt: Die Druckdaten sind nach Epsons Befehlsreferenz (ESC/POS) gebaut und im Programm geprüft – an einem echten Epson-Drucker aber noch nicht erprobt. Bitte zuerst einen Zettel zur Probe drucken.</Notice>
      </div>
    </Card>
  );
}

/** Zettel für den Bondrucker: aussuchen, ausfüllen, drucken. */
export function PrintSlips() {
  const db = usePrinters();
  const [kind, setKind] = useState<SlipKind>('notiz');
  const own = useSlipTemplates(), [ownId, setOwnId] = useState('');
  const mine = own.find((t) => t.id === ownId);
  const [data, setDataRaw] = useState<Record<string, string>>(() => slipMemoStore.get());
  const setData = (fn: (d: Record<string, string>) => Record<string, string>) => setDataRaw((d) => { const n = fn(d); const keep = new Set(SLIPS.filter((x) => x.remember).map((x) => x.id as string)); slipMemoStore.set(Object.fromEntries(Object.entries(n).filter(([k]) => keep.has(k.split('.')[0])))); return n; });
  const [stamp, setStamp] = useState(true);
  const def = slipDef(kind), bon = db.profiles.find(isBon);
  const [chosen, setChosen] = useState<PrinterProfile | null>(null);
  // Breite vom Drucker, der unten gewählt ist; sonst vom ersten Bondrucker
  const width = slipWidthFor(chosen) || slipWidthFor(bon) || slipWidthFor(db.profiles.find(forSlips)) || BON_WIDTHS[0].mm;
  const key = (id: string) => (def.share && slipDef(def.share).fields.some((f) => f.id === id) ? `${def.share}.${id}` : `${kind}.${id}`);
  const linkField = def.fields.find((f) => f.link);
  const linkOk = !linkField || slipLinkOk(data[key(linkField.id)] ?? '');
  const filled = linkField ? linkOk : def.fields.some((f) => (data[key(f.id)] ?? '').trim());
  // Solange nichts eingetragen ist, zeigt die Vorschau das Beispiel – gedruckt wird nur, was eingetragen wurde
  const values = Object.fromEntries(def.fields.map((f) => [f.id, f.keep ? (data[key(f.id)] ?? '').trim() || f.example : filled ? data[key(f.id)] ?? '' : f.example]));
  const useStamp = stamp && !def.noStamp;
  const build = () => (mine ? customSlipDoc(mine, width, { stamp: stamp ? slipStamp() : undefined }) : slipDoc(kind, values, width, { stamp: useStamp ? slipStamp() : undefined }));
  const wait = mine ? slipTemplateProblem(mine) || undefined : filled ? undefined : linkField ? ((data[key(linkField.id)] ?? '').trim() ? 'Der Link muss mit https:// beginnen und darf keine Leerzeichen enthalten.' : 'Erst den Link zur Bewertung eintragen – ohne ihn gibt es keinen QR-Code.') : 'Erst oben etwas eintragen.';
  const addOwn = () => { const t = newSlipTemplate(own.length + 1); saveSlipTemplate(t); setOwnId(t.id); };
  const doc = build();
  return (
    <>
      <Card title="1 · Welcher Zettel?">
        <div className="variants" data-slip-kinds>{SLIPS.map((s) => <button key={s.id} type="button" className={`btn ${!mine && kind === s.id ? 'active' : ''}`} aria-pressed={!mine && kind === s.id} data-slip={s.id} title={s.hint} onClick={() => { setOwnId(''); setKind(s.id); }}>{s.name}</button>)}</div>
        <h3 className="sub-h">Eigene Vorlagen</h3>
        <div className="variants" data-slip-own>{own.map((t) => <button key={t.id} type="button" className={`btn ${ownId === t.id ? 'active' : ''}`} aria-pressed={ownId === t.id} data-slip-own-item onClick={() => setOwnId(t.id)}>{t.name || 'Ohne Namen'}</button>)}
          <button type="button" className="btn" data-slip-own-new onClick={addOwn}>＋ Eigene Vorlage bauen</button></div>
        <p className="small muted">{mine ? 'Eigene Vorlage: Text, Bild, QR-Code, Strichcode, Kästchen, Datum, Rahmen und Linien frei anordnen.' : def.hint}</p>
      </Card>
      <Card title={mine ? '2 · Zettel bauen' : '2 · Was soll draufstehen?'}>
        {mine ? <><SlipEditor key={mine.id} template={mine} widthMm={width} stamp={stamp ? slipStamp() : undefined} /><label className="check"><input type="checkbox" checked={stamp} onChange={(e) => setStamp(e.target.checked)} /> Datum und Uhrzeit unten andrucken</label></> : (
        <div className="slip-grid">
          <div>
            {def.presets && <div className="variants" data-slip-presets>{def.presets.map((t) => <button key={t} type="button" className="btn small" data-slip-preset onClick={() => setData((d) => ({ ...d, [key(def.fields[0].id)]: t }))}>{t}</button>)}</div>}
            {def.fields.map((f) => (
              <Field key={f.id} label={f.label}>
                {f.multi ? <textarea aria-label={f.label} data-slip-field={f.id} rows={5} placeholder={f.example} value={data[key(f.id)] ?? ''} onChange={(e) => setData((d) => ({ ...d, [key(f.id)]: e.target.value }))} />
                  : <input type={f.link ? 'url' : 'text'} aria-label={f.label} data-slip-field={f.id} placeholder={f.link ? 'https://…' : f.example} value={data[key(f.id)] ?? ''} onChange={(e) => setData((d) => ({ ...d, [key(f.id)]: e.target.value }))} />}
                {f.help && <span className="small muted" data-slip-help>{f.help}</span>}
              </Field>
            ))}
            {!def.noStamp && <label className="check"><input type="checkbox" data-slip-stamp checked={stamp} onChange={(e) => setStamp(e.target.checked)} /> Datum und Uhrzeit unten andrucken</label>}
          </div>
          <div className="slip-preview" data-slip-preview>
            <LabelPreview doc={doc} zoom={1} tint={false} />
            <p className="small muted">{filled ? `Originalgröße: ${String(doc.w).replace('.', ',')} mm breit, etwa ${doc.h} mm lang.` : linkField ? 'Noch ohne QR-Code – oben den Link eintragen.' : 'Beispiel – oben eintragen, was draufstehen soll.'}</p>
          </div>
        </div>
        )}
      </Card>
      {db.profiles.some(forSlips) ? (
        <Card title="3 · Drucken">
          <PrinterPanel docs={[doc]} title={`Zettel ${mine ? mine.name : def.name}`} only={forSlips} prepare={() => [build()]} goLabel="Zettel drucken" waitText={wait} onPrinter={setChosen} />
          {!bon && <p className="small muted">Noch kein Bondrucker eingerichtet – das geht unten.</p>}
        </Card>
      ) : null}
      {!bon && <BonSetup />}
      {bon && <p className="small muted">Bondrucker ändern oder Probedruck: <Link to="/drucken?reiter=drucker">Mein Drucker</Link></p>}
    </>
  );
}
