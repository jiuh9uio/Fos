import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardList, Copy, Download, FolderOpen, Plus, Trash2, Upload } from 'lucide-react';
import { progress } from '../calc/project';
import { fmt } from '../core/num';
import { PROJECT_STATUS } from '../store/projects';
import { ProjectDetail } from './ProjectDetail';
import { optimizeLinear } from '../calc/cutting/linear';
import { optimizePanels } from '../calc/cutting/panel';
import { fmtLength } from '../core/units';
import { createProject, deleteItem, deleteProject, duplicateProject, exportProject, importProject, replaceDraft, updateProject, useProjects, type Project, type SavedItem } from '../store/projects';
import { updateSettings, useSettings } from '../store/settings';
import { Card, Notice, PageHeader } from '../ui/components';
import type { LinearState } from './cutting/LinearPage';
import type { PanelState } from './cutting/PanelPage';
import { SAVED_ROUTES } from './registry';
import { ProjectWizard, type WizardPreset } from './ProjectWizard';
import { PROJECT_KINDS, ROOM_WORKS, type ProjectKind, type RoomWork } from '../calc/projectWizard';
import { sketchOfRoom } from '../store/sketches';
import { sketchToPlan } from '../calc/sketch';
import { groupByCategory, nextTask, PHASE_LABEL, projectPhase, type ProjectPhase } from '../calc/project';
import { fmtDateTime } from '../core/date';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Neues Projekt aus einem Raum: ?neu=1&raum=<id>&art=<Projektart>&werk=boden,waende&sub=<Unterart> – Grundriss aus dem Etagenplan. */
export function presetFromParams(params: URLSearchParams): WizardPreset | undefined {
  const raum = params.get('raum') ?? undefined, art = params.get('art') as ProjectKind | null;
  if (!raum && !art) return undefined;
  const kind = art && PROJECT_KINDS.some((k) => k.id === art) ? art : undefined;
  const works = (params.get('werk') ?? '').split(',').filter((w): w is RoomWork => ROOM_WORKS.some((x) => x.id === w));
  const sk = raum ? sketchOfRoom(raum) : null;
  return { hotelRoomId: raum, kind, sub: params.get('sub') ?? undefined, works: works.length ? works : undefined, plan: sk ? sketchToPlan(sk.room) : undefined, height: sk?.room.height, guideId: params.get('anleitung') ?? undefined };
}

/** Materialliste: Rohmaterialbedarf aller gespeicherten Zuschnitte, aus den Eingaben neu berechnet. */
export function materialList(items: SavedItem[]): { key: string; label: string; qty: number }[] {
  const map = new Map<string, { key: string; label: string; qty: number }>();
  const add = (label: string) => {
    const e = map.get(label);
    if (e) e.qty += 1;
    else map.set(label, { key: label, label, qty: 1 });
  };
  for (const it of items) {
    try {
      if (it.moduleId === 'zuschnitt-platte' || it.moduleId === 'zuschnitt-gipskarton') {
        const s = it.input as PanelState;
        const best = optimizePanels(s.parts, s.stocks, s.options).best;
        best?.sheets.forEach((sh) => add(`${s.material} ${s.thickness} mm – ${sh.stockName} ${fmtLength(sh.length)} × ${fmtLength(sh.width)}`));
      } else if (it.moduleId === 'zuschnitt-leiste') {
        const s = it.input as LinearState;
        const best = optimizeLinear(s.parts, s.stocks, s.options).best;
        best?.bars.forEach((b) => add(`${s.material} – ${b.stockName} ${fmtLength(b.length)}`));
      }
    } catch {
      /* beschädigter Eintrag: wird in der Materialliste übersprungen */
    }
  }
  return [...map.values()];
}

