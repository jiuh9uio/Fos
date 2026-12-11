import { BookOpen as TiBookOpen, Search as TiSearch, StickyNote as TiStickyNote, Table as TiTable } from 'lucide-react';
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, ExternalLink, Plus, Trash2, Upload } from 'lucide-react';
import { addRef, exportRefs, importRefs, recheckRef, REF_CATEGORIES, removeRef, useRefs, type RefCategory } from '../store/references';
import { Card, Field, Notice, PageHeader, Tabs } from '../ui/components';
import { NORMS } from '../data/normsData';
import { NormsTab } from './NormsPage';
import { useModuleState } from '../store/useModuleState';
import { DeviceLookup } from '../ui/DeviceLookup';
import { WebLookup } from '../ui/WebLookup';
import { fmtDate, todayIso } from '../core/date';

export const LOOKUP_MODULE = 'nachschlagen';
const EMPTY = { category: 'Anzugsmoment' as RefCategory, title: '', value: '', source: '', note: '', checkedAt: '' };

type Tab = 'geraet' | 'werte' | 'normen' | 'tabellen';
const TABS: Tab[] = ['geraet', 'werte', 'normen', 'tabellen'];

/** Nachschlagen: Geräte und Web, eigene Werte, Normenverzeichnis, Werkstatt-Tabellen (seit 0.156 mit „Normen & Tabellen“ zusammengelegt). */
export default function LookupPage() {
  const { state, patch } = useModuleState<{ tab: Tab }>(LOOKUP_MODULE, { tab: 'geraet' });
  const [params, setParams] = useSearchParams();
  const wanted = params.get('reiter') as Tab | null;
  const tab: Tab = wanted && TABS.includes(wanted) ? wanted : TABS.includes(state.tab) ? state.tab : 'geraet';
  return (
    <>
      <PageHeader moduleId={LOOKUP_MODULE} title="Nachschlagen" subtitle="Gerät reparieren, Websuche, eigene Werte mit Quelle, Normenverzeichnis und Werkstatt-Tabellen" />
      <Tabs menu="Was suchst du?" tone="wissen" value={tab} onChange={(t) => { if (params.has('reiter')) setParams({}, { replace: true }); patch({ tab: t }); }} tabs={[{ id: 'geraet', hint: 'Anleitung und Daten zu einem Gerät', icon: TiSearch, label: 'Gerät & Websuche' }, { id: 'werte', hint: 'Eigene Notizen und Werte', icon: TiStickyNote, label: 'Eigene Werte' }, { id: 'normen', hint: 'Regeln kurz erklärt', icon: TiBookOpen, label: `Normen (${NORMS.length})` }, { id: 'tabellen', hint: 'Werte zum Nachsehen', icon: TiTable, label: 'Tabellen' }]} />
      {tab === 'geraet' && <DeviceAndWeb />}
      {tab === 'werte' && <OwnValues />}
      {(tab === 'normen' || tab === 'tabellen') && <NormsTab tab={tab} />}
    </>
  );
}

function DeviceAndWeb() {
  return (
    <>
      <Card title="Gerät reparieren: Anleitung, Ersatzteile, Fehler suchen" className="no-print">
        <DeviceLookup />
      </Card>
      <WebLookup
        showDbLink={false}
        placeholder="Suchbegriff, z. B. Anzugsmoment Radschraube VW T6"
        presets={[
          { label: 'Anzugsmomente Tabelle 8.8', query: 'Anzugsmomente metrische Schrauben Tabelle 8.8 10.9 Herstellerangabe', mode: 'pdf' },
          { label: 'Strombelastbarkeit Verlegearten', query: 'Strombelastbarkeit Verlegearten DIN VDE 0298-4 Tabelle Hersteller', mode: 'pdf' },
          { label: 'Installationszonen', query: 'Installationszonen DIN 18015-3 Leitungsführung Wand', mode: 'bilder' },
          { label: 'Topfscharnier Bohrbild', query: 'Topfscharnier Bohrbild Montageanleitung', mode: 'pdf' },
        ]}
      />
      <p className="small muted">Gefundene Werte mit Quelle dauerhaft speichern: Reiter „Eigene Werte“.</p>
    </>
  );
}

