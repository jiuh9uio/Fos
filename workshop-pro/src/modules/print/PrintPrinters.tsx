import { useEffect, useState } from 'react';
import { Pencil, Plus, Printer, Radar, RefreshCw, Trash2 } from 'lucide-react';
import { ADAPTERS, adapterOf, emptyProfile, testDoc, isRaw, profileError, removeProfile, saveProfile, setDefault, usePrinters, type AdapterId, type DocKind, type PrinterProfile } from '../../print/printers';
import { enqueue, makeidLabels, printApi } from '../../print/queue';
import { resolve } from '../../print/model';
import { fromLatin1, labelFromStatus, labelsFor, parseQlStatus, QL_DPI, QL_MODELS, qlLabel, qlModel } from '../../print/brotherQl';
import { isTubeMedia, parsePtStatus, PT_MODELS, ptStatusRequest, tapesFor } from '../../print/ptouch';
import { serialExchange } from '../../print/serialSend';
import { BON_WIDTHS, bonMedia, bonWidth } from '../../print/escpos';
import { parseHostStatus } from '../../print/zpl';
import { applyConsumable, consumableOf, forDevice, useConsumables } from '../../print/consumables';
import { deviceOf, DEVICES, type DeviceId } from '../../print/devices';
import { Card, Field, Notice, NumInput } from '../../ui/components';
import { PtouchSetup } from './PtouchSetup';

interface WinPrinter { name: string; displayName?: string; isDefault?: boolean; status?: number | null; driver?: string; vendor?: string; adapter?: string }
const listWin = (): Promise<WinPrinter[]> | undefined => (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<WinPrinter[]> } }).workshopDesktop?.listPrinters?.();
const KINDS: { id: DocKind; label: string }[] = [{ id: 'etikett', label: 'Etiketten' }, { id: 'dokument', label: 'Dokumente' }, { id: 'plan', label: 'Pläne' }];

export { testDoc } from '../../print/printers';

