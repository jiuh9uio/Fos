import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CameraOff, Minus, Plus, ScanLine, SwitchCamera, Volume2, X } from 'lucide-react';
import { listCameras, looksFront, openScanCamera, rankCameras, saveCamera, savedCamera, type CamInfo } from './cameraPick';
import { resolveScan, type ScanHit } from '../store/ident';
import { book, stockStore } from '../store/stock';
import { Notice, NumInput } from './components';

/** Vorlesen über die Sprachausgabe des Browsers bzw. Betriebssystems (Web Speech API), falls vorhanden – offline mit installierten Stimmen. */
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
function speak(text: string) {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  window.speechSynthesis.speak(u);
}

/**
 * Scannen: Handscanner (USB/Bluetooth, arbeitet als Tastatur), Eintippen oder Kamera.
 * Alles offline – der Code wird nur mit den Daten auf diesem Gerät abgeglichen.
 */
export function ScanDialog({ initial = '', onClose }: { initial?: string; onClose: () => void }) {
  const navigate = useNavigate();
  const [code, setCode] = useState(initial), [hit, setHit] = useState<ScanHit | { error: string } | null>(() => (initial ? resolveScan(initial) : null));
  const [qty, setQty] = useState(1), [msg, setMsg] = useState(''), [cam, setCam] = useState(false), [camErr, setCamErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const look = (raw: string) => { setMsg(''); setHit(raw.trim() ? resolveScan(raw) : null); };
  const go = (h: ScanHit) => { onClose(); navigate(h.path); };
  const doBook = (h: ScanHit, sign: 1 | -1) => {
    try {
      book(h.id, sign * qty, sign > 0 ? 'Wareneingang (Scan)' : 'Entnahme (Scan)');
      const a = stockStore.get().articles.find((x) => x.id === h.id);
      setHit({ ...h, qty: a?.qty });
      setMsg(`${sign > 0 ? 'Zugang' : 'Entnahme'} von ${qty.toLocaleString('de-DE')} ${h.unit ?? ''} gebucht.`);
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Buchung fehlgeschlagen.'); }
  };
  return (
    <div className="palette-wrap no-print" role="dialog" aria-modal="true" aria-label="Scannen" data-scan-dialog onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette scan-box">
        <div className="lib-edit-head"><h2><ScanLine size={20} /> Scannen</h2><button type="button" className="btn small ghost icon" aria-label="Scannen schließen" onClick={onClose}><X size={18} /></button></div>
        <form onSubmit={(e) => { e.preventDefault(); look(code); }}>
          <label className="search"><input ref={input} type="text" className="big" aria-label="Code" placeholder="Code scannen oder eintippen und Enter" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" /></label>
        </form>
        <p className="row-actions">
          <button type="button" className="btn" data-scan-camera onClick={() => { setCamErr(''); setCam((c) => !c); }}>{cam ? <><CameraOff size={16} /> Kamera aus</> : <><Camera size={16} /> Mit Kamera scannen</>}</button>
          <span className="small muted">Handscanner (USB oder Bluetooth) einfach benutzen – sie tippen den Code wie eine Tastatur.</span>
        </p>
        {cam && <CameraScan onCode={(c) => { setCam(false); setCode(c); look(c); }} onError={(m) => { setCam(false); setCamErr(m); }} />}
        {camErr && <Notice kind="warn">{camErr}</Notice>}
        {hit && 'error' in hit && <Notice kind="warn"><span data-scan-error>{hit.error}</span></Notice>}
        {hit && !('error' in hit) && (
          <div className="scan-hit" data-scan-hit={hit.kind}>
            <h3>{hit.title}</h3>
            <p className="small muted">{hit.sub}</p>
            {hit.details && hit.details.length > 0 && <dl className="scan-details" data-scan-details>{hit.details.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
            {hit.details && hit.details.length > 0 && canSpeak() && <p><button type="button" className="btn small" data-scan-speak onClick={() => speak(`${hit.title}. ${hit.details!.map(([k, v]) => `${k}: ${v}`).join('. ')}`)}><Volume2 size={14} /> Vorlesen</button></p>}
            {hit.kind === 'art' && (
              <>
                <p>Bestand: <strong data-scan-qty>{(hit.qty ?? 0).toLocaleString('de-DE')} {hit.unit}</strong></p>
                <div className="row-actions">
                  <NumInput ariaLabel="Menge" value={qty} onChange={(v) => setQty(Math.max(0, v || 0))} />
                  <button type="button" className="btn" data-scan-take onClick={() => doBook(hit, -1)}><Minus size={16} /> Entnehmen</button>
                  <button type="button" className="btn" data-scan-add onClick={() => doBook(hit, 1)}><Plus size={16} /> Wareneingang</button>
                </div>
              </>
            )}
            {msg && <Notice kind="ok">{msg}</Notice>}
            <p className="row-actions"><button type="button" className="btn primary" data-scan-open onClick={() => go(hit)}>Öffnen</button></p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Kamera-Erkennung mit jsQR (QR-Codes). Läuft nur, solange sie sichtbar ist; etwa 6 Bilder je Sekunde. Nimmt die Rückkamera, nicht die Selfie-Kamera. */
function CameraScan({ onCode, onError }: { onCode: (c: string) => void; onError: (m: string) => void }) {
  const video = useRef<HTMLVideoElement>(null), cb = useRef({ onCode, onError });
  cb.current = { onCode, onError };
  const [choice, setChoice] = useState(savedCamera);
  const [cams, setCams] = useState<CamInfo[]>([]);
  const [current, setCurrent] = useState<{ id: string; label: string; front: boolean } | null>(null);
  useEffect(() => {
    const onCode = (c: string) => cb.current.onCode(c), onError = (m: string) => cb.current.onError(m);
    let stream: MediaStream | null = null, timer = 0, stop = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { onError('Dieses Gerät bietet keinen Kamerazugriff.'); return; }
      try { stream = await openScanCamera(choice); }
      catch { onError('Kamera nicht verfügbar oder Zugriff verweigert.'); return; }
      if (stop) { stream.getTracks().forEach((t) => t.stop()); return; }
      const track = stream.getVideoTracks()[0], set = track?.getSettings?.() ?? {};
      setCurrent({ id: set.deviceId ?? '', label: track?.label ?? '', front: set.facingMode === 'user' || (set.facingMode !== 'environment' && looksFront(track?.label ?? '')) });
      void listCameras().then((l) => { if (!stop) setCams(rankCameras(l)); }).catch(() => undefined);
      const v = video.current!; v.srcObject = stream; await v.play().catch(() => {});
      const { default: jsQR } = await import('jsqr');
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!;
      const tick = () => {
        if (stop) return;
        if (v.videoWidth) {
          const k = Math.min(1, 800 / v.videoWidth); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
          g.drawImage(v, 0, 0, c.width, c.height);
          const r = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
          if (r?.data) { onCode(r.data); return; }
        }
        timer = window.setTimeout(tick, 160);
      };
      tick();
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [choice]);
  const next = () => {
    if (cams.length < 2) return;
    const i = cams.findIndex((c) => c.deviceId === current?.id);
    const n = cams[(i + 1) % cams.length];
    saveCamera(n.deviceId);
    setChoice(n.deviceId);
  };
  return (
    <div className="scan-cam">
      <video ref={video} muted playsInline aria-label="Kamerabild" />
      {current && (
        <p className="small row-actions" data-scan-cam-info>
          <span className="muted">Kamera: {current.label || 'unbenannt'}</span>
          {cams.length > 1 && <button type="button" className="btn small" data-scan-switch onClick={next}><SwitchCamera size={14} /> Andere Kamera</button>}
        </p>
      )}
      {current?.front && cams.length > 1 && <Notice kind="warn">Das ist wohl die Kamera auf der Bildschirmseite. Mit „Andere Kamera“ auf die Rückkamera wechseln – die Wahl wird gemerkt.</Notice>}
    </div>
  );
}

/**
 * Handscanner überall: Scanner tippen sehr schnell und schließen mit Enter. Steht der Cursor in keinem Eingabefeld
 * und kommt eine schnelle Zeichenfolge mit FacilityOS-Code, öffnet sich das Scan-Fenster mit diesem Code.
 */
export function useScannerWedge(onScan: (code: string) => void) {
  useEffect(() => {
    let buf = '', last = 0, times: number[] = [];
    const editable = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (e.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName)); };
    const key = (e: KeyboardEvent) => {
      if (editable(e.target) || e.ctrlKey || e.altKey || e.metaKey) return;
      const now = performance.now();
      if (now - last > 120) { buf = ''; times = []; }
      last = now;
      if (e.key === 'Enter') {
        const avg = times.length > 1 ? (times[times.length - 1] - times[0]) / (times.length - 1) : Infinity;
        if (buf.length >= 6 && avg < 40 && (/^(FOS:|inv:|art:|raum:|platz:)/i.test(buf) || /^https?:\/\/\S*#\/(inventar|raeume)\?id=/i.test(buf))) { e.preventDefault(); onScan(buf); }
        buf = ''; times = [];
        return;
      }
      if (e.key.length === 1) { buf += e.key; times.push(now); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onScan]);
}
