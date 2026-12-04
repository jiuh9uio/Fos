import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PackagePlus, Plus, RotateCcw, ShoppingCart, Trash2 } from 'lucide-react';
import { addCustom, allConsumables, remaining, removeCustom, resetUsage, setStock, unitCost, useConsumables, type Consumable, type ConsumableKind } from '../../print/consumables';
import { DEVICES, INTEGRATION_TEXT, deviceOf, type DeviceId, type DeviceProfile } from '../../print/devices';
import { emptyProfile, saveProfile, usePrinters, type AdapterId } from '../../print/printers';
import { putOnShoppingList } from '../../store/shopping';
import { Card, Field, Notice, NumInput } from '../../ui/components';

const KIND_LABEL: Record<ConsumableKind, string> = { band: 'Band', schlauch: 'Schrumpfschlauch', etikett: 'Stanzetiketten', endlos: 'Endlosrolle' };
const VERIFIED_LABEL = { hersteller: 'Herstellerangabe', haendler: 'nur Händlerangabe', eigen: 'eigenes Material' } as const;
const mm = (v: number) => String(v).replace('.', ',');
const euro = (v: number) => v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 3 });
const size = (c: Consumable) => (c.kind === 'etikett' ? `${mm(c.widthMm)} × ${mm(c.heightMm ?? 0)} mm` : `${mm(c.widthMm)} mm`);
const amount = (c: Consumable) => (c.count ? `${c.count} Stück` : c.lengthM ? `${mm(c.lengthM)} m` : '–');
/** Vorschlag für die Einrichtung je Gerät */
const SETUP: Record<DeviceId, { adapter: AdapterId; name: string }> = {
  'pt-e560bt': { adapter: 'ptouch-win', name: 'P-touch PT-E560BT' },
  'makeid-d50': { adapter: 'windows', name: 'MakeID D50' },
  'makeid-ep71': { adapter: 'png', name: 'MakeID EP71 (über App)' },
};

function DeviceCard({ d }: { d: DeviceProfile }) {
  const navigate = useNavigate(), db = usePrinters();
  const has = db.profiles.some((p) => p.device === d.id);
  return (
    <article className="lib-card" data-device={d.id}>
      <h3>{d.name}</h3>
      <p className="small"><span className={`badge ${d.integration === 'direkt' ? 'good' : d.integration === 'treiber' ? '' : 'warn'}`}>{d.integration === 'direkt' ? 'direkt' : d.integration === 'treiber' ? 'über Treiber' : 'nur Export'}</span> {INTEGRATION_TEXT[d.integration]}</p>
      <ul className="small plain-list dev-facts">
        <li>{d.kind}</li>
        <li><strong>{d.dpi} dpi</strong>, bedruckbar bis {mm(d.maxPrintMm)} mm breit</li>
        <li>Material: {d.media}</li>
        <li>Abschneiden: {d.cutter}</li>
        <li>Verbindung: {d.connections.join(' · ')}</li>
      </ul>
      <details className="small"><summary>Belege</summary><ul className="plain-list">{d.facts.map((f) => <li key={f.text}>{f.text}<br /><span className="muted">Quelle: {f.source}</span></li>)}</ul></details>
      <p className="small muted">Noch nicht am Gerät erprobt: {d.untested}</p>
      <p className="row-actions"><button type="button" className="btn small" data-setup-device={d.id} onClick={() => { if (has) { navigate('/drucken?reiter=drucker'); return; } const s = SETUP[d.id]; saveProfile(emptyProfile({ name: s.name, adapter: s.adapter, device: d.id, dpi: d.dpi, vendor: d.maker, ...(d.id === 'pt-e560bt' ? { model: 'PT-E560BT' } : {}) })); navigate('/drucken?reiter=drucker'); }}><Plus size={15} /> {has ? 'Schon eingerichtet – Drucker öffnen' : 'Als Drucker einrichten'}</button></p>
    </article>
  );
}