function ProfileForm({ initial, win, onDone }: { initial: PrinterProfile; win: WinPrinter[]; onDone: () => void }) {
  const [p, setP] = useState(initial), [err, setErr] = useState(''), cdb = useConsumables();
  const a = adapterOf(p.adapter), up = (x: Partial<PrinterProfile>) => setP({ ...p, ...x }), media = (x: Partial<PrinterProfile['media']>) => setP({ ...p, consumable: undefined, media: { ...p.media, ...x } });
  const [roll, setRollMsg] = useState('');
  const setRoll = (id: string, base: PrinterProfile = p) => { const l = qlLabel(id); setP({ ...base, qlLabel: id, dpi: QL_DPI, media: l ? { ...base.media, w: l.w, h: l.h || base.media.h, continuous: l.h === 0, gap: 0 } : base.media }); };
  const readRoll = async () => {
    const m = qlModel(p.model), api = printApi();
    if (!m || !api?.ask) return;
    setRollMsg('Frage Drucker …');
    const r = await api.ask({ host: p.host.trim(), port: p.port, what: 'brother-status' }).catch(() => undefined);
    const st = r?.reply ? parseQlStatus(fromLatin1(r.reply))[0] : undefined;
    if (!r || r.state === 'nicht-verbunden') { setRollMsg(`Drucker nicht erreichbar${r?.error ? ` – ${r.error}` : ''}.`); return; }
    if (!st) { setRollMsg('Der Drucker hat keinen Brother-Status gemeldet. Stimmt die Adresse, ist es ein QL-Drucker?'); return; }
    const l = labelFromStatus(st, m);
    if (st.media === 'keine') setRollMsg('Im Drucker liegt keine Rolle.');
    else if (!l) setRollMsg(`Der Drucker meldet ${st.mediaW} mm${st.media === 'gestanzt' ? ` × ${st.mediaLen} mm` : ' endlos'} – diese Rolle steht nicht in der Liste.`);
    else { setRoll(l.id); setRollMsg(`Erkannt: ${l.name}.${st.errors.length ? ` Der Drucker meldet außerdem: ${st.errors.join(', ')}.` : ''}`); }
  };
  const readTape = async () => {
    setRollMsg('Frage Gerät …');
    const r = await serialExchange(p.serial.trim(), p.baud, ptStatusRequest(), 32, 3000).catch(() => undefined);
    const st = r?.bytes ? parsePtStatus(r.bytes) : null;
    if (!r || r.state === 'nicht-verbunden') { setRollMsg(`Gerät nicht erreichbar${r?.error ? ` – ${r.error}` : ''}.`); return; }
    if (!st) { setRollMsg('Das Gerät hat keinen P-touch-Status gemeldet. Stimmt der COM-Anschluss?'); return; }
    if (!st.width) { setRollMsg('Im Gerät liegt kein Band.'); return; }
    if (!st.tape) { setRollMsg(`Das Gerät meldet ${isTubeMedia(st.mediaType) ? 'einen Schrumpfschlauch' : 'ein Band'} mit ${st.width} mm – das ist in FacilityOS nicht freigegeben.`); return; }
    setP({ ...p, ptTape: st.tape.mm, dpi: 180, model: PT_MODELS.includes(p.model as never) ? p.model : PT_MODELS[0], media: { ...p.media, w: 60, h: st.tape.mm, continuous: true, gap: 0 } });
    setRollMsg(`Erkannt: ${st.tape.kind === 'hse' ? `HSe-${st.tape.name}` : `TZe-Band ${st.tape.name}`}.${st.errors.length ? ` Das Gerät meldet außerdem: ${st.errors.join(', ')}.` : ''}`);
  };
  // Bestätigung des Testetiketts gilt nur für die Einstellung, mit der gedruckt wurde
  const changed = (['adapter', 'deviceName', 'host', 'port', 'serial', 'ptTape', 'model', 'dpi', 'qlLabel'] as const).some((k) => p[k] !== initial[k]) || p.media.w !== initial.media.w || p.media.h !== initial.media.h;
  const save = () => { const e = profileError(p); if (e) { setErr(e); return; } saveProfile({ ...p, name: p.name.trim(), host: p.host.trim(), serial: p.serial.trim(), confirmedAt: changed ? undefined : p.confirmedAt }); onDone(); };
  return (
    <Card title={initial.name ? `${initial.name} bearbeiten` : 'Drucker einrichten'}>
      <div className="form-grid">
        <Field label="Name" help="Frei wählbar, z. B. „Etikettendrucker Werkstatt“"><input type="text" aria-label="Name des Druckers" value={p.name} onChange={(e) => up({ name: e.target.value })} /></Field>
        <Field label="Ansteuerung"><select aria-label="Ansteuerung" value={p.adapter} onChange={(e) => up({ adapter: e.target.value as AdapterId })}>{ADAPTERS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field>
        {a.needs.includes('deviceName') && <Field label="Windows-Drucker" help={win.length ? undefined : 'Die Liste gibt es nur im Windows-Programm.'}><select aria-label="Windows-Drucker" value={p.deviceName} onChange={(e) => up({ deviceName: e.target.value })}><option value="">– wählen –</option>{p.deviceName && !win.some((w) => w.name === p.deviceName) && <option value={p.deviceName}>{p.deviceName}</option>}{win.map((w) => <option key={w.name} value={w.name}>{w.displayName || w.name}</option>)}</select></Field>}
        {a.needs.includes('brother') && <>
          <Field label="Brother-Modell"><select aria-label="Brother-Modell" value={p.model} onChange={(e) => up({ model: e.target.value, dpi: QL_DPI, redTape: p.redTape && !!qlModel(e.target.value)?.twoColor })}><option value="">– wählen –</option>{QL_MODELS.map((m) => <option key={m.id} value={m.id}>{m.id}</option>)}</select></Field>
          <Field label="Eingelegte Rolle" help="DK-Rolle: Breite, bei gestanzten Etiketten auch die Länge"><select aria-label="Eingelegte Rolle" value={p.qlLabel} onChange={(e) => setRoll(e.target.value)}><option value="">– wählen –</option>{(qlModel(p.model) ? labelsFor(qlModel(p.model)!) : []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
          {qlModel(p.model)?.twoColor && <Field label="Rollenart"><label className="check"><input type="checkbox" checked={p.redTape} onChange={(e) => up({ redTape: e.target.checked })} /> Schwarz/Rot-Rolle (DK-22251) – gedruckt wird nur Schwarz</label></Field>}
        </>}
        {a.needs.includes('ptouch') && <>
          <Field label="P-touch-Modell"><select aria-label="P-touch-Modell" value={PT_MODELS.includes(p.model as never) ? p.model : PT_MODELS[0]} onChange={(e) => up({ model: e.target.value, dpi: 180 })}>{PT_MODELS.map((m) => <option key={m} value={m}>{m}</option>)}</select></Field>
          <Field label="Eingelegtes Band bzw. Schlauch" help="Breite steht auf der Kassette (TZe-Band oder HSe-Schrumpfschlauch)"><select aria-label="Eingelegtes Band" value={p.ptTape} onChange={(e) => { const mm = Number(e.target.value); setP({ ...p, consumable: undefined, ptTape: mm, dpi: 180, model: PT_MODELS.includes(p.model as never) ? p.model : PT_MODELS[0], media: { ...p.media, w: 60, h: mm, continuous: true, gap: 0 } }); }}>{tapesFor(PT_MODELS.includes(p.model as never) ? p.model : PT_MODELS[0]).map((t) => <option key={t.mm} value={t.mm}>{t.kind === 'hse' ? `HSe-${t.name}` : `TZe-Band ${t.name}`}</option>)}</select></Field>
        </>}
        {a.needs.includes('epson') && <>
          <Field label="Papier im Bondrucker" help="Breite der Papierrolle; die Auflösung steht im Datenblatt des Druckers (viele Epson TM: 203 dpi, TM-T88: 180 dpi)"><select aria-label="Papier im Bondrucker" data-bon-width value={bonWidth(p)?.id ?? ''} onChange={(e) => { const w = BON_WIDTHS.find((x) => x.id === e.target.value); if (w) setP({ ...p, consumable: undefined, ...bonMedia(w) }); }}><option value="">– wählen –</option>{BON_WIDTHS.map((w) => <option key={w.id} value={w.id}>{w.label} (bedruckt {String(w.mm).replace('.', ',')} mm)</option>)}</select></Field>
          <Field label="Abschneiden"><label className="check"><input type="checkbox" data-bon-cut checked={p.bonCut !== false} onChange={(e) => up({ bonCut: e.target.checked })} /> Papier nach jedem Zettel abschneiden (ausschalten, wenn der Drucker kein Messer hat)</label></Field>
        </>}
        {a.needs.includes('makeid') && <Field label="Druckername laut MakeID-Dienst" help="Wird beim Übernehmen vom Dienst eingetragen"><input type="text" aria-label="Druckername laut MakeID-Dienst" value={p.deviceName} onChange={(e) => up({ deviceName: e.target.value })} /></Field>}
        {a.needs.includes('host') && <><Field label="Netzwerkadresse (IP)"><input type="text" inputMode="decimal" aria-label="Netzwerkadresse" placeholder="192.168.178.40" value={p.host} onChange={(e) => up({ host: e.target.value })} /></Field><Field label="Anschluss (Port)" help="Üblich: 9100"><NumInput ariaLabel="Port" value={p.port} onChange={(v) => up({ port: Math.round(v) })} /></Field></>}
        {a.needs.includes('serial') && <><Field label="COM-Anschluss" help="Steht in Windows unter Bluetooth › Weitere Einstellungen › COM-Anschlüsse (ausgehend)"><input type="text" aria-label="COM-Anschluss" placeholder="COM5" value={p.serial} onChange={(e) => up({ serial: e.target.value })} /></Field><Field label="Baudrate"><NumInput ariaLabel="Baudrate" value={p.baud} onChange={(v) => up({ baud: Math.round(v) })} /></Field></>}
        {(isRaw(p.adapter) || p.adapter === 'png') && !a.needs.includes('brother') && !a.needs.includes('ptouch') && !a.needs.includes('epson') && <Field label="Druckauflösung" help="Steht auf dem Typenschild oder im Datenblatt"><select aria-label="Druckauflösung" value={p.dpi} onChange={(e) => up({ dpi: Number(e.target.value) })}>{[...new Set([203, 300, 600, p.dpi])].sort((x, y) => x - y).map((d) => <option key={d} value={d}>{d} dpi</option>)}</select></Field>}
        <Field label="Hersteller (Angabe)"><input type="text" aria-label="Hersteller" value={p.vendor} onChange={(e) => up({ vendor: e.target.value })} /></Field>
      </div>
      {p.adapter === 'ptouch-serial' && <p className="row-actions"><button type="button" className="btn small" data-read-tape disabled={!p.serial.trim()} onClick={() => void readTape()}><RefreshCw size={15} /> Band vom Gerät lesen</button>{roll && <span className="small" data-roll-msg>{roll}</span>}</p>}
      {p.adapter === 'brother-tcp' && <p className="row-actions"><button type="button" className="btn small" data-read-roll disabled={!qlModel(p.model) || !p.host.trim() || !printApi()?.ask} onClick={() => void readRoll()}><RefreshCw size={15} /> Rolle vom Drucker lesen</button>{roll && <span className="small" data-roll-msg>{roll}</span>}</p>}
      <p className="small muted">{a.text} <em>Prüfstand: {a.verified}</em></p>
      {!a.needs.includes('epson') && <>
      <h3 className="sub-h">Eingelegtes Material</h3>
      <p className="small muted">Aus der Materialliste wählen oder von Hand eintragen. Eine automatische Erkennung von Band oder Rolle (Chip, RFID) ist nur über Hersteller-Software möglich und hier nicht angebunden.</p>
      <div className="form-grid">
        <Field label="Gerät" help="Füllt Auflösung und passende Materialliste aus"><select aria-label="Gerät" value={p.device ?? ''} onChange={(e) => { const d = deviceOf(e.target.value); up({ device: e.target.value || undefined, ...(d ? { dpi: d.dpi } : {}) }); }}><option value="">anderes Gerät</option>{DEVICES.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        {p.device && <Field label="Kassette / Rolle aus der Liste"><select aria-label="Kassette" value={p.consumable ?? ''} onChange={(e) => { const c = consumableOf(e.target.value, cdb); if (c) setP({ ...p, ...applyConsumable(p, c, deviceOf(p.device)?.dpi) }); else up({ consumable: undefined }); }}><option value="">– von Hand –</option>{forDevice(p.device as DeviceId, cdb).filter((c) => !a.needs.includes('ptouch') || tapesFor(PT_MODELS.includes(p.model as never) ? p.model : PT_MODELS[0]).some((t) => Math.abs(t.mm - c.widthMm) < 0.01 && (t.kind === 'hse') === (c.kind === 'schlauch'))).map((c) => <option key={c.id} value={c.id}>{c.code} · {c.kind === 'etikett' ? `${String(c.widthMm).replace('.', ',')} × ${String(c.heightMm).replace('.', ',')} mm` : `${String(c.widthMm).replace('.', ',')} mm`} · {c.material}, {c.color}{c.verified === 'eigen' ? ' (eigenes)' : ''}</option>)}</select></Field>}
        <Field label="Breite"><NumInput ariaLabel="Etikettenbreite" unit="mm" value={p.media.w} onChange={(v) => media({ w: v })} /></Field>
        <Field label={p.media.continuous ? 'Übliche Abschnittlänge' : 'Höhe'}><NumInput ariaLabel="Etikettenhöhe" unit="mm" value={p.media.h} onChange={(v) => media({ h: v })} /></Field>
        <Field label="Art"><select aria-label="Materialart" value={p.media.continuous ? 'endlos' : 'gestanzt'} onChange={(e) => media({ continuous: e.target.value === 'endlos' })}><option value="gestanzt">Gestanzte Etiketten</option><option value="endlos">Endlosband</option></select></Field>
        {!p.media.continuous && isRaw(p.adapter) && <Field label="Lücke zwischen Etiketten"><NumInput ariaLabel="Lücke" unit="mm" value={p.media.gap} onChange={(v) => media({ gap: v })} /></Field>}
        <Field label="Material (Notiz)"><input type="text" aria-label="Material" placeholder="z. B. Polyester weiß" value={p.media.material} onChange={(e) => media({ material: e.target.value })} /></Field>
        <Field label="Farbband (Notiz)"><input type="text" aria-label="Farbband" value={p.media.ribbon} onChange={(e) => media({ ribbon: e.target.value })} /></Field>
      </div>
      </>}
      {err && <Notice kind="error">{err}</Notice>}
      <p className="row-actions"><button type="button" className="btn primary" data-save-printer onClick={save}>Speichern</button><button type="button" className="btn ghost" onClick={onDone}>Abbrechen</button></p>
    </Card>
  );
}

/** Druckerverwaltung: gefundene Windows- und Netzwerkdrucker übernehmen, von Hand einrichten, Standard je Dokumentart, Testdruck, Status. */
export function PrintPrinters() {
  const db = usePrinters(), api = printApi();
  const [win, setWin] = useState<WinPrinter[]>([]), [edit, setEdit] = useState<PrinterProfile | null>(null);
  const [hosts, setHosts] = useState<{ host: string; info: string; asked?: boolean }[] | null>(null), [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState<Record<string, string>>({});
  const [mk, setMk] = useState<{ busy: boolean; error?: string; list?: { printer: string; dots: number; hasDrive: string; usbId: string }[] }>({ busy: false });
  const [shots, setShots] = useState<Record<string, string>>({});
  const [setup, setSetup] = useState<{ bundled?: boolean; version?: string; windows?: boolean; runtimeOk?: boolean; runtimeBundled?: boolean; installed?: boolean } | null>(null);
  const [setupState, setSetupState] = useState<{ phase: 'idle' | 'busy' | 'wait' | 'done' | 'timeout'; error?: string; restart?: boolean }>({ phase: 'idle' });
  useEffect(() => { void api?.makeidSetup?.('info').then(setSetup).catch(() => setSetup(null)); }, [api]);
  // nach dem Start des Installers den Dienst abfragen, bis er antwortet (höchstens 10 Minuten)
  useEffect(() => {
    if (setupState.phase !== 'wait' || !api?.makeid) return;
    let n = 0;
    const t = window.setInterval(() => {
      n += 1;
      void api.makeid!({ what: 'list' }).then((r) => {
        if (r.state === 'ok') { window.clearInterval(t); setMk({ busy: false, list: r.printers ?? [] }); setSetupState({ phase: 'done' }); }
        else if (n >= 150) { window.clearInterval(t); setSetupState({ phase: 'timeout' }); }
      }).catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(t);
  }, [setupState.phase, api]);
  const runSetup = async (what: 'run' | 'runtime' | 'start' = 'run') => {
    setSetupState({ phase: 'busy' });
    const r: { started?: boolean; restart?: boolean; error?: string } | undefined = await api?.makeidSetup?.(what).catch((e: unknown) => ({ error: e instanceof Error ? e.message : 'Fehler' }));
    setSetupState(r?.started ? { phase: 'wait', restart: r.restart } : { phase: 'idle', error: r?.error ?? 'Das ließ sich nicht starten.' });
    void api?.makeidSetup?.('info').then(setSetup).catch(() => undefined);
  };
  const askMakeid = async () => {
    if (!api?.makeid) return;
    setMk({ busy: true });
    const r = await api.makeid({ what: 'list' }).catch(() => ({ state: 'fehler', error: 'Abfrage fehlgeschlagen.' } as Awaited<ReturnType<NonNullable<typeof api.makeid>>>));
    setMk(r.state === 'ok' ? { busy: false, list: r.printers ?? [] } : { busy: false, error: r.error ?? 'Der MakeID-Dienst antwortet nicht.' });
  };
  const servicePreview = async (p: PrinterProfile) => {
    if (!api?.makeid) return;
    setStatus((s) => ({ ...s, [p.id]: 'Frage den MakeID-Dienst …' })); setShots((s) => ({ ...s, [p.id]: '' }));
    try {
      const labels = await makeidLabels([resolve(testDoc(p), {})], p);
      const r = await api.makeid({ what: 'preview', printer: p.deviceName, hasDrive: p.hasDrive, labels });
      if (r.state === 'ok' && r.image) { setShots((s) => ({ ...s, [p.id]: r.image! })); setStatus((s) => ({ ...s, [p.id]: 'So stellt der MakeID-Dienst das Testetikett dar (nichts gedruckt):' })); }
      else setStatus((s) => ({ ...s, [p.id]: r.error ?? 'Der MakeID-Dienst hat keine Vorschau geliefert.' }));
    } catch (e) { setStatus((s) => ({ ...s, [p.id]: `Vorschau nicht möglich (${e instanceof Error ? e.message : e}).` })); }
  };
  const loadWin = () => { void listWin()?.then(setWin).catch(() => setWin([])); };
  useEffect(loadWin, []);
  const scan = async () => {
    if (!api?.scan) return;
    setScanning(true); setHosts(null);
    const found = await api.scan().catch(() => [] as string[]);
    // Die Suche selbst schickt nichts an die Geräte. Die Zebra-Abfrage gibt es nur auf Knopfdruck je Gerät:
    // ein Drucker anderer Hersteller könnte die Zeichen „~HI“ sonst als Text ausdrucken.
    setHosts(found.map((host) => ({ host, info: '' }))); setScanning(false);
  };
  const askZebra = async (host: string) => {
    if (!confirm(`An ${host} die Zebra-Abfrage „~HI“ schicken?\n\nNur ein Zebra-Drucker antwortet darauf. Ein Drucker eines anderen Herstellers kann die drei Zeichen ausdrucken.`)) return;
    // ~HI ist die dokumentierte ZPL-Abfrage „Host Identification“
    const r = await api?.ask?.({ host, port: 9100, what: 'zpl-id' }).catch(() => undefined);
    const info = r?.reply ? r.reply.replace(/[\x02\x03\r\n]/g, '').trim() : '';
    setHosts((all) => (all ?? []).map((h) => (h.host === host ? { host, info, asked: true } : h)));
  };
  const ask = async (p: PrinterProfile) => {
    setStatus((s) => ({ ...s, [p.id]: 'Frage Drucker …' }));
    const r = await api?.ask?.({ host: p.host, port: p.port, what: 'zpl-status' }).catch(() => undefined);
    const st = r?.reply ? parseHostStatus(r.reply) : null;
    const text = !r || r.state === 'nicht-verbunden' ? `Nicht erreichbar${r?.error ? ` – ${r.error}` : ''}.` : !st ? 'Erreichbar, aber keine auswertbare Statusantwort.' : [st.paperOut && 'Kein Material', st.headOpen && 'Druckkopf offen', st.ribbonOut && 'Farbband fehlt', st.paused && 'Pause'].filter(Boolean).join(' · ') || 'Bereit.';
    setStatus((s) => ({ ...s, [p.id]: text }));
  };
  const askBrother = async (p: PrinterProfile) => {
    setStatus((s) => ({ ...s, [p.id]: 'Frage Drucker …' }));
    const r = await api?.ask?.({ host: p.host, port: p.port, what: 'brother-status' }).catch(() => undefined);
    const st = r?.reply ? parseQlStatus(fromLatin1(r.reply))[0] : undefined, want = qlLabel(p.qlLabel);
    const text = !r || r.state === 'nicht-verbunden' ? `Nicht erreichbar${r?.error ? ` – ${r.error}` : ''}.` : !st ? 'Erreichbar, aber keine Brother-Statusantwort.'
      : `${st.errors.length ? st.errors.join(' · ') : 'Bereit'} · eingelegt: ${st.media === 'keine' ? 'keine Rolle' : `${st.mediaW} mm${st.media === 'gestanzt' ? ` × ${st.mediaLen} mm` : ' endlos'}`}${want && st.media !== 'keine' && !(st.mediaW === want.w && (want.h === 0 ? st.media === 'endlos' : st.mediaLen === want.h)) ? ` – im Profil steht ${want.name}!` : ''}`;
    setStatus((s) => ({ ...s, [p.id]: text }));
  };
  if (edit) return <ProfileForm initial={edit} win={win} onDone={() => setEdit(null)} />;
  const known = (w: WinPrinter) => db.profiles.some((p) => p.deviceName === w.name);
  return (
    <>
      <PtouchSetup />
      <Card title="Eingerichtete Drucker" actions={<button type="button" className="btn small" data-new-printer onClick={() => setEdit(emptyProfile())}><Plus size={15} /> Von Hand einrichten</button>}>
        {db.profiles.length === 0 ? <Notice>Noch kein Drucker eingerichtet. Unten einen gefundenen Drucker übernehmen – oder „PDF-Datei“ einrichten, um ohne Drucker zu testen.</Notice> : (
          <ul className="plain-list" data-printer-list>{db.profiles.map((p) => (
            <li key={p.id}>
              <span className="print-info"><strong>{p.name}</strong>{p.confirmedAt ? <span className="badge good" title="Testetikett von dir als sauber bestätigt">Testdruck bestätigt {new Date(p.confirmedAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span> : null}<br /><span className="small muted">{adapterOf(p.adapter).label}{p.deviceName ? ` · ${p.deviceName}` : ''}{p.host ? ` · ${p.host}:${p.port}` : ''}{p.serial ? ` · ${p.serial}` : ''} · Material {p.media.w} × {p.media.h} mm{p.media.continuous ? ' endlos' : ''}</span>
                <span className="small"><br />Standard für: {KINDS.map((k) => { const raw = isRaw(p.adapter) && k.id !== 'etikett'; return <label key={k.id} className="check inline" title={raw ? 'Dieser Drucker versteht nur Etiketten.' : undefined}><input type="checkbox" disabled={raw} checked={db.defaults[k.id] === p.id} onChange={(e) => setDefault(k.id, e.target.checked ? p.id : '')} /> {k.label}</label>; })}</span>
                {status[p.id] && <span className="small"><br />{status[p.id]}</span>}{shots[p.id] && <><br /><img className="service-shot" data-service-shot alt="Vorschau des MakeID-Dienstes" src={shots[p.id]} /></>}</span>
              <span className="row-actions">
                <button type="button" className="btn small" data-test-print onClick={() => enqueue({ title: `Testdruck ${p.name}`, profile: p, docs: [testDoc(p)] })}><Printer size={15} /> Testdruck</button>
                {p.adapter === 'makeid' && api?.makeid && <button type="button" className="btn small" data-service-preview onClick={() => void servicePreview(p)}><RefreshCw size={15} /> Vorschau vom Dienst</button>}
                {p.adapter === 'brother-tcp' && api?.ask && <button type="button" className="btn small" data-brother-status onClick={() => void askBrother(p)}><RefreshCw size={15} /> Status</button>}
                {p.adapter === 'zpl-tcp' && api?.ask && <button type="button" className="btn small" onClick={() => void ask(p)}><RefreshCw size={15} /> Status</button>}
                <button type="button" className="btn small icon" aria-label={`${p.name} bearbeiten`} onClick={() => setEdit(p)}><Pencil size={15} /></button>
                <button type="button" className="btn small icon" aria-label={`${p.name} entfernen`} onClick={() => { if (confirm(`Drucker „${p.name}“ entfernen?`)) removeProfile(p.id); }}><Trash2 size={15} /></button>
              </span>
            </li>
          ))}</ul>
        )}
        <p className="row-actions"><button type="button" className="btn small" data-add-pdf disabled={db.profiles.some((p) => p.adapter === 'pdf')} onClick={() => saveProfile(emptyProfile({ name: 'PDF-Datei', adapter: 'pdf' }))}>PDF-Ausgabe hinzufügen</button></p>
      </Card>
      <Card title="In Windows eingerichtete Drucker" actions={<button type="button" className="btn small" onClick={loadWin}><RefreshCw size={15} /> Neu lesen</button>}>
        {!api ? <Notice kind="warn">Die Druckerliste gibt es nur im Windows-Programm. Im Browser bleibt der Weg über den Druckdialog des Browsers.</Notice> : win.length === 0 ? <p className="muted">Windows meldet keinen Drucker.</p> : (
          <ul className="plain-list" data-win-printers>{win.map((w) => (
            <li key={w.name}><span className="print-info"><strong>{w.displayName || w.name}</strong>{w.isDefault && <span className="badge">Windows-Standard</span>}{known(w) && <span className="badge good">eingerichtet</span>}<br /><span className="small muted">{w.driver || 'Treiber unbekannt'}{w.vendor ? ` · vermutlich ${w.vendor} (aus dem Namen geschlossen)` : ''}</span></span>
              <button type="button" className="btn small" onClick={() => setEdit(emptyProfile({ name: w.displayName || w.name, deviceName: w.name, vendor: w.vendor ?? '', adapter: 'windows' }))}>Übernehmen</button>{/epson.*\bTM-|\bTM-[TmPL]\d/i.test(`${w.name} ${w.driver ?? ''}`) && <button type="button" className="btn small" data-win-bon title="Zettel direkt als Bild senden (ESC/POS)" onClick={() => setEdit(emptyProfile({ name: `${w.displayName || w.name} (Bondrucker)`, deviceName: w.name, vendor: 'Epson', adapter: 'escpos-win', ...bonMedia(BON_WIDTHS[0]) }))}>Als Bondrucker</button>}{/PT-E(560|310)BT/i.test(`${w.name} ${w.driver ?? ''}`) && <button type="button" className="btn small" data-win-ptouch title="Direkte Ansteuerung statt Treiber" onClick={() => setEdit(emptyProfile({ name: `${w.displayName || w.name} (direkt)`, deviceName: w.name, vendor: 'Brother', adapter: 'ptouch-win', dpi: 180, model: /E310/i.test(w.name) ? 'PT-E310BT' : 'PT-E560BT', ptTape: 12, media: { w: 60, h: 12, continuous: true, gap: 0, material: '', ribbon: '' } }))}>Direkt (P-touch)</button>}{w.adapter === 'brother' && <button type="button" className="btn small" data-win-brother title="Direkte Ansteuerung statt Treiber" onClick={() => setEdit(emptyProfile({ name: `${w.displayName || w.name} (direkt)`, deviceName: w.name, vendor: 'Brother', adapter: 'brother-win', dpi: QL_DPI, model: QL_MODELS.find((m) => (w.name + ' ' + (w.driver ?? '')).toUpperCase().includes(m.id))?.id ?? '' }))}>Direkt (Brother QL)</button>}</li>
          ))}</ul>
        )}
        <p className="small muted">USB-, WLAN- und Bluetooth-Drucker erscheinen hier, sobald Windows sie mit Treiber eingerichtet hat. Übernommen wird zunächst immer der Treiberweg; bei Zebra- oder TSC-Druckern lässt sich in der Bearbeitung auf die direkte Ansteuerung umstellen.</p>
      </Card>
      <Card title="MakeID-Drucker">
        <p className="small">MakeID-Drucker laufen am Rechner über den Druckdienst von MakeID („label-print-server“). Er muss einmal installiert sein und laufen; der Drucker hängt per USB am Rechner.</p>
        <p className="row-actions"><button type="button" className="btn" data-makeid-ask disabled={!api?.makeid || mk.busy} onClick={() => void askMakeid()}><Radar size={16} /> {mk.busy ? 'Frage Dienst …' : 'MakeID-Dienst abfragen'}</button></p>
        {!api?.makeid && <Notice kind="warn">Den MakeID-Dienst erreicht nur das Windows-Programm.</Notice>}
        {mk.error && <Notice kind="warn">{mk.error}</Notice>}
        {setup?.bundled && setup.windows && !mk.list?.length && (
          <div className="subform" data-makeid-setup>
            {setup.installed && setup.runtimeOk === false ? <>
              <strong>Dem Druckdienst fehlt eine Microsoft-Laufzeit</strong>
              <p className="small" data-runtime-missing>Der Druckdienst ist installiert, startet aber nicht: Ihm fehlt „Microsoft Visual C++ Redistributable (x86)“ (Meldung „VCRUNTIME140.dll nicht gefunden“). {setup.runtimeBundled ? 'Sie ist in FacilityOS enthalten – ein Klick installiert sie (Windows fragt nach der Erlaubnis) und startet danach den Druckdienst.' : 'Diese Programmversion enthält sie nicht. Bei Microsoft „Visual C++ Redistributable x86“ (vc_redist.x86.exe) installieren, dann hier „Druckdienst starten“.'}</p>
              {setupState.phase === 'idle' && <p className="row-actions">{setup.runtimeBundled && <button type="button" className="btn primary" data-run-runtime onClick={() => { void runSetup('runtime'); }}>Microsoft-Laufzeit installieren und Druckdienst starten</button>}<button type="button" className="btn" onClick={() => { void runSetup('start'); }}>Druckdienst starten</button></p>}
            </> : setup.installed ? <>
              <strong>Druckdienst ist installiert, antwortet aber nicht</strong>
              <p className="small">Vermutlich läuft er gerade nicht. Ein Klick startet ihn.</p>
              {setupState.phase === 'idle' && <p className="row-actions"><button type="button" className="btn primary" data-start-makeid onClick={() => { void runSetup('start'); }}>Druckdienst starten</button></p>}
            </> : <>
              <strong>Druckdienst noch nicht eingerichtet?</strong>
              <p className="small">Der MakeID-Druckdienst (Version {setup.version}) ist in FacilityOS enthalten – nichts herunterladen.{setup.runtimeOk === false && setup.runtimeBundled ? ' Die nötige Microsoft-Laufzeit wird vorher mit installiert.' : ''} Ein Klick startet die Installation; Windows fragt dabei nach der Erlaubnis. Im Installationsfenster einfach durchklicken.</p>
              {setupState.phase === 'idle' && <p className="row-actions"><button type="button" className="btn primary" data-run-makeid-setup onClick={() => { void runSetup('run'); }}>MakeID-Druckdienst einrichten</button></p>}
            </>}
            {setupState.phase === 'busy' && <Notice>Läuft – bitte die Windows-Abfrage bestätigen …</Notice>}
            {setupState.restart && <Notice kind="warn">Windows meldet, dass für die Microsoft-Laufzeit ein Neustart nötig ist. Falls der Druckdienst nicht antwortet: Windows neu starten.</Notice>}
            {setupState.phase === 'wait' && <Notice>Gestartet. FacilityOS wartet, bis der Druckdienst antwortet, und zeigt dann die Drucker an. Drucker dabei per USB anschließen und einschalten.</Notice>}
            {setupState.phase === 'done' && <Notice kind="ok">Der Druckdienst läuft.{mk.list?.length ? '' : ' Er meldet noch keinen Drucker – Drucker per USB anschließen, einschalten und „MakeID-Dienst abfragen“ drücken.'}</Notice>}
            {setupState.phase === 'timeout' && <Notice kind="warn">Der Druckdienst antwortet noch nicht. Wurde die Installation abgeschlossen? Dann das neu installierte MakeID-Programm einmal über das Startmenü starten und „MakeID-Dienst abfragen“ drücken.</Notice>}
            {setupState.error && <Notice kind="error">{setupState.error}</Notice>}
            <p className="small muted">Mitgeliefert sind der unveränderte, vom Hersteller signierte Installer aus dem offiziellen MakeID-SDK (FacilityOS prüft seine Prüfsumme) und der offizielle Microsoft-Installer der Laufzeit (FacilityOS prüft die Microsoft-Signatur).</p>
          </div>
        )}
        {mk.list && (mk.list.length === 0 ? <p className="muted">Der Dienst läuft, meldet aber keinen Drucker. Drucker einschalten und per USB anschließen, dann erneut abfragen.</p> : (
          <ul className="plain-list" data-makeid-list>{mk.list.map((m) => (
            <li key={m.printer}><span className="print-info"><strong>{m.printer}</strong>{db.profiles.some((p) => p.adapter === 'makeid' && p.deviceName === m.printer) && <span className="badge good">eingerichtet</span>}<br /><span className="small muted">{m.dots ? `${m.dots} Punkte je mm (≈ ${Math.round(m.dots * 25.4)} dpi)` : 'Auflösung nicht gemeldet'} · {m.hasDrive === '1' ? 'über Windows-Treiber' : 'direkt über USB'}{m.usbId ? ` · ${m.usbId}` : ''}</span></span>
              <button type="button" className="btn small" disabled={!m.dots} onClick={() => setEdit(emptyProfile({ name: m.printer, adapter: 'makeid', vendor: 'MakeID', deviceName: m.printer, hasDrive: m.hasDrive, dpi: Math.round(m.dots * 25.4) }))}>Übernehmen</button></li>
          ))}</ul>
        ))}
        <p className="small muted">Nach dem Übernehmen bitte Breite und Höhe des eingelegten Etiketts eintragen. „Vorschau vom Dienst“ zeigt ohne Papierverbrauch, ob der Dienst unser Etikettenbild richtig übernimmt; danach „Testdruck“.</p>
      </Card>
      <Card title="Netzwerkdrucker suchen">
        <p className="small">Fragt im eigenen Netz jede Adresse einmal, ob der Druckeranschluss 9100 offen ist. Die Suche schickt nichts an die Geräte und liest nichts mit. Ob ein Gerät ein Zebra-Drucker ist, fragst du danach je Gerät selbst ab.</p>
        <p className="row-actions"><button type="button" className="btn" data-scan disabled={!api?.scan || scanning} onClick={() => void scan()}><Radar size={16} /> {scanning ? 'Suche läuft …' : 'Netz durchsuchen'}</button></p>
        {!api?.scan && <Notice kind="warn">Die Netzsuche gibt es nur im Windows-Programm.</Notice>}
        {hosts && (hosts.length === 0 ? <p className="muted">Kein Gerät mit offenem Druckeranschluss gefunden. Drucker eingeschaltet und im selben Netz?</p> : (
          <ul className="plain-list">{hosts.map((h) => (
            <li key={h.host}><span className="print-info"><strong>{h.host}</strong><br /><span className="small muted">{h.info ? `Meldet sich als Zebra-Drucker: ${h.info}` : h.asked ? 'Keine Antwort auf die Zebra-Abfrage – Druckersprache bitte selbst wählen.' : 'Anschluss 9100 offen. Hersteller noch nicht abgefragt.'}</span></span>
              {!h.info && !h.asked && <button type="button" className="btn small" data-scan-zebra onClick={() => void askZebra(h.host)}>Ist das ein Zebra?</button>}
              <button type="button" className="btn small" onClick={() => setEdit(emptyProfile({ name: h.info ? `Zebra ${h.info.split(',')[0]}` : `Drucker ${h.host}`, host: h.host, adapter: h.info ? 'zpl-tcp' : 'tspl-tcp', vendor: h.info ? 'Zebra' : '', dpi: /12dpm/i.test(h.info) ? 300 : /24dpm/i.test(h.info) ? 600 : 203 }))}>Übernehmen</button></li>
          ))}</ul>
        ))}
      </Card>
    </>
  );
}