function OwnValues() {
  const refs = useRefs();
  const [form, setForm] = useState(EMPTY);
  const [filter, setFilter] = useState('');
  const [cat, setCat] = useState<RefCategory | 'alle'>('alle');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const needle = filter.trim().toLowerCase();
  const shown = refs.filter((r) => (cat === 'alle' || r.category === cat) && (!needle || [r.title, r.value, r.source, r.note].join(' ').toLowerCase().includes(needle)));
  const isUrl = (s: string) => /^https?:\/\//i.test(s);

  return (
    <>
      <Card title="Eigene Werte-Datenbank">
        <Notice>Die Datenbank ist anfangs leer: Die App liefert hier bewusst keine eigenen Zahlen. Jeder Eintrag stammt von dir, mit Quelle und Prüfdatum – so bleibt nachvollziehbar, woher ein Wert kommt.</Notice>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              addRef(form);
              setForm({ ...EMPTY, category: form.category });
              setMsg(null);
            } catch (err) {
              setMsg({ kind: 'error', text: err instanceof Error ? err.message : 'Speichern fehlgeschlagen.' });
            }
          }}
        >
          <div className="form-grid">
            <Field label="Kategorie"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as RefCategory })}>{REF_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Bezeichnung"><input type="text" value={form.title} placeholder="z. B. Zylinderkopfschraube Motor XY" onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Wert mit Einheit"><input type="text" value={form.value} placeholder="z. B. 25 Nm + 90°" onChange={(e) => setForm({ ...form, value: e.target.value })} /></Field>
            <Field label="Quelle (Link oder Dokument)"><input type="text" value={form.source} placeholder="https://… oder Handbuch S. 12" onChange={(e) => setForm({ ...form, source: e.target.value })} /></Field>
            <Field label="Geprüft am" help="Wann du den Wert an der Quelle nachgesehen hast – leer = heute"><input type="date" aria-label="Geprüft am" data-ref-checked value={form.checkedAt} max={todayIso()} onChange={(e) => setForm({ ...form, checkedAt: e.target.value })} /></Field>
            <Field label="Notiz"><input type="text" value={form.note} placeholder="Bedingungen, z. B. Gewinde geölt" onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          </div>
          <div className="row-actions">
            <button className="btn primary" type="submit"><Plus size={16} /> Eintrag speichern</button>
            <button className="btn" type="button" disabled={refs.length === 0} onClick={() => { const url = URL.createObjectURL(new Blob([exportRefs()], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'workshop-pro-werte.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}><Download size={16} /> Exportieren</button>
            <button className="btn" type="button" onClick={() => file.current?.click()}><Upload size={16} /> Importieren</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                setMsg({ kind: 'ok', text: `${importRefs(await f.text())} Einträge importiert.` });
              } catch (err) {
                setMsg({ kind: 'error', text: err instanceof Error ? err.message : 'Import fehlgeschlagen.' });
              }
            }} />
          </div>
        </form>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

        {refs.length > 0 && (
          <>
            <div className="form-grid" style={{ marginTop: '1rem' }}>
              <Field label="Suchen"><input type="search" value={filter} placeholder="Bezeichnung, Wert, Quelle …" onChange={(e) => setFilter(e.target.value)} /></Field>
              <Field label="Kategorie"><select value={cat} onChange={(e) => setCat(e.target.value as RefCategory | 'alle')}><option value="alle">Alle ({refs.length})</option>{REF_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
            <div className="table-wrap">
              <table className="list">
                <thead><tr><th>Bezeichnung</th><th>Wert</th><th>Quelle</th><th>Geprüft</th><th /></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.title}</strong><br /><span className="muted small">{r.category}{r.note ? ` · ${r.note}` : ''}</span></td>
                      <td>{r.value}</td>
                      <td className="small">{isUrl(r.source) ? <a href={r.source} target="_blank" rel="noopener noreferrer">Quelle öffnen <ExternalLink size={12} /></a> : r.source || <span className="muted">keine Quelle</span>}</td>
                      <td className="small">{r.checkedAt ? fmtDate(r.checkedAt) : '–'}<br /><button type="button" className="btn small ghost" data-ref-recheck={r.id} title="Wert heute an der Quelle nachgesehen" onClick={() => recheckRef(r.id)}>Heute geprüft</button></td>
                      <td><button className="btn icon ghost" aria-label="Eintrag löschen" onClick={() => { if (confirm(`„${r.title}“ löschen?`)) removeRef(r.id); }}><Trash2 size={16} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {shown.length === 0 && <p className="muted">Kein Eintrag passt zur Suche.</p>}
          </>
        )}
      </Card>
    </>
  );
}
