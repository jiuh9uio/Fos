import { ShoppingCart } from 'lucide-react';
import { putOnShoppingList } from '../store/shopping';
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, ExternalLink, Play, Search, X } from 'lucide-react';
import { GUIDE_TRADES, GUIDES, type Guide, type GuideTrade } from '../data/guides';
import { searchUrl } from '../store/references';
import { createStore, readJson, useStore, writeJson } from '../store/storage';
import { Card, Notice, PageHeader } from '../ui/components';
import { readGuidePos, useGuide } from '../ui/useGuide';
import { GUIDE_SCENES, GuideScene3D } from '../ui/GuideScenes';
import { fold } from '../core/fold';

export const GUIDES_MODULE = 'anleitungen';

/** Eigene Notizen je Anleitung (z. B. Herstellerwerte der eigenen Anlage) – lokal, im Backup enthalten. */
const noteStore = createStore<Record<string, string>>('wp.guideNotes', {}, (raw) => (raw && typeof raw === 'object' ? (raw as Record<string, string>) : {}));
const CHECK_KEY = 'wp.draft.anleitung-material';
const norm = fold;

function GuideRunner({ guide, onClose }: { guide: Guide; onClose: () => void }) {
  const n = guide.steps.length;
  const [i, setI] = useGuide(`anleitung|${guide.id}`, n, onClose);
  const step = i < n ? guide.steps[i] : null;
  return createPortal(
    <div className="saw-guide no-print" role="dialog" aria-modal="true" aria-label={`Anleitung ${guide.title}`}>
      <header>
        <strong>{guide.title}</strong>
        <span className="muted small ellipsis">{guide.trade}</span>
        <button className="btn icon ghost" aria-label="Anleitung schließen" onClick={onClose}><X size={20} /></button>
      </header>
      <div className="saw-progress" aria-hidden>{guide.steps.map((_, k) => <i key={k} className={k < i ? 'past' : k === i ? 'now' : ''} />)}</div>
      {step ? (
        <div className="guide-step">
          <span className="saw-kicker">Schritt {i + 1} von {n}</span>
          <h2 data-step-title>{step.title}</h2>
          <p>{step.text}</p>
          {step.warn && <div className="guide-warn"><AlertTriangle size={20} aria-hidden /><span>{step.warn}</span></div>}
          <div className="variants">
            {step.lookup && <a className="btn" href={searchUrl(step.lookup)} target="_blank" rel="noreferrer noopener"><ExternalLink size={16} /> Herstellerwert suchen</a>}
            {step.link && <Link className="btn" to={step.link.path}>{step.link.label}</Link>}
          </div>
          {step.lookup && <p className="muted small">Die Suche öffnet Google mit „{step.lookup}“ – am besten Hersteller und Modell ergänzen. Gefundene Werte unter „Nachschlagen“ oder in der Notiz dieser Anleitung festhalten.</p>}
        </div>
      ) : <p className="saw-done"><Check size={28} /> Alle {n} Schritte erledigt.</p>}
      <footer>
        <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={18} /> Zurück</button>
        {i > 0 && <button className="btn" onClick={() => setI(0)}>Von vorn</button>}
        {step ? <button className="btn primary saw-next" onClick={() => setI(i + 1)}><Check size={18} /> Erledigt <ChevronRight size={18} /></button> : <button className="btn primary saw-next" onClick={onClose}>Fertig</button>}
      </footer>
    </div>,
    document.body,
  );
}

