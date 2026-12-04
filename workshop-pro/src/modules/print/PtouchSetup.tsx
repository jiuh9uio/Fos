/**
 * Einrichtungs-Assistent für das Brother P-touch PT-E560BT (und PT-E310BT): Schritt für Schritt vom Auspacken bis zum
 * Testetikett. Er nutzt nur die vorhandenen Druckwege (Rasterdaten über den Windows-Spooler bzw. über den Bluetooth-COM-
 * Anschluss) und behauptet keinen Erfolg: Ob das Etikett sauber herauskommt, bestätigt der Nutzer selbst.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Bluetooth, CheckCircle2, Printer, RefreshCw } from 'lucide-react';
import { emptyProfile, saveProfile, setDefault, testDoc, usePrinters, type PrinterProfile } from '../../print/printers';
import { enqueue, STATUS_LABEL, useJobs } from '../../print/queue';
import { parsePtStatus, PT_MODELS, ptStatusRequest, ptTape, tapesFor } from '../../print/ptouch';
import { listSerialPorts, serialExchange } from '../../print/serialSend';
import { btDiagnose, type BtDiagnosis } from '../../print/btDiagnose';
import { Card, Notice } from '../../ui/components';

interface WinPrinter { name: string; displayName?: string; driver?: string }
const listWin = (): Promise<WinPrinter[]> | undefined => (window as unknown as { workshopDesktop?: { listPrinters?: () => Promise<WinPrinter[]> } }).workshopDesktop?.listPrinters?.();
const openSettings = (page: 'bluetooth' | 'drucker'): Promise<boolean> | undefined => (window as unknown as { workshopDesktop?: { openSettings?: (p: string) => Promise<boolean> } }).workshopDesktop?.openSettings?.(page);
const canOpenSettings = () => !!(window as unknown as { workshopDesktop?: { openSettings?: unknown } }).workshopDesktop?.openSettings;

/** Hilfe, wenn Windows beim gekoppelten Drucker „Treiber nicht verfügbar“ zeigt oder der Anschluss fehlt */
function BtHelp({ model, onPort, onUsb }: { model: string; onPort: (port: string, ports: { id: string; name: string }[]) => void; onUsb: () => void }) {
  const [diag, setDiag] = useState<BtDiagnosis | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const run = async () => {
    setBusy(true); setNote('');
    const ports = await listSerialPorts().catch(() => null);
    const printers = (await listWin()?.catch(() => null)) ?? null;
    const d = btDiagnose(model, ports, printers);
    setDiag(d); if (d.port && ports) onPort(d.port, ports);
    setBusy(false);
  };
  const go = async (page: 'bluetooth' | 'drucker') => { const ok = await openSettings(page); if (!ok) setNote('Die Windows-Einstellungen ließen sich nicht öffnen – bitte von Hand über das Startmenü öffnen.'); };
  return (
    <details className="advanced" data-bt-help>
      <summary>Windows zeigt „Treiber nicht verfügbar“ oder der Anschluss fehlt?</summary>
      <p className="small">Die Meldung kommt von Windows, nicht von FacilityOS. FacilityOS kann keinen Treiber installieren. Für Bluetooth braucht es aber auch keinen Brother-Treiber: Es spricht den Drucker direkt über den seriellen Bluetooth-Anschluss an. Die Prüfung zeigt, was Windows gerade meldet – dabei wird nichts gedruckt und nichts geändert.</p>
      <p className="row-actions"><button type="button" className="btn small" data-bt-diag disabled={busy} onClick={() => void run()}><RefreshCw size={15} /> Jetzt prüfen</button></p>
      {diag && <div data-bt-diag-result>{diag.lines.map((l) => <Notice key={l.text} kind={l.level}>{l.text}</Notice>)}</div>}
      <p className="small"><strong>So reparierst du die Kopplung:</strong></p>
      <ol className="setup-list">
        <li>P-touch Editor und andere Brother-Programme schließen.</li>
        <li>In den Windows-Bluetooth-Einstellungen den <strong>{model}</strong> anklicken und <strong>„Gerät entfernen“</strong>.{canOpenSettings() && <> <button type="button" className="btn small" data-open-bt onClick={() => void go('bluetooth')}>Bluetooth-Einstellungen öffnen</button></>}</li>
        <li>Drucker aus- und wieder einschalten, Bluetooth am Drucker einschalten.</li>
        <li><strong>Gerät hinzufügen › Bluetooth</strong> und den {model} neu koppeln.</li>
        <li>Zeigt Windows danach weiter keinen Anschluss: in den Bluetooth-Einstellungen <strong>Weitere Bluetooth-Einstellungen › COM-Anschlüsse › Hinzufügen › Ausgehend</strong>, den {model} wählen.</li>
        <li>Hier „Jetzt prüfen“ und danach oben „Verbindung prüfen“.</li>
      </ol>
      <p className="small">Kann der P-touch Editor drucken? Dann gibt es den Drucker schon in Windows – nimm den Weg „Über den Brother-Treiber“. Der geht auch per Bluetooth, ganz ohne Kabel.</p>
      <p className="row-actions"><button type="button" className="btn small" data-bt-to-usb onClick={onUsb}><Printer size={15} /> Über den Brother-Treiber drucken</button>{canOpenSettings() && <button type="button" className="btn small" data-open-printers onClick={() => void go('drucker')}>Windows-Drucker öffnen</button>}</p>
      {note && <Notice kind="warn">{note}</Notice>}
    </details>
  );
}

