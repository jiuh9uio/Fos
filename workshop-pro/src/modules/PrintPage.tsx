import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePrinters } from '../print/printers';
import { printApi, setSerialExchange, setSerialSend, useJobs } from '../print/queue';
import { serialExchange, serialSend } from '../print/serialSend';
import { Card, PageHeader, Tabs } from '../ui/components';
import { DeviceLabel } from './print/DeviceLabel';
import { LabelEditor } from './print/LabelEditor';
import { PrintJobs } from './print/PrintJobs';
import { PrintLibrary } from './print/PrintLibrary';
import { PrintMaterial } from './print/PrintMaterial';
import { PrintMatrix } from './print/PrintMatrix';
import { PrintPrinters } from './print/PrintPrinters';
import { PrintQuick } from './print/PrintQuick';

type Tab = 'drucken' | 'bibliothek' | 'material' | 'editor' | 'drucker' | 'auftraege' | 'geraete';
const TABS: Tab[] = ['drucken', 'bibliothek', 'material', 'editor', 'drucker', 'auftraege', 'geraete'];
/** Zentrales Druckmodul: Etiketten drucken, Vorlagen gestalten, Drucker verwalten, Aufträge nachsehen. */
export default function PrintPage() {
  const [params, setParams] = useSearchParams();
  const r = params.get('reiter') as Tab, tab: Tab = TABS.includes(r) ? r : 'drucken';
  const open = useJobs().filter((j) => j.status === 'wartend' || j.status === 'laeuft' || j.status === 'unklar' || j.status === 'gestoert').length;
  useEffect(() => { setSerialSend(serialSend); setSerialExchange(serialExchange); }, []);
  const rawWin = usePrinters().profiles.some((p) => p.adapter.endsWith('-win'));
  useEffect(() => { if (rawWin) void printApi()?.rawWarm?.(); }, [rawWin]);
  const go = (t: Tab) => setParams(t === 'drucken' ? {} : { reiter: t }, { replace: true });
  return (
    <>
      <PageHeader moduleId="drucken" title="Drucken & Etiketten" subtitle="Etiketten für Geräte, Lager, Räume und Elektro – auf jedem eingerichteten Drucker" />
      <Tabs value={tab} onChange={go} tabs={[{ id: 'drucken', label: 'Etikett drucken' }, { id: 'bibliothek', label: 'Fertige Etiketten' }, { id: 'editor', label: 'Selbst gestalten' }, { id: 'drucker', label: 'Mein Drucker' }]} />
      <p className="tabs-more no-print" data-print-more>
        <span className="muted">Seltener gebraucht:</span>
        {([['material', 'Bänder & Rollen'], ['auftraege', open ? `Druckaufträge (${open})` : 'Druckaufträge'], ['geraete', 'Welche Drucker gehen?']] as [Tab, string][]).map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'on' : ''} aria-pressed={tab === id} onClick={() => go(id)}>{label}</button>
        ))}
      </p>
      {tab === 'drucken' && params.get('geraet') && <DeviceLabel key={params.get('geraet')!} start={params.get('geraet')!} />}
      {tab === 'drucken' && !params.get('geraet') && <><PrintQuick key={params.toString()} initialTemplate={params.get('vorlage') ?? undefined} initialRecord={params.get('satz') ?? undefined} initialRecords={params.get('saetze')?.split(',').filter(Boolean)} initialPrinter={params.get('drucker') ?? undefined} initialFree={Object.fromEntries([...params].filter(([k]) => k.startsWith('feld.')).map(([k, v]) => [k.slice(5), v]))} libOptions={{ head: params.get('kopf') ?? undefined, bandLen: params.has('laenge') ? Number(params.get('laenge')) : undefined, icon: params.get('zeichen') ?? undefined }} />
        <Card title="Weitere Druckwege"><ul className="plain-list"><li><Link to="/gewinde?teil=etiketten">Schrauben- und Sortierkasten-Etiketten (Bögen und Rollen)</Link></li><li><span>Listen, Protokolle und Pläne druckt der Drucker-Knopf oben rechts auf jeder Seite.</span></li></ul></Card></>}
      {tab === 'bibliothek' && <PrintLibrary key={`${params.get('kat') ?? ''}|${params.get('unter') ?? ''}`} initialCat={params.get('kat') ?? ''} initialSub={params.get('unter') ?? ''} />}
      {tab === 'material' && <PrintMaterial />}
      {tab === 'editor' && <LabelEditor />}
      {tab === 'drucker' && <PrintPrinters />}
      {tab === 'auftraege' && <PrintJobs />}
      {tab === 'geraete' && <PrintMatrix />}
    </>
  );
}
