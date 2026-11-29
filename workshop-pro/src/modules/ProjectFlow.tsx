import { Link } from 'react-router-dom';
import { ArrowDown, Bluetooth, Calculator, Check, House, Layers, Scissors, ShoppingCart, type LucideIcon } from 'lucide-react';
import { draftsFor, kindHasRoom, roomFigures, type StepAction } from '../calc/projectWizard';
import { roomArea, sketchToPlan } from '../calc/sketch';
import { projectFlow, nextFlowStep, type FlowStepId } from '../calc/projectFlow';
import { smartPlan } from '../calc/smartShopping';
import { useFloors } from '../store/floors';
import { readDraft, replaceDraft, updateProject, type Project } from '../store/projects';
import { useRooms } from '../store/rooms';
import { updateSettings } from '../store/settings';
import { FREE_SOURCE, useShopping, useSmart } from '../store/shopping';
import { sketchOfRoom, useSketches } from '../store/sketches';
import { useStock } from '../store/stock';
import { Card, Notice } from '../ui/components';
import { SAVED_ROUTES } from './registry';

const ICON: Record<FlowStepId, LucideIcon> = { aufmass: Bluetooth, raum: House, planen: Layers, zuschnitt: Scissors, einkauf: ShoppingCart, kosten: Calculator };
/** Module und Listen, bei denen zugeschnitten bzw. Verschnitt optimiert wird */
const CUT_MODULES = ['zuschnitt-platte', 'zuschnitt-leiste', 'boden-planer', 'boden', 'unterkonstruktion', 'moebelbau'];
const CUT_SOURCES = ['Boden', 'Fliesen', 'Terrasse', 'Möbelbau', 'Unterkonstruktion', 'Trockenbau'];
const CALC_OF_KIND: Record<string, string> = { raum: '/boden', streichen: '/bau', verkleiden: '/unterkonstruktion', trockenbau: '/trockenbau', moebel: '/moebelbau', aussen: '/boden', elektro: '/haustechnik?reiter=verbinden', technik: '/haustechnik' };
const CUT_OF_KIND: Record<string, string> = { raum: '/boden', aussen: '/boden', verkleiden: '/unterkonstruktion', trockenbau: '/trockenbau', moebel: '/zuschnitt' };

/** Eingaben für den Ablauf aus den Daten des Projekts zusammentragen. */
export function useFlowData(p: Project, defaultRate: number) {
  const rooms = useRooms(), floors = useFloors(), lists = useShopping().filter((l) => l.projectId === p.id), smart = useSmart(), stock = useStock();
  useSketches();
  const hotel = rooms.find((r) => r.id === p.hotelRoomId) ?? null;
  const sk = hotel ? sketchOfRoom(hotel.id) : null;
  let floorArea: number | null = null;
  if (p.room) { try { floorArea = Math.round(roomFigures(p.room).floor * 100) / 100; } catch { floorArea = null; } }
  const planned = [...new Set([
    ...p.items.map((i) => SAVED_ROUTES[i.moduleId]?.label ?? i.moduleId),
    ...lists.filter((l) => l.source !== FREE_SOURCE).map((l) => l.source),
  ])];
  const cutKinds = ['raum', 'aussen', 'verkleiden', 'trockenbau', 'moebel'];
  const cutDone = p.items.some((i) => CUT_MODULES.includes(i.moduleId)) || lists.some((l) => CUT_SOURCES.includes(l.source));
  const plan = smartPlan({ lists, manual: [], stock: stock.articles, useStock: true, reorder: false, prices: smart.prices });
  const hours = p.estHours ?? (p.times ?? []).reduce((a, t) => a + (t.hours || 0), 0);
  const rate = p.hourRate ?? defaultRate;
  const roomProject = kindHasRoom(p.kind) || p.kind === 'verkleiden' || !!p.room;
  return {
    sketch: sk, hotel, floor: floors.find((f) => f.name === hotel?.area) ?? null, plan, hours, rate,
    input: { roomProject, floorArea, hotelRoom: hotel ? { name: hotel.name, floor: hotel.area } : null, sketched: !!sk, planned, cutRelevant: cutKinds.includes(p.kind ?? '') || cutDone, cutDone, lists: lists.length, positions: plan.rows.filter((r) => r.need > 0).length, fromStock: plan.rows.filter((r) => r.fromStock > 0).length, material: plan.total, missingPrices: plan.missingPrices, hours, rate },
  };
}

