import { BOX_DEFAULTS, type BoxInput } from '../calc/boxing';
import { SHAPES, ShapePic, startBoxing } from './BoxingPage';
import { useMemo, useState } from 'react';
import { AppWindow, ArrowLeft, ArrowRight, Armchair, BrickWall, Check, DoorOpen, Droplets, Fence, Flame, Grid2x2, House, Layers, PaintRoller, Plus, Ruler, Rows3, Search, Sparkles, Trash2, Trees, Wrench, Zap, type LucideIcon } from 'lucide-react';
import { attempt } from './FloorShared';
import { PlanSvg, type PlanEdit } from './FloorPlanner';
import { planGeometry, PLAN_TEMPLATES, type FloorPlan, type PlanRect } from '../calc/floorplan';
import { draftsFor, worksNeedArea, ROOM_AREAS, TRADES, type TradeOption, type StepAction, ELEKTRO_GUIDE, guidedSteps, KIND_SUBS, kindHasRoom, paintWorks, PROJECT_KINDS, roomFigures, ROOM_WORKS, type Opening, type ProjectKind, type RoomSpec, type RoomWork, type WizardChoice } from '../calc/projectWizard';
import { ProjectPic } from './projectPics';
import { recognizeProject, type IntentMatch } from '../calc/projectIntent';
import type { ReactNode } from 'react';
import { fmt, uid } from '../core/num';
import { GUIDES, GUIDE_TRADES } from '../data/guides';
import { createGuidedProject, readDraft, updateProject, writeDraft, type Project } from '../store/projects';
import { putOnShoppingList } from '../store/shopping';
import { ELEKTRO_DEFAULT, elektroBom, elektroChecks, type ElektroConfig } from '../calc/elektroConfig';
import { ElektroConfigurator } from './ElektroConfigurator';
import { cabinetError, startCabinet } from './CabinetPage';
import { useRooms } from '../store/rooms';
import { Card, Field, Notice, NumInput, Stat } from '../ui/components';
import { reward } from '../ui/reward';
import { RoomSurvey, surveyPlan } from './RoomSurvey';
import { GuidedSurvey } from './GuidedSurvey';
import { Plan3D, planShape } from '../ui/Plan3D';
import { surveyPolygon } from '../calc/roomSurvey';
import './projectwizard.css';

const KIND_ICON: Record<ProjectKind, LucideIcon> = { zuschnitt: Grid2x2, metall: Wrench, raum: House, streichen: PaintRoller, verkleiden: Rows3, moebel: Armchair, reparatur: Wrench, elektro: Zap, trockenbau: BrickWall, aussen: Trees, technik: Flame, sonstiges: Sparkles };
const TRADE_ICON: Record<string, LucideIcon> = { raum: House, holz: Armchair, metall: Wrench, sanitaer: Droplets, heizung: Flame, elektro: Zap, aussen: Trees, sonst: Sparkles };
const TRADE_PIC: Record<string, string> = { raum: 'raum', holz: 'moebel', metall: 'metall', sanitaer: 'sanitaer', heizung: 'technik:heizung', elektro: 'elektro', aussen: 'aussen', sonst: 'sonstiges' };
const AREA_ICON: Record<string, LucideIcon> = { boden: Grid2x2, waende: PaintRoller, decke: Layers, oeffnungen: DoorOpen, bad: Droplets, elektro: Zap, heizung: Flame };
const WORK_ICON: Record<RoomWork, LucideIcon> = { boden: Grid2x2, waende: PaintRoller, decke: Layers, tapete: Rows3, sockel: Fence, verkleiden: Rows3, abhaengen: Layers, trennwand: BrickWall, wandfliesen: Grid2x2, tueren: DoorOpen, fenster: AppWindow, silikon: Droplets, elektro: Zap, heizung: Flame, spachteln: PaintRoller, tapeteDecke: Rows3, vorsatz: BrickWall };
const SKETCH_TEMPLATES = PLAN_TEMPLATES.filter((t) => ['rechteck', 'l', 'bad', 'schraeg'].includes(t.key));
const clonePlan = (p: FloorPlan): FloorPlan => ({ rooms: p.rooms.map((r) => ({ ...r, id: uid('r'), pts: r.pts?.map((q) => ({ ...q })) })), cutouts: p.cutouts.map((r) => ({ ...r, id: uid('c'), pts: r.pts?.map((q) => ({ ...q })) })) });

const HOTEL_KINDS: ProjectKind[] = ['raum', 'streichen', 'verkleiden', 'reparatur', 'elektro', 'trockenbau', 'moebel', 'technik'];
const GENAUER_TITLE: Partial<Record<ProjectKind, string>> = { streichen: 'Was wird gestrichen?', trockenbau: 'Was wird gebaut?', moebel: 'Welches Möbel?', reparatur: 'Was ist kaputt?', elektro: 'Was ist zu tun?', technik: 'Welcher Bereich?', aussen: 'Was für eine Fläche?' };
type StepId = 'art' | 'elektro' | 'moebelmasse' | 'koffermasse' | 'bereich' | 'skizze' | 'masse' | 'arbeiten' | 'genauer' | 'fertig';
const STEP_LABEL: Record<StepId, string> = { art: 'Was ist es?', elektro: 'Elektro zusammenstellen', moebelmasse: 'Maße des Möbels', koffermasse: 'Form und Maße', bereich: 'Welcher Bereich?', skizze: 'Raum skizzieren', masse: 'Höhe, Türen, Fenster', arbeiten: 'Was wird gemacht?', genauer: 'Genauer', fertig: 'Fertig' };
export function wizardSteps(kind: ProjectKind | null, works: RoomWork[] = []): StepId[] {
  // erst festlegen, was saniert wird – vermessen nur, wenn eine Flächenarbeit dabei ist
  if (kind === 'raum') {
    const ek: StepId[] = works.includes('elektro') ? ['elektro'] : [];
    return worksNeedArea(works) || works.length === 0 ? ['art', 'arbeiten', ...ek, 'bereich', 'skizze', 'masse', 'fertig'] : ['art', 'arbeiten', ...ek, 'fertig'];
  }
  if (kind === 'verkleiden') return ['art', 'genauer', 'bereich', 'fertig'];
  if (kind === 'streichen') return ['art', 'genauer', 'bereich', 'skizze', 'masse', 'fertig'];
  if (kind === 'sonstiges') return ['art', 'fertig'];
  return ['art', 'genauer', 'fertig'];
}

