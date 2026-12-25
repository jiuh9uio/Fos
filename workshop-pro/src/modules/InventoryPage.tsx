import { Building2 as TiBuilding2, CalendarClock as TiCalendarClock, Factory as TiFactory, Gauge as TiGauge, Package as TiPackage, Settings2 as TiSettings2, Wrench as TiWrench } from 'lucide-react';
import { DeviceLookup } from '../ui/DeviceLookup';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, FileUp, Plus, Printer, Trash2 } from 'lucide-react';
import { DUE_LABEL, dueInfo, dueList, INTERVAL_PRESETS, needsResult, today, type DueStatus } from '../calc/maintenance';
import { fmt, money, uid } from '../core/num';
import { useActiveLoans } from '../store/loans';
import { Photos } from '../ui/Photos';
import { removePhotosOf } from '../store/files';
import {
  addAsset, addLog, labelName, addSite, addTask, ASSET_CATEGORIES, assetCost, KIND_LABEL, LOG_LABEL, openIssues, POWER_LABEL, removeAsset, removeLog, removeSite, removeTask,
  assetByInventoryNo, setAssetRoom, updateAsset, updateLog, updateSite, updateTask, useAssetDb, type Asset, type AssetField, type AssetKind, type LogType, type PowerSource,
} from '../store/assets';
import { systemSuggestions } from '../calc/toolBatteries';
import { BatteryOverview, ToolWizard } from './inventory/ToolWizard';
import { ImportList } from './inventory/ImportList';
import { MachinesTab } from './DevicesPage';
import StockPage from './StockPage';
import { MACHINE_LABEL } from '../calc/cutting/machines';
import { machinesOfAsset, unlinkAsset, useMachines } from '../store/machines';
import { readDraft } from '../store/projects';
import { useRooms } from '../store/rooms';
import { book, useStock } from '../store/stock';
import { Card, Field, Notice, NumInput, PageHeader, Stat, Tabs } from '../ui/components';
import { QrCode } from '../ui/QrCode';
import { labelSize, setPrintMode, LABEL_DEFAULTS, LABEL_MODULE } from './LabelsTab';
import { identOf } from '../store/ident';
import { fmtDate } from '../core/date';

type Tab = 'faellig' | AssetKind | 'maschinen' | 'lager' | 'objekte';
const day = (iso: string) => (iso ? fmtDate(iso) : '–');
const STATUS_CLASS: Record<DueStatus, string> = { ueberfaellig: 'bad', offen: 'warn', faellig: 'warn', ok: 'good' };

/** Adresse, die der QR-Code eines Geräts öffnet – liegt in store/ident (auch für den Etikettendruck). */
export { assetUrl } from '../store/ident';

function StatusBadge({ status, days }: { status: DueStatus; days: number | null }) {
  return <span className={`badge ${STATUS_CLASS[status]}`}>{DUE_LABEL[status]}{days !== null && status !== 'ok' ? ` (${days < 0 ? `${-days} Tage drüber` : days === 0 ? 'heute' : `in ${days} Tagen`})` : ''}</span>;
}

