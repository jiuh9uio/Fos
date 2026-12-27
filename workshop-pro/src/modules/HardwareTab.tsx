import { useEffect, useRef, useState } from 'react';
import { Cpu } from 'lucide-react';
import { DIR_LABEL, parseKv, parseStorageList } from '../calc/net/flipper';
import { audit } from '../store/auditLog';
import { hwApi, type FlipperAnswer, type FlipperDetect } from '../store/net';
import { setLatest } from '../store/secLatest';
import { Card, Notice } from '../ui/components';

const KINDS = [['info', 'Geräteinfo'], ['power', 'Akku'], ['uptime', 'Laufzeit'], ['date', 'Uhrzeit'], ['top', 'Programme & Auslastung'], ['free', 'Arbeitsspeicher'], ['sd', 'SD-Karte']] as const;

export function HardwareTab() {
  const api = hwApi();
  const [det, setDet] = useState<FlipperDetect | null>(null), [derr, setDerr] = useState(''), [port, setPort] = useState(''), [own, setOwn] = useState(false), [other, setOther] = useState(false);
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [ans, setAns] = useState<FlipperAnswer | null>(null), [dir, setDir] = useState('');
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (!api?.flipperDetect) return undefined;
    let alive = true;
    const poll = async () => {
      const r = await api.flipperDetect!().catch(() => null);
      if (!alive || !r) return;
      if (r.error || !r.value) { setDerr(r.error ?? 'Keine Antwort'); return; }
      setDerr(''); setDet(r.value);
      const key = r.value.flippers.map((f) => f.port).sort().join(',');
      if (prev.current !== null && prev.current !== key) audit('Hardware', key ? `Flipper verbunden (${key})` : 'Flipper getrennt');
      prev.current = key;
      setPort((p) => (r.value!.flippers.some((f) => f.port === p) || (other && r.value!.ports.includes(p)) ? p : r.value!.flippers[0]?.port ?? ''));
    };
    void poll(); const t = setInterval(() => void poll(), 4000);
    return () => { alive = false; clearInterval(t); };
  }, [api, other]);
  if (!api?.flipperDetect || !api.flipperQuery) return <Card title="Hardware-Labor"><Notice>Dafür ist das Windows-Programm zu alt (oder du bist im Browser) – bitte die neue Exe laden (Einstellungen → Update).</Notice></Card>;
  const connected = !!det?.flippers.length;
  const ask = async (kind: 'info' | 'power' | 'uptime' | 'date' | 'top' | 'free' | 'sd' | 'list', d?: string) => {
    setBusy(kind + (d ?? '')); setErr(''); setAns(null); setDir(d ?? '');
    try {
      const r = await api.flipperQuery!({ kind, port, dir: d, other });
      if (r.error || !r.value) { setErr(r.error ?? 'Keine Antwort'); audit('Hardware', `Abfrage ${kind}${d ? ' ' + d : ''} fehlgeschlagen`); return; }
      setAns(r.value);
      audit('Hardware', `Abfrage ${kind}${d ? ' ' + d : ''} auf ${port}${r.value.complete ? '' : ' (unvollständig)'}`);
      setLatest('hardware', { at: r.value.at, level: r.value.complete ? 'ok' : 'unbekannt', text: `Flipper abgefragt (${kind})${r.value.complete ? '' : ', Antwort unvollständig'}` });
    } finally { setBusy(''); }
  };
  const kv = ans && ans.kind !== 'list' ? parseKv(ans.text) : [];
  const files = ans && ans.kind === 'list' ? parseStorageList(ans.text) : [];
  return (
    <>
      <Notice>Das <strong>Hardware-Labor</strong> liest deinen <strong>eigenen</strong> Flipper Zero über USB aus (Stufe 1: nur ansehen). Senden oder Nachspielen von Funk-, Infrarot- oder Kartensignalen, Emulieren, Schreiben und Löschen sind <strong>bewusst nicht eingebaut</strong>. Zutritts-, Zugangskarten- oder Funksteuerungs-Versuche gegen fremde Anlagen sind tabu. Alles wird im Prüfprotokoll festgehalten.</Notice>
      <Card title="Flipper verbinden" actions={<Cpu size={20} aria-hidden />}>
        <div className={`sec-item ${connected ? 'sec-ok' : 'sec-unk'}`} data-flipper-status data-connected={String(connected)}>
          <span className="sec-badge">{connected ? 'Verbunden' : 'Nicht gefunden'}</span>
          <div>{connected ? det!.flippers.map((f) => <p key={f.port}><strong>{f.name}</strong> – Status laut Windows: {f.status || 'unbekannt'}</p>) : <p>Es wurde kein Flipper erkannt. Schließe ihn per USB-Kabel an und entsperre ihn. Läuft qFlipper, trenne ihn dort – es kann immer nur ein Programm den Anschluss nutzen.</p>}
            <p className="muted small">Erkannt wird ein Flipper über seine USB-Kennung (0483:5740). Die stammt aus Fremdcode, nicht aus der offiziellen Dokumentation – wird dein Gerät trotz Anschluss nicht erkannt, kannst du unten „anderen Anschluss“ wählen. Das Programm installiert keine Treiber.</p></div>
        </div>
        {derr && <Notice kind="error">{derr}</Notice>}
        {det && det.ports.length > 0 && !connected && (
          <label className="check"><input type="checkbox" data-flipper-other checked={other} onChange={(e) => { setOther(e.target.checked); setPort(''); }} /> Ich bin sicher: Mein Flipper hängt an einem dieser Anschlüsse ({det.ports.join(', ')}), auch wenn er nicht erkannt wurde.</label>
        )}
        {other && !connected && det && <select aria-label="Anschluss" data-flipper-port value={port} onChange={(e) => setPort(e.target.value)}><option value="">– wählen –</option>{det.ports.map((p) => <option key={p} value={p}>{p}</option>)}</select>}
      </Card>
      <Card title="Gerät ansehen (nur lesen)">
        <label className="check"><input type="checkbox" data-flipper-consent checked={own} onChange={(e) => setOwn(e.target.checked)} /> Das ist mein eigener Flipper, und die Dateien darauf sind meine eigenen Testmedien.</label>
        <div className="variants">
          {KINDS.map(([k, label]) => <button key={k} className="btn" data-flipper-q={k} disabled={!own || !port || !!busy} onClick={() => void ask(k)}>{busy === k ? 'Frage …' : label}</button>)}
        </div>
        <h4>Eigene Dateien (nur die Namen)</h4>
        <div className="variants">
          {Object.entries(DIR_LABEL).map(([d, label]) => <button key={d} className="btn" data-flipper-dir={d} disabled={!own || !port || !!busy} onClick={() => void ask('list', d)}>{busy === 'list' + d ? 'Frage …' : label}</button>)}
        </div>
        {err && <Notice kind="error">{err}</Notice>}
        {ans && (
          <div data-flipper-answer className={`sec-item ${ans.complete ? 'sec-info' : 'sec-unk'}`}>
            <span className="sec-badge">{ans.complete ? 'Antwort' : 'Unvollständig'}</span>
            <div>
              {!ans.complete && <p>Die Antwort des Flipper war nicht vollständig (die Eingabeaufforderung kam nicht zurück). Angezeigt wird, was angekommen ist.</p>}
              {kv.length > 0 && <ul>{kv.map((x, i) => <li key={i}><strong>{x.key}</strong>: {x.value}</li>)}</ul>}
              {files.length > 0 && <><p><strong>{DIR_LABEL[dir] ?? dir}</strong>: {files.filter((f) => !f.dir).length} Datei(en), {files.filter((f) => f.dir).length} Ordner</p><ul>{files.map((f, i) => <li key={i}>{f.dir ? '📁' : '📄'} {f.name}{f.size !== null ? ` (${f.size} Byte)` : ''}</li>)}</ul></>}
              {!kv.length && !files.length && <p className="muted">Das Programm konnte die Antwort nicht in Zeilen zerlegen – hier der Rohtext.</p>}
              <details className="advanced"><summary>Rohtext des Flipper</summary><pre>{ans.text || '(leer)'}</pre></details>
              <p className="muted small">Befehl: {ans.command} · Anschluss {ans.port}</p>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