const isPtouch = (w: WinPrinter, model: string) => new RegExp(model.replace('PT-', 'PT-?'), 'i').test(`${w.name} ${w.displayName ?? ''} ${w.driver ?? ''}`);

type Way = 'usb' | 'bt';

/** Profil, wie es der Assistent anlegt – gleiche Felder wie bei „Direkt (P-touch)“ in der Druckerliste. */
export function ptouchProfile(o: { model: string; way: Way; deviceName?: string; serial?: string; tape: number; id?: string }): PrinterProfile {
  return emptyProfile({
    ...(o.id ? { id: o.id } : {}),
    name: `Brother ${o.model}${o.way === 'bt' ? ' (Bluetooth)' : ' (USB)'}`, vendor: 'Brother', model: o.model,
    adapter: o.way === 'bt' ? 'ptouch-serial' : 'ptouch-win', deviceName: o.way === 'usb' ? o.deviceName ?? '' : '', serial: o.way === 'bt' ? o.serial ?? '' : '',
    dpi: 180, ptTape: o.tape, device: o.model === 'PT-E560BT' ? 'pt-e560bt' : undefined,
    media: { w: 60, h: o.tape, continuous: true, gap: 0, material: '', ribbon: '' },
  });
}

function Step({ nr, title, done, children }: { nr: number; title: string; done?: boolean; children: ReactNode }) {
  return (
    <section className={`lib-step setup-step ${done ? 'done' : ''}`} data-setup-step={nr}>
      <h4><span className="lib-step-nr">{done ? <CheckCircle2 size={16} aria-label="erledigt" /> : nr}</span> {title}</h4>
      {children}
    </section>
  );
}