function ProjectCard({ p, active, onOpen }: { p: Project; active: boolean; onOpen: () => void }) {
  const navigate = useNavigate();
  const materials = materialList(p.items);
  return (
    <Card
      title={<input className="title-input" type="text" value={p.name} aria-label="Projektname" onChange={(e) => updateProject(p.id, { name: e.target.value })} />}
      actions={
        <>
          <button className="btn small primary" onClick={onOpen}><ClipboardList size={14} /> Aufgaben, Zeiten, Angebot</button>
          {active ? <span className="tag accent">Aktiv</span> : <button className="btn small" onClick={() => updateSettings({ activeProjectId: p.id })}>Aktivieren</button>}
          <button className="btn icon" title="Duplizieren" aria-label="Projekt duplizieren" onClick={() => duplicateProject(p.id)}><Copy size={16} /></button>
          <button className="btn icon" title="Exportieren" aria-label="Projekt exportieren" onClick={() => download(`${p.name.replace(/[^\wäöüÄÖÜß-]+/g, '_')}.workshop.json`, exportProject(p))}><Download size={16} /></button>
          <button className="btn icon" title="Löschen" aria-label="Projekt löschen" onClick={() => { if (confirm(`Projekt „${p.name}“ mit ${p.items.length} Berechnung(en) löschen?`)) deleteProject(p.id); }}><Trash2 size={16} /></button>
        </>
      }
    >
      <p className="small muted">{p.kind ? `${PROJECT_KINDS.find((k) => k.id === p.kind)?.label} · ` : ''}{PROJECT_STATUS[p.status ?? 'anfrage']}{p.customer ? ` · ${p.customer}` : ''}{p.tasks?.length ? ` · Aufgaben ${fmt(progress(p.tasks), 0)} % erledigt` : ''}{p.timer ? ' · Stoppuhr läuft' : ''}</p>
      {(p.tasks?.length ?? 0) > 0 && (() => {
        const t = p.tasks!, done = t.filter((x) => x.status === 'erledigt').length, nx = nextTask(t);
        return (
          <>
            <div className="pl-progress" data-progress={`${done}/${t.length}`}><span className="small">{done} von {t.length} erledigt</span><div className="ptask-bar"><span style={{ width: `${(done / t.length) * 100}%` }} /></div></div>
            <div className="pl-cats">{groupByCategory(t).map((g) => { const d = g.tasks.filter((x) => x.status === 'erledigt').length; return <span key={g.category} className={`pl-cat ${d === g.tasks.length ? 'done' : ''}`}>{g.category} {d}/{g.tasks.length}</span>; })}</div>
            {nx && <p className="small">Als Nächstes: <span className="pl-next">{nx.title}</span></p>}
          </>
        );
      })()}
      <textarea rows={2} placeholder="Notizen zum Projekt" value={p.notes} aria-label="Notizen" onChange={(e) => updateProject(p.id, { notes: e.target.value })} />
      {p.items.length === 0 ? (
        <p className="muted">Noch keine Berechnungen. In jedem Rechner unten „Im Projekt speichern“ wählen.</p>
      ) : (
        <ul className="plain-list">
          {p.items.map((i) => {
            const route = SAVED_ROUTES[i.moduleId];
            return (
              <li key={i.id}>
                <span>{i.title} <span className="muted">({route?.label ?? i.moduleId}, {fmtDateTime(i.savedAt)})</span></span>
                <span className="row-actions">
                  <button
                    className="btn small"
                    disabled={!route}
                    onClick={() => {
                      // Übergabe an das Modul: gespeicherte Eingaben werden zum Arbeitsstand
                      updateSettings({ activeProjectId: p.id });
                      replaceDraft(i.moduleId, i.input, `„${i.title}“ geöffnet`);
                      // Möbelbau-Details: Schubkasten und Lochreihe teilen sich ein Modul – der Reiter steht in den Eingaben
                      const teil = (i.input as { teil?: unknown } | null)?.teil;
                      navigate(i.moduleId === 'moebelbau-detail' && teil === 'beschlaege' ? '/moebelbau?teil=beschlaege' : route.path);
                    }}
                  >
                    <FolderOpen size={14} /> Öffnen
                  </button>
                  <button className="btn icon ghost" aria-label="Berechnung löschen" onClick={() => { if (confirm(`Gespeicherte Berechnung „${i.title}“ löschen?`)) deleteItem(p.id, i.id); }}><Trash2 size={16} /></button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {materials.length > 0 && (
        <>
          <h3>Materialliste (aus gespeicherten Zuschnitten)</h3>
          <table className="list"><tbody>{materials.map((m) => <tr key={m.key}><td>{m.qty} ×</td><td>{m.label}</td></tr>)}</tbody></table>
        </>
      )}
    </Card>
  );
}

export default function ProjectsPage() {
  const projects = useProjects();
  const { activeProjectId } = useSettings();
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [params, setParams] = useSearchParams();
  const [kindF, setKindF] = useState<ProjectKind | 'ohne' | 'alle'>('alle');
  const [phaseF, setPhaseF] = useState<ProjectPhase | 'alle'>('alle');
  const phaseOf = (p: Project) => projectPhase(p.tasks ?? [], p.status === 'abgeschlossen');
  const kinds = [...new Set(projects.map((p) => p.kind ?? 'ohne'))] as (ProjectKind | 'ohne')[];
  // laufende zuerst, dann geplante, fertige zuletzt
  const order: Record<ProjectPhase, number> = { laeuft: 0, geplant: 1, fertig: 2 };
  const shown = projects.filter((p) => (kindF === 'alle' || (p.kind ?? 'ohne') === kindF) && (phaseF === 'alle' || phaseOf(p) === phaseF)).sort((a, b) => order[phaseOf(a)] - order[phaseOf(b)]);
  const detail = projects.find((p) => p.id === params.get('id'));
  if (params.get('neu')) return (<><PageHeader title="Neues Projekt" subtitle="Ein paar Fragen – dann führt die App Schritt für Schritt durch das Projekt" /><ProjectWizard key={params.toString()} preset={presetFromParams(params)} onCancel={() => setParams({})} onDone={(p) => setParams({ id: p.id })} /></>);
  if (detail) return (<><div className="no-print"><PageHeader title="Projekt" subtitle="Aufgaben, Zeiterfassung, Nachkalkulation und Angebot" /></div><ProjectDetail p={detail} onBack={() => setParams({})} /></>);
  return (
    <>
      <PageHeader title="Projektverwaltung" subtitle="Berechnungen projektbezogen speichern, wieder öffnen, exportieren und importieren" />
      <Card>
        <button className="btn primary big-btn" data-new-project onClick={() => setParams({ neu: '1' })}><Plus size={22} /> Neues Projekt</button>
        <p className="muted small">Die App fragt, was es ist – Raum, Möbelstück, Reparatur … – und führt dann Schritt für Schritt durch.</p>
        <form className="savebar" onSubmit={(e) => { e.preventDefault(); createProject(name); setName(''); }}>
          <input type="text" value={name} placeholder="Oder schnell: nur einen Namen eingeben" aria-label="Name des neuen Projekts" onChange={(e) => setName(e.target.value)} />
          <button className="btn" type="submit"><Plus size={16} /> Leeres Projekt</button>
          <button className="btn" type="button" onClick={() => file.current?.click()}><Upload size={16} /> Importieren</button>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const p = importProject(await f.text());
                setMsg({ kind: 'ok', text: `Projekt „${p.name}“ mit ${p.items.length} Berechnung(en) importiert.` });
              } catch (err) {
                setMsg({ kind: 'error', text: err instanceof Error ? err.message : 'Import fehlgeschlagen.' });
              }
            }}
          />
        </form>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </Card>
      {projects.length === 0 && <p className="muted">Noch keine Projekte vorhanden.</p>}
      {projects.length > 0 && (
        <div className="pl-filters no-print">
          <div className="choice-row" role="group" aria-label="Nach Art filtern">
            <button type="button" className={`choice-btn ${kindF === 'alle' ? 'on' : ''}`} aria-pressed={kindF === 'alle'} onClick={() => setKindF('alle')}>Alle Arten</button>
            {kinds.map((k) => <button key={k} type="button" className={`choice-btn ${kindF === k ? 'on' : ''}`} aria-pressed={kindF === k} onClick={() => setKindF(k)}>{k === 'ohne' ? 'Ohne Art' : PROJECT_KINDS.find((x) => x.id === k)?.label} ({projects.filter((p) => (p.kind ?? 'ohne') === k).length})</button>)}
          </div>
          <div className="choice-row" role="group" aria-label="Nach Stand filtern">
            {(['alle', 'laeuft', 'geplant', 'fertig'] as const).map((ph) => <button key={ph} type="button" className={`choice-btn ${phaseF === ph ? 'on' : ''}`} aria-pressed={phaseF === ph} onClick={() => setPhaseF(ph)}>{ph === 'alle' ? 'Jeder Stand' : PHASE_LABEL[ph]} ({ph === 'alle' ? projects.length : projects.filter((p) => phaseOf(p) === ph).length})</button>)}
          </div>
        </div>
      )}
      {projects.length > 0 && shown.length === 0 && <p className="muted">Keine Projekte mit dieser Auswahl.</p>}
      {shown.map((p) => <ProjectCard key={p.id} p={p} active={p.id === activeProjectId} onOpen={() => { updateSettings({ activeProjectId: p.id }); setParams({ id: p.id }); }} />)}
    </>
  );
}
