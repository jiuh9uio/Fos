import { alongPerimeter, beam, brightness, CROSS_SECTIONS, electric, layout, LIGHT_DEFAULTS, perimeterPoint, SURFACES, WALLS, type Feed, type Layout, type LightInput, type Wall } from '../calc/lightPlan';
import { useModuleState } from '../store/useModuleState';
import { Card, Field, Notice, NumInput, SaveBar, Stat } from '../ui/components';

export const LIGHT_MODULE = 'lichtplaner';
type Target = 'decke' | 'wand' | 'boden';
interface State extends LightInput { target: Target; walls: Wall[]; psuWall: Wall; psuOff: number; dimmer: boolean; wallSwitch: boolean }
const DEFAULTS: State = { ...LIGHT_DEFAULTS, target: 'decke', walls: [], psuWall: 'oben', psuOff: 0, dimmer: false, wallSwitch: true };
const WALL_LABEL: Record<Wall, string> = { oben: 'Wand oben', rechts: 'Wand rechts', unten: 'Wand unten', links: 'Wand links' };
const SEG_COLORS = ['#e8a400', '#1e88e5', '#43a047', '#d81b60', '#8e24aa', '#00897b'];
const TARGET: Record<Target, { label: string; surface: string; dat: string; akk: string; back: string; text: string }> = {
  decke: { label: 'Voute – Licht an die Decke', surface: 'Decke', dat: 'der Decke', akk: 'die Decke', back: 'Wand', text: 'Der Streifen liegt auf einem Sims oder in einer abgehängten Kante und strahlt nach oben.' },
  wand: { label: 'Hinter Möbel, Spiegel oder TV – Licht an die Wand', surface: 'Wand', dat: 'der Wand', akk: 'die Wand', back: 'Möbelkante', text: 'Der Streifen sitzt auf der Rückseite und strahlt zur Wand; das Licht tritt seitlich aus.' },
  boden: { label: 'Sockel oder Bettkante – Licht auf den Boden', surface: 'Boden', dat: 'dem Boden', akk: 'den Boden', back: 'Sockelfront', text: 'Der Streifen sitzt unter einer Kante und strahlt nach unten.' },
};
const de = (v: number, d = 1) => (Number.isFinite(v) ? String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',') : '–');

/** Schnitt durch die Voute: Fläche oben, Rückwand links, Streifen, Blende, Lichtkegel. Maße in mm, maßstäblich. */
function Section({ i, t }: { i: State; t: Target }) {
  const b = beam(i);
  if (!b) return null;
  const half = i.dist * Math.tan(((i.beam / 2) * Math.PI) / 180);
  const W = Math.max(i.back + Math.min(half, 3 * i.dist) + 40, i.back + i.lipDist + 60), H = i.dist + 50;
  const sx = i.back, sy = i.dist; // Streifen
  const lit0 = sx - b.toBack, lit1 = sx + b.toRoom, s = Math.max(1, W / 320);
  return (
    <svg className="light-section" data-light-section viewBox={`${-30 * s} ${-22 * s} ${W + 45 * s} ${H + 34 * s}`} role="img" aria-label={`Schnitt: Streifen ${de(i.dist, 0)} mm vor ${TARGET[t].dat}, Lichtband ${de(b.band, 0)} mm breit`}>
      <rect x={-8 * s} y={-8 * s} width={W + 8 * s} height={8 * s} className="ls-solid" />
      <rect x={-8 * s} y={0} width={8 * s} height={H} className="ls-solid" />
      <polygon points={`${sx},${sy} ${lit0},0 ${lit1},0`} className="ls-cone" />
      {b.backWall > 0 && <polygon points={`${sx},${sy} 0,0 0,${b.backWall}`} className="ls-cone" />}
      <line x1={lit0} y1={0} x2={lit1} y2={0} className="ls-lit" strokeWidth={3 * s} />
      {b.backWall > 0 && <line x1={0} y1={0} x2={0} y2={b.backWall} className="ls-lit" strokeWidth={3 * s} />}
      {/* Sims und Blende */}
      <rect x={0} y={sy + 4 * s} width={sx + i.lipDist + 6 * s} height={5 * s} className="ls-part" />
      {i.lipH > 0 && <rect x={sx + i.lipDist} y={sy - i.lipH} width={5 * s} height={i.lipH + 4 * s} className="ls-part" />}
      <rect x={sx - 5 * s} y={sy} width={10 * s} height={4 * s} className="ls-led" />
      <text x={(lit0 + lit1) / 2} y={-11 * s} fontSize={9 * s} textAnchor="middle" className="ls-text">{TARGET[t].surface}: Lichtband {de(b.band, 0)} mm</text>
      <text x={-12 * s} y={H / 2} fontSize={9 * s} textAnchor="middle" transform={`rotate(-90 ${-12 * s} ${H / 2})`} className="ls-text">{TARGET[t].back}</text>
      <line x1={sx + 14 * s} y1={0} x2={sx + 14 * s} y2={sy} className="ls-dim" strokeWidth={0.8 * s} />
      <text x={sx + 17 * s} y={sy / 2 + 3 * s} fontSize={8 * s} className="ls-text">{de(i.dist, 0)} mm</text>
      <text x={sx} y={sy + 20 * s} fontSize={8 * s} textAnchor="middle" className="ls-text">LED-Streifen</text>
    </svg>
  );
}