function LogForm({ asset, taskId, onDone }: { asset: Asset; taskId?: string; onDone: () => void }) {
  const stock = useStock();
  const task = asset.tasks.find((t) => t.id === taskId);
  const [f, setF] = useState({ date: today(), type: (task ? (asset.kind === 'messgeraet' ? 'kalibrierung' : needsResult(asset.kind, task.title) ? 'pruefung' : 'wartung') : 'stoerung') as LogType, result: '' as '' | 'bestanden' | 'nicht', text: task ? task.title : '', measurements: '', cost: 0, by: '', open: !task, articleId: '', qty: 1 });
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    try {
      if (!f.text.trim()) throw new Error('Bitte kurz beschreiben, was gemacht oder festgestellt wurde.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) throw new Error('Bitte ein gültiges Datum wählen.');
      const isTest = f.type === 'pruefung' || f.type === 'kalibrierung';
      if (isTest && !f.result) throw new Error('Bitte das Ergebnis wählen: bestanden oder nicht bestanden.');
      let parts: { articleId: string; name: string; qty: number }[] | undefined;
      if (f.articleId) {
        const art = stock.articles.find((a) => a.id === f.articleId);
        if (!art) throw new Error('Artikel nicht gefunden.');
        if (!(f.qty > 0)) throw new Error('Die Entnahmemenge muss größer als 0 sein.');
        // Verknüpfung Wartung ↔ Lager: Ersatzteil wird mit Bezug auf das Gerät ausgebucht
        book(art.id, -f.qty, `${LOG_LABEL[f.type]} ${asset.code} ${asset.name}`, asset.id, f.date);
        parts = [{ articleId: art.id, name: art.name, qty: f.qty }];
      }
      const partCost = parts ? (stock.articles.find((a) => a.id === f.articleId)?.price ?? 0) * f.qty : 0;
      addLog(asset.id, { date: f.date, type: f.type, text: f.text.trim(), measurements: f.measurements.trim(), cost: (Number.isFinite(f.cost) ? f.cost : 0) + partCost, by: f.by.trim(), taskId, partsUsed: parts, open: (f.type === 'stoerung' && f.open) || undefined, result: isTest && f.result ? f.result : undefined });
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    }
  };
  return (
    <div className="subform">
      <div className="form-grid">
        <Field label="Datum"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Art"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as LogType })}>{(Object.keys(LOG_LABEL) as LogType[]).map((t) => <option key={t} value={t}>{LOG_LABEL[t]}</option>)}</select></Field>
        <Field label="Durchgeführt von"><input type="text" value={f.by} onChange={(e) => setF({ ...f, by: e.target.value })} /></Field>
        <Field label="Kosten netto (ohne Lagerteile)"><NumInput value={f.cost} unit="€" onChange={(v) => setF({ ...f, cost: v })} ariaLabel="Kosten" /></Field>
      </div>
      <Field label="Beschreibung / Befund / Maßnahme"><textarea rows={2} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
      <Field label="Messwerte / Prüfergebnis (optional)" help="z. B. Riso 250 MΩ · Zs 0,62 Ω · Volumenstrom 420 m³/h"><input type="text" value={f.measurements} onChange={(e) => setF({ ...f, measurements: e.target.value })} /></Field>
      {stock.articles.length > 0 && (
        <div className="form-grid">
          <Field label="Ersatzteil aus dem Lager (optional)"><select value={f.articleId} onChange={(e) => setF({ ...f, articleId: e.target.value })}><option value="">– keines –</option>{stock.articles.map((a) => <option key={a.id} value={a.id}>{a.name} (Bestand {fmt(a.qty, 2)} {a.unit})</option>)}</select></Field>
          {f.articleId && <Field label="Menge"><NumInput value={f.qty} onChange={(v) => setF({ ...f, qty: v })} ariaLabel="Menge Ersatzteil" /></Field>}
        </div>
      )}
      {(f.type === 'pruefung' || f.type === 'kalibrierung') && <div className="field"><span className="field-label">Ergebnis</span><div className="choice-row" role="group" aria-label="Ergebnis der Prüfung" data-log-result>{([['bestanden', 'Bestanden'], ['nicht', 'Nicht bestanden']] as const).map(([v, l]) => <button key={v} type="button" className={`choice-btn ${f.result === v ? 'on' : ''}`} aria-pressed={f.result === v} data-log-result-opt={v} onClick={() => setF({ ...f, result: v })}>{l}</button>)}</div><span className="field-help">Ein Prüfetikett gibt es nur für bestandene Prüfungen.</span></div>}
      {f.type === 'stoerung' && <label className="check"><input type="checkbox" checked={f.open} onChange={(e) => setF({ ...f, open: e.target.checked })} /> als offenen Mangel führen</label>}
      {err && <Notice kind="error">{err}</Notice>}
      <div className="row-actions"><button className="btn primary" onClick={save}><Check size={16} /> Eintrag speichern</button><button className="btn ghost" onClick={onDone}>Abbrechen</button></div>
    </div>
  );
}

const EXTRA_HINTS = ['Nennleistung', 'Gewicht', 'Farbe', 'Zubehör', 'Spannung', 'Baujahr', 'Ersatzteil-Nr.', 'Schlüssel/Zubehör liegt in', 'Händler'];
/** Eigene Angaben zum Gerät: Name und Wert frei – z. B. „Nennleistung: 900 W“. Vorschläge sind nur Namen, keine Werte. */
function ExtraFields({ asset }: { asset: Asset }) {
  const list = asset.extra ?? [];
  const put = (extra: AssetField[]) => updateAsset(asset.id, { extra: extra.length ? extra : undefined });
  return (
    <div data-asset-extra className="extra-fields">
      <h3 className="sub-h">Eigene Angaben</h3>
      <p className="small muted">Alles, was du zu diesem Gerät festhalten willst – frei benannt, z. B. „Nennleistung“ und „900 W“.</p>
      {list.map((f) => (
        <div key={f.id} className="form-grid extra-row" data-asset-extra-row>
          <Field label="Name"><input type="text" list={`ex-${asset.id}`} aria-label="Name der Angabe" value={f.name} onChange={(e) => put(list.map((x) => (x.id === f.id ? { ...x, name: e.target.value } : x)))} /></Field>
          <Field label="Wert"><span className="row-actions"><input type="text" aria-label={`Wert von ${f.name || 'Angabe'}`} value={f.value} onChange={(e) => put(list.map((x) => (x.id === f.id ? { ...x, value: e.target.value } : x)))} /><button type="button" className="btn icon ghost" aria-label={`Angabe ${f.name || ''} entfernen`} onClick={() => put(list.filter((x) => x.id !== f.id))}><Trash2 size={16} /></button></span></Field>
        </div>
      ))}
      <datalist id={`ex-${asset.id}`}>{EXTRA_HINTS.map((x) => <option key={x} value={x} />)}</datalist>
      <button type="button" className="btn small no-print" data-asset-extra-add onClick={() => put([...list, { id: uid('ang'), name: '', value: '' }])}><Plus size={14} /> Angabe hinzufügen</button>
    </div>
  );
}

