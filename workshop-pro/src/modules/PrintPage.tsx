import { Cable, ClipboardList, FlaskConical, ListChecks, PenLine, Plus, Printer, Settings2, Tag } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePrinters } from '../print/printers';
import { printApi, setSerialExchange, setSerialSend, useJobs } from '../print/queue';
import { serialExchange, serialSend } from '../print/serialSend';
import { Card, PageHeader, Tabs } from '../ui/components';
import { CassetteButton } from './print/CassetteBar';
import { loadedCassette } from '../print/cassette';
import { PrintTube } from './print/PrintTube';
import { DeviceLabel } from './print/DeviceLabel';
import { LabelEditor } from './print/LabelEditor';
import { PrintJobs } from './print/PrintJobs';
import { PrintLibrary } from './print/PrintLibrary';
import { PrintMaterial } from './print/PrintMaterial';
import { PrintMatrix } from './print/PrintMatrix';
import { PrintPrinters } from './print/PrintPrinters';
import { PrintFree } from './print/PrintFree';
import { PrintQuick } from './print/PrintQuick';
import { PrintHazard } from './print/PrintHazard';
import { PrintSigns } from './print/PrintSigns';

type Tab = 'drucken' | 'gefahr' | 'bibliothek' | 'material' | 'editor' | 'drucker' | 'auftraege' | 'geraete';
const TABS: Tab[] = ['drucken', 'gefahr', 'bibliothek', 'material', 'editor', 'drucker', 'auftraege', 'geraete'];
/** Zentrales Druckmodul: Etiketten drucken, Vorlagen gestalten, Drucker verwalten, Aufträge nachsehen. */
export default function PrintPage() {
  const [params, setParams] = useSearchParams();
  const r = params.get('reiter') as Tab, tab: Tab = TABS.includes(r) && r !== 'bibliothek' ? r : 'drucken';
  const open = useJobs().filter((j) => j.status === 'wartend' || j.status === 'laeuft' || j.status === 'unklar' || j.status === 'gestoert').length;
  useEffect(() => { setSerialSend(serialSend); setSerialExchange(serialExchange); }, []);
  const pt = loadedCassette(usePrinters())?.printer;
  const rawWin = usePrinters().profiles.some((p) => p.adapter.endsWith('-win'));
  useEffect(() => { if (rawWin) void printApi()?.rawWarm?.(); }, [rawWin]);
  const go = (t: Tab) => setParams(t === 'drucken' ? {} : { reiter: t }, { replace: true });
  return (
    <>
      <PageHeader moduleId="drucken" title="Drucken & Etiketten" subtitle="Etiketten für Werkzeug, Lager, Räume und Elektro – auf TZe-Band (Brother P-touch)" />
      <Tabs menu="Was möchtest du machen?" value={tab} onChange={go} tabs={[
        { id: 'drucken', label: 'Etikett drucken', hint: 'Vorlage oder fertiges Etikett aussuchen und drucken', icon: Printer },
        { id: 'gefahr', label: 'Gefahr & Schilder', hint: 'Gefahrstoff-Etiketten, Warn-, Brandschutz- und Rettungszeichen', icon: FlaskConical },
        { id: 'editor', label: 'Selbst gestalten', hint: 'Ein eigenes Etikett zeichnen', icon: PenLine },
        { id: 'drucker', label: 'Mein Drucker', hint: 'Einrichten und Probedruck', icon: Settings2 },
        { id: 'material', label: 'Bänder & Rollen', hint: 'Was eingelegt ist und was noch da ist', icon: Tag },
        { id: 'auftraege', label: open ? `Druckaufträge (${open})` : 'Druckaufträge', hint: 'Was gedruckt wurde oder noch hängt', icon: ClipboardList },
        { id: 'geraete', label: 'Welche Drucker gehen?', hint: 'Liste der passenden Geräte', icon: ListChecks },
      ]} />
      {pt && (tab === 'drucken' || tab === 'gefahr') && <CassetteButton printer={pt} />}
      {tab === 'drucken' && params.get('geraet') && <DeviceLabel key={params.get('geraet')!} start={params.get('geraet')!} />}
      {tab === 'drucken' && !params.get('geraet') && params.get('kabel') && <PrintTube />}
      {tab === 'drucken' && !params.get('geraet') && !params.get('kabel') && params.get('frei') && <><p className="row-actions no-print"><Link className="btn ghost" to="/drucken">← Andere Vorlage</Link></p><PrintFree initialPrinter={params.get('drucker') ?? undefined} /></>}
      {tab === 'drucken' && !params.get('geraet') && !params.get('kabel') && !params.get('frei') && (params.get('vorlage') || params.get('satz') || params.get('saetze')) && <><PrintQuick key={params.toString()} initialTemplate={params.get('vorlage') ?? undefined} initialRecord={params.get('satz') ?? undefined} initialRecords={params.get('saetze')?.split(',').filter(Boolean)} initialPrinter={params.get('drucker') ?? undefined} initialFree={Object.fromEntries([...params].filter(([k]) => k.startsWith('feld.')).map(([k, v]) => [k.slice(5), v]))} libOptions={{ head: params.get('kopf') ?? undefined, bandLen: params.has('laenge') ? Number(params.get('laenge')) : undefined, icon: params.get('zeichen') ?? undefined }} />
        <Card title="Weitere Druckwege"><ul className="plain-list"><li><Link to="/zettel" data-slip-link>Zettel auf dem Bondrucker (Notiz, Einkaufszettel, Aufgaben, Hinweis)</Link></li><li><Link to="/gewinde?teil=etiketten">Schrauben- und Sortierkasten-Etiketten (Bögen und Rollen)</Link></li><li><span>Listen, Protokolle und Pläne druckt der Drucker-Knopf oben rechts auf jeder Seite.</span></li></ul></Card></>}
      {tab === 'drucken' && !params.get('geraet') && !params.get('kabel') && !params.get('frei') && !params.get('vorlage') && !params.get('satz') && !params.get('saetze') && (
        <>
          <Card title="Schnellstart">
            <Link className="dl-start" to="/drucken?geraet=neu" data-device-label-start><Plus size={26} aria-hidden /><span><strong>Neues Gerät anlegen und Etikett drucken</strong><span className="small muted">Eintragen, Etikett sehen, Werte wählen – landet gleich im Inventar</span></span></Link>
            <Link className="dl-start" to="/drucken?frei=1" data-free-start><Tag size={26} aria-hidden /><span><strong>Eigene Beschriftung: 1, 2 oder 3 Zeilen</strong><span className="small muted">Text und Sonderzeichen eintippen, mehrere Etiketten auf einmal drucken – jedes nur so lang wie nötig</span></span></Link>
            <p className="row-actions"><Link className="btn" to="/drucken?geraet=vorhanden"><Tag size={16} /> Geräte-Etikett für ein vorhandenes Gerät</Link><Link className="btn" to="/drucken?kabel=1" data-tube-start><Cable size={16} /> Kabel beschriften (Schlauch, Fahne oder Etikett)</Link></p>
          </Card>
          <PrintLibrary key={`${params.get('kat') ?? ''}|${params.get('unter') ?? ''}`} initialCat={params.get('kat') ?? ''} initialSub={params.get('unter') ?? ''} />
        </>
      )}
      {tab === 'gefahr' && (
        <>
          <div className="variants" data-hazard-switch>
            <button type="button" className={`btn ${params.get('art') !== 'schild' ? 'active' : ''}`} aria-pressed={params.get('art') !== 'schild'} onClick={() => setParams({ reiter: 'gefahr' }, { replace: true })}>Flasche oder Kanister beschriften</button>
            <button type="button" className={`btn ${params.get('art') === 'schild' ? 'active' : ''}`} aria-pressed={params.get('art') === 'schild'} data-hazard-signs onClick={() => setParams({ reiter: 'gefahr', art: 'schild' }, { replace: true })}>Schild: Warnung, Verbot, Gebot, Rettung</button>
          </div>
          {params.get('art') === 'schild' ? <PrintSigns /> : <PrintHazard />}
        </>
      )}
      {tab === 'material' && <PrintMaterial />}
      {tab === 'editor' && <LabelEditor openId={params.get('vorlage') ?? undefined} />}
      {tab === 'drucker' && <PrintPrinters />}
      {tab === 'auftraege' && <PrintJobs />}
      {tab === 'geraete' && <PrintMatrix />}
    </>
  );
}