/** Raum erfassen: schnell über Vorlage + Maße, oder genau Wand für Wand mit Diagonalen (schiefe Räume). */
export function RoomSketch({ room, onChange }: { room: RoomSpec; onChange: (r: RoomSpec) => void }) {
  const exact = !!room.survey;
  // „Genau“ heißt immer geführt: Maß für Maß A→B, B→C … mit Skizze – danach lässt sich jedes Maß in der Tabelle korrigieren
  const [guided, setGuided] = useState(false);
  return (
    <>
      <div className="choice-row" role="group" aria-label="Art der Erfassung">
        <button type="button" className={`choice-btn ${!exact && !guided ? 'on' : ''}`} aria-pressed={!exact && !guided} onClick={() => { setGuided(false); if (exact) onChange({ ...room, survey: undefined, plan: clonePlan(PLAN_TEMPLATES[0].plan) }); }}>Schnell: Form + Maße</button>
        <button type="button" className={`choice-btn ${exact || guided ? 'on' : ''}`} aria-pressed={exact || guided} data-exact onClick={() => { if (!exact) setGuided(true); }}>Genau: Wand für Wand (schiefe Wände)</button>
      </div>
      {guided
        ? <GuidedSurvey height={room.height} onCancel={() => setGuided(false)} onDone={(r) => { onChange({ ...room, survey: r.survey, height: r.height, plan: surveyPlan(surveyPolygon(r.survey)) }); setGuided(false); }} />
        : exact
          ? <>
              <RoomSurvey survey={room.survey!} height={room.height} onChange={(sv, plan) => onChange({ ...room, survey: sv, plan: plan ?? room.plan })} />
              <p className="no-print"><button type="button" className="btn small" data-guided-start onClick={() => setGuided(true)}><Ruler size={15} /> Noch einmal Schritt für Schritt messen</button></p>
            </>
          : <QuickSketch plan={room.plan} onChange={(plan) => onChange({ ...room, plan })} />}
      {!guided && <details className="no-print" data-room3d><summary><strong>Raum in 3D ansehen</strong></summary><Plan3D shape={planShape(room.plan, room.height)} small label="Raum in 3D" /></details>}
    </>
  );
}