/** Werkzeuge: Stromversorgung und Akku-System; Akkus zusätzlich Spannung und Kapazität. */
function ToolPowerFields({ asset, assets }: { asset: Asset; assets: Asset[] }) {
  const set = (p: Partial<Asset>) => updateAsset(asset.id, p);
  const battery = asset.category === 'Akku', charger = asset.category === 'Ladegerät';
  const showSystem = battery || charger || asset.power === 'akku';
  return (
    <div className="form-grid" data-tool-power>
      {!battery && !charger && (
        <Field label="Stromversorgung">
          <select value={asset.power ?? ''} onChange={(e) => set({ power: (e.target.value || undefined) as PowerSource | undefined })}>
            <option value="">– nicht angegeben –</option>
            {(Object.keys(POWER_LABEL) as PowerSource[]).map((p) => <option key={p} value={p}>{POWER_LABEL[p]}</option>)}
          </select>
        </Field>
      )}
      {showSystem && (
        <Field label="Akku-System" help="Gleicher Eintrag bei Akku und Gerät – dann stehen sie zusammen unter „Akkus nach System“.">
          <input type="text" list={`sys-${asset.id}`} value={asset.batterySystem ?? ''} placeholder="z. B. Makita LXT 18 V" onChange={(e) => set({ batterySystem: e.target.value || undefined })} />
          <datalist id={`sys-${asset.id}`}>{systemSuggestions(assets, asset.manufacturer).map((x) => <option key={x} value={x} />)}</datalist>
        </Field>
      )}
      {battery && <Field label="Spannung"><NumInput value={asset.voltage ?? NaN} allowEmpty unit="V" ariaLabel="Spannung" onChange={(v) => set({ voltage: Number.isFinite(v) && v > 0 ? v : undefined })} /></Field>}
      {battery && <Field label="Kapazität"><NumInput value={asset.capacityAh ?? NaN} allowEmpty unit="Ah" ariaLabel="Kapazität" onChange={(v) => set({ capacityAh: Number.isFinite(v) && v > 0 ? v : undefined })} /></Field>}
    </div>
  );
}