export function PtouchSetup() {
  const db = usePrinters(), jobs = useJobs();
  const desktop = !!listWin();
  const [model, setModel] = useState<string>('PT-E560BT');
  const [way, setWay] = useState<Way | ''>('');
  const [win, setWin] = useState<WinPrinter[] | null>(null);
  const [ports, setPorts] = useState<{ id: string; name: string }[] | null>(null);
  const [device, setDevice] = useState(''), [serial, setSerial] = useState('');
  const [tape, setTape] = useState(12);
  const [msg, setMsg] = useState<{ kind: 'info' | 'warn' | 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [profileId, setProfileId] = useState(''), [jobId, setJobId] = useState('');
  const [answer, setAnswer] = useState<'' | 'ja' | 'nein'>('');
  const confirmed = db.profiles.filter((p) => (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial') && p.confirmedAt);
  const [open, setOpen] = useState(confirmed.length === 0);
  const job = jobs.find((j) => j.id === jobId);

  const searchWin = async () => {
    setBusy(true); setMsg(null);
    const list = (await listWin()?.catch(() => [] as WinPrinter[])) ?? [];
    setWin(list);
    const hit = list.find((w) => isPtouch(w, model));
    if (hit) { setDevice(hit.name); setMsg({ kind: 'ok', text: `Gefunden: „${hit.displayName || hit.name}“.` }); }
    else setMsg({ kind: 'warn', text: list.length ? `Windows meldet ${list.length} Drucker, aber keinen ${model}. Treiber installiert und Drucker eingeschaltet? Sonst unten von Hand wählen.` : 'Windows meldet keinen Drucker. Erst den Brother-Treiber installieren und den Drucker einschalten.' });
    setBusy(false);
  };
  const searchPorts = async () => {
    setBusy(true); setMsg(null);
    const list = await listSerialPorts().catch(() => null);
    setPorts(list ?? []);
    if (list === null) setMsg({ kind: 'warn', text: 'COM-Anschlüsse lassen sich nur im Windows-Programm auflisten. Den Anschluss unten von Hand eintragen, z. B. COM5.' });
    else if (!list.length) setMsg({ kind: 'warn', text: 'Windows meldet keinen COM-Anschluss. Ist der Drucker in Windows gekoppelt und eingeschaltet?' });
    else { const bt = list.find((p) => /bluetooth|PT-?E/i.test(p.name)); if (bt) setSerial(/\((COM\d+)\)/i.exec(bt.name)?.[1] ?? bt.name); setMsg({ kind: 'info', text: `${list.length} Anschluss/Anschlüsse gefunden – den passenden wählen und „Verbindung prüfen“.` }); }
    setBusy(false);
  };
  // Bluetooth: Status abfragen (ESC i S laut Brother-Rasterreferenz) – liest das eingelegte Band, druckt nichts
  const checkBt = async () => {
    if (!serial.trim()) return;
    setBusy(true); setMsg({ kind: 'info', text: 'Frage den Drucker … Über Bluetooth kann das bis zu 20 Sekunden dauern.' });
    const r = await serialExchange(serial.trim(), 9600, ptStatusRequest(), 32, 3000).catch((e: unknown) => ({ state: 'nicht-verbunden' as const, error: e instanceof Error ? e.message : String(e), bytes: undefined }));
    const st = r.bytes ? parsePtStatus(r.bytes) : null;
    if (r.state === 'nicht-verbunden') setMsg({ kind: 'error', text: r.error ?? 'Keine Verbindung.' });
    else if (!st) setMsg({ kind: 'warn', text: 'Der Anschluss ließ sich öffnen, aber es kam keine P-touch-Antwort. Ist es der richtige (ausgehende) Anschluss und ist der Drucker eingeschaltet?' });
    else if (st.errors.length) setMsg({ kind: 'warn', text: `Verbunden. Der Drucker meldet: ${st.errors.join(', ')}.` });
    else if (st.width === 0) setMsg({ kind: 'warn', text: 'Verbunden, aber im Drucker liegt keine Kassette.' });
    else { if (st.tape && tapesFor(model).includes(st.tape)) setTape(st.tape.mm); setMsg({ kind: 'ok', text: `Verbunden. Eingelegt: ${st.tape ? st.tape.name + (st.tape.kind === 'hse' ? ' Schrumpfschlauch' : ' Band') : `${st.width} mm (nicht in der Liste)`}.` }); }
    setBusy(false);
  };
  const ready = way === 'usb' ? !!device : way === 'bt' ? !!serial.trim() : false;
  const testPrint = () => {
    if (!way || !ready) return;
    const p = saveProfile(ptouchProfile({ model, way, deviceName: device, serial: serial.trim(), tape, id: profileId || undefined }));
    if (!db.defaults.etikett) setDefault('etikett', p.id);
    setProfileId(p.id); setAnswer('');
    setJobId(enqueue({ title: `Testetikett ${p.name}`, profile: p, docs: [testDoc(p)] }));
  };
  const confirm = (ok: boolean) => {
    setAnswer(ok ? 'ja' : 'nein');
    const p = db.profiles.find((x) => x.id === profileId);
    if (ok && p) { saveProfile({ ...p, confirmedAt: new Date().toISOString() }); setDefault('etikett', p.id); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setDevice(''); setSerial(''); setMsg(null); setWin(null); setPorts(null); if (way === 'usb' && desktop) void searchWin(); }, [way]);

  if (!open) return (
    <Card title="Brother P-touch">
      <p className="small" data-ptouch-ok>{confirmed.map((p) => `${p.name}: Testetikett am ${new Date(p.confirmedAt!).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })} als sauber bestätigt`).join(' · ')}.</p>
      <p className="row-actions"><button type="button" className="btn small" onClick={() => setOpen(true)}>Noch ein P-touch einrichten</button></p>
    </Card>
  );
  const tapes = tapesFor(model).filter((t) => t.kind === 'tze');
  return (
    <Card title="Brother P-touch einrichten – Schritt für Schritt" className="ptouch-setup">
      <p className="small">Für das orange Beschriftungsgerät. Du brauchst: das Gerät, eine eingelegte TZe-Kassette, geladenen Akku oder Netzteil. Ein Kabel brauchst du nicht, wenn der Drucker per Bluetooth verbunden ist.</p>
      {!desktop && <Notice kind="warn">Drucker anschließen geht nur im Windows-Programm (FacilityOS.exe). Hier im Browser lässt sich der Ablauf ansehen, aber nicht ausführen.</Notice>}

      <Step nr={1} title="Welches Gerät?" done={!!way}>
        <div className="variants">{PT_MODELS.map((m) => <button key={m} type="button" className={`btn ${model === m ? 'active' : ''}`} aria-pressed={model === m} onClick={() => { setModel(m); if (!tapesFor(m).some((t) => t.mm === tape)) setTape(12); }}>{m}</button>)}</div>
      </Step>

      <Step nr={2} title="Wie verbindest du ihn?" done={ready}>
        <div className="choice-row">
          <button type="button" className={`choice ${way === 'usb' ? 'active' : ''}`} data-way="usb" aria-pressed={way === 'usb'} onClick={() => setWay('usb')}><Printer size={22} aria-hidden /><span><strong>Über den Brother-Treiber</strong><span className="small muted">Bluetooth oder Kabel. Nimm das, wenn der P-touch Editor schon drucken kann.</span></span></button>
          <button type="button" className={`choice ${way === 'bt' ? 'active' : ''}`} data-way="bt" aria-pressed={way === 'bt'} onClick={() => setWay('bt')}><Bluetooth size={22} aria-hidden /><span><strong>Bluetooth direkt</strong><span className="small muted">Ohne Brother-Treiber. FacilityOS liest dabei das eingelegte Band.</span></span></button>
        </div>
        {way === 'usb' && (
          <ol className="setup-list">
            <li>Der Drucker muss in Windows als Drucker eingerichtet sein – das erledigt die Brother-Installation (Druckertreiber für <strong>{model}</strong>). Kann der P-touch Editor drucken, ist das schon so.</li>
            <li>Drucker einschalten. Per Bluetooth verbunden oder per Kabel angeschlossen – beides geht, FacilityOS übergibt das Etikett an Windows.</li>
            <li><button type="button" className="btn small" data-find-usb disabled={!desktop || busy} onClick={() => void searchWin()}><RefreshCw size={15} /> Drucker suchen</button></li>
            {win && win.length > 0 && <li><label className="field"><span className="field-label">Drucker in Windows</span><select aria-label="Drucker in Windows" value={device} onChange={(e) => setDevice(e.target.value)}><option value="">– bitte wählen –</option>{win.map((w) => <option key={w.name} value={w.name}>{w.displayName || w.name}{isPtouch(w, model) ? ' ✓' : ''}</option>)}</select></label></li>}
          </ol>
        )}
        {way === 'bt' && (
          <ol className="setup-list">
            <li>Drucker einschalten und Bluetooth am Gerät einschalten (laut Brother-Anleitung).</li>
            <li>In Windows: <strong>Einstellungen › Bluetooth und Geräte › Gerät hinzufügen › Bluetooth</strong>, dann <strong>{model}</strong> wählen.</li>
            <li>Windows legt dabei einen COM-Anschluss an. Zu finden unter <strong>Weitere Bluetooth-Einstellungen › COM-Anschlüsse</strong> – den mit Richtung <strong>„Ausgehend“</strong> nehmen.</li>
            <li className="row-actions"><button type="button" className="btn small" data-find-com disabled={busy} onClick={() => void searchPorts()}><RefreshCw size={15} /> Anschlüsse suchen</button>
              {ports && ports.length > 0
                ? <select aria-label="COM-Anschluss" value={serial} onChange={(e) => setSerial(e.target.value)}><option value="">– bitte wählen –</option>{ports.map((p) => { const v = /\((COM\d+)\)/i.exec(p.name)?.[1] ?? p.name; return <option key={p.id} value={v}>{p.name}</option>; })}</select>
                : <input type="text" aria-label="COM-Anschluss" placeholder="z. B. COM5" value={serial} onChange={(e) => setSerial(e.target.value)} />}
              <button type="button" className="btn small" data-check-bt disabled={!serial.trim() || busy || !desktop} onClick={() => void checkBt()}>Verbindung prüfen</button></li>
          </ol>
        )}
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        {way === 'bt' && <BtHelp model={model} onPort={(p, list) => { setPorts(list); if (!serial.trim()) setSerial(p); }} onUsb={() => setWay('usb')} />}
      </Step>

      <Step nr={3} title="Welches Band ist eingelegt?" done={ready && !!ptTape(tape)}>
        <div className="variants" data-tapes>{tapes.map((t) => <button key={t.mm} type="button" className={`btn ${tape === t.mm ? 'active' : ''}`} aria-pressed={tape === t.mm} onClick={() => setTape(t.mm)}>{t.name}</button>)}</div>
        <p className="small muted">Steht auf der Kassette, z. B. „TZe-231“ = 12 mm, schwarz auf weiß. Schrumpfschlauch später im Druckerprofil einstellen.</p>
      </Step>

      <Step nr={4} title="Testetikett drucken" done={answer === 'ja'}>
        <p className="row-actions"><button type="button" className="btn primary" data-ptouch-test disabled={!ready || !desktop} onClick={testPrint}><Printer size={16} /> Einrichten und Testetikett drucken</button></p>
        {!ready && <p className="small muted">{way ? 'Erst Schritt 2 abschließen.' : 'Erst in Schritt 2 den Weg wählen.'}</p>}
        {job && <Notice kind={job.status === 'fehler' || job.status === 'gestoert' ? 'error' : 'info'}><strong>{STATUS_LABEL[job.status]}</strong>{job.message ? ` – ${job.message}` : ''}</Notice>}
        {job && !['wartend', 'laeuft'].includes(job.status) && job.status !== 'fehler' && answer === '' && (
          <div className="subform" data-ptouch-ask>
            <strong>Ist ein sauberes Etikett herausgekommen?</strong>
            <p className="small">Ein Rahmen ringsum, „Testdruck“ gut lesbar, nichts abgeschnitten. FacilityOS kann das nicht selbst sehen – nur du.</p>
            <p className="row-actions"><button type="button" className="btn primary" data-ptouch-yes onClick={() => confirm(true)}>Ja, sieht gut aus</button><button type="button" className="btn" data-ptouch-no onClick={() => confirm(false)}>Nein</button></p>
          </div>
        )}
        {answer === 'ja' && <Notice kind="ok">Fertig. Der Drucker ist eingerichtet und als Standard für Etiketten gesetzt. In der Bibliothek zeigen grüne Punkte, was du damit drucken kannst.</Notice>}
        {(answer === 'nein' || job?.status === 'fehler') && (
          <div data-ptouch-help><Notice kind="warn">
            <strong>Daran kann es liegen:</strong>
            <ul>
              {way === 'usb' ? <>
                <li>Kein Etikett: Ist der richtige Drucker gewählt und steht er in Windows nicht auf „Offline“? Bei Bluetooth: Drucker an und in Reichweite? Druckt der P-touch Editor auf denselben Drucker?</li>
                <li>Leeres oder abgeschnittenes Etikett: Stimmt die Bandbreite in Schritt 3 mit der Kassette überein?</li>
              </> : <>
                <li>Keine Verbindung: Gerät noch an und gekoppelt? Den <strong>ausgehenden</strong> COM-Anschluss wählen und „Verbindung prüfen“.</li>
                <li>Falsches Band: „Verbindung prüfen“ liest die Kassette und stellt Schritt 3 richtig.</li>
              </>}
              <li>Klappt es weiterhin nicht: Wortlaut der Meldung oben und ein Foto des Etiketts an den Entwickler – dieser Druckweg ist an diesem Gerät noch nicht erprobt.</li>
            </ul>
          </Notice></div>
        )}
      </Step>
      <p className="small muted">FacilityOS sendet das Etikett als Rasterbild mit den Befehlen aus Brothers Rasterreferenz für die PT-E550W/P750W-Reihe. Am PT-E560BT selbst ist das noch nicht erprobt – darum fragt Schritt 4 nach dem Ergebnis, statt Erfolg anzunehmen.</p>
    </Card>
  );
}
