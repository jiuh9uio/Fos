import { useState } from 'react';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import { today } from '../calc/maintenance';
import { DIAG_NOTE, DIAG_TREES, type DiagResult } from '../data/diagnosis';
import { addLog, useAssetDb } from '../store/assets';
import { Card, Field, Notice, PageHeader } from '../ui/components';

export default function DiagnosisPage() {
  const [treeId, setTreeId] = useState<string | null>(null);
  const [path, setPath] = useState<{ node: string; answer: string }[]>([]);
  const [result, setResult] = useState<DiagResult | null>(null);
  const [assetId, setAssetId] = useState('');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const db = useAssetDb();
  const tree = DIAG_TREES.find((t) => t.id === treeId);
  const restart = () => { setPath([]); setResult(null); setSaved(false); setNote(''); };
  const categories = [...new Set(DIAG_TREES.map((t) => t.category))];

  if (!tree) {
    return (
      <>
        <PageHeader moduleId="diagnose" title="Diagnoseassistent" subtitle="Störungen Schritt für Schritt eingrenzen und das Ergebnis am Gerät dokumentieren" />
        <Notice kind="warn">{DIAG_NOTE}</Notice>
        {categories.map((c) => (
          <Card key={c} title={c}>
            <div className="tiles">{DIAG_TREES.filter((t) => t.category === c).map((t) => <button key={t.id} className="tile" onClick={() => { setTreeId(t.id); restart(); }}><strong>{t.title}</strong><span className="muted small">{t.nodes.length} Prüfschritte</span></button>)}</div>
          </Card>
        ))}
        <p className="muted small">Weitere Kategorien (Geräte-, Netzwerk- und Sensorfehler) sind noch nicht hinterlegt.</p>
      </>
    );
  }
  const current = result ? null : tree.nodes.find((n) => n.id === (path.length ? tree.nodes.find((n2) => n2.id === path[path.length - 1].node)!.options.find((o) => o.label === path[path.length - 1].answer)!.next : tree.start));
  const answer = (label: string, r?: DiagResult) => {
    if (!current) return;
    setPath([...path, { node: current.id, answer: label }]);
    if (r) setResult(r);
  };
  const back = () => { setResult(null); setSaved(false); setPath(path.slice(0, -1)); };
  const protocol = path.map((p) => `${tree.nodes.find((n) => n.id === p.node)!.question} → ${p.answer}`);
  return (
    <>
      <PageHeader moduleId="diagnose" title={tree.title} subtitle={tree.category} />
      <p className="no-print row-actions"><button className="btn ghost" onClick={() => setTreeId(null)}><ArrowLeft size={16} /> Alle Störungen</button>{path.length > 0 && <button className="btn ghost" onClick={back}>Schritt zurück</button>}{path.length > 0 && <button className="btn ghost" onClick={restart}><RotateCcw size={16} /> Neu beginnen</button>}</p>
      <Notice kind="warn"><strong>Sicherheit:</strong> {tree.safety}</Notice>
      {protocol.length > 0 && <Card title="Bisheriger Weg"><ol>{protocol.map((p, i) => <li key={i}>{p}</li>)}</ol></Card>}
      {current && (
        <Card title={`Schritt ${path.length + 1}`}>
          <p className="diag-question">{current.question}</p>
          {current.hint && <p className="muted">{current.hint}</p>}
          {current.qualified && <Notice kind="warn">Diese Prüfung setzt eine Qualifikation voraus: {current.qualified}.</Notice>}
          <div className="diag-options">{current.options.map((o) => <button key={o.label} className="btn" onClick={() => answer(o.label, o.result)}>{o.label}</button>)}</div>
        </Card>
      )}
      {result && (
        <Card title="Wahrscheinliche Ursache">
          <p className="diag-question">{result.cause}</p>
          <h3>Empfohlene Maßnahme</h3>
          <p>{result.action}</p>
          {result.qualified && <Notice kind="warn">Ausführung durch: <strong>{result.qualified}</strong>.</Notice>}
          <Notice>Das ist die nach den Antworten naheliegendste Ursache, keine gesicherte Diagnose. Vor einer Reparatur prüfen bzw. messen.</Notice>
          <h3>Am Gerät dokumentieren</h3>
          {db.assets.length === 0 ? <p className="muted small">Noch keine Geräte im Inventar angelegt.</p> : (
            <>
              <div className="form-grid">
                <Field label="Gerät"><select value={assetId} onChange={(e) => { setAssetId(e.target.value); setSaved(false); }}><option value="">– wählen –</option>{db.assets.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></Field>
                <Field label="Messwerte / Ergänzung"><input type="text" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              </div>
              <button className="btn primary" disabled={!assetId || saved} onClick={() => {
                // Verknüpfung Diagnose → Gerätehistorie
                addLog(assetId, { date: today(), type: 'diagnose', text: `${tree.title}: ${result.cause} Maßnahme: ${result.action}`, measurements: [note.trim(), `Weg: ${protocol.join(' | ')}`].filter(Boolean).join(' · '), cost: 0, by: '', open: true });
                setSaved(true);
              }}><Save size={16} /> {saved ? 'In der Historie gespeichert' : 'Als offenen Mangel in die Historie'}</button>
            </>
          )}
        </Card>
      )}
    </>
  );
}