/** Grundriss skizzieren: Vorlage wählen, Maße eintragen, mit dem Finger verschieben. */
function QuickSketch({ plan, onChange }: { plan: FloorPlan; onChange: (p: FloorPlan) => void }) {
  const geo = useMemo(() => attempt(() => planGeometry(plan, 0)), [plan]);
  const set = (kind: 'rooms' | 'cutouts', id: string, p: Partial<PlanRect>) => onChange({ ...plan, [kind]: plan[kind].map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const edit: PlanEdit = {
    onShift: (kind, id, o, dx, dy) => set(kind, id, o.pts ? { pts: o.pts.map((q) => ({ x: q.x + dx, y: q.y + dy })) } : { x: o.x + dx, y: o.y + dy }),
    onVertex: (kind, id, index, x, y) => onChange({ ...plan, [kind]: plan[kind].map((r) => (r.id === id && r.pts ? { ...r, pts: r.pts.map((q, k) => (k === index ? { x, y } : q)) } : r)) }),
  };
  const add = (kind: 'rooms' | 'cutouts') => {
    const right = Math.max(0, ...plan.rooms.map((r) => (r.pts ? Math.max(...r.pts.map((q) => q.x)) : r.x + r.w)));
    const r: PlanRect = kind === 'rooms' ? { id: uid('r'), name: `Teil ${plan.rooms.length + 1}`, x: right, y: 0, w: 2000, h: 2000 } : { id: uid('c'), name: `Aussparung ${plan.cutouts.length + 1}`, x: 0, y: 0, w: 600, h: 600 };
    onChange({ ...plan, [kind]: [...plan[kind], r] });
  };
  const rows = (kind: 'rooms' | 'cutouts') => plan[kind].map((r) => (
    <div key={r.id} className="pw-row" data-rect={r.name}>
      <input type="text" value={r.name} aria-label="Bezeichnung" onChange={(e) => set(kind, r.id, { name: e.target.value })} />
      {r.pts ? <span className="muted small grow">freie Form – Ecken in der Zeichnung ziehen</span> : <>
        <label className="pw-num"><span className="small muted">Länge</span><NumInput length value={r.w} ariaLabel={`${r.name} Länge`} onChange={(v) => set(kind, r.id, { w: v })} /></label>
        <label className="pw-num"><span className="small muted">Breite</span><NumInput length value={r.h} ariaLabel={`${r.name} Breite`} onChange={(v) => set(kind, r.id, { h: v })} /></label>
      </>}
      {(kind === 'cutouts' || plan.rooms.length > 1) && <button type="button" className="btn icon ghost" aria-label={`${r.name} entfernen`} onClick={() => onChange({ ...plan, [kind]: plan[kind].filter((x) => x.id !== r.id) })}><Trash2 size={16} /></button>}
    </div>
  ));
  return (
    <>
      <div className="pw-templates" role="group" aria-label="Form des Raums">
        {SKETCH_TEMPLATES.map((t) => <button key={t.key} type="button" className="choice-btn" onClick={() => onChange(clonePlan(t.plan))}>{t.name}</button>)}
      </div>
      {geo.error && <Notice kind="error">{geo.error}</Notice>}
      {geo.value && (
        <div className="plan-frame">
          <PlanSvg plan={plan} geo={geo.value} edit={edit} />
          <div className="plan-summary">
            <div><span>Bodenfläche</span><b data-floor>{fmt(geo.value.area / 1e6, 2)} m²</b></div>
            <div><span>Umfang</span><b>{fmt(geo.value.perimeter / 1000, 2)} m</b></div>
          </div>
        </div>
      )}
      <h3 className="sub-h">Maße</h3>
      {rows('rooms')}
      {plan.cutouts.length > 0 && <><h3 className="sub-h">Aussparungen (Schacht, Säule, Wanne …)</h3>{rows('cutouts')}</>}
      <div className="variants">
        <button type="button" className="btn small" onClick={() => add('rooms')}><Plus size={14} /> Raumteil anbauen</button>
        <button type="button" className="btn small" onClick={() => add('cutouts')}><Plus size={14} /> Aussparung</button>
      </div>
      <p className="muted small">Innenmaße messen. Flächen lassen sich in der Zeichnung mit dem Finger verschieben; bei „schräge Wand“ auch die Ecken.</p>
    </>
  );
}

function Tiles<T extends string>({ items, value, onPick, multi }: { items: { id: T; label: string; text?: string; icon: LucideIcon; pic?: ReactNode; extra?: string }[]; value: T[]; onPick: (id: T) => void; multi?: boolean }) {
  return (
    <div className="pw-tiles" role="group">
      {items.map((it) => {
        const on = value.includes(it.id), Icon = it.icon;
        return (
          <button key={it.id} type="button" className={`pw-tile ${on ? 'on' : ''}`} aria-pressed={on} data-tile={it.id} onClick={() => onPick(it.id)}>
            {it.pic ? <span className="pw-pic">{it.pic}</span> : <span className="pw-ico"><Icon size={26} /></span>}
            <strong>{it.label}</strong>
            {it.text && <span className="small muted">{it.text}</span>}
            {it.extra && <span className="pw-extra">{it.extra}</span>}
            {multi && <span className="pw-check" aria-hidden>{on && <Check size={16} />}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Vorbelegung, wenn das Projekt aus einem Raum heraus gestartet wird („Was willst du hier machen?“). */
export interface WizardPreset { hotelRoomId?: string; kind?: ProjectKind; sub?: string; works?: RoomWork[]; plan?: FloorPlan; height?: number; guideId?: string }

export function ProjectWizard({ onDone, onCancel, preset }: { onDone: (p: Project) => void; onCancel: () => void; preset?: WizardPreset }) {
  const rooms = useRooms();
  const [kind, setKind] = useState<ProjectKind | null>(preset?.kind ?? null);
  // mit vorgewählter Art beginnt der Assistent beim nächsten offenen Schritt (bei feststehender Unterart nach „Genauer“)
  const [at, setAt] = useState(() => (!preset?.kind ? 0 : preset.sub && wizardSteps(preset.kind)[1] === 'genauer' ? 2 : 1));
  const [sub, setSub] = useState(preset?.sub ?? '');
  const [works, setWorks] = useState<RoomWork[]>(preset?.works ?? []);
  // Raum sanieren: gewählte Bereiche (Boden, Wände …) – darunter wird gefragt, was dort gemacht wird
  const [areas, setAreas] = useState<string[]>(() => ROOM_AREAS.filter((a) => a.works.some((w) => preset?.works?.includes(w))).map((a) => a.id));
  const toggleArea = (id: string) => {
    const a = ROOM_AREAS.find((x) => x.id === id)!;
    if (areas.includes(id)) { setAreas(areas.filter((x) => x !== id)); setWorks((ws) => ws.filter((w) => !a.works.includes(w))); }
    else { setAreas([...areas, id]); if (a.works.length === 1) setWorks((ws) => (ws.includes(a.works[0]) ? ws : [...ws, a.works[0]])); }
  };
  const areasOk = areas.length > 0 && areas.every((id) => ROOM_AREAS.find((a) => a.id === id)!.works.some((w) => works.includes(w)));
  // Grundriss aus dem Etagenplan übernehmen, sonst Vorlage; Türen/Fenster sind Platzhalter zum Nachmessen
  const [room, setRoom] = useState<RoomSpec>(() => ({ plan: preset?.plan ? clonePlan(preset.plan) : clonePlan(PLAN_TEMPLATES[0].plan), height: preset?.height ?? 2500, openings: [{ id: uid('o'), kind: 'tuer', w: 900, h: 2000, count: 1 }, { id: uid('o'), kind: 'fenster', w: 1200, h: 1200, count: 1 }] }));
  const [name, setName] = useState('');
  const [ek, setEk] = useState<ElektroConfig>(ELEKTRO_DEFAULT);
  const [hotelRoomId, setHotelRoomId] = useState(preset?.hotelRoomId ?? '');
  const [guideId, setGuideId] = useState(preset?.guideId ?? '');
  // Einstieg nach Gewerk: erst Gewerk, dann was genau – legt Art, Unterart bzw. Arbeiten fest
  const [trade, setTrade] = useState<string | null>(null);
  const [opt, setOpt] = useState<TradeOption | null>(null);
  const pickOpt = (o: TradeOption) => { setOpt(o); setKind(o.kind); setSub(o.sub ?? ''); setWorks(o.works ?? []); setAreas(ROOM_AREAS.filter((a) => a.works.some((w) => o.works?.includes(w))).map((a) => a.id)); setGuideId(''); setScope('ganz'); };
  // Möbelstück: Maße gleich hier – Teile und Zuschnitt entstehen beim Anlegen
  const [mb, setMb] = useState({ width: 800, height: 2000, depth: 580, thickness: 19, shelves: 4, doors: 2 });
  // Verkofferung: Form, Gerüst und Maße gleich hier – Teile und Einkaufsliste entstehen beim Anlegen
  const [kb, setKb] = useState<BoxInput>(BOX_DEFAULTS);
  const [q, setQ] = useState('');
  // Umfang: ganzer Raum oder nur ein Bereich (Zone); bei Wandverkleidung mit groben Maßen
  const [scope, setScope] = useState<'ganz' | 'zone'>('ganz');
  const [zoneName, setZoneName] = useState('');
  const [zoneW, setZoneW] = useState(3000);
  const [zoneH, setZoneH] = useState(2500);
  const [notes, setNotes] = useState('');
  // Freitext: „Was hast du vor?“ – Stichwort-Erkennung (lokal), Vorschläge zum Antippen
  const [wish, setWish] = useState('');
  const [taken, setTaken] = useState('');
  const intent = useMemo(() => (wish.trim().length >= 3 ? recognizeProject(wish, rooms) : null), [wish, rooms]);
  const takeIntent = (m: IntentMatch) => {
    if (!intent) return;
    const o = m.opt, d = intent.dims;
    pickOpt(o);
    setTrade(TRADES.find((t) => t.options.some((x) => x.id === o.id))?.id ?? null);
    if (o.kind === 'raum' && !o.works && intent.works.length) {
      setWorks(intent.works);
      setAreas(ROOM_AREAS.filter((a) => a.works.some((w) => intent.works.includes(w))).map((a) => a.id));
    }
    if (o.kind === 'moebel') setMb((v) => ({ ...v, ...(d.width ? { width: d.width } : {}), ...(d.height ? { height: d.height } : {}), ...(d.depth ? { depth: d.depth } : {}), ...(d.shelves !== undefined ? { shelves: d.shelves } : {}), ...(d.doors !== undefined ? { doors: d.doors } : {}) }));
    if (o.id === 'koffer') setKb((v) => ({ ...v, ...(d.width ? { width: d.width } : {}), ...(d.depth ? { depth: d.depth } : {}), ...(d.length ? { length: d.length } : {}) }));
    if (intent.roomId) setHotelRoomId(intent.roomId);
    if (o.guideTrades) {
      const words = wish.toLowerCase().split(/[^a-zäöüß]+/).filter((w) => w.length >= 4);
      const hit = words.find((w) => GUIDES.some((g) => o.guideTrades!.includes(g.trade) && `${g.title} ${g.summary}`.toLowerCase().includes(w)));
      if (hit) setQ(hit);
    }
    const t = wish.trim();
    setNotes((n) => n.trim() ? n : t);
    if (t.length <= 60) setName(t.charAt(0).toUpperCase() + t.slice(1));
    setTaken(o.id);
  };
  const isZone = kind === 'verkleiden' || scope === 'zone';
  // schon festgelegt (durch die Gewerk-Auswahl): Unterart bzw. Arbeiten nicht noch einmal fragen – außer die Anleitung
  const steps = wizardSteps(kind, works).filter((st) => !(opt && ((st === 'genauer' && opt.sub && !(kind === 'reparatur' && sub === 'anleitung')) || (st === 'arbeiten' && opt.works))))
    .flatMap((st): StepId[] => (st === 'fertig' && kind === 'moebel' && (sub === 'korpus' || sub === 'regal') ? ['moebelmasse', 'fertig'] : st === 'fertig' && kind === 'zuschnitt' && sub === 'koffer' ? ['koffermasse', 'fertig'] : [st]));
  const step = steps[at];
  const figs = useMemo(() => attempt(() => roomFigures(room)), [room]);
  const guide = GUIDES.find((g) => g.id === guideId) ?? null;
  const elGuide = kind === 'elektro' || (kind === 'technik' && (sub === 'anschluss' || sub === 'leitung')) ? GUIDES.find((g) => g.id === ELEKTRO_GUIDE[sub]) ?? null : null;
  const useGuide = kind === 'reparatur' && sub === 'anleitung' ? guide : elGuide;
  const choice: WizardChoice = { kind: kind ?? 'sonstiges', works: kind === 'streichen' ? paintWorks(sub) : works, sub: sub || undefined, guide: useGuide ? { id: useGuide.id, title: useGuide.title, steps: useGuide.steps.map((s) => s.title) } : null, zone: isZone ? { name: zoneName.trim() || (kind === 'verkleiden' ? 'Wand' : 'Bereich'), ...(kind === 'verkleiden' ? { width: zoneW, height: zoneH } : {}) } : undefined };
  const subLabel = KIND_SUBS[kind ?? 'sonstiges']?.find((x) => x.id === sub)?.label;
  const hotelRoom = rooms.find((r) => r.id === hotelRoomId);
  const zonePrefix = scope === 'zone' && zoneName.trim() && (kind === 'raum' || kind === 'streichen') ? `${zoneName.trim()} – ` : '';
  const suggestedBase = (() => {
    const k = PROJECT_KINDS.find((x) => x.id === kind);
    if (kind === 'raum') return `${hotelRoom?.name ?? 'Raum'}: ${works.map((w) => ROOM_WORKS.find((x) => x.id === w)!.label).join(', ') || 'Renovierung'}`;
    if (kind === 'verkleiden') return `${hotelRoom ? `${hotelRoom.name} – ` : ''}${zoneName.trim() || 'Wand'} verkleiden`;
    if (kind === 'streichen') return `${hotelRoom?.name ?? 'Raum'}: ${subLabel === 'Nur die Decke' ? 'Decke' : subLabel === 'Wände und Decke' ? 'Wände und Decke' : 'Wände'} streichen`;
    if (kind === 'reparatur') return `${sub === 'geraet' ? 'Elektrogerät reparieren' : guide?.title ?? 'Reparatur'}${hotelRoom ? ` – ${hotelRoom.name}` : ''}`;
    if (kind === 'elektro') return `${subLabel ?? 'Elektroarbeiten'}${hotelRoom ? ` – ${hotelRoom.name}` : ''}`;
    if (subLabel) return subLabel;
    return k?.label ?? 'Projekt';
  })();
  const suggested = zonePrefix + suggestedBase;

  const mbErr = step === 'moebelmasse' ? cabinetError({ ...mb, doors: sub === 'regal' ? 0 : mb.doors }) : null;
  const canNext = step === 'bereich' ? (kind === 'verkleiden' ? zoneW > 0 && zoneH > 0 : scope === 'ganz' || !!zoneName.trim()) : step === 'art' ? !!kind && (!!opt || !!preset?.kind) : step === 'skizze' ? (room.survey ? !attempt(() => surveyPolygon(room.survey!)).error : !!attempt(() => planGeometry(room.plan, 0)).value) : step === 'masse' ? !!figs.value : step === 'arbeiten' ? (kind === 'raum' ? areasOk : works.length > 0) : step === 'genauer' ? !!sub : step === 'moebelmasse' ? !mbErr : step === 'elektro' ? !elektroChecks(ek).some((x) => x.kind === 'error') : true;
  const next = () => { if (canNext && at < steps.length - 1) { setAt(at + 1); reward('tick'); window.scrollTo({ top: 0 }); } };
  const back = () => { if (at > 0) setAt(at - 1); else onCancel(); };
  const create = () => {
    const p = createGuidedProject(name.trim() || suggested, choice, { room: kindHasRoom(kind) && (kind !== 'raum' || worksNeedArea(works)) ? room : undefined, hotelRoomId: HOTEL_KINDS.includes(kind!) && hotelRoomId ? hotelRoomId : undefined, notes: notes.trim() || wish.trim() });
    // Rechner dieses Projekts gleich mit den Raummaßen füllen – egal, ob man über den Schritt oder direkt hineingeht
    for (const t of p.tasks ?? []) if (t.action && t.action !== 'skizze') for (const [moduleId, draft] of draftsFor(t.action as StepAction, p.room, (m) => readDraft(m, null), p.zone)) writeDraft(moduleId, draft);
    // Möbelstück: Maße in den Möbelbau, Teile automatisch in den Plattenzuschnitt (rechnet bei Änderungen mit)
    if (kind === 'moebel' && (sub === 'korpus' || sub === 'regal')) startCabinet({ ...mb, doors: sub === 'regal' ? 0 : mb.doors });
    if (kind === 'zuschnitt' && sub === 'koffer') startBoxing(kb);
    // Elektro: Auswahl am Projekt merken und die Stückliste auf den Einkaufszettel des Projekts
    if (kind === 'raum' && works.includes('elektro')) {
      updateProject(p.id, { elektro: ek });
      putOnShoppingList(`${p.name}: Elektro`, 'Elektro', elektroBom(ek).map((l, k) => ({ key: `ek${k}`, ...l })));
    }
    reward('big', 'Projekt angelegt – los geht’s!');
    onDone(p);
  };
  const setOpening = (id: string, p: Partial<Opening>) => setRoom((r) => ({ ...r, openings: r.openings.map((o) => (o.id === id ? { ...o, ...p } : o)) }));
  const guideHits = GUIDES.filter((g) => !q.trim() || `${g.title} ${g.summary} ${g.trade}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="pw" data-step={step}>
      <div className="round-top no-print">
        <button type="button" className="btn ghost" onClick={back}><ArrowLeft size={16} /> {at === 0 ? 'Abbrechen' : 'Zurück'}</button>
        <div className="round-progress" aria-label={`Schritt ${at + 1} von ${steps.length}`}><span style={{ width: `${((at + 1) / steps.length) * 100}%` }} /><b>{at + 1}/{steps.length} · {STEP_LABEL[step]}</b></div>
      </div>

      {step === 'art' && (
        <Card title="Was hast du vor?">
          <div className="pw-wish" data-wish>
            <textarea rows={2} value={wish} aria-label="Was hast du vor?" placeholder="Einfach hinschreiben, z. B. „Im Bad das Abwasserrohr verkleiden, 30 × 25 cm, 2,5 m hoch“ oder „Kleiderschrank 80 breit mit 4 Böden“" onChange={(e) => { setWish(e.target.value); setTaken(''); }} />
            {intent && intent.matches.length > 0 && (
              <div className="pw-guess" data-wish-hits>
                <p className="muted">{intent.matches.length === 1 ? 'Das habe ich erkannt – antippen zum Übernehmen:' : 'Das könnte es sein – tipp an, was passt:'}</p>
                {intent.matches.slice(0, 3).map((m, i) => {
                  const on = taken === m.opt.id;
                  const showDims = intent.dimText && (m.opt.kind === 'moebel' || m.opt.id === 'koffer');
                  return (
                    <button key={m.opt.id} type="button" className={`pw-guess-card ${on ? 'on' : ''} ${i === 0 ? 'best' : ''}`} aria-pressed={on} data-wish-hit={m.opt.id} onClick={() => takeIntent(m)}>
                      <ProjectPic kind={m.opt.sub ? `${m.opt.kind}:${m.opt.sub}` : m.opt.kind} size={56} />
                      <span><strong>{m.opt.label}</strong>
                        <small>erkannt an: {m.why.join(', ')}{m.opt.kind === 'raum' && !m.opt.works && intent.works.length ? ` – ${intent.works.map((w) => ROOM_WORKS.find((x) => x.id === w)!.label).join(', ')}` : ''}{showDims ? ` · Maße ${intent.dimText}` : ''}{intent.roomId ? ` · ${rooms.find((r) => r.id === intent.roomId)?.name}` : ''}</small></span>
                      {on ? <Check size={20} /> : <ArrowRight size={18} />}
                    </button>
                  );
                })}
                {taken && <p className="pw-guess-ok" data-wish-ok><Check size={16} /> Übernommen – deine Beschreibung steht in den Notizen. Mit „Weiter“ geht’s los; alles lässt sich noch ändern.</p>}
              </div>
            )}
            {intent && intent.matches.length === 0 && wish.trim().length >= 6 && <p className="muted" data-wish-none>Das kenne ich noch nicht sicher. Such unten aus, was am nächsten kommt – deine Beschreibung übernehme ich als Notiz.</p>}
            <details className="flow-details"><summary>Wie funktioniert das Erkennen?</summary><p className="muted">F.O.S sucht in deinem Text nach Stichwörtern (z. B. „Rohr verkleiden“, „Schrank“, „Laminat“, „Steckdose“) und nach Maßen wie „80 × 200 cm“ oder „2,5 m hoch“. Das läuft nur auf diesem Gerät, ohne Internet und ohne KI. Zahlen ohne Einheit: unter 10 gelten als Meter, unter 400 als Zentimeter, sonst Millimeter – bitte im nächsten Schritt prüfen. Fehlt ein Maß, bleibt der Startwert stehen und muss gemessen werden.</p></details>
          </div>
          <h3 className="sub-h">{wish.trim() ? 'Oder selbst aussuchen' : 'Oder aussuchen'}</h3>
          <p className="muted">Erst das Gewerk, darunter was genau.</p>
          <Tiles items={TRADES.map((t) => ({ id: `g-${t.id}`, label: t.label, text: t.text, icon: TRADE_ICON[t.id] ?? Sparkles, pic: <ProjectPic kind={TRADE_PIC[t.id] ?? 'sonstiges'} size={72} /> }))} value={trade ? [`g-${trade}`] : []} onPick={(gid) => { const id = gid.slice(2); setTrade(id); const t = TRADES.find((x) => x.id === id)!; if (t.options.length === 1) pickOpt(t.options[0]); else { setOpt(null); setKind(null); } }} />
          {trade && (() => { const t = TRADES.find((x) => x.id === trade)!; return (
            <section className="pw-sub" data-trade={trade}>
              <h3 className="sub-h">{t.label}: was genau?</h3>
              <Tiles items={t.options.map((o) => ({ id: o.id, label: o.label, text: o.text, icon: KIND_ICON[o.kind], pic: <ProjectPic kind={o.sub ? `${o.kind}:${o.sub}` : o.kind} size={64} /> }))} value={opt ? [opt.id] : []} onPick={(id) => pickOpt(t.options.find((o) => o.id === id)!)} />
            </section>
          ); })()}
        </Card>
      )}

      {step === 'skizze' && (
        <Card title="Raum skizzieren">
          {preset?.plan && <Notice>Grundriss aus dem Etagenplan übernommen{hotelRoom ? ` (${hotelRoom.name})` : ''} – hier nur noch prüfen. Ändern am besten im <a href="#/grundriss">Grundriss</a>, dann passt er für alle Projekte im Raum.</Notice>}
          <p className="muted">Räume sind selten ganz gerade. Für ein schnelles Ergebnis Form und Innenmaße eintragen – für ein genaues Aufmaß jede Wand und die Diagonalen messen.</p>
          <RoomSketch room={room} onChange={setRoom} />
        </Card>
      )}

      {step === 'masse' && (
        <Card title="Raumhöhe, Türen und Fenster">
          <div className="form-grid"><Field label="Raumhöhe (lichte Höhe)" help="Bitte messen – der Startwert ist nur ein Platzhalter."><NumInput length value={room.height} ariaLabel="Raumhöhe" onChange={(v) => setRoom((r) => ({ ...r, height: v }))} /></Field></div>
          <h3 className="sub-h">Türen und Fenster</h3>
          {room.openings.length === 0 && <p className="muted small">Keine Öffnungen – die ganze Wandfläche wird gerechnet.</p>}
          {room.openings.map((o) => (
            <div key={o.id} className="pw-row" data-opening={o.kind}>
              <span className="pw-ico small">{o.kind === 'tuer' ? <DoorOpen size={18} /> : <AppWindow size={18} />}</span>
              <strong className="pw-olabel">{o.kind === 'tuer' ? 'Tür' : 'Fenster'}</strong>
              <label className="pw-num"><span className="small muted">Breite</span><NumInput length value={o.w} ariaLabel={`${o.kind === 'tuer' ? 'Tür' : 'Fenster'} Breite`} onChange={(v) => setOpening(o.id, { w: v })} /></label>
              <label className="pw-num"><span className="small muted">Höhe</span><NumInput length value={o.h} ariaLabel={`${o.kind === 'tuer' ? 'Tür' : 'Fenster'} Höhe`} onChange={(v) => setOpening(o.id, { h: v })} /></label>
              <label className="pw-num narrow"><span className="small muted">Anzahl</span><NumInput value={o.count} ariaLabel="Anzahl" onChange={(v) => setOpening(o.id, { count: v })} /></label>
              <button type="button" className="btn icon ghost" aria-label="Öffnung entfernen" onClick={() => setRoom((r) => ({ ...r, openings: r.openings.filter((x) => x.id !== o.id) }))}><Trash2 size={16} /></button>
            </div>
          ))}
          <div className="variants">
            <button type="button" className="btn small" onClick={() => setRoom((r) => ({ ...r, openings: [...r.openings, { id: uid('o'), kind: 'tuer', w: 900, h: 2000, count: 1 }] }))}><Plus size={14} /> Tür</button>
            <button type="button" className="btn small" onClick={() => setRoom((r) => ({ ...r, openings: [...r.openings, { id: uid('o'), kind: 'fenster', w: 1200, h: 1200, count: 1 }] }))}><Plus size={14} /> Fenster</button>
          </div>
          <p className="muted small">Maße der Öffnungen messen; die vorgeschlagenen Werte sind nur Startwerte.</p>
          {figs.error ? <Notice kind="error">{figs.error}</Notice> : figs.value && <FigureStats f={figs.value} />}
        </Card>
      )}

      {step === 'arbeiten' && (
        <Card title="Was willst du im Raum sanieren?">
          <p className="muted">Einen oder mehrere Bereiche antippen – darunter fragt die App, was dort genau gemacht wird.</p>
          <Tiles multi items={ROOM_AREAS.map((a) => ({ id: `b-${a.id}`, label: a.label, text: a.text, icon: AREA_ICON[a.id] ?? Sparkles }))} value={areas.map((x) => `b-${x}`)} onPick={(id) => toggleArea(id.slice(2))} />
          {ROOM_AREAS.filter((a) => areas.includes(a.id) && a.works.length > 1).map((a) => (
            <section key={a.id} className="pw-sub" data-area={a.id}>
              <h3 className="sub-h">{a.question}</h3>
              <Tiles multi items={a.works.map((id) => { const w = ROOM_WORKS.find((x) => x.id === id)!; return { id: w.id, label: w.label, text: w.text, icon: WORK_ICON[w.id], extra: preset?.plan && figs.value && w.area ? w.uses(figs.value) : undefined }; })} value={works} onPick={(id) => setWorks((ws) => (ws.includes(id) ? ws.filter((x) => x !== id) : [...ws, id]))} />
              {!a.works.some((w) => works.includes(w)) && <p className="small muted">Bitte mindestens eins antippen.</p>}
            </section>
          ))}
          {works.length > 0 && <p className="small muted" data-works-summary>Gewählt: {works.map((w) => ROOM_WORKS.find((x) => x.id === w)!.label).join(', ')}{worksNeedArea(works) ? ' – als Nächstes wird der Raum vermessen.' : ' – ohne Vermessen.'}</p>}
        </Card>
      )}

      {step === 'moebelmasse' && (
        <Card title={sub === 'regal' ? 'Wie groß wird das Regal?' : 'Wie groß wird das Möbelstück?'}>
          <p className="muted">Außenmaße festlegen – daraus entstehen die Teileliste und der Zuschnitt auf die Platten. Ändern geht später im Möbelbau, der Zuschnitt rechnet dann mit.</p>
          <div className="form-grid" data-moebel-masse>
            <Field label="Breite"><NumInput length ariaLabel="Breite des Möbels" value={mb.width} onChange={(v) => setMb({ ...mb, width: v })} /></Field>
            <Field label="Höhe"><NumInput length ariaLabel="Höhe des Möbels" value={mb.height} onChange={(v) => setMb({ ...mb, height: v })} /></Field>
            <Field label="Tiefe"><NumInput length ariaLabel="Tiefe des Möbels" value={mb.depth} onChange={(v) => setMb({ ...mb, depth: v })} /></Field>
            <Field label="Plattenstärke"><NumInput length ariaLabel="Plattenstärke" value={mb.thickness} onChange={(v) => setMb({ ...mb, thickness: v })} /></Field>
            <Field label="Fachböden"><NumInput ariaLabel="Fachböden" value={mb.shelves} onChange={(v) => setMb({ ...mb, shelves: v })} /></Field>
            {sub !== 'regal' && <Field label="Türen"><NumInput ariaLabel="Türen" value={mb.doors} onChange={(v) => setMb({ ...mb, doors: v })} /></Field>}
          </div>
          {mbErr && <Notice kind="error">{mbErr}</Notice>}
        </Card>
      )}

      {step === 'koffermasse' && (
        <Card title="Was verkleidest du – und wie groß?">
          <div className="box-shapes" data-koffer-masse>
            {SHAPES.map((x) => {
              const on = kb.kind === x.kind && kb.dir === x.dir;
              return <button key={`${x.kind}-${x.dir}`} type="button" className={`cut-art-card ${on ? 'on' : ''}`} aria-pressed={on} data-box-shape={`${x.kind}-${x.dir}`} onClick={() => setKb({ ...kb, kind: x.kind, dir: x.dir })}><ShapePic kind={x.kind} dir={x.dir} /><strong>{x.title}</strong><span>{x.text}</span></button>;
            })}
          </div>
          <div className="thread-pick words" role="group" aria-label="Gerüst" style={{ marginTop: '0.8rem' }}>
            <button type="button" className={`thread-chip ${kb.frame === 'holz' ? 'on' : ''}`} aria-pressed={kb.frame === 'holz'} data-box-frame="holz" onClick={() => setKb({ ...kb, frame: 'holz', barLength: 3000 })}><strong>Holzlatten</strong></button>
            <button type="button" className={`thread-chip ${kb.frame === 'metall' ? 'on' : ''}`} aria-pressed={kb.frame === 'metall'} data-box-frame="metall" onClick={() => setKb({ ...kb, frame: 'metall', barLength: 2750 })}><strong>Metallprofile</strong></button>
          </div>
          <div className="form-grid">
            <Field label={kb.dir === 'senkrecht' ? 'Breite vorn (außen)' : 'Breite unten (außen)'}><NumInput length ariaLabel="Breite des Koffers" value={kb.width} onChange={(v) => setKb({ ...kb, width: v })} /></Field>
            <Field label={kb.dir === 'senkrecht' ? 'Tiefe von der Wand (außen)' : 'Höhe von der Decke (außen)'}><NumInput length ariaLabel="Tiefe des Koffers" value={kb.depth} onChange={(v) => setKb({ ...kb, depth: v })} /></Field>
            <Field label={kb.dir === 'senkrecht' ? 'Höhe' : 'Länge'}><NumInput length ariaLabel="Länge des Koffers" value={kb.length} onChange={(v) => setKb({ ...kb, length: v })} /></Field>
          </div>
          <p className="muted small">Startwerte sind nur Beispiele – bitte messen. Plattenformat, Lagen und Abstände stellst du später in der Verkofferung ein.</p>
        </Card>
      )}

      {step === 'elektro' && (
        <Card title="Elektro zusammenstellen">
          <p className="muted">Wie viele Steckdosen, Schalter und Leuchten? Dazu Preisklasse und Farbe – die App macht daraus die Stückliste und prüft, ob alles zusammenpasst.</p>
          <ElektroConfigurator c={ek} onChange={setEk} />
        </Card>
      )}

      {step === 'bereich' && (
        <Card title={kind === 'verkleiden' ? 'Welche Fläche wird verkleidet?' : 'Ganzer Raum oder nur ein Bereich?'}>
          {kind !== 'verkleiden' && (
            <div className="cn-tiles" role="group" aria-label="Umfang">
              <button type="button" className={`cn-tile ${scope === 'ganz' ? 'on' : ''}`} aria-pressed={scope === 'ganz'} data-scope="ganz" onClick={() => setScope('ganz')}><strong>Ganzer Raum</strong><span className="small muted">Alle Wände, Boden oder Decke des Raums</span></button>
              <button type="button" className={`cn-tile ${scope === 'zone' ? 'on' : ''}`} aria-pressed={scope === 'zone'} data-scope="zone" onClick={() => setScope('zone')}><strong>Nur ein Bereich</strong><span className="small muted">z. B. Eingang, eine Wand, die Nische hinter dem Tresen</span></button>
            </div>
          )}
          {isZone && (
            <div className="form-grid" style={{ marginTop: '0.8rem' }}>
              <Field label="Welcher Bereich?" help="Kurzer Name – er erscheint im Projektnamen."><input type="text" value={zoneName} placeholder={kind === 'verkleiden' ? 'z. B. Eingang, Wand hinter der Rezeption' : 'z. B. Eingang, Fensterwand'} aria-label="Bereich" onChange={(e) => setZoneName(e.target.value)} /></Field>
              {kind === 'verkleiden' && <>
                <Field label="Breite (ungefähr)"><NumInput length value={zoneW} ariaLabel="Breite der Fläche" onChange={setZoneW} /></Field>
                <Field label="Höhe (ungefähr)"><NumInput length value={zoneH} ariaLabel="Höhe der Fläche" onChange={setZoneH} /></Field>
              </>}
            </div>
          )}
          {kind === 'verkleiden' && <p className="muted small">Grob reicht hier – genau vermessen, Türen und Fenster eintragen und die Latten berechnen geht im nächsten Schritt im Rechner „Unterkonstruktion“.</p>}
        </Card>
      )}

      {step === 'genauer' && kind && KIND_SUBS[kind] && (
        <Card title={GENAUER_TITLE[kind] ?? 'Genauer'}>
          <Tiles items={KIND_SUBS[kind]!.map((x) => ({ ...x, icon: KIND_ICON[kind], pic: <ProjectPic kind={kind} sub={x.id} size={80} /> }))} value={sub ? [sub] : []} onPick={(id) => { setSub(id); if (id !== 'anleitung') setGuideId(''); }} />
          {kind === 'elektro' && <p className="muted small">Arbeiten an elektrischen Anlagen nur als Elektrofachkraft bzw. unter deren Leitung.</p>}
        </Card>
      )}
      {step === 'genauer' && kind === 'reparatur' && sub === 'anleitung' && (
        <Card title="Welche Anleitung?">
          <form className="quick-add" onSubmit={(e) => e.preventDefault()}><Search size={20} aria-hidden /><input type="search" value={q} placeholder="z. B. Armatur, Steckdose, Silikon" aria-label="Anleitung suchen" onChange={(e) => setQ(e.target.value)} /></form>
          {GUIDE_TRADES.filter((t) => !opt?.guideTrades || opt.guideTrades.includes(t)).map((t) => {
            const list = guideHits.filter((g) => g.trade === t);
            if (!list.length) return null;
            return (
              <div key={t}>
                <h3 className="sub-h">{t}</h3>
                <div className="defect-grid">{list.map((g) => <button key={g.id} type="button" className={`defect-btn ${guideId === g.id ? 'on' : ''}`} aria-pressed={guideId === g.id} data-guide={g.id} onClick={() => setGuideId(guideId === g.id ? '' : g.id)}>{g.title}</button>)}</div>
              </div>
            );
          })}
          <p className="muted small">Nichts Passendes? Einfach weiter – die App führt dann über die Fehlersuche.</p>
        </Card>
      )}

      {step === 'fertig' && (
        <Card title="Fast fertig">
          <div className="form-grid">
            <Field label="Name des Projekts" help="Kurz und eindeutig – so steht es auf der Startseite."><input type="text" value={name} placeholder={suggested} onChange={(e) => setName(e.target.value)} /></Field>
            {HOTEL_KINDS.includes(kind!) && rooms.length > 0 && (
              <Field label="Zu welchem Raum im Haus?" help="optional – verknüpft das Projekt mit „Räume & Mängel“">
                <select value={hotelRoomId} onChange={(e) => setHotelRoomId(e.target.value)}><option value="">– keiner –</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}{r.area ? ` · ${r.area}` : ''}</option>)}</select>
              </Field>
            )}
          </div>
          <Field label="Was hast du vor?" help="Ein, zwei Sätze für später: Material, Farbe, Besonderheiten.">
            <textarea rows={3} value={notes} aria-label="Beschreibung" placeholder={kind === 'verkleiden' ? 'z. B. Eingang mit Holzpaneelen Eiche hell beplanken, Lichtschalter neben der Tür versetzen' : 'z. B. Wände weiß, Decke abgehängt, Steckdosen erneuern'} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {kindHasRoom(kind) && figs.value && <FigureStats f={figs.value} />}
          <h3 className="sub-h">So geht es weiter</h3>
          <ol className="pw-preview">{guidedSteps(choice).map((s, i) => <li key={i} className={s.action === 'skizze' ? 'done' : ''}><strong>{s.title}</strong>{s.hint && <span className="muted small"> – {s.hint}</span>}</li>)}</ol>
          {kind === 'sonstiges' && <p className="muted small">Aufgaben legst du im Projekt selbst an.</p>}
        </Card>
      )}

      <div className="pw-nav no-print">
        {step !== 'fertig'
          ? <button type="button" className="btn primary big-btn" disabled={!canNext} onClick={next}>Weiter <ArrowRight size={20} /></button>
          : <button type="button" className="btn primary big-btn" onClick={create}><Check size={20} /> Projekt anlegen</button>}
      </div>
    </div>
  );
}

export function FigureStats({ f }: { f: ReturnType<typeof roomFigures> }) {
  return (
    <div className="stats pw-figs" data-figs>
      <Stat primary label="Boden" value={`${fmt(f.floor, 2)} m²`} />
      <Stat label="Wände ohne Öffnungen" value={`${fmt(f.wall, 2)} m²`} />
      <Stat label="Decke" value={`${fmt(f.ceiling, 2)} m²`} />
      <Stat label="Umfang" value={`${fmt(f.perimeter, 2)} m`} />
    </div>
  );
}
