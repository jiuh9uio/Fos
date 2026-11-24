import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Check, ChevronRight, DoorOpen, Droplets, Fan, Lightbulb, Loader2, RotateCcw, Save, Search, ShowerHead, Tv, Wifi, type LucideIcon } from 'lucide-react';
import { today } from '../calc/maintenance';
import { DIAG_CATEGORIES, DIAG_NOTE, DIAG_TREES, type DiagNode, type DiagResult, type DiagTree } from '../data/diagnosis';
import { GUIDES } from '../data/guides';
import { addLog, useAssetDb } from '../store/assets';
import { EVENT_KIND } from '../calc/net/line';
import { browserOnline, netApi, type BoxEvent, type FritzInfo, type NetStatus } from '../store/net';
import { addRoomTask, useRooms, type Priority } from '../store/rooms';
import { Card, Field, Notice, PageHeader } from '../ui/components';
import { reward } from '../ui/reward';

const ICONS: Record<string, LucideIcon> = {
  'Elektro & Licht': Lightbulb, 'Wasser & Heizung': Droplets, 'Bad & Sanitär': ShowerHead, 'Zimmer & Geräte': Tv,
  'Internet & Telefon': Wifi, 'Türen & Fenster': DoorOpen, 'Maschinen & Lüftung': Fan,
};
const categories = [...DIAG_CATEGORIES.filter((c) => DIAG_TREES.some((t) => t.category === c)), ...new Set(DIAG_TREES.map((t) => t.category).filter((c) => !(DIAG_CATEGORIES as readonly string[]).includes(c)))];

/** Längster noch möglicher Weg ab einem Knoten (für die Fortschrittsanzeige). */
export function depthFrom(tree: DiagTree, id: string): number {
  const n = tree.nodes.find((x) => x.id === id);
  if (!n) return 0;
  return 1 + Math.max(0, ...n.options.map((o) => (o.next ? depthFrom(tree, o.next) : 0)));
}

function LiveInternet() {
  const [st, setSt] = useState<NetStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [box, setBox] = useState<{ info?: FritzInfo; error?: string; events: BoxEvent[] } | null>(null);
  const run = async () => {
    setBusy(true);
    try {
      const api = netApi(); const r = api ? await api.status() : { value: await browserOnline() }; if (r.value) setSt(r.value);
      if (api) {
        const cfg = await api.fritzGet();
        if (cfg.value?.enabled && cfg.value.hasPassword) {
          const [info, log] = await Promise.all([api.fritzInfo(), api.fritzLog(true)]);
          setBox({ info: info.value, error: info.error ?? log.error, events: (log.value?.events ?? []).filter((e) => e.kind !== 'info').slice(0, 4) });
        }
      }
    } finally { setBusy(false); }
  };
  useEffect(() => { void run(); }, []);
  return (
    <div className={`diag-live ${st ? (st.online ? 'ok' : 'bad') : ''}`} data-live={st ? (st.online ? 'online' : 'offline') : 'pruefe'}>
      {busy ? <Loader2 size={20} className="spin" /> : <Wifi size={20} />}
      <span className="grow">{busy ? 'Prüfe die Verbindung …' : st ? (st.online ? `Internet erreichbar${st.ms != null ? ` (Antwort nach ${st.ms} ms)` : ''}` : `Kein Internet: ${st.error ?? ''}`) : 'Noch nicht geprüft'}</span>
      <button type="button" className="btn small" disabled={busy} onClick={run}>Erneut prüfen</button>
      {box && (
        <div className="diag-box" data-box>
          <strong>FRITZ!Box:</strong> {box.info ? `${box.info.model || 'erreichbar'} · Internet ${box.info.connection === 'Connected' ? 'verbunden' : box.info.connection || 'unbekannt'}` : `nicht abfragbar${box.error ? ` – ${box.error}` : ''}`}
          {box.events.length > 0 && <ul>{box.events.map((e, i) => <li key={i}><span className="muted">{e.stamp}</span> <span className={`badge ${EVENT_KIND[e.kind].tone === 'bad' ? 'bad' : ''}`}>{EVENT_KIND[e.kind].label}</span> {e.text}</li>)}</ul>}
          <Link className="btn small" to="/internet?tab=box">Alle Meldungen</Link>
        </div>
      )}
    </div>
  );
}