/** Anschlussplan: Netzteil → (Dimmer) → jeder Abschnitt mit eigener Zuleitung. */
function Wiring({ segments, feed, voltage }: { segments: number; feed: Feed; voltage: number }) {
  const n = Math.min(segments, 6), rowH = 34, H = Math.max(96, n * rowH + 30);
  return (
    <svg className="light-wiring" data-light-wiring viewBox={`0 0 520 ${H}`} role="img" aria-label={`Anschlussplan mit ${segments} Abschnitt(en), jeder einzeln eingespeist`}>
      <rect x={6} y={H / 2 - 26} width={92} height={52} rx={6} className="lw-box" /><text x={52} y={H / 2 - 6} textAnchor="middle" className="lw-t">Netzteil</text><text x={52} y={H / 2 + 10} textAnchor="middle" className="lw-s">230 V → {voltage} V DC</text>
      <rect x={130} y={H / 2 - 20} width={84} height={40} rx={6} className="lw-box dashed" /><text x={172} y={H / 2 - 1} textAnchor="middle" className="lw-t">Dimmer</text><text x={172} y={H / 2 + 12} textAnchor="middle" className="lw-s">falls gewünscht</text>
      <line x1={98} y1={H / 2 - 5} x2={130} y2={H / 2 - 5} className="lw-plus" /><line x1={98} y1={H / 2 + 5} x2={130} y2={H / 2 + 5} className="lw-minus" />
      {Array.from({ length: n }, (_, k) => { const y = 24 + k * rowH + (H - (n * rowH + 30)) / 2; const fx = feed === 'mitte' ? 395 : 290; return (
        <g key={k}>
          <polyline points={`214,${H / 2 - 5} 240,${H / 2 - 5} 240,${y - 4} ${fx},${y - 4}`} className="lw-plus" /><polyline points={`214,${H / 2 + 5} 250,${H / 2 + 5} 250,${y + 4} ${fx},${y + 4}`} className="lw-minus" />
          {feed === 'beide' && <><polyline points={`240,${y - 4} 240,${y - 13} 506,${y - 13} 506,${y - 4} 500,${y - 4}`} className="lw-plus" /><polyline points={`250,${y + 4} 250,${y + 13} 512,${y + 13} 512,${y + 4} 500,${y + 4}`} className="lw-minus" /></>}
          <rect x={290} y={y - 7} width={210} height={14} rx={3} className="lw-strip" /><text x={395} y={y + 4} textAnchor="middle" className="lw-s">Abschnitt {k + 1}</text>
        </g>); })}
      {segments > n && <text x={395} y={H - 4} textAnchor="middle" className="lw-s">… und {segments - n} weitere, genauso</text>}
      <text x={6} y={12} className="lw-s"><tspan className="lw-plus-t">━ Plus (+)</tspan>  <tspan className="lw-minus-t">━ Minus (−)</tspan></text>
    </svg>
  );
}

/** Draufsicht: Raum, Streifen-Abschnitte in Farben, Einspeisepunkte, Netzteil und Leitungswege entlang der Wand. */
function PlanView({ p, L, W }: { p: Layout; L: number; W: number }) {
  const k = 100, pad = 70, s = Math.max(L, W) * k / 520; // 1 m = 100 Einheiten; s skaliert Schrift und Linien
  const pt = (pos: number, inset: number) => { const q = perimeterPoint(pos, L, W); return { x: Math.min(Math.max(q.x * k, inset), L * k - inset), y: Math.min(Math.max(q.y * k, inset), W * k - inset) }; };
  // Linienzug am Umfang von a nach b (über die Ecken), um „inset“ nach innen versetzt
  const path = (a: number, b: number, dir: 1 | -1, inset: number) => {
    const P = p.perimeter, corners = [0, L, L + W, 2 * L + W], out = [pt(a, inset)];
    const dist = dir === 1 ? (((b - a) % P) + P) % P : (((a - b) % P) + P) % P;
    const hits = corners.map((c) => (dir === 1 ? (((c - a) % P) + P) % P : (((a - c) % P) + P) % P)).filter((d) => d > 1e-6 && d < dist - 1e-6).sort((x, y) => x - y);
    for (const d of hits) out.push(pt(a + dir * d, inset));
    out.push(pt(b, inset));
    return out.map((q) => `${q.x},${q.y}`).join(' ');
  };
  const psu = pt(p.psu, 0), de2 = (v: number) => de(v, 2);
  return (
    <svg className="light-plan" data-light-plan viewBox={`${-pad * s} ${-pad * s} ${L * k + 2 * pad * s} ${W * k + 2 * pad * s}`} role="img" aria-label={`Verlegeplan: ${p.segs.length} Abschnitt(e), ${p.feeds.length} Einspeisung(en)`}>
      <rect x={0} y={0} width={L * k} height={W * k} className="lp-room" strokeWidth={3 * s} />
      <text x={(L * k) / 2} y={-pad * s * 0.55} textAnchor="middle" fontSize={15 * s} className="lp-t">{de2(L)} m</text>
      <text x={-pad * s * 0.55} y={(W * k) / 2} textAnchor="middle" fontSize={15 * s} className="lp-t" transform={`rotate(-90 ${-pad * s * 0.55} ${(W * k) / 2})`}>{de2(W)} m</text>
      {p.feeds.map((f) => { const r = alongPerimeter(p.psu, f.pos, p.perimeter); return f.cable > 0 ? <polyline key={`c${f.nr}`} points={path(p.psu, f.pos, r.dir, (26 + f.nr * 7) * s)} className="lp-cable" strokeWidth={2.2 * s} strokeDasharray={`${7 * s} ${5 * s}`} /> : null; })}
      {p.segs.map((sg) => { const mid = pt((sg.from + sg.to) / 2, 34 * s); return (
        <g key={sg.nr}>
          <polyline points={path(sg.from, sg.to, 1, 12 * s)} fill="none" stroke={SEG_COLORS[(sg.nr - 1) % SEG_COLORS.length]} strokeWidth={8 * s} strokeLinecap="butt" />
          <text x={mid.x} y={mid.y + 5 * s} textAnchor="middle" fontSize={14 * s} className="lp-t">{sg.nr}: {de2(sg.length)} m</text>
        </g>); })}
      {p.feeds.map((f) => { const q = pt(f.pos, 12 * s); return <g key={`f${f.nr}`}><circle cx={q.x} cy={q.y} r={9 * s} className="lp-feed" strokeWidth={2 * s} /><text x={q.x} y={q.y + 4 * s} textAnchor="middle" fontSize={11 * s} className="lp-feed-t">{String.fromCharCode(64 + f.nr)}</text></g>; })}
      <rect x={psu.x - 13 * s} y={psu.y - 13 * s} width={26 * s} height={26 * s} rx={4 * s} className="lp-psu" strokeWidth={2 * s} />
      <text x={psu.x} y={psu.y + 5 * s} textAnchor="middle" fontSize={12 * s} className="lp-psu-t">N</text>
    </svg>
  );
}