/** Roter Faden im Projekt: Vermessen → Raum → Planen → Zuschnitt → Einkauf → Kosten, jeweils mit Stand und Sprung dorthin. */
export function ProjectFlow({ p, defaultRate, onCosts }: { p: Project; defaultRate: number; onCosts: () => void }) {
  const d = useFlowData(p, defaultRate);
  const steps = projectFlow(d.input);
  const next = nextFlowStep(steps);
  const firstPath = (p.tasks ?? []).find((t) => t.status !== 'erledigt' && t.path)?.path;
  const href: Record<FlowStepId, string | null> = {
    aufmass: `/grundriss${d.floor ? `?etage=${d.floor.id}` : ''}`,
    raum: d.hotel ? `/raeume?id=${d.hotel.id}` : '/raeume',
    planen: firstPath ?? CALC_OF_KIND[p.kind ?? ''] ?? '/projekte',
    zuschnitt: CUT_OF_KIND[p.kind ?? ''] ?? '/zuschnitt',
    einkauf: '/einkauf',
    kosten: null,
  };
  const activate = () => updateSettings({ activeProjectId: p.id });
  // Grundriss im Etagenplan geändert? Dann die neuen Maße ins Projekt und seine Rechner übernehmen
  const skArea = d.sketch ? Math.round(roomArea(d.sketch.room.pts) / 1e4) / 100 : null;
  const outdated = !!d.sketch && !!p.room && skArea !== null && d.input.floorArea !== null && Math.abs(skArea - d.input.floorArea) > 0.01;
  const takeOver = () => {
    if (!d.sketch || !p.room) return;
    const room = { ...p.room, plan: sketchToPlan(d.sketch.room), height: d.sketch.room.height, survey: undefined };
    updateProject(p.id, { room });
    updateSettings({ activeProjectId: p.id });
    for (const t of p.tasks ?? []) if (t.action && t.action !== 'skizze') for (const [m, v] of draftsFor(t.action as StepAction, room, (x) => readDraft(x, null), p.zone)) replaceDraft(m, v, 'Grundriss aus dem Etagenplan übernommen');
  };
  return (
    <Card title="Ablauf" className="flow-card no-print">
      <ol className="flow" data-flow>
        {steps.map((s, k) => {
          const I = ICON[s.id];
          const body = <><span className={`flow-ico ${s.state}`}>{s.state === 'fertig' ? <Check size={18} /> : <I size={18} />}</span><span className="flow-txt"><strong>{s.title}</strong><span className="small muted">{s.text}</span></span>{next?.id === s.id && <span className="flow-next">als Nächstes</span>}</>;
          return (
            <li key={s.id} className={`flow-step ${s.state}`} data-flow-step={s.id} data-state={s.state}>
              {s.state === 'entfaellt' ? <div className="flow-row">{body}</div>
                : href[s.id] ? <Link className="flow-row" to={href[s.id]!} onClick={activate}>{body}</Link>
                : <button type="button" className="flow-row" onClick={onCosts}>{body}</button>}
              {k < steps.length - 1 && <ArrowDown className="flow-arrow" size={14} aria-hidden />}
            </li>
          );
        })}
      </ol>
      {outdated && <Notice>Der Grundriss von {d.hotel?.name} wurde geändert ({skArea!.toLocaleString('de-DE')} m² statt {d.input.floorArea!.toLocaleString('de-DE')} m²). <button type="button" className="btn small" onClick={takeOver}>Neue Maße übernehmen</button></Notice>}
    </Card>
  );
}
