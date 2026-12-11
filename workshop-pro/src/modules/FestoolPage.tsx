import { useEffect, useState } from 'react';
import { BatteryCharging, Bluetooth, Search, Square } from 'lucide-react';
import { createStore, useStore } from '../store/storage';
import { Card, Notice, PageHeader } from '../ui/components';

export const FESTOOL_MODULE = 'festool';

/** Ein Festool-Gerät aus der Bluetooth-Werbung (entschlüsselt im Windows-Programm, `electron/festool.cjs`). */
export interface FestoolDevice {
  id: string; rssi: number | null; name: string; seen: number;
  kind: 'akku' | 'geraet'; family: number | null; soc: number | null;
  material: number | null; serial: number | null; model: string | null; group: string | null;
  charge: number | null; discharge: number | null; sw: number | null; raw: string; mfg: string;
}
interface FestoolApi {
  festoolScan: (s: number) => Promise<{ ok: boolean; error?: string }>;
  festoolStop: () => Promise<unknown>;
  onFestool: (d: (v: FestoolDevice) => void, s: (v: { status: string; message?: string }) => void) => () => void;
}
const api = (): FestoolApi | undefined => {
  const d = (window as unknown as { workshopDesktop?: Partial<FestoolApi> }).workshopDesktop;
  return d?.festoolScan && d.onFestool && d.festoolStop ? (d as FestoolApi) : undefined;
};

/** Eigene Namen für Akkus/Geräte (nach Seriennummer bzw. Kennung) – im Backup enthalten. */
export const festoolNames = createStore<Record<string, string>>('wp.festoolNames', {}, (raw) =>
  Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, String(v).slice(0, 40)])));
/** Zuletzt gesendeter Ladestand je Akku (Schlüssel wie bei den Namen) – damit man ihn auch ohne neue Suche sieht. */
export interface FestoolLast { soc: number; seen: number; model: string | null; serial: number | null }
export const festoolLast = createStore<Record<string, FestoolLast>>('wp.festoolLast', {}, (raw) =>
  Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? (raw as Record<string, Partial<FestoolLast>>) : {})
    .filter(([, v]) => v && typeof v.soc === 'number' && v.soc >= 0 && v.soc <= 100 && typeof v.seen === 'number' && Number.isFinite(v.seen))
    .slice(0, 200).map(([k, v]) => [k, { soc: v.soc!, seen: v.seen!, model: typeof v.model === 'string' ? v.model : null, serial: typeof v.serial === 'number' ? v.serial : null }])));
/** Ladestand merken – nur bei Akkus mit gesendetem Ladestand und nur, wenn die Meldung neuer ist. */
export function rememberSoc(map: Record<string, FestoolLast>, d: FestoolDevice): Record<string, FestoolLast> {
  if (d.kind !== 'akku' || d.soc === null || !(d.soc >= 0 && d.soc <= 100)) return map;
  const k = keyOf(d), old = map[k];
  if (old && old.seen >= d.seen) return map;
  return { ...map, [k]: { soc: d.soc, seen: d.seen, model: d.model, serial: d.serial } };
}
const keyOf = (d: Pick<FestoolDevice, 'serial' | 'id'>) => (d.serial ? `sn${d.serial}` : `bt${d.id}`);

/** Geräte zusammenführen: neuester Stand je Gerät, Akkus nach Ladestand (leer zuerst), dann Geräte. */
export function mergeFestool(list: FestoolDevice[], d: FestoolDevice): FestoolDevice[] {
  const rest = list.filter((x) => x.id !== d.id);
  return [...rest, d].sort((a, b) => Number(a.kind !== 'akku') - Number(b.kind !== 'akku') || (a.soc ?? 101) - (b.soc ?? 101) || a.id.localeCompare(b.id));
}

const GROUP: Record<string, string> = { BatteryPack: 'Akku', ETSC: 'Exzenterschleifer', DTSC: 'Deltaschleifer', CSCSys: 'Tischkreissäge', HKC: 'Handkreissäge', TSC: 'Tauchsäge', CXS: 'Akkuschrauber', TXS: 'Akkuschrauber', OFKC: 'Kantenfräse', MFKC: 'Kantenfräse', CTCompact: 'Absaugmobil', CTCompactV2: 'Absaugmobil', CTEI: 'Absaugmobil', CTC: 'Akku-Absaugmobil', CTCSys: 'Akku-Absaugmobil', Planex: 'Langhalsschleifer', CTRemote: 'Fernbedienung', CTModule: 'Bluetooth-Modul' };