export default function DiagnosisPage() {
  const [params, setParams] = useSearchParams();
  const treeId = params.get('baum');
  // Verlauf gehört zu genau einem Baum – beim Sprung in einen anderen Baum beginnt er leer.
  const [run, setRun] = useState<{ tree: string | null; path: { node: string; answer: string }[]; result: DiagResult | null }>({ tree: null, path: [], result: null });
  const [q, setQ] = useState('');
  const tree = DIAG_TREES.find((t) => t.id === treeId);
  const fresh = run.tree === treeId;
  const path = fresh ? run.path : [], result = fresh ? run.result : null;
  const restart = () => setRun({ tree: treeId, path: [], result: null });
  const open = (id: string | null) => { setParams(id ? { baum: id } : {}); window.scrollTo({ top: 0 }); };

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return DIAG_TREES.filter((t) => `${t.title} ${t.category} ${t.nodes.map((n) => n.question).join(' ')}`.toLowerCase().includes(s));
  }, [q]);

  if (!tree) {
    return (
      <>
        <PageHeader moduleId="diagnose" title="Fehlersuche" subtitle="Was ist kaputt? Bereich antippen – die App fragt Schritt für Schritt nach" />
        <form className="quick-add" onSubmit={(e) => { e.preventDefault(); if (hits[0]) open(hits[0].id); }}>
          <Search size={20} aria-hidden />
          <input type="search" value={q} placeholder="Stichwort, z. B. WLAN, Minibar, Sicherung, Geruch" aria-label="Störung suchen" onChange={(e) => setQ(e.target.value)} />
        </form>
        {q.trim() && (
          <Card title={hits.length ? `${hits.length} passende Fehlersuchen` : 'Nichts gefunden'}>
            <div className="diag-trees">{hits.map((t) => <TreeButton key={t.id} t={t} onOpen={open} />)}</div>
          </Card>
        )}
        {!q.trim() && categories.map((c) => {
          const Icon = ICONS[c] ?? Search;
          return (
            <section key={c} className="diag-cat" data-diag-cat={c}>
              <h2 className="diag-cat-h"><span className="diag-cat-ico"><Icon size={22} /></span>{c}</h2>
              <div className="diag-trees">{DIAG_TREES.filter((t) => t.category === c).map((t) => <TreeButton key={t.id} t={t} onOpen={open} />)}</div>
            </section>
          );
        })}
        <Notice kind="warn">{DIAG_NOTE}</Notice>
      </>
    );
  }

  const last = path[path.length - 1];
  const current: DiagNode | undefined = result ? undefined : tree.nodes.find((n) => n.id === (last ? tree.nodes.find((n2) => n2.id === last.node)!.options.find((o) => o.label === last.answer)!.next : tree.start));
  const remaining = current ? depthFrom(tree, current.id) : 0;
  const total = path.length + remaining;
  const pct = result ? 100 : total ? Math.round((path.length / total) * 100) : 0;
  const answer = (label: string, r?: DiagResult) => {
    if (!current) return;
    setRun({ tree: treeId, path: [...path, { node: current.id, answer: label }], result: r ?? null });
    if (r) reward('done', 'Ursache eingegrenzt'); else reward('tick');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const back = () => setRun({ tree: treeId, path: path.slice(0, -1), result: null });
  const protocol = path.map((p) => ({ q: tree.nodes.find((n) => n.id === p.node)!.question, a: p.answer }));
  const Icon = ICONS[tree.category] ?? Search;

  return (
    <>
      <PageHeader moduleId="diagnose" title={tree.title} subtitle={tree.category} />
      <div className="round-top no-print">
        <button className="btn ghost" onClick={() => open(null)}><ArrowLeft size={16} /> Alle</button>
        <div className="round-progress" aria-label={result ? 'Ergebnis' : `Schritt ${path.length + 1}`}><span style={{ width: `${pct}%` }} /><b>{result ? 'Ergebnis' : `Schritt ${path.length + 1}${remaining > 1 ? ` von höchstens ${total}` : ' · letzte Frage'}`}</b></div>
        {path.length > 0 && <button className="btn ghost" onClick={back}>Zurück</button>}
      </div>
      <Notice kind="warn"><strong>Sicherheit:</strong> {tree.safety}</Notice>

      {current && (
        <Card>
          <div className="diag-step">
            <span className="diag-cat-ico big"><Icon size={28} /></span>
            <p className="diag-question">{current.question}</p>
          </div>
          {current.hint && <p className="muted">{current.hint}</p>}
          {current.check === 'internet' && <LiveInternet />}
          {current.qualified && <Notice kind="warn">Diese Prüfung setzt eine Qualifikation voraus: {current.qualified}.</Notice>}
          <div className="diag-choices" role="group" aria-label="Antwort">
            {current.options.map((o, i) => (
              <button key={o.label} type="button" className="diag-choice" data-answer={o.label} onClick={() => answer(o.label, o.result)}>
                <span className="diag-choice-n">{String.fromCharCode(65 + i)}</span><span className="grow">{o.label}</span><ChevronRight size={20} />
              </button>
            ))}
          </div>
        </Card>
      )}

      {result && <ResultCard tree={tree} result={result} protocol={protocol} onRestart={restart} />}

      {protocol.length > 0 && (
        <Card title="Bisheriger Weg">
          <ol className="diag-path">{protocol.map((p, i) => <li key={i}><span className="muted">{p.q}</span><strong><Check size={14} /> {p.a}</strong></li>)}</ol>
        </Card>
      )}
    </>
  );
}