/** Geräte und Verbrauchsmaterial: was es gibt, was eingelegt ist, Bestand, Kosten und geschätzte Restmenge. */
export function PrintMaterial() {
  const cdb = useConsumables(), db = usePrinters();
  const [dev, setDev] = useState<DeviceId | ''>(''), [kind, setKind] = useState<ConsumableKind | ''>(''), [q, setQ] = useState(''), [onlyStock, setOnlyStock] = useState(false), [adding, setAdding] = useState(false);
  const needle = q.trim().toLowerCase();
  const list = allConsumables(cdb).filter((c) => (!dev || c.printers.includes(dev)) && (!kind || c.kind === kind) && (!onlyStock || (cdb.stock[c.id]?.qty ?? 0) > 0 || (cdb.stock[c.id]?.minQty ?? 0) > 0) && (!needle || `${c.code} ${c.material} ${c.color} ${c.ink} ${c.features ?? ''}`.toLowerCase().includes(needle)));
  const low = allConsumables(cdb).filter((c) => { const s = cdb.stock[c.id]; return s && s.minQty > 0 && s.qty < s.minQty; });
  const loaded = db.profiles.filter((p) => p.consumable).map((p) => ({ p, c: allConsumables(cdb).find((c) => c.id === p.consumable) })).filter((x): x is { p: typeof x.p; c: Consumable } => !!x.c);
  return (
    <>
      <Card title="Geräte">
        <p className="small muted">Belegte Angaben der unterstützten Etikettendrucker und wie FacilityOS sie anspricht. Andere Geräte lassen sich über die vorhandenen Druckwege (Windows-Treiber, PDF, ZPL/TSPL, Brother QL) einrichten.</p>
        <div className="lib-grid" data-devices>{DEVICES.map((d) => <DeviceCard key={d.id} d={d} />)}</div>
      </Card>

      {loaded.length > 0 && (
        <Card title="Eingelegt">
          <ul className="plain-list" data-loaded>{loaded.map(({ p, c }) => { const r = remaining(c, cdb.usage[c.id]); return (
            <li key={p.id}><span className="grow"><strong>{p.name}</strong>: {c.code} ({size(c)}, {c.material}, {c.color})<br />
              {r && <span className="small">Rest: <strong>{r.text}</strong> <span className="muted">– geschätzt aus den Druckaufträgen seit dem Einlegen, ohne Vorschub und Verschnitt; tatsächlich eher weniger.</span></span>}</span>
              <button type="button" className="btn small" data-new-cassette={c.id} onClick={() => { resetUsage(c.id); const s = cdb.stock[c.id]; if (s && s.qty > 0) setStock(c.id, { qty: s.qty - 1 }); }}><RotateCcw size={15} /> Neue eingelegt</button></li>); })}</ul>
          <p className="small muted">„Neue eingelegt“ setzt den Zähler zurück und nimmt eine aus dem Bestand.</p>
        </Card>
      )}

      {low.length > 0 && <Notice kind="warn"><span data-low-stock>Unter Mindestbestand: {low.map((c) => `${c.code} (${cdb.stock[c.id].qty} von ${cdb.stock[c.id].minQty})`).join(', ')}</span>{' '}
        <button type="button" className="btn small" onClick={() => putOnShoppingList('Etikettenmaterial', 'Drucken & Etiketten', low.map((c) => ({ key: `mat-${c.id}`, group: 'Etikettenmaterial', name: `${c.maker} ${c.code}`, qty: Math.max(1, cdb.stock[c.id].minQty - cdb.stock[c.id].qty), unit: 'Stk.', detail: `${size(c)}, ${c.material}, ${c.color}`, ...(cdb.stock[c.id].price ? { price: cdb.stock[c.id].price! } : {}) })))}><ShoppingCart size={15} /> Auf den Einkaufszettel</button></Notice>}

      <Card title={`Verbrauchsmaterial (${allConsumables(cdb).length})`} actions={<button type="button" className="btn small" data-add-material onClick={() => setAdding((a) => !a)}><PackagePlus size={15} /> Eigenes Material</button>}>
        <p className="small muted">Herkunft je Eintrag: Herstellerangabe, nur Händlerangabe oder eigenes Material. Eigenes Material gilt nie als offiziell kompatibel. Temperatur und Klebkraft stehen nur, wo eine Quelle sie nennt.</p>
        {adding && <CustomForm onDone={() => setAdding(false)} />}
        <div className="row-actions">
          <select aria-label="Gerät" value={dev} onChange={(e) => setDev(e.target.value as DeviceId | '')}><option value="">alle Geräte</option>{DEVICES.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select aria-label="Art" value={kind} onChange={(e) => setKind(e.target.value as ConsumableKind | '')}><option value="">alle Arten</option>{(Object.keys(KIND_LABEL) as ConsumableKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
          <input type="search" aria-label="Material suchen" placeholder="Suchen, z. B. gelb, FX, silber …" value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="check"><input type="checkbox" checked={onlyStock} onChange={(e) => setOnlyStock(e.target.checked)} /> nur mit Bestand</label>
          <span className="small muted">{list.length} Treffer</span>
        </div>
        <div className="table-wrap"><table className="grid" data-consumables>
          <thead><tr><th>Artikel</th><th>Gerät</th><th>Art / Größe</th><th>Material</th><th>Menge</th><th>Bestand</th><th>Mindest</th><th>Preis</th><th>Kosten</th></tr></thead>
          <tbody>{list.map((c) => { const s = cdb.stock[c.id], k = unitCost(c, s?.price); return (
            <tr key={c.id} data-consumable={c.id}>
              <td><strong>{c.code}</strong><div className="small muted">{c.maker} · {VERIFIED_LABEL[c.verified]}</div>{c.verified === 'eigen' && <button type="button" className="btn small ghost icon" aria-label={`${c.code} löschen`} onClick={() => { if (confirm(`Eigenes Material „${c.code}“ löschen?`)) removeCustom(c.id); }}><Trash2 size={14} /></button>}</td>
              <td className="small">{c.printers.map((p) => deviceOf(p)?.name ?? p).join(', ')}</td>
              <td>{KIND_LABEL[c.kind]}<div className="small">{size(c)}</div></td>
              <td>{c.material}<div className="small muted">{c.ink} auf {c.color}{c.adhesive ? ` · Kleber: ${c.adhesive}` : ''}{c.temp ? ` · ${c.temp}` : ''}{c.features ? ` · ${c.features}` : ''}</div></td>
              <td className="nowrap">{amount(c)}</td>
              <td><NumInput ariaLabel={`Bestand ${c.code}`} value={s?.qty ?? 0} onChange={(v) => setStock(c.id, { qty: Math.max(0, Math.round(v) || 0) })} /></td>
              <td><NumInput ariaLabel={`Mindestbestand ${c.code}`} value={s?.minQty ?? 0} onChange={(v) => setStock(c.id, { minQty: Math.max(0, Math.round(v) || 0) })} /></td>
              <td><NumInput ariaLabel={`Preis ${c.code}`} unit="€" allowEmpty value={s?.price ?? NaN} onChange={(v) => setStock(c.id, { price: Number.isFinite(v) && v > 0 ? v : null })} /></td>
              <td className="small nowrap">{k.perLabel !== undefined ? `${euro(k.perLabel)} / Etikett` : k.perMeter !== undefined ? `${euro(k.perMeter)} / m` : '–'}</td>
            </tr>); })}</tbody>
        </table></div>
      </Card>
    </>
  );
}

function CustomForm({ onDone }: { onDone: () => void }) {
  const [c, setC] = useState({ maker: '', code: '', device: 'makeid-d50' as DeviceId, kind: 'etikett' as ConsumableKind, widthMm: 50, heightMm: 25, material: '', color: 'weiß', ink: 'schwarz', amount: 100 });
  const set = (p: Partial<typeof c>) => setC({ ...c, ...p });
  const ok = c.code.trim() && c.widthMm > 0 && (c.kind !== 'etikett' || c.heightMm > 0) && c.amount > 0;
  return (
    <div className="card inset" data-custom-form>
      <div className="form-grid">
        <Field label="Hersteller"><input type="text" aria-label="Hersteller" value={c.maker} onChange={(e) => set({ maker: e.target.value })} placeholder="z. B. Fremdhersteller" /></Field>
        <Field label="Bezeichnung / Artikelnummer"><input type="text" aria-label="Artikelnummer" value={c.code} onChange={(e) => set({ code: e.target.value })} /></Field>
        <Field label="Für Gerät"><select aria-label="Für Gerät" value={c.device} onChange={(e) => set({ device: e.target.value as DeviceId })}>{DEVICES.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Art"><select aria-label="Materialart neu" value={c.kind} onChange={(e) => set({ kind: e.target.value as ConsumableKind })}>{(Object.keys(KIND_LABEL) as ConsumableKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></Field>
        <Field label="Breite"><NumInput ariaLabel="Breite neu" unit="mm" value={c.widthMm} onChange={(v) => set({ widthMm: v })} /></Field>
        {c.kind === 'etikett' && <Field label="Länge je Etikett"><NumInput ariaLabel="Länge neu" unit="mm" value={c.heightMm} onChange={(v) => set({ heightMm: v })} /></Field>}
        <Field label={c.kind === 'etikett' ? 'Etiketten je Rolle' : 'Rollenlänge'}><NumInput ariaLabel="Menge neu" unit={c.kind === 'etikett' ? 'Stk.' : 'm'} value={c.amount} onChange={(v) => set({ amount: v })} /></Field>
        <Field label="Material"><input type="text" aria-label="Material neu" value={c.material} onChange={(e) => set({ material: e.target.value })} placeholder="z. B. PET, Vinyl, Papier" /></Field>
        <Field label="Farbe"><input type="text" aria-label="Farbe neu" value={c.color} onChange={(e) => set({ color: e.target.value })} /></Field>
        <Field label="Druckfarbe"><input type="text" aria-label="Druckfarbe neu" value={c.ink} onChange={(e) => set({ ink: e.target.value })} /></Field>
      </div>
      <p className="row-actions"><button type="button" className="btn primary" data-save-material disabled={!ok} onClick={() => { addCustom({ maker: c.maker.trim() || 'eigen', code: c.code.trim(), printers: [c.device], kind: c.kind, widthMm: c.widthMm, ...(c.kind === 'etikett' ? { heightMm: c.heightMm, count: Math.round(c.amount) } : { lengthM: c.amount }), material: c.material.trim() || 'unbekannt', color: c.color.trim(), ink: c.ink.trim() }); onDone(); }}>Speichern</button><button type="button" className="btn ghost" onClick={onDone}>Abbrechen</button></p>
      <p className="small muted">Eigenes Material wird als „eigenes Material“ geführt – ob es im Gerät funktioniert, ist nicht geprüft.</p>
    </div>
  );
}