function GuideDetail({ guide }: { guide: Guide }) {
  const notes = useStore(noteStore);
  const [run, setRun] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(() => new Set(readJson<string[]>(CHECK_KEY, [])));
  const [msg, setMsg] = useState('');
  const key = (m: string) => `${guide.id}|${m}`;
  const toggle = (m: string) => setChecked((c) => {
    const nx = new Set(c);
    if (!nx.delete(key(m))) nx.add(key(m));
    writeJson(CHECK_KEY, [...nx]);
    return nx;
  });
  const resume = run ? 0 : readGuidePos(`anleitung|${guide.id}`, guide.steps.length);
  const list = [guide.title, '', 'Material:', ...guide.materials.map((m) => `☐ ${m}`), '', 'Werkzeug:', ...guide.tools.map((t) => `☐ ${t}`)].join('\n');
  return (
    <>
      <p className="no-print"><Link className="btn small" to="/anleitungen"><ArrowLeft size={14} /> Alle Anleitungen</Link></p>
      <Card title={guide.title} actions={<button className="btn primary no-print" onClick={() => setRun(true)}><Play size={16} /> {resume > 0 && resume < guide.steps.length ? `Weiter bei Schritt ${resume + 1}` : 'Anleitung starten'}</button>}>
        <p>{guide.summary}</p>
        {guide.qualification && <Notice kind="warn">{guide.qualification}</Notice>}
        <div className="guide-cols">
          <div>
            <h3>Material</h3>
            <ul className="shop-list">
              {guide.materials.map((m) => (
                <li key={m} className={checked.has(key(m)) ? 'got' : ''} onClick={() => toggle(m)}>
                  <input type="checkbox" className="no-print" checked={checked.has(key(m))} aria-label={`${m} besorgt`} onChange={() => toggle(m)} onClick={(e) => e.stopPropagation()} />
                  <span className="grow"><strong>{m}</strong></span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Werkzeug</h3>
            <ul>{guide.tools.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </div>
        <p className="no-print"><button className="btn small" onClick={async () => { try { await navigator.clipboard.writeText(list); setMsg('Material- und Werkzeugliste kopiert.'); } catch { setMsg('Kopieren nicht möglich.'); } }}><Copy size={14} /> Liste kopieren</button> <button className="btn small" data-guide-shop onClick={() => { putOnShoppingList(guide.title, `anleitung:${guide.id}`, guide.materials.map((m, k) => ({ key: `m${k}`, group: 'Material', name: m, qty: 1, unit: 'Stk', detail: '' }))); setMsg('Material steht auf dem Einkaufszettel. Mengen dort anpassen.'); }}><ShoppingCart size={14} /> Material auf den Einkaufszettel</button> {msg && <span className="saved">{msg}</span>}</p>
      </Card>
      {GUIDE_SCENES[guide.id] && (
        <Card title={GUIDE_SCENES[guide.id].title} className="no-print">
          <GuideScene3D id={guide.id} />
          <p className="muted small">Typische Ausführung zur Orientierung – Bauart und Lage der Teile können abweichen. Anzugsmomente und Einstellmaße stehen in der Anleitung des Herstellers.</p>
        </Card>
      )}
      <Card title={`Ablauf (${guide.steps.length} Schritte)`}>
        <ol className="guide-steps">
          {guide.steps.map((s, i) => (
            <li key={i}>
              <strong>{s.title}</strong>
              <span>{s.text}</span>
              {s.warn && <span className="guide-warn small"><AlertTriangle size={16} aria-hidden /><span>{s.warn}</span></span>}
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Eigene Notiz" className="no-print">
        <textarea rows={3} value={notes[guide.id] ?? ''} placeholder="z. B. Hersteller und Modell, Schlüsselweite, nachgeschlagenes Anzugsmoment mit Quelle" aria-label="Eigene Notiz zur Anleitung" onChange={(e) => noteStore.set((o) => ({ ...o, [guide.id]: e.target.value }))} />
        <p className="muted small">Wird lokal gespeichert und steht beim nächsten Mal wieder hier.</p>
      </Card>
      <Notice>Die Anleitung beschreibt den üblichen Ablauf. Maßgeblich sind die Montageanleitung des Herstellers und die anerkannten Regeln der Technik; Zahlenwerte wie Anzugsmomente stehen bewusst nicht hier, sondern werden beim Hersteller nachgeschlagen.</Notice>
      {run && <GuideRunner guide={guide} onClose={() => setRun(false)} />}
    </>
  );
}

export default function GuidesPage() {
  const [params] = useSearchParams();
  const guide = GUIDES.find((g) => g.id === params.get('id'));
  const [trade, setTrade] = useState<GuideTrade | 'alle'>('alle');
  const [q, setQ] = useState('');
  const hits = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return GUIDES.filter((g) => (trade === 'alle' || g.trade === trade) && words.every((w) => norm(`${g.title} ${g.summary} ${g.trade} ${g.steps.map((s) => s.title).join(' ')}`).includes(w)));
  }, [q, trade]);
  return (
    <>
      <PageHeader moduleId={GUIDES_MODULE} title="Arbeitsanleitungen" subtitle="Typische Renovierungs- und Tauscharbeiten Schritt für Schritt – mit Material- und Werkzeugliste" />
      {guide ? <GuideDetail key={guide.id} guide={guide} /> : (
        <>
          <Card className="no-print">
            <label className="search"><Search size={18} aria-hidden /><input type="search" value={q} placeholder={`In ${GUIDES.length} Anleitungen suchen …`} aria-label="Anleitungen durchsuchen" onChange={(e) => setQ(e.target.value)} /></label>
            <div className="variants">
              <button className={`btn small ${trade === 'alle' ? 'active' : ''}`} onClick={() => setTrade('alle')}>Alle</button>
              {GUIDE_TRADES.map((t) => <button key={t} className={`btn small ${trade === t ? 'active' : ''}`} onClick={() => setTrade(t)}>{t} ({GUIDES.filter((g) => g.trade === t).length})</button>)}
            </div>
          </Card>
          {hits.length === 0 && <p className="muted">Keine Anleitung gefunden.</p>}
          {GUIDE_TRADES.filter((t) => hits.some((g) => g.trade === t)).map((t) => (
            <Card key={t} title={t}>
              <div className="tiles">
                {hits.filter((g) => g.trade === t).map((g) => (
                  <Link key={g.id} to={`/anleitungen?id=${g.id}`} className="tile" data-guide={g.id}>
                    <strong>{g.title}</strong>
                    <span className="muted small">{g.summary}</span>
                    <span className="tag">{g.steps.length} Schritte</span>
                  </Link>
                ))}
              </div>
            </Card>
          ))}
          <Notice kind="warn">Nicht enthalten und nicht für Laien: Arbeiten an Gasleitungen und Gasgeräten, am Hausanschluss, am Zählerschrank und an der Trinkwasser-Hauptinstallation. Diese gehören in die Hand eines zugelassenen Fachbetriebs.</Notice>
        </>
      )}
    </>
  );
}