function AssetDetail({ asset, onBack }: { asset: Asset; onBack: () => void }) {
  const db = useAssetDb();
  const rooms = useRooms();
  const machines = machinesOfAsset(useMachines(), asset.id);
  const out = useActiveLoans().filter((l) => l.item.assetId === asset.id);
  const [logFor, setLogFor] = useState<string | null | undefined>(undefined); // undefined = zu, null = freier Eintrag, string = Aufgabe
  const [newTask, setNewTask] = useState({ title: '', days: 365 });
  const set = (p: Partial<Asset>) => updateAsset(asset.id, p);
  // QR-Code mit der dauerhaften Kennung: „Scannen“ in F.O.S öffnet dieses Gerät (offline, auch nach Umbenennen)
  const qrText = identOf('inv', asset.id);
  const lastCheck = [...asset.log].filter((l) => l.type === 'pruefung' || l.type === 'kalibrierung').sort((x, y) => y.date.localeCompare(x.date))[0];
  const t = today();
  const { w, h } = labelSize(readDraft(LABEL_MODULE, LABEL_DEFAULTS));
  useEffect(() => {
    const off = () => setPrintMode(false);
    window.addEventListener('afterprint', off);
    return () => { window.removeEventListener('afterprint', off); setPrintMode(false); };
  }, []);
  const links = asset.links.split('\n').map((l) => l.trim()).filter(Boolean);
  return (
    <>
      <p className="no-print"><button className="btn ghost" onClick={onBack}><ArrowLeft size={16} /> Zur Liste</button></p>
      <Card title={`${asset.code} · ${asset.name}`} actions={<button className="btn icon" aria-label="Gerät löschen" title="Löschen" onClick={() => { if (confirm(`„${asset.name}“ mit Aufgaben und Historie löschen?`)) { removeAsset(asset.id); unlinkAsset(asset.id); void removePhotosOf(`geraet:${asset.id}`).catch(() => undefined); onBack(); } }}><Trash2 size={16} /></button>}>
        {out.map((l) => (
          <Notice key={l.loan.id} kind={l.overdue ? 'warn' : 'info'}><span data-asset-loan>Gerade ausgeliehen an <strong>{l.loan.to}</strong>{l.loan.due ? ` – Rückgabe bis ${day(l.loan.due)}${l.overdue ? ' (überfällig)' : ''}` : ''}. <Link to="/ausleihe">Zur Ausleihe</Link></span></Notice>
        ))}
        <div className="stats">
          <Stat primary label="Kennung" value={asset.code} sub={KIND_LABEL[asset.kind]} />
          <Stat label="Offene Mängel" value={openIssues(asset).length} />
          <Stat label="Kosten laut Historie" value={money(assetCost(asset))} sub={asset.price !== null ? `Anschaffung ${money(asset.price)}` : undefined} />
          {asset.warrantyUntil && <Stat label="Garantie bis" value={day(asset.warrantyUntil)} sub={asset.warrantyUntil < t ? 'abgelaufen' : 'läuft'} />}
        </div>
        <div className="form-grid">
          <Field label="Bezeichnung"><input type="text" value={asset.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Kurzname fürs Etikett" help={`Leer: auf dem Etikett steht „${labelName({ ...asset, labelName: '' })}“ (Bezeichnung ohne Hersteller und Modell).`}><input type="text" aria-label="Kurzname fürs Etikett" value={asset.labelName ?? ''} placeholder={labelName({ ...asset, labelName: '' })} onChange={(e) => set({ labelName: e.target.value || undefined })} /></Field>
          <Field label="Kategorie"><select value={asset.category} onChange={(e) => set({ category: e.target.value })}>{[...new Set([...ASSET_CATEGORIES[asset.kind], asset.category])].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Objekt"><select value={asset.siteId ?? ''} onChange={(e) => set({ siteId: e.target.value || null })}><option value="">– ohne –</option>{db.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Raum (aus Räume & Mängel)" help={rooms.length === 0 ? 'Noch keine Räume angelegt – unter „Räume & Mängel“ anlegen.' : 'Offene Störungen erscheinen dann auch bei den Mängeln dieses Raums.'}>
            <select value={rooms.some((r) => r.id === asset.roomId) ? asset.roomId : ''} aria-label="Raum" onChange={(e) => setAssetRoom(asset.id, e.target.value || null)}>
              <option value="">– keinem Raum zugeordnet –</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}{r.area ? ` (${r.area})` : ''}</option>)}
            </select>
          </Field>
          <Field label="Standort (Etage, Raum, Lagerplatz)"><input type="text" value={asset.location} onChange={(e) => set({ location: e.target.value })} /></Field>
          <Field label="Hersteller"><input type="text" value={asset.manufacturer} onChange={(e) => set({ manufacturer: e.target.value })} /></Field>
          <Field label="Modell / Typ"><input type="text" value={asset.model} onChange={(e) => set({ model: e.target.value })} /></Field>
          <Field label="Seriennummer"><input type="text" value={asset.serial} onChange={(e) => set({ serial: e.target.value })} /></Field>
          <Field label="Inventarnummer" help={(() => { const d = assetByInventoryNo(db.assets, asset.inventoryNo ?? '', asset.id); return d ? `Achtung: auch bei ${d.code} ${d.name} eingetragen.` : 'Deine eigene Nummer, z. B. 017 – steht auf dem Etikett.'; })()}><input type="text" value={asset.inventoryNo ?? ''} placeholder="z. B. 017" onChange={(e) => set({ inventoryNo: e.target.value || undefined })} /></Field>
          <Field label="Garantienummer"><input type="text" value={asset.warrantyNo ?? ''} placeholder="z. B. 9811058541" onChange={(e) => set({ warrantyNo: e.target.value || undefined })} /></Field>
          <Field label="Kaufdatum"><input type="date" value={asset.purchaseDate} onChange={(e) => set({ purchaseDate: e.target.value })} /></Field>
          <Field label="Kaufpreis netto"><NumInput value={asset.price ?? NaN} allowEmpty unit="€" onChange={(v) => set({ price: Number.isNaN(v) ? null : v })} ariaLabel="Kaufpreis" /></Field>
          <Field label="Garantie bis"><input type="date" value={asset.warrantyUntil} onChange={(e) => set({ warrantyUntil: e.target.value })} /></Field>
        </div>
        {asset.kind === 'werkzeug' && <ToolPowerFields asset={asset} assets={db.assets} />}
        <ExtraFields asset={asset} />
        {(() => {
          const room = rooms.find((r) => r.id === asset.roomId);
          return room ? <p className="small" data-asset-room={room.id}>Steht in: <Link to={`/raeume?id=${room.id}`}>{room.name}</Link></p> : null;
        })()}
        {machines.length > 0 && (
          <p className="small" data-asset-machines>
            Grenzwerte für Zuschnitt (Reiter „Maschinen für Zuschnitt“): {machines.map((m, i) => <span key={m.id}>{i > 0 && ', '}<Link to="/inventar?reiter=maschinen">{m.name || MACHINE_LABEL[m.type]}</Link></span>)}
            <span className="muted"> – dort stehen die Grenzwerte für Zuschnitt und Fräsen.</span>
          </p>
        )}
        <Field label="Technische Daten, Zubehör, Ersatzteile, Notizen"><textarea rows={3} value={asset.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
        <Field label="Links zu Anleitung, Datenblatt, Fotos (eine Adresse je Zeile)"><textarea rows={2} value={asset.links} onChange={(e) => set({ links: e.target.value })} /></Field>
        {links.length > 0 && <p className="small">{links.map((l) => (/^https?:\/\//i.test(l) ? <a key={l} href={l} target="_blank" rel="noopener noreferrer" style={{ marginRight: '1rem' }}>{l.replace(/^https?:\/\//, '').slice(0, 50)}</a> : <span key={l} className="muted" style={{ marginRight: '1rem' }}>{l}</span>))}</p>}
        <p className="muted small">Dateien und Fotos werden nicht in der App gespeichert (der lokale Speicher ist dafür zu klein) – stattdessen den Link zum Ablageort eintragen.</p>
      </Card>

      <Card title="Reparatur: Anleitung, Ersatzteile, Fehler suchen" className="no-print">
        <DeviceLookup compact device={{ manufacturer: asset.manufacturer, model: asset.model, serial: asset.serial }} onSaveLinks={(urls) => set({ links: [...new Set([...asset.links.split('\n').map((l) => l.trim()).filter(Boolean), ...urls])].join('\n') })} />
      </Card>

      <Card title={asset.kind === 'messgeraet' ? 'Kalibrier- und Prüfintervalle' : 'Wartungs- und Prüfaufgaben'}>
        {asset.tasks.length === 0 && <p className="muted">Noch keine wiederkehrenden Aufgaben.</p>}
        <ul className="plain-list">
          {asset.tasks.map((task) => {
            const info = dueInfo(task, t);
            return (
              <li key={task.id}>
                <div className="grow">
                  <input type="text" className="title-input" value={task.title} aria-label="Aufgabe" onChange={(e) => updateTask(asset.id, task.id, { title: e.target.value })} />
                  <div className="small muted">alle <input className="copies" type="number" min={1} value={task.intervalDays} aria-label="Intervall in Tagen" onChange={(e) => { const n = Math.floor(Number(e.target.value)); if (Number.isFinite(n) && n >= 1) updateTask(asset.id, task.id, { intervalDays: n }); /* leeres Feld: alter Wert bleibt, es wird kein „täglich“ erfunden */ }} /> Tage · zuletzt {day(task.lastDone)} · nächste {day(info.nextDue ?? '')} <StatusBadge status={info.status} days={info.daysLeft} /></div>
                  <input type="text" value={task.checklist} placeholder="Checkliste / Prüfpunkte (optional)" aria-label="Checkliste" onChange={(e) => updateTask(asset.id, task.id, { checklist: e.target.value })} />
                </div>
                <span className="row-actions">
                  <button className="btn small primary" onClick={() => setLogFor(task.id)}><Check size={14} /> Erledigt</button>
                  <button className="btn icon ghost" aria-label="Aufgabe löschen" onClick={() => { if (confirm(`Wartungsaufgabe „${task.title}“ löschen? Die bisherigen Einträge in der Historie bleiben.`)) removeTask(asset.id, task.id); }}><Trash2 size={16} /></button>
                </span>
              </li>
            );
          })}
        </ul>
        {typeof logFor === 'string' && <LogForm asset={asset} taskId={logFor} onDone={() => setLogFor(undefined)} />}
        <div className="savebar no-print">
          <input type="text" value={newTask.title} placeholder="Neue Aufgabe, z. B. Filterwechsel" aria-label="Neue Aufgabe" onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} />
          <select value={newTask.days} aria-label="Intervall" style={{ width: 'auto' }} onChange={(e) => setNewTask({ ...newTask, days: Number(e.target.value) })}>{INTERVAL_PRESETS.map((p) => <option key={p.days} value={p.days}>{p.label}</option>)}</select>
          <button className="btn" onClick={() => { addTask(asset.id, newTask.title, newTask.days); setNewTask({ ...newTask, title: '' }); }}><Plus size={16} /> Aufgabe</button>
        </div>
        <p className="muted small">Intervalle legst du selbst fest – nach Herstellerangabe, Betriebsanweisung oder den für die Anlage geltenden Vorschriften. Die App gibt keine Prüffristen vor.</p>
      </Card>

      <Card title="Historie" actions={<button className="btn no-print" onClick={() => setLogFor(null)}><Plus size={16} /> Eintrag (Störung, Reparatur, Prüfung …)</button>}>
        {logFor === null && <LogForm asset={asset} onDone={() => setLogFor(undefined)} />}
        {asset.log.length === 0 && <p className="muted">Noch keine Einträge.</p>}
        <ul className="plain-list">
          {asset.log.map((l) => (
            <li key={l.id}>
              <div className="grow">
                <strong>{day(l.date)} · {LOG_LABEL[l.type]}</strong>{l.open && <span className="badge bad">offen</span>}{l.by && <span className="muted small"> · {l.by}</span>}
                <div>{l.text}</div>
                {l.measurements && <div className="small">Messwerte: {l.measurements}</div>}
                {(l.cost > 0 || l.partsUsed?.length) && <div className="small muted">{l.partsUsed?.map((p) => `${fmt(p.qty, 2)} × ${p.name}`).join(', ')}{l.partsUsed?.length && l.cost > 0 ? ' · ' : ''}{l.cost > 0 ? money(l.cost) : ''}</div>}
              </div>
              <span className="row-actions">
                {l.open && <button className="btn small" onClick={() => updateLog(asset.id, l.id, { open: false })}>Behoben</button>}
                <button className="btn icon ghost" aria-label="Eintrag löschen" onClick={() => { if (confirm('Historieneintrag löschen? Lagerbuchungen bleiben bestehen.')) removeLog(asset.id, l.id); }}><Trash2 size={16} /></button>
              </span>
            </li>
          ))}
        </ul>
        <Notice>Die Historie dokumentiert, was du einträgst. Sie ist kein Prüfprotokoll im Sinne von VDE- oder DGUV-Vorschriften und keine Prüfbescheinigung – Prüfungen und Freigaben bleiben den dafür befähigten Personen vorbehalten.</Notice>
      </Card>

      <Card title="Fotos" className="no-print"><p className="small muted">Zum Beispiel Typenschild, Einbausituation oder ein Schaden.</p><Photos owner={`geraet:${asset.id}`} /></Card>
      <Card title="QR-Code und Geräteetikett">
        {qrText && (
          <div className="qr-row">
            <QrCode text={qrText} />
            <div>
              <p className="small">Mit „Scannen“ in F.O.S (Handscanner oder Kamera) öffnet der Code diese Geräteseite.</p>
              <p className="small muted" style={{ overflowWrap: 'anywhere' }}>{qrText}</p>
              <button className="btn no-print" onClick={() => { setPrintMode(true, w, h); setTimeout(() => window.print(), 50); }}><Printer size={16} /> Etikett drucken ({w} × {h} mm)</button>
              <p className="row-actions no-print"><Link className="btn small primary" data-print-quick to={`/drucken?geraet=${encodeURIComponent(asset.id)}`}>Etikett mit QR-Code und Inventarnummer</Link><Link className="btn small" to={`/drucken?vorlage=std-betriebsmittel&satz=${asset.id}`}>Geräteetikett im Druckmodul</Link>{asset.tasks[0] ? <Link className="btn small" data-print-maint to={`/drucken?vorlage=std-wartung&satz=${encodeURIComponent(`${asset.id}:${asset.tasks[0].id}`)}`}>Wartungsetikett</Link> : <span className="small muted">Wartungsetikett: erst eine Wartungsaufgabe anlegen</span>}{lastCheck ? <><Link className="btn small" data-print-check-label to={`/drucken?vorlage=std-pruefung&satz=${encodeURIComponent(`${asset.id}:${lastCheck.id}`)}`}>Prüfkennzeichnung</Link><Link className="btn small primary" data-print-check-qr to={`/drucken?vorlage=std-pruefung18&satz=${encodeURIComponent(`${asset.id}:${lastCheck.id}`)}`}>Prüfplakette mit QR-Code (18 mm Band)</Link></> : <span className="small muted">Prüfkennzeichnung: erst eine Prüfung in der Historie eintragen</span>}</p>
            </div>
          </div>
        )}
      </Card>
      {qrText && createPortal(
        <div className="label-sheet" aria-hidden>
          <div className="label label-qr" style={{ width: `${w}mm`, height: `${h}mm` }}>
            <QrCode text={qrText} sizeMm={Math.min(h - 3, w * 0.45)} />
            <div><div className="label-size" style={{ fontSize: `${Math.min(h * 0.26, 7)}mm` }}>{asset.code}</div><div className="label-title" style={{ fontSize: `${Math.min(h * 0.13, 3.6)}mm`, whiteSpace: 'normal' }}>{asset.name}</div></div>
          </div>
        </div>, document.body)}
    </>
  );
}

export default function InventoryPage() {
  const db = useAssetDb();
  const rooms = useRooms();
  const machineCount = useMachines().length;
  const articleCount = useStock().articles.length;
  const [params, setParams] = useSearchParams();
  const wantTool = params.get('neu') === 'werkzeug';
  const reiter = params.get('reiter');
  const [tab, setTab] = useState<Tab>(wantTool ? 'werkzeug' : reiter === 'maschinen' ? 'maschinen' : reiter === 'lager' ? 'lager' : reiter === 'werkzeug' || reiter === 'messgeraet' || reiter === 'anlage' ? reiter : 'faellig');
  const [wizard, setWizard] = useState(wantTool);
  const [importing, setImporting] = useState(params.get('import') === '1');
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const selected = db.assets.find((a) => a.id === params.get('id'));
  const lent = new Set(useActiveLoans().map((l) => l.item.assetId).filter(Boolean));
  const open = (id: string) => setParams({ id });
  const t = today();
  const due = dueList(db.assets, t);
  const urgent = due.filter((d) => d.info.status !== 'ok');
  const issues = db.assets.flatMap((a) => openIssues(a).map((l) => ({ a, l })));

  if (params.get('id') && !selected) {
    return (<><PageHeader title="Werkstatt & Lager" /><Notice kind="warn">Dieses Gerät ist auf diesem Gerät nicht gespeichert. QR-Codes verweisen auf lokale Daten – Datenstand über Einstellungen → Datensicherung übertragen.</Notice><p><button className="btn" onClick={() => setParams({})}>Zur Übersicht</button></p></>);
  }
  if (selected) return (<><PageHeader moduleId="inventar" title="Werkstatt & Lager" subtitle={`${KIND_LABEL[selected.kind]} · ${db.sites.find((s) => s.id === selected.siteId)?.name ?? 'ohne Objekt'}`} /><AssetDetail asset={selected} onBack={() => setParams({})} /></>);

  const kind = tab === 'faellig' || tab === 'objekte' || tab === 'maschinen' || tab === 'lager' ? null : tab;
  const needle = q.trim().toLowerCase();
  const list = kind ? db.assets.filter((a) => a.kind === kind && (!needle || [a.code, a.inventoryNo ?? '', a.name, a.category, a.location, a.manufacturer, a.model, a.serial, a.batterySystem ?? ''].join(' ').toLowerCase().includes(needle))) : [];
  return (
    <>
      <PageHeader moduleId="inventar" title="Werkstatt & Lager" subtitle="Werkstattverwaltung: Werkzeuge, Maschinen, Messgeräte und Anlagen mit Wartungsfristen und QR-Codes – dazu Material und Lagerbestand" />
      <Tabs<Tab> menu="Was möchtest du ansehen?" tone="betrieb" value={tab} onChange={setTab} tabs={[{ id: 'faellig', hint: 'Was als Nächstes geprüft werden muss', icon: TiCalendarClock, label: `Wartung fällig (${urgent.length})` }, { id: 'anlage', hint: 'Heizung, Lüftung, Aufzug …', icon: TiFactory, label: `Anlagen (${db.assets.filter((a) => a.kind === 'anlage').length})` }, { id: 'werkzeug', hint: 'Bohrmaschine, Säge, Akkus …', icon: TiWrench, label: `Werkzeuge & Maschinen (${db.assets.filter((a) => a.kind === 'werkzeug').length})` }, { id: 'messgeraet', hint: 'Multimeter und Prüfgeräte', icon: TiGauge, label: `Messgeräte (${db.assets.filter((a) => a.kind === 'messgeraet').length})` }, { id: 'maschinen', hint: 'Sägen mit ihren Einstellungen', icon: TiSettings2, label: `Maschinen für Zuschnitt (${machineCount})` }, { id: 'lager', hint: 'Schrauben, Platten, Verbrauchsmaterial', icon: TiPackage, label: `Material & Lager (${articleCount})` }, { id: 'objekte', hint: 'Häuser und Standorte', icon: TiBuilding2, label: `Objekte (${db.sites.length})` }]} />
      {tab === 'lager' && <StockPage />}
      {tab === 'maschinen' && <MachinesTab />}
      {tab === 'faellig' && (
        <>
          <div className="stats">
            <Stat primary label="Überfällig" value={due.filter((d) => d.info.status === 'ueberfaellig').length} />
            <Stat label="Bald fällig (14 Tage)" value={due.filter((d) => d.info.status === 'faellig').length} />
            <Stat label="Noch nie durchgeführt" value={due.filter((d) => d.info.status === 'offen').length} />
            <Stat label="Offene Mängel" value={issues.length} />
            <Stat label="Geräte gesamt" value={db.assets.length} />
          </div>
          <Card title="Wartungskalender">
            {due.length === 0 && <p className="muted">Noch keine Aufgaben. Lege unter Anlagen, Werkzeuge oder Messgeräte ein Gerät an und gib ihm wiederkehrende Aufgaben.</p>}
            <ul className="plain-list">
              {due.map(({ asset, task, info }) => (
                <li key={task.id}><button className="linklike grow" onClick={() => open(asset.id)}><strong>{task.title}</strong> – {asset.code} {asset.name}<br /><span className="small muted">nächste Fälligkeit {day(info.nextDue ?? '')}</span></button><StatusBadge status={info.status} days={info.daysLeft} /></li>
              ))}
            </ul>
          </Card>
          {issues.length > 0 && <Card title="Offene Mängel und Störungen"><ul className="plain-list">{issues.map(({ a, l }) => <li key={l.id}><button className="linklike grow" onClick={() => open(a.id)}><strong>{a.code} {a.name}</strong><br /><span className="small">{day(l.date)} · {l.text}</span></button></li>)}</ul></Card>}
        </>
      )}
      {kind === 'werkzeug' && (wizard
        ? <ToolWizard onOpen={open} onClose={() => { setWizard(false); if (wantTool) setParams({}); }} />
        : <p><button className="btn primary" data-open-tool-wizard onClick={() => setWizard(true)}><Plus size={16} /> Werkzeug, Akku oder Ladegerät hinzufügen</button></p>)}
      {kind && (importing
        ? <ImportList kind={kind} onOpen={open} onClose={() => setImporting(false)} />
        : <p><button className="btn" data-open-import onClick={() => setImporting(true)}><FileUp size={16} /> Liste importieren (Excel/CSV, z. B. aus PRO360)</button></p>)}
      {kind && (
        <Card>
          {kind !== 'werkzeug' && <form className="savebar" onSubmit={(e) => { e.preventDefault(); const a = addAsset(kind, name); setName(''); open(a.id); }}>
            <input type="text" value={name} placeholder={`${KIND_LABEL[kind]} anlegen – Bezeichnung`} aria-label="Bezeichnung des neuen Geräts" onChange={(e) => setName(e.target.value)} />
            <button className="btn primary" type="submit"><Plus size={16} /> Anlegen</button>
          </form>}
          {db.assets.some((a) => a.kind === kind) && <input type="search" value={q} placeholder="Suchen: Kennung, Name, Standort, Hersteller, Seriennummer …" aria-label="Geräte durchsuchen" onChange={(e) => setQ(e.target.value)} />}
          <ul className="plain-list">
            {list.map((a) => {
              const worst = dueList([a], t)[0];
              return <li key={a.id}><button className="linklike grow" onClick={() => open(a.id)}><strong>{a.code}{a.inventoryNo ? ` · Nr. ${a.inventoryNo}` : ''} · {a.name}</strong><br /><span className="small muted">{[a.category, a.batterySystem, a.capacityAh ? `${fmt(a.capacityAh, 1)} Ah` : '', db.sites.find((s) => s.id === a.siteId)?.name, rooms.find((r) => r.id === a.roomId)?.name, a.location, a.manufacturer, a.model].filter(Boolean).join(' · ')}</span></button>{worst && <StatusBadge status={worst.info.status} days={worst.info.daysLeft} />}{lent.has(a.id) && <span className="badge warn" data-asset-lent>ausgeliehen</span>}{openIssues(a).length > 0 && <span className="badge bad">{openIssues(a).length} Mangel</span>}</li>;
            })}
          </ul>
          {list.length === 0 && <p className="muted">{needle ? 'Kein Treffer.' : 'Noch nichts angelegt.'}</p>}
        </Card>
      )}
      {kind === 'werkzeug' && <BatteryOverview onOpen={open} />}
      {tab === 'objekte' && (
        <>
          <Card>
            <form className="savebar" onSubmit={(e) => { e.preventDefault(); addSite(name); setName(''); }}>
              <input type="text" value={name} placeholder="Objekt / Gebäude anlegen – Name" aria-label="Name des Objekts" onChange={(e) => setName(e.target.value)} />
              <button className="btn primary" type="submit"><Plus size={16} /> Objekt</button>
            </form>
          </Card>
          {db.sites.map((s) => {
            const own = db.assets.filter((a) => a.siteId === s.id);
            return (
              <Card key={s.id} title={<input className="title-input" type="text" value={s.name} aria-label="Objektname" onChange={(e) => updateSite(s.id, { name: e.target.value })} />} actions={<button className="btn icon" aria-label="Objekt löschen" onClick={() => { if (confirm(`Objekt „${s.name}“ löschen? Die ${own.length} zugeordneten Geräte bleiben erhalten.`)) removeSite(s.id); }}><Trash2 size={16} /></button>}>
                <div className="form-grid">
                  <Field label="Adresse"><input type="text" value={s.address} onChange={(e) => updateSite(s.id, { address: e.target.value })} /></Field>
                  <Field label="Gebäudeteile, Etagen, Räume"><input type="text" value={s.areas} placeholder="z. B. Haus A: EG, 1. OG; Keller: Heizraum" onChange={(e) => updateSite(s.id, { areas: e.target.value })} /></Field>
                </div>
                <Field label="Notizen (Ansprechpartner, Schlüssel, Besonderheiten)"><textarea rows={2} value={s.notes} onChange={(e) => updateSite(s.id, { notes: e.target.value })} /></Field>
                <p className="small"><strong>{own.length} Geräte</strong>{own.length > 0 && ': '}{own.map((a, i) => <span key={a.id}>{i > 0 && ', '}<button className="linklike" onClick={() => open(a.id)}>{a.code} {a.name}</button></span>)}</p>
              </Card>
            );
          })}
          {db.sites.length === 0 && <p className="muted">Noch keine Objekte. Geräte lassen sich auch ohne Objekt führen.</p>}
        </>
      )}
    </>
  );
}