function Gauge({ soc }: { soc: number | null }) {
  if (soc === null) return <span className="small muted">Ladestand unbekannt</span>;
  const tone = soc < 20 ? 'low' : soc < 50 ? 'mid' : 'ok';
  return <span className={`ft-gauge ${tone}`} role="meter" aria-valuenow={soc} aria-valuemin={0} aria-valuemax={100} aria-label="Ladestand"><i style={{ width: `${soc}%` }} /><b>{soc} %</b></span>;
}

export default function FestoolPage() {
  const a = api();
  const names = useStore(festoolNames), last = useStore(festoolLast);
  const [devs, setDevs] = useState<FestoolDevice[]>([]);
  const [status, setStatus] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  useEffect(() => {
    if (!a) return;
    const off = a.onFestool((d) => { setDevs((l) => mergeFestool(l, d)); festoolLast.set((m) => rememberSoc(m, d)); }, (s) => {
      if (s.status === 'scan') setStatus('Suche läuft – Akkus kurz in ein Gerät stecken oder Taste drücken, dann senden sie.');
      if (s.status === 'ende') { setScanning(false); setStatus('Suche beendet.'); }
      if (s.status === 'fehler') { setScanning(false); setStatus(`Fehler: ${s.message ?? ''}`); }
      if (s.message) setLog((l) => [...l, `${s.status}: ${s.message}`].slice(-20));
    });
    return () => { off(); void a.festoolStop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const start = async () => {
    if (!a) return;
    setScanning(true); setStatus('Starte Bluetooth-Suche …');
    const r = await a.festoolScan(60);
    if (!r.ok) { setScanning(false); setStatus(r.error ?? 'Suche nicht möglich.'); }
  };
  const akkus = devs.filter((d) => d.kind === 'akku'), others = devs.filter((d) => d.kind !== 'akku');
  const title = (d: FestoolDevice) => names[keyOf(d)] || d.model || (d.kind === 'akku' ? 'Festool-Akku' : 'Festool-Gerät');
  const rename = (d: FestoolDevice) => {
    const n = prompt('Eigener Name (z. B. „Akku 1 – Werkstatt“):', names[keyOf(d)] ?? '');
    if (n === null) return;
    festoolNames.set((m) => { const x = { ...m }; if (n.trim()) x[keyOf(d)] = n.trim(); else delete x[keyOf(d)]; return x; });
  };
  return (
    <>
      <PageHeader moduleId={FESTOOL_MODULE} title="Festool-Akkus & Geräte" subtitle="Ladestand der Bluetooth-Akkus und welche Festool-Geräte in der Nähe sind – ohne Koppeln, ohne Konto" />
      {!a ? <Notice>Das geht nur im Windows-Programm: Es hört die Bluetooth-Signale der Festool-Geräte mit. Im Browser oder auf dem Tablet ist das nicht möglich.</Notice> : (
        <Card title={<><Bluetooth size={18} /> Suchen</>} actions={scanning
          ? <button className="btn" onClick={() => { void a.festoolStop(); setScanning(false); setStatus('Angehalten.'); }}><Square size={16} /> Anhalten</button>
          : <button className="btn primary" onClick={() => { void start(); }}><Search size={16} /> 60 Sekunden suchen</button>}>
          <p className="small muted">Das Programm hört nur mit – es sendet nichts, koppelt nichts und ändert nichts an den Geräten. Akkus senden ihren Ladestand, wenn sie wach sind (kurz in ein Gerät stecken oder die Ladestandstaste drücken).</p>
          {status && <p className="small" role="status">{status}</p>}
        </Card>
      )}
      {akkus.length > 0 && (
        <Card title={<><BatteryCharging size={18} /> Akkus ({akkus.length})</>}>
          <ul className="ft-list">
            {akkus.map((d) => (
              <li key={d.id} data-festool={d.id}>
                <div className="ft-head"><strong>{title(d)}</strong><button className="btn small ghost" onClick={() => rename(d)}>Name</button></div>
                <Gauge soc={d.soc} />
                <span className="small muted">{[d.model && names[keyOf(d)] ? d.model : null, d.serial ? `Nr. ${d.serial}` : null, d.rssi !== null ? `Signal ${d.rssi} dBm` : null, `zuletzt ${new Date(d.seen).toLocaleTimeString('de-DE')}`].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
          <p className="small muted">Der Ladestand kommt so, wie der Akku ihn sendet. Lade- und Entladezustand sendet er nur als Code – was die Codes bedeuten, ist nicht bekannt, deshalb zeigt das Programm sie nicht an.</p>
        </Card>
      )}
      {(() => {
        const live = new Set(akkus.map(keyOf));
        const old = Object.entries(last).filter(([k]) => !live.has(k)).sort((x, y) => x[1].soc - y[1].soc);
        return old.length > 0 && (
          <Card title="Zuletzt bekannte Ladestände">
            <ul className="ft-list" data-festool-last>
              {old.map(([k, v]) => (
                <li key={k} data-festool-last-item={k}>
                  <div className="ft-head"><strong>{names[k] || v.model || 'Festool-Akku'}</strong></div>
                  <Gauge soc={v.soc} />
                  <span className="small muted">{[v.serial ? `Nr. ${v.serial}` : null, `Stand vom ${new Date(v.seen).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}`].filter(Boolean).join(' · ')}</span>
                </li>
              ))}
            </ul>
            <p className="small muted">So viel hatte der Akku, als er zuletzt gefunden wurde. Seitdem kann er geladen oder benutzt worden sein – für den aktuellen Stand neu suchen.</p>
            <p className="row-actions"><button type="button" className="btn small ghost" data-festool-last-clear onClick={() => { if (confirm('Gemerkte Ladestände löschen?')) festoolLast.set({}); }}>Gemerkte Ladestände löschen</button></p>
          </Card>
        );
      })()}
      {others.length > 0 && (
        <Card title={`Weitere Festool-Geräte (${others.length})`}>
          <ul className="ft-list">
            {others.map((d) => (
              <li key={d.id} data-festool={d.id}>
                <div className="ft-head"><strong>{title(d)}</strong><button className="btn small ghost" onClick={() => rename(d)}>Name</button></div>
                <span className="small muted">{[d.group ? GROUP[d.group] ?? d.group : null, d.rssi !== null ? `Signal ${d.rssi} dBm` : null, `zuletzt ${new Date(d.seen).toLocaleTimeString('de-DE')}`].filter(Boolean).join(' · ')}</span>
                <details className="small"><summary>Rohdaten</summary><code>{d.raw || '–'}{d.mfg ? ` · Hersteller ${d.mfg}` : ''}</code></details>
              </li>
            ))}
          </ul>
          <p className="small muted">Erkannt, aber ohne Messwerte: Was Schleifer, Säge oder Sauger in ihren Signalen senden, ist bisher nicht entschlüsselt. Die Rohdaten helfen, das später nachzurüsten.</p>
        </Card>
      )}
      {a && devs.length === 0 && !scanning && status && <Notice>Nichts gefunden. Bluetooth am PC an? Akku wecken (in ein Gerät stecken) und erneut suchen.</Notice>}
      {log.length > 0 && <details className="small"><summary>Protokoll</summary><pre className="laser-log">{log.join('\n')}</pre></details>}
      <Card title="Tischkreissäge CSC SYS 50">
        <p className="small">Die Säge verstellt Schnitthöhe und Winkel mit Motoren, und die Festool-App kann zusätzliche Sägeblatt-Positionen in der Säge speichern. Das Protokoll dafür ist aber nicht offen und bisher von niemandem entschlüsselt – deshalb kann dieses Programm die Säge noch nicht ansprechen.</p>
        <p className="small muted">Ein Sägeblatt fernzusteuern, während jemand an der Säge steht, baut das Programm grundsätzlich nicht. Denkbar wäre höchstens, die Winkel aus dem Schnittplan als Positionen in die Säge zu schreiben – angefahren werden sie dann an der Säge selbst.</p>
      </Card>
    </>
  );
}