function TreeButton({ t, onOpen }: { t: DiagTree; onOpen: (id: string) => void }) {
  return (
    <button type="button" className="diag-tree" data-tree={t.id} onClick={() => onOpen(t.id)}>
      <strong>{t.title}</strong>
      <span className="muted small">höchstens {depthFrom(t, t.start)} Fragen</span>
    </button>
  );
}

function ResultCard({ tree, result, protocol, onRestart }: { tree: DiagTree; result: DiagResult; protocol: { q: string; a: string }[]; onRestart: () => void }) {
  const db = useAssetDb();
  const rooms = useRooms();
  const [assetId, setAssetId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [prio, setPrio] = useState<Priority>('normal');
  const [note, setNote] = useState('');
  const [savedAsset, setSavedAsset] = useState(false);
  const [savedRoom, setSavedRoom] = useState(false);
  const guide = result.guide ? GUIDES.find((g) => g.id === result.guide) : undefined;
  const way = protocol.map((p) => `${p.q} → ${p.a}`).join(' | ');

  return (
    <Card title="Wahrscheinliche Ursache">
      <div className="diag-result">
        <span className="diag-result-ico"><Check size={30} /></span>
        <p className="diag-question">{result.cause}</p>
      </div>
      <h3 className="sub-h">Was jetzt tun?</h3>
      <p>{result.action}</p>
      {result.qualified && <Notice kind="warn">Ausführung durch: <strong>{result.qualified}</strong>.</Notice>}
      <div className="variants">
        {guide && <Link className="btn primary" to={`/anleitungen?id=${guide.id}`}><BookOpen size={16} /> Anleitung: {guide.title}</Link>}
        {result.link && <Link className="btn" to={result.link.path}>{result.link.label} <ChevronRight size={16} /></Link>}
        <button type="button" className="btn ghost" onClick={onRestart}><RotateCcw size={16} /> Neu beginnen</button>
      </div>
      <p className="muted small">Das ist die nach den Antworten naheliegendste Ursache, keine gesicherte Diagnose. Vor einer Reparatur prüfen bzw. messen.</p>

      <h3 className="sub-h">Als Mangel für einen Raum</h3>
      {rooms.length === 0 ? <p className="muted small">Noch keine Räume angelegt. <Link to="/raeume">Räume anlegen</Link></p> : (
        <>
          <div className="form-grid">
            <Field label="Raum"><select value={roomId} onChange={(e) => { setRoomId(e.target.value); setSavedRoom(false); }}><option value="">– wählen –</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}{r.area ? ` · ${r.area}` : ''}</option>)}</select></Field>
          </div>
          <div className="choice-row" role="group" aria-label="Dringlichkeit">
            <button type="button" className={`choice-btn ${prio === 'normal' ? 'on' : ''}`} aria-pressed={prio === 'normal'} onClick={() => setPrio('normal')}>Normal</button>
            <button type="button" className={`choice-btn urgent ${prio === 'dringend' ? 'on' : ''}`} aria-pressed={prio === 'dringend'} onClick={() => setPrio('dringend')}>Dringend</button>
          </div>
          <button className="btn primary" disabled={!roomId || savedRoom} onClick={() => {
            addRoomTask(roomId, `${tree.title}: ${result.cause}`, prio);
            setSavedRoom(true); reward('tick', 'Mangel beim Raum notiert');
          }}><Save size={16} /> {savedRoom ? 'Beim Raum notiert' : 'Beim Raum notieren'}</button>
        </>
      )}

      <h3 className="sub-h">Am Gerät dokumentieren</h3>
      {db.assets.length === 0 ? <p className="muted small">Noch keine Geräte im Inventar angelegt.</p> : (
        <>
          <div className="form-grid">
            <Field label="Gerät"><select value={assetId} onChange={(e) => { setAssetId(e.target.value); setSavedAsset(false); }}><option value="">– wählen –</option>{db.assets.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></Field>
            <Field label="Messwerte / Ergänzung"><input type="text" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
          <button className="btn primary" disabled={!assetId || savedAsset} onClick={() => {
            addLog(assetId, { date: today(), type: 'diagnose', text: `${tree.title}: ${result.cause} Maßnahme: ${result.action}`, measurements: [note.trim(), `Weg: ${way}`].filter(Boolean).join(' · '), cost: 0, by: '', open: true });
            setSavedAsset(true); reward('tick', 'In der Gerätehistorie');
          }}><Save size={16} /> {savedAsset ? 'In der Historie gespeichert' : 'Als offenen Mangel in die Historie'}</button>
        </>
      )}
    </Card>
  );
}