const mm2 = (a: number) => `${String(a).replace('.', ',')} mm²`;
/** Querschnitt je Zuleitung: der gewählte, wenn er reicht – sonst der kleinste passende. */
const feedArea = (f: Layout['feeds'][number], chosen: number) => (f.minArea && f.minArea > chosen ? f.minArea : chosen);
/** Stromplan aus dem Verlegeplan: Netz → Schalter → Netzteil → Dimmer → Verteilung → Zuleitungen → Abschnitte. */
function PowerDiagram({ p, i }: { p: Layout; i: State }) {
  const rows = p.feeds.map((f) => ({ f, segs: f.segs.map((nr) => p.segs[nr - 1]) }));
  const rowH = 30, lines = rows.reduce((n, r) => n + r.segs.length, 0), H = Math.max(150, lines * rowH + rows.length * 14 + 50), mid = H / 2;
  const cols = [{ id: 'netz', x: 6, w: 78 }, ...(i.wallSwitch ? [{ id: 'schalter', x: 0, w: 70 }] : []), { id: 'psu', x: 0, w: 96 }, ...(i.dimmer ? [{ id: 'dimmer', x: 0, w: 78 }] : []), { id: 'klemme', x: 0, w: 46 }];
  cols.forEach((c, k) => { if (k > 0) c.x = cols[k - 1].x + cols[k - 1].w + 26; });
  const col = (id: string) => cols.find((c) => c.id === id), last = cols[cols.length - 1], x0 = last.x + last.w, segX = x0 + 210, W = segX + 190;
  let y = 30;
  const placed = rows.map((r) => { const top = y; y += r.segs.length * rowH + 14; return { ...r, top, cy: top + (r.segs.length * rowH) / 2 }; });
  const box = (id: string, title: string, sub: string[], cls = '') => { const c = col(id); if (!c) return null; return <g key={id}><rect x={c.x} y={mid - 34} width={c.w} height={68} rx={6} className={`lw-box ${cls}`} /><text x={c.x + c.w / 2} y={mid - 12} textAnchor="middle" className="lw-t">{title}</text>{sub.map((t, k) => <text key={t} x={c.x + c.w / 2} y={mid + 4 + k * 13} textAnchor="middle" className="lw-s">{t}</text>)}</g>; };
  const link = (a: string, b: string, mains: boolean) => { const A = col(a), B = col(b); if (!A || !B) return null; return <g key={a + b}>{mains ? <><line x1={A.x + A.w} y1={mid - 8} x2={B.x} y2={mid - 8} className="lw-l" /><line x1={A.x + A.w} y1={mid + 2} x2={B.x} y2={mid + 2} className="lw-n" /><line x1={A.x + A.w} y1={mid + 12} x2={B.x} y2={mid + 12} className="lw-pe" /></> : <><line x1={A.x + A.w} y1={mid - 5} x2={B.x} y2={mid - 5} className="lw-plus" /><line x1={A.x + A.w} y1={mid + 5} x2={B.x} y2={mid + 5} className="lw-minus" /></>}</g>; };
  const order = cols.map((c) => c.id);
  return (
    <svg className="light-wiring power" data-light-power viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Stromplan: Netzteil ${de(p.psuW, 0)} W, ${p.feeds.length} Zuleitung(en), ${p.segs.length} Abschnitt(e)`}>
      <text x={6} y={14} className="lw-s"><tspan className="lw-l-t">━ L</tspan>  <tspan className="lw-n-t">━ N</tspan>  <tspan className="lw-pe-t">━ PE</tspan>   <tspan className="lw-plus-t">━ Plus (+)</tspan>  <tspan className="lw-minus-t">━ Minus (−)</tspan></text>
      {order.slice(0, -1).map((id, k) => link(id, order[k + 1], order[k + 1] === 'schalter' || order[k + 1] === 'psu'))}
      {box('netz', 'Netz', ['230 V ~', 'Stromkreis'], 'mains')}
      {box('schalter', 'Schalter', ['schaltet L'], 'mains')}
      {box('psu', 'Netzteil', [`${i.voltage} V DC`, `≥ ${de(p.psuW, 0)} W`])}
      {box('dimmer', 'Dimmer', [`${i.voltage} V`, `≥ ${de(p.current, 1)} A`])}
      {box('klemme', '+ / −', ['Verteil-', 'klemmen'])}
      {placed.map(({ f, segs, top, cy }) => (
        <g key={f.nr}>
          <polyline points={`${x0},${mid - 5} ${x0 + 14},${mid - 5} ${x0 + 14},${cy - 4} ${segX - 26},${cy - 4}`} className="lw-plus" /><polyline points={`${x0},${mid + 5} ${x0 + 22},${mid + 5} ${x0 + 22},${cy + 4} ${segX - 26},${cy + 4}`} className="lw-minus" />
          <text x={x0 + 34} y={cy - 9} className="lw-s"><tspan fontWeight="700">{String.fromCharCode(64 + f.nr)}</tspan> · {de(f.cable, 2)} m · 2 × {mm2(feedArea(f, i.area))}{f.current ? ` · ${de(f.current, 1)} A` : ''}</text>
          <circle cx={segX - 26} cy={cy} r={9} className="lw-node" /><text x={segX - 26} y={cy + 4} textAnchor="middle" className="lw-node-t">{String.fromCharCode(64 + f.nr)}</text>
          {segs.map((sg, k) => { const sy = top + k * rowH + rowH / 2; return <g key={sg.nr}><polyline points={`${segX - 17},${cy} ${segX - 8},${cy} ${segX - 8},${sy} ${segX},${sy}`} className="lw-pair" /><rect x={segX} y={sy - 10} width={180} height={20} rx={3} fill={SEG_COLORS[(sg.nr - 1) % SEG_COLORS.length]} fillOpacity={0.35} stroke={SEG_COLORS[(sg.nr - 1) % SEG_COLORS.length]} /><text x={segX + 90} y={sy + 4} textAnchor="middle" className="lw-s">Abschnitt {sg.nr} · {de(sg.length, 2)} m{Number.isFinite(i.wPerM) ? ` · ${de(sg.length * i.wPerM, 0)} W` : ''}</text></g>; })}
        </g>
      ))}
    </svg>
  );
}
/** Stückliste aus dem Verlegeplan. Leitungslängen je Querschnitt, ohne Zugabe. */
export function partsList(p: Layout, i: Pick<State, 'voltage' | 'area' | 'dimmer' | 'wallSwitch'>): { what: string; qty: string; note: string }[] {
  const byArea = new Map<number, number>();
  for (const f of p.feeds) if (f.cable > 0) { const a = feedArea(f, i.area); byArea.set(a, (byArea.get(a) ?? 0) + f.cable); }
  return [
    { what: 'LED-Streifen', qty: `${de(p.stripTotal, 2)} m`, note: `${i.voltage} V, in ${p.segs.length} Abschnitt(en): ${p.segs.map((s) => `${de(s.length, 2)} m`).join(' · ')}` },
    ...(Number.isFinite(p.psuW) ? [{ what: 'Netzteil', qty: '1', note: `${i.voltage} V Gleichspannung (Konstantspannung), mindestens ${de(p.psuW, 0)} W` }] : []),
    ...(i.dimmer ? [{ what: 'Dimmer / Steuergerät', qty: '1', note: `für ${i.voltage} V${Number.isFinite(p.current) ? `, mindestens ${de(p.current, 1)} A` : ''} – passend zum Streifen (Datenblatt)` }] : []),
    ...[...byArea.entries()].sort((a, b) => a[0] - b[0]).map(([a, len]) => ({ what: `Leitung zweiadrig 2 × ${mm2(a)}`, qty: `${de(len, 2)} m`, note: 'Wandstrecke ohne Zugabe' })),
    { what: 'Verteilklemmen (Plus und Minus)', qty: '2', note: `je mindestens ${p.feeds.length + 1} Anschlüsse` },
    { what: 'Anschlüsse am Streifen', qty: String(p.segs.length), note: 'Einspeise-Verbinder oder Lötstelle je Abschnitt' },
    ...(p.corners ? [{ what: 'Eckverbinder', qty: String(p.corners), note: 'oder kurzes Kabelstück über die Ecke löten' }] : []),
    ...(i.wallSwitch ? [{ what: 'Schalter (230-V-Seite)', qty: '1', note: 'Einbau durch die Elektrofachkraft' }] : []),
  ];
}

/** Lichtplaner: indirektes Licht mit LED-Streifen – Abstrahlung, Helligkeit, Netzteil, Einspeisung, Anschluss. */
export function ElektroLight() {
  const { state: i, patch } = useModuleState<State>(LIGHT_MODULE, DEFAULTS);
  const b = beam(i), e = electric(i), lx = brightness(i), t = TARGET[i.target] ?? TARGET.decke;
  const num = (label: string, key: keyof LightInput, unit: string, help?: string) => <Field label={label} help={help}><NumInput ariaLabel={label} unit={unit} allowEmpty value={i[key] as number} onChange={(v) => patch({ [key]: v } as Partial<State>)} /></Field>;
  const surface = SURFACES.find((s) => s.rho === i.rho);
  const walls = (Array.isArray(i.walls) ? i.walls : []).filter((w) => WALLS.includes(w));
  const plan = layout({ roomL: i.roomL, roomW: i.roomW, walls, psuWall: i.psuWall, psuOff: i.psuOff, maxRun: i.maxRun, voltage: i.voltage, wPerM: i.wPerM, area: i.area, dropLimit: i.dropLimit, reserve: i.reserve });
  return (
    <>
      <Card title="1 · Wo sitzt das Licht?">
        <div className="part-grid">{(Object.keys(TARGET) as Target[]).map((k) => <button key={k} type="button" className={`part-tile ${i.target === k ? "on" : ""}`} aria-pressed={i.target === k} data-light-target={k} onClick={() => patch({ target: k })}><strong>{TARGET[k].label}</strong><div className="small muted">{TARGET[k].text}</div></button>)}</div>
      </Card>
      <Card title="2 · Der LED-Streifen (Werte vom Datenblatt oder Etikett)">
        <div className="form-grid">
          <Field label="Spannung"><select aria-label="Spannung" value={i.voltage} onChange={(ev) => patch({ voltage: Number(ev.target.value) })}><option value={12}>12 V</option><option value={24}>24 V</option></select></Field>
          {num('Leistung je Meter', 'wPerM', 'W/m')}
          {num('Lichtstrom je Meter', 'lmPerM', 'lm/m', 'Nur für die Helligkeitsschätzung nötig')}
          {num('LEDs je Meter', 'ledsPerM', 'Stück', 'Bei durchgehendem COB-Streifen leer lassen')}
          {num('Abstrahlwinkel', 'beam', '°', 'Üblich bei Streifen: 120°')}
          {num('Größte Länge je Einspeisung', 'maxRun', 'm', 'Steht im Datenblatt. Vorgabe 5 m ist nur ein häufiger Wert')}
        </div>
      </Card>
      <Card title={`3 · Einbau: Wie strahlt es auf ${t.akk}?`}>
        <div className="form-grid">
          {num(`Abstand Streifen → ${t.surface}`, 'dist', 'mm')}
          {num(`Abstand Streifen → ${t.back}`, 'back', 'mm')}
          {num('Blende: Höhe über dem Streifen', 'lipH', 'mm', '0 = keine Blende')}
          {num('Blende: Abstand vom Streifen', 'lipDist', 'mm')}
        </div>
        {!b ? <Notice>Abstand und Abstrahlwinkel eintragen.</Notice> : (
          <>
            <Section i={i} t={i.target} />
            <div className="stats">
              <Stat primary label={`Lichtband auf ${t.dat}`} value={`${de(b.band, 0)} mm`} sub={`${de(b.toBack, 0)} mm zur ${t.back}, ${de(b.toRoom, 0)} mm zum Raum`} />
              {b.backWall > 0 && <Stat label={`${t.back} wird mit angestrahlt`} value={`${de(b.backWall, 0)} mm`} sub={`ab ${t.dat} gemessen`} />}
              <Stat label="Blende" value={i.lipH > 0 ? (b.lipCuts ? 'begrenzt das Licht' : 'schneidet nichts ab') : 'keine'} sub={i.lipH > 0 && b.lipCuts ? 'scharfe Lichtkante raumseitig' : 'weicher Auslauf'} />
              {b.dots !== 'offen' && <Stat label="Lichtpunkte" value={b.dots === 'gleichmaessig' ? 'gleichmäßig' : b.dots === 'grenzwertig' ? 'grenzwertig' : 'Punkte sichtbar'} sub={`LED-Abstand ${de(b.pitch, 0)} mm, Fläche ${de(i.dist, 0)} mm entfernt`} />}
            </div>
            <ul className="hint-list">
              {b.lipCuts && <li>Die Blende erzeugt eine scharfe Hell-Dunkel-Kante. Weicher wird es mit niedrigerer Blende oder mehr Abstand zu {t.dat}.</li>}
              {b.backWall > 0 && <li>Ein Teil des Lichts trifft direkt die {t.back}. Unebenheiten und Fugen dort werden durch das Streiflicht stark betont – Fläche sauber spachteln.</li>}
              {b.dots === 'punkte' && <li>Die einzelnen LEDs zeichnen sich als Punkte ab. Abhilfe: mehr Abstand, Streifen mit mehr LEDs je Meter, COB-Streifen oder Aluprofil mit milchiger Abdeckung.</li>}
              {b.dots === 'grenzwertig' && <li>Auf glänzenden Flächen können sich die LEDs als Punkte spiegeln. Matte Flächen sind unkritischer.</li>}
              <li>Je größer der Abstand zu {t.dat}, desto breiter und gleichmäßiger das Lichtband – und desto weniger hell die Kante.</li>
            </ul>
            <p className="small muted">Die Maße folgen aus dem Abstrahlwinkel (Strahlengeometrie). Außerhalb des Winkels fällt das Licht weich ab, die Kante ist in Wirklichkeit nicht hart. „Lichtpunkte“ ist eine Faustregel (Abstand zur Fläche mindestens so groß wie der LED-Abstand), kein Normwert.</p>
          </>
        )}
      </Card>
      <Card title="4 · Länge, Netzteil und Zuleitung">
        <div className="form-grid">
          {num('Gesamtlänge des Streifens', 'length', 'm')}
          <Field label="Einspeisung"><select aria-label="Einspeisung" value={i.feed} onChange={(ev) => patch({ feed: ev.target.value as Feed })}><option value="ein">an einem Ende</option><option value="beide">an beiden Enden</option><option value="mitte">in der Mitte</option></select></Field>
          {num('Zuleitung Netzteil → Streifen', 'cable', 'm', 'Einfache Länge')}
          <Field label="Querschnitt der Zuleitung"><select aria-label="Querschnitt der Zuleitung" value={i.area} onChange={(ev) => patch({ area: Number(ev.target.value) })}>{CROSS_SECTIONS.map((a) => <option key={a} value={a}>{String(a).replace('.', ',')} mm²</option>)}</select></Field>
          {num('Zulässiger Spannungsfall', 'dropLimit', '%', 'Richtwert 3 %')}
          {num('Reserve für das Netzteil', 'reserve', '%', 'Richtwert 20 %')}
        </div>
        {!e ? <Notice>Leistung je Meter und Gesamtlänge eintragen – ohne Datenblattwert wird nichts geschätzt.</Notice> : (
          <>
            <div className="stats" data-light-electric>
              <Stat primary label="Netzteil mindestens" value={`${de(e.psu, 0)} W`} sub={`${i.voltage} V Gleichspannung · Streifen braucht ${de(e.power)} W`} />
              <Stat label="Strom gesamt" value={`${de(e.current, 2)} A`} sub={i.voltage === 12 ? `bei 24 V wären es ${de(e.current / 2, 2)} A` : undefined} />
              <Stat label="Abschnitte" value={e.segments} sub={e.segments > 1 ? `je ${de(e.segLength, 2)} m, jeder einzeln eingespeist` : 'ein Stück genügt'} />
              <Stat label="Spannungsfall Zuleitung" value={`${de(e.dropPct)} %`} sub={`${de(e.dropV, 2)} V bei ${de(e.feedCurrent, 2)} A · ${e.dropOk ? 'in Ordnung' : 'zu hoch'}`} />
              <Stat label="Zuleitung höchstens" value={`${de(e.maxCable)} m`} sub={`mit ${String(i.area).replace('.', ',')} mm²`} />
            </div>
            {e.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
            <h3 className="sub-h">Anschlussplan</h3>
            <Wiring segments={e.segments} feed={i.feed} voltage={i.voltage} />
            <ol className="guide-steps">
              <li><strong>Netzteil setzen:</strong> möglichst nah am Streifen, gut belüftet, zugänglich – nicht in Dämmung einpacken. Leistung mindestens {de(e.psu, 0)} W, Ausgang {i.voltage} V Gleichspannung (Konstantspannung).</li>
              <li><strong>Streifen teilen:</strong> nur an den markierten Trennstellen schneiden. {e.segments > 1 ? `Hier ${e.segments} Abschnitte von je höchstens ${de(i.maxRun)} m.` : 'Hier reicht ein Stück.'}</li>
              <li><strong>Parallel einspeisen:</strong> jeder Abschnitt bekommt seine eigene Zuleitung vom Netzteil (oder vom Dimmer). Abschnitte nicht hintereinander durchschleifen – sonst wird das Ende dunkler und der Anfang zu warm.</li>
              <li><strong>Polung beachten:</strong> Plus an Plus, Minus an Minus. Verpolt leuchtet der Streifen nicht.</li>
              <li><strong>Dimmer (falls gewünscht):</strong> zwischen Netzteil und Streifen, passend für {i.voltage} V und mindestens {de(e.current, 1)} A – sonst je Abschnitt einen eigenen Kanal oder Verstärker.</li>
              <li><strong>Befestigen:</strong> auf Aluprofil kleben, wenn das Datenblatt Kühlung verlangt; im Bad oder außen die passende Schutzart wählen.</li>
            </ol>
            <Notice kind="warn"><strong>230-V-Seite nur durch die Elektrofachkraft.</strong> Die {i.voltage}-V-Seite ist Kleinspannung; der Netzanschluss des Netzteils, Schalter und Leitungsschutz gehören in fachkundige Hände. Netzteile mit Stecker lassen sich selbst einstecken.</Notice>
          </>
        )}
      </Card>
      <Card title="5 · Verlegeplan im Raum">
        <p className="small">Draufsicht auf den Raum. Wände antippen, an denen der Streifen laufen soll, und angeben, wo das Netzteil sitzt. Der Plan teilt den Streifen in Abschnitte, setzt die Einspeisepunkte und führt die Leitungen an der Wand entlang.</p>
        <div className="form-grid">
          {num('Raumlänge', 'roomL', 'm', 'Im Plan waagerecht')}
          {num('Raumbreite', 'roomW', 'm', 'Im Plan senkrecht')}
          <Field label="Netzteil sitzt an"><select aria-label="Netzteil sitzt an" value={i.psuWall} onChange={(ev) => patch({ psuWall: ev.target.value as Wall })}>{WALLS.map((w) => <option key={w} value={w}>{WALL_LABEL[w]}</option>)}</select></Field>
          <Field label="Netzteil: Abstand vom Wandanfang" help="Im Uhrzeigersinn gemessen: oben von links, rechts von oben, unten von rechts, links von unten"><NumInput ariaLabel="Netzteil: Abstand vom Wandanfang" unit="m" value={i.psuOff} onChange={(v) => patch({ psuOff: Number.isFinite(v) ? Math.max(0, v) : 0 })} /></Field>
        </div>
        <p className="row-actions" data-light-walls>{WALLS.map((w) => <label key={w} className="check"><input type="checkbox" checked={walls.includes(w)} onChange={(ev) => patch({ walls: ev.target.checked ? WALLS.filter((x) => x === w || walls.includes(x)) : walls.filter((x) => x !== w) })} /> Streifen an: {WALL_LABEL[w]}</label>)}<button type="button" className="btn small" onClick={() => patch({ walls: [...WALLS] })}>Rundum</button></p>
        {!plan ? <Notice>Raumlänge und Raumbreite eintragen und mindestens eine Wand wählen.</Notice> : (
          <>
            <PlanView p={plan} L={i.roomL} W={i.roomW} />
            <p className="small muted">N = Netzteil · Buchstaben = Einspeisepunkte · farbige Balken = Streifen-Abschnitte mit Länge · gestrichelt = Zuleitungen (am kürzeren Weg an der Wand entlang).</p>
            <div className="stats" data-light-plan-stats>
              <Stat primary label="Streifen gesamt" value={`${de(plan.stripTotal, 2)} m`} sub={`${plan.segs.length} Abschnitt(e)${plan.closed ? ', rundum geschlossen' : ''}`} />
              <Stat label="Zuleitung gesamt" value={`${de(plan.cableTotal, 2)} m`} sub={`zweiadrig, ${plan.feeds.length} Einspeisung(en) · ohne Zugabe`} />
              {Number.isFinite(plan.power) && <Stat label="Netzteil mindestens" value={`${de(plan.psuW, 0)} W`} sub={`${de(plan.power)} W Streifen · ${de(plan.current, 2)} A`} />}
              {plan.corners > 0 && <Stat label="Ecken im Streifen" value={plan.corners} sub="Eckverbinder oder kurzes Kabelstück löten" />}
            </div>
            <h3 className="sub-h">Schnittliste Streifen</h3>
            <div className="table-wrap"><table className="list" data-light-cuts><thead><tr><th>Abschnitt</th><th>Länge</th><th>Ecken</th><th>gespeist an</th></tr></thead><tbody>{plan.segs.map((sg) => { const f = plan.feeds.find((x) => x.segs.includes(sg.nr))!; return <tr key={sg.nr}><td><span className="seg-dot" style={{ background: SEG_COLORS[(sg.nr - 1) % SEG_COLORS.length] }} /> {sg.nr}</td><td>{de(sg.length, 2)} m</td><td>{sg.corners || '–'}</td><td>Punkt {String.fromCharCode(64 + f.nr)}</td></tr>; })}</tbody></table></div>
            <h3 className="sub-h">Zuleitungen</h3>
            <div className="table-wrap"><table className="list" data-light-feeds><thead><tr><th>Punkt</th><th>Leitungslänge</th><th>versorgt</th><th>Strom</th><th>Spannungsfall bei {String(i.area).replace('.', ',')} mm²</th><th>mindestens</th></tr></thead><tbody>{plan.feeds.map((f) => <tr key={f.nr}><td>{String.fromCharCode(64 + f.nr)}</td><td>{de(f.cable, 2)} m</td><td>Abschnitt {f.segs.join(' + ')}</td><td>{f.current ? `${de(f.current, 2)} A` : '–'}</td><td className={Number.isFinite(f.dropPct) ? (f.dropOk ? 'good' : 'bad') : ''}>{Number.isFinite(f.dropPct) ? `${de(f.dropPct)} % – ${f.dropOk ? 'in Ordnung' : 'zu hoch'}` : '–'}</td><td>{f.minArea ? `${String(f.minArea).replace('.', ',')} mm²` : f.current ? 'Netzteil näher setzen' : '–'}</td></tr>)}</tbody></table></div>
            {!Number.isFinite(plan.power) && <Notice>Für Strom und Spannungsfall fehlt die Leistung je Meter (Schritt 2).</Notice>}
            {plan.feeds.some((f) => Number.isFinite(f.dropPct) && !f.dropOk) && <Notice kind="warn">Mindestens eine Zuleitung ist zu lang oder zu dünn. Dickeren Querschnitt laut Tabelle nehmen, das Netzteil mittiger setzen oder ein zweites Netzteil für die entfernten Abschnitte vorsehen.</Notice>}
            <h3 className="sub-h">Stromplan</h3>
            <p className="row-actions no-print"><label className="check"><input type="checkbox" checked={!!i.wallSwitch} onChange={(ev) => patch({ wallSwitch: ev.target.checked })} /> mit Schalter vor dem Netzteil</label><label className="check"><input type="checkbox" checked={!!i.dimmer} onChange={(ev) => patch({ dimmer: ev.target.checked })} /> mit Dimmer hinter dem Netzteil</label></p>
            <div className="table-wrap"><PowerDiagram p={plan} i={i} /></div>
            <p className="small muted">Links die 230-V-Seite (L, N, PE) bis zum Netzteil – sie gehört in die Hand der Elektrofachkraft, ebenso die Absicherung des Stromkreises. Ob das Netzteil einen Schutzleiter braucht, steht auf seinem Typenschild. Rechts die {i.voltage}-V-Seite: Von den Verteilklemmen geht je eine zweiadrige Leitung zu jedem Einspeisepunkt.{plan.feeds.some((f) => f.minArea > i.area) ? ' Wo der gewählte Querschnitt nicht reicht, steht im Plan bereits der größere.' : ''}</p>
            <h3 className="sub-h">Stückliste</h3>
            <div className="table-wrap"><table className="list" data-light-parts><thead><tr><th>Teil</th><th>Menge</th><th>Hinweis</th></tr></thead><tbody>{partsList(plan, i).map((r) => <tr key={r.what}><td>{r.what}</td><td>{r.qty}</td><td className="small">{r.note}</td></tr>)}</tbody></table></div>
            <ul className="hint-list">
              <li>Leitungslängen sind reine Wandstrecken. Für Anschlüsse, Höhenversatz und Reserve je Leitung etwas zugeben.</li>
              <li>Teilen sich zwei Abschnitte einen Punkt, gehen von dort beide Streifenenden ab (Einspeisung in der Mitte).</li>
              {plan.closed && <li>Rundum verlegt: Die Abschnitte stoßen aneinander, werden aber elektrisch nicht miteinander verbunden.</li>}
            </ul>
            <p className="row-actions no-print"><button type="button" className="btn small" data-take-length onClick={() => patch({ length: plan.stripTotal })}>Streifenlänge {de(plan.stripTotal, 2)} m in Schritt 4 und in die Helligkeit übernehmen</button></p>
          </>
        )}
      </Card>
      <Card title="6 · Wie hell wird es? (grobe Schätzung)">
        <div className="form-grid">
          <Field label={`Oberfläche: ${t.surface}`} help="Reflexionsgrad, Richtwert"><select aria-label="Oberfläche" value={surface?.id ?? ''} onChange={(ev) => { const s = SURFACES.find((x) => x.id === ev.target.value); if (s) patch({ rho: s.rho }); }}>{!surface && <option value="">eigener Wert</option>}{SURFACES.map((s) => <option key={s.id} value={s.id}>{s.label} (ca. {Math.round(s.rho * 100)} %)</option>)}</select></Field>
          <Field label="Anteil, der die Voute verlässt" help="Richtwert 60 %; enge Vouten schlucken mehr"><NumInput ariaLabel="Anteil, der die Voute verlässt" unit="%" value={Math.round(i.outShare * 100)} onChange={(v) => { if (Number.isFinite(v)) patch({ outShare: Math.max(0, Math.min(100, v)) / 100 }); }} /></Field>
        </div>
        {!lx ? <Notice>Es fehlen noch: Lichtstrom je Meter (Schritt 2), Streifenlänge (Schritt 4) oder Raummaße (Schritt 5).</Notice> : (
          <>
            <div className="stats" data-light-lux>
              <Stat primary label="Mittlere Helligkeit im Raum" value={`ca. ${lx.lux} lx`} sub={`${lx.useful} lm nutzbar auf ${de(lx.area, 1)} m²`} />
              <Stat label="Lichtstrom des Streifens" value={`${lx.flux} lm`} sub="laut Datenblatt × Länge" />
            </div>
            <p className="small muted">Zur Einordnung (Erfahrungswerte, keine Norm): bis etwa 50 lx Stimmungslicht, 100–150 lx Grundlicht zum Wohnen, zum Lesen und Arbeiten deutlich mehr – dafür reicht indirektes Licht allein meist nicht. Die Schätzung rechnet Lichtstrom × Anteil aus der Voute × Reflexionsgrad ÷ Raumfläche und kann leicht um die Hälfte danebenliegen.</p>
          </>
        )}
      </Card>
      <SaveBar moduleId={LIGHT_MODULE} defaultTitle={`Lichtplanung ${t.surface}`} input={i} />
    </>
  );
}
